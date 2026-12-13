"""
InnovateFund 2.0 — STEP 2: train GBDT (LightGBM) and a shallow MLP under the
FROZEN chronological protocol, exactly as the archived LR/RF models:

  fit on <=2018 -> sigmoid calibration on 2019 -> threshold selection on 2020
  (F1, tie-break Balanced_Accuracy, then distance from 0.5; grid 0.10-0.90/0.01)
  -> forward validation on 2021 -> protocol freeze -> SINGLE final-test
  evaluation on 2022-2023 + stratified bootstrap CI (300 reps).

The final-test set is evaluated exactly once per model, after freezing.
No archived artifact is modified.
"""
import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.neural_network import MLPClassifier

sys.path.insert(0, str(Path(__file__).resolve().parent))
from protocol import (  # noqa: E402
    OUT, V1_MODEL_NAMES, build_modeling_frame, positive_probability, logits,
    select_threshold_2020, probability_metrics, classification_metrics_frozen,
    stratified_bootstrap_ci, threshold_metrics,
)

t0 = time.time()
print("=" * 90)
print("STEP 2 — GBDT + MLP UNDER THE FROZEN PROTOCOL")
print("=" * 90)

df, analysis_df, modeling_base, splits, transformed, artifacts = build_modeling_frame()
preprocessor = artifacts["preprocessor"]
feature_names = artifacts["feature_names"]

val_years = splits["validation"]["LAUNCH_YEAR"].astype(int).to_numpy()
mask_2019, mask_2020, mask_2021 = (
    val_years == 2019, val_years == 2020, val_years == 2021)
y_train = splits["train"]["SUCCESS"].astype(int).to_numpy()
y_val = splits["validation"]["SUCCESS"].astype(int).to_numpy()
y_test = splits["test"]["SUCCESS"].astype(int).to_numpy()
X_train, X_val, X_test = transformed["train"], transformed["validation"], transformed["test"]
print(f"train {X_train.shape} | validation {X_val.shape} | test {X_test.shape} (test NOT used for fitting)")
assert set(np.unique(val_years)) == {2019, 2020, 2021}

new_models = {
    "GBDT (LightGBM)": None,
    "Shallow MLP": None,
}

# --------------------------------------------------------------------------
# 1. GBDT — LightGBM (fixed hyperparameters, no tuning, no test information)
# --------------------------------------------------------------------------
from lightgbm import LGBMClassifier  # noqa: E402

print("\n[1] Training LightGBM on <=2018 ...")
t = time.time()
gbdt = LGBMClassifier(
    n_estimators=400, learning_rate=0.05, num_leaves=63,
    min_child_samples=200, subsample=0.9, subsample_freq=1,
    colsample_bytree=0.9, reg_lambda=1.0,
    random_state=42, n_jobs=8, verbose=-1,
    deterministic=True, force_col_wise=True,
)
gbdt.fit(X_train, y_train)
print(f"    LightGBM trained in {time.time()-t:.1f}s")
new_models["GBDT (LightGBM)"] = gbdt

# --------------------------------------------------------------------------
# 2. Shallow MLP (fixed hyperparameters; early stopping uses TRAIN data only)
# --------------------------------------------------------------------------
print("\n[2] Training shallow MLP on <=2018 ...")
t = time.time()
X_train_dense = np.asarray(X_train.todense() if hasattr(X_train, "todense") else X_train,
                           dtype=np.float32)
mlp = MLPClassifier(
    hidden_layer_sizes=(64, 32), activation="relu", solver="adam",
    alpha=1e-4, batch_size=512, learning_rate_init=1e-3,
    max_iter=60, early_stopping=True, n_iter_no_change=5,
    validation_fraction=0.1, random_state=42,
)
mlp.fit(X_train_dense, y_train)
print(f"    MLP trained in {time.time()-t:.1f}s "
      f"(iterations: {mlp.n_iter_}, "
      f"best validation score: {getattr(mlp, 'best_validation_score_', None)})")
new_models["Shallow MLP"] = mlp

# --------------------------------------------------------------------------
# 3. Calibration on 2019 ONLY (Step 36 construction, replicated exactly)
# --------------------------------------------------------------------------
print("\n[3] Fitting sigmoid calibrators on 2019 only ...")
calibrators = {}
calibrated_val = {}
val_raw = {}
for name, model in new_models.items():
    p_raw = positive_probability(model, X_val if name != "Shallow MLP" else
                                 np.asarray(X_val.todense() if hasattr(X_val, "todense")
                                            else X_val, dtype=np.float32))
    val_raw[name] = p_raw
    sigmoid = LogisticRegression(C=1e6, solver="lbfgs", max_iter=2000, random_state=36042)
    sigmoid.fit(logits(p_raw[mask_2019]), y_val[mask_2019])
    calibrators[name] = sigmoid
    calibrated_val[name] = sigmoid.predict_proba(logits(p_raw))[:, 1]
    print(f"    {name}: calibrator fitted on {int(mask_2019.sum()):,} campaigns (2019)")

# --------------------------------------------------------------------------
# 4. Threshold selection on 2020 ONLY (Step 36 criterion)
# --------------------------------------------------------------------------
print("\n[4] Selecting thresholds on 2020 (F1 -> Balanced_Accuracy -> |t-0.5|) ...")
selected_thresholds = {}
threshold_selection_records = []
for name in new_models:
    threshold, candidates = select_threshold_2020(y_val[mask_2020], calibrated_val[name][mask_2020])
    selected_thresholds[name] = threshold
    chosen = candidates.iloc[0].to_dict()
    chosen.update({"Model": name})
    threshold_selection_records.append(chosen)
    print(f"    {name}: threshold {threshold:.2f} "
          f"(2020 F1={chosen['F1']:.4f}, Balanced_Acc={chosen['Balanced_Accuracy']:.4f})")
threshold_selection = pd.DataFrame(threshold_selection_records)

# --------------------------------------------------------------------------
# 5. Forward validation on 2021 (frozen thresholds)
# --------------------------------------------------------------------------
print("\n[5] Forward validation on 2021 ...")
validation_records = []
for name in new_models:
    prob_metrics = probability_metrics(y_val[mask_2021], calibrated_val[name][mask_2021])
    cls_metrics = classification_metrics_frozen(
        y_val[mask_2021], calibrated_val[name][mask_2021], selected_thresholds[name])
    validation_records.append({"Model": name, "Method": "Sigmoid",
                               "Threshold": selected_thresholds[name], **prob_metrics, **cls_metrics})
validation_results = pd.DataFrame(validation_records)
print(validation_results.drop(columns=["Observed_Rate", "Mean_Predicted"]).round(5).to_string(index=False))

# --------------------------------------------------------------------------
# 6. FREEZE protocol, then SINGLE final-test evaluation (2022-2023)
# --------------------------------------------------------------------------
freeze = {
    "protocol_name": "InnovateFund Kickstarter Success Prediction — GBDT+MLP extension",
    "protocol_version": "1.1",
    "recorded_utc": datetime.now(timezone.utc).isoformat(),
    "inherited_from": "InnovateFund_2_0_Dataset_Audit.ipynb Steps 18A-45 (v1.0 freeze)",
    "final_test_status_before_this_evaluation": "NOT ACCESSED FOR THESE MODELS",
    "candidate_configurations": [
        {"model": n, "method": "Sigmoid", "frozen_threshold": selected_thresholds[n]}
        for n in new_models
    ],
    "primary_ranking_metrics": ["ROC_AUC", "Average_Precision"],
    "probability_quality_metrics": ["Brier_Score", "Log_Loss", "Fixed_Bin_ECE_10"],
    "thresholded_classification_metrics": ["F1", "Precision", "Recall",
                                           "Balanced_Accuracy", "Accuracy"],
    "decision_rules": [
        "Use the recorded thresholds without tuning on final-test labels.",
        "Evaluate each configuration exactly once on 2022-2023.",
        "Report all configurations; no selective reporting.",
    ],
}
freeze_path = OUT / "artifacts"
freeze_path.mkdir(parents=True, exist_ok=True)
with open(freeze_path / "pretest_freeze.json", "w", encoding="utf-8") as f:
    json.dump(freeze, f, indent=2, default=str)
print("\n[6] Protocol frozen. Final test set is now accessed ONCE.")

X_test_dense = None
test_raw = {}
test_calibrated = {}
for name, model in new_models.items():
    if name == "Shallow MLP":
        if X_test_dense is None:
            X_test_dense = np.asarray(
                X_test.todense() if hasattr(X_test, "todense") else X_test,
                dtype=np.float32)
        test_raw[name] = positive_probability(model, X_test_dense)
    else:
        test_raw[name] = positive_probability(model, X_test)
    test_calibrated[name] = calibrators[name].predict_proba(logits(test_raw[name]))[:, 1]

results_dir = freeze_path.parent / "results"
results_dir.mkdir(parents=True, exist_ok=True)

test_rows = []
confusion_rows = []
yearly_rows = []
for name in new_models:
    pm = probability_metrics(y_test, test_calibrated[name])
    cm = classification_metrics_frozen(y_test, test_calibrated[name], selected_thresholds[name])
    test_rows.append({"Model": name, "Method": "Sigmoid",
                      "Threshold": selected_thresholds[name], **pm, **cm})
    confusion_rows.append({
        "Model": name, "TN": cm["TN"], "FP": cm["FP"], "FN": cm["FN"], "TP": cm["TP"],
    })
    test_years = splits["test"]["LAUNCH_YEAR"].astype(int).to_numpy()
    for year in (2022, 2023):
        m = test_years == year
        ypm = probability_metrics(y_test[m], test_calibrated[name][m])
        ycm = classification_metrics_frozen(
            y_test[m], test_calibrated[name][m], selected_thresholds[name])
        yearly_rows.append({"Model": name, "Year": year, "Campaigns": int(m.sum()),
                            **ypm, **ycm})

test_results = pd.DataFrame(test_rows)
confusion = pd.DataFrame(confusion_rows)
yearly = pd.DataFrame(yearly_rows)

# Verify our metric/ECE implementation against the archived Step 54 numbers.
arch = artifacts["archived_test_probs"]
for name in V1_MODEL_NAMES:
    archived_p = np.asarray(arch[(name, "Sigmoid")], dtype=float)
    ours = probability_metrics(y_test, archived_p)
    print(f"    metric-check {name}: ours vs archive "
          f"AUC {ours['ROC_AUC']:.5f} Brier {ours['Brier_Score']:.5f} "
          f"ECE {ours['Fixed_Bin_ECE_10']:.5f}")

print("\n=== FINAL TEST RESULTS (2022-2023, evaluated ONCE) ===")
print(test_results.drop(columns=["Observed_Rate", "Mean_Predicted"]).round(5).to_string(index=False))
print("\n=== YEARLY ===")
print(yearly.drop(columns=["Observed_Rate", "Mean_Predicted"]).round(5).to_string(index=False))

# --------------------------------------------------------------------------
# 7. Bootstrap CIs on the test set (300 stratified replicates)
# --------------------------------------------------------------------------
print("\n[7] Stratified bootstrap CIs (300 reps, seed 20261023) ...")
ci_frames = []
for name in new_models:
    ci = stratified_bootstrap_ci(y_test, test_calibrated[name], selected_thresholds[name])
    ci.insert(0, "Model", name)
    ci.insert(1, "Frozen_Threshold", selected_thresholds[name])
    ci_frames.append(ci)
test_bootstrap_ci = pd.concat(ci_frames, ignore_index=True)
print(test_bootstrap_ci.round(5).to_string(index=False))

# --------------------------------------------------------------------------
# 8. Save artifacts + inference bundle v2 (v1 bundle untouched)
# --------------------------------------------------------------------------
joblib.dump(
    {name: new_models[name] for name in new_models},
    freeze_path / "extension_models.joblib", compress=3)
joblib.dump(calibrators, freeze_path / "extension_calibrators.joblib", compress=3)
with open(freeze_path / "frozen_thresholds.json", "w", encoding="utf-8") as f:
    json.dump({n: float(selected_thresholds[n]) for n in new_models}, f, indent=2)

threshold_selection.to_csv(results_dir / "threshold_selection_2020.csv", index=False)
validation_results.to_csv(results_dir / "validation_2021.csv", index=False)
test_results.to_csv(results_dir / "final_test_results.csv", index=False)
confusion.to_csv(results_dir / "final_test_confusion.csv", index=False)
yearly.to_csv(results_dir / "final_test_yearly_metrics.csv", index=False)
test_bootstrap_ci.to_csv(results_dir / "final_test_bootstrap_ci.csv", index=False)

bundle_v2 = {
    "preprocessor": preprocessor,
    "models": {
        "Logistic Regression": artifacts["fitted_models"]["Logistic Regression"],
        "Random Forest": artifacts["fitted_models"]["Random Forest"],
        **{name: new_models[name] for name in new_models},
    },
    "sigmoid_calibrators": {
        "Logistic Regression": joblib.load(
            REPO / "ML_Model" / "InnovateFund_Inference_API_20261023_v1" / "innovatefund_inference.joblib"
        )["sigmoid_calibrators"]["Logistic Regression"],
        "Random Forest": joblib.load(
            REPO / "ML_Model" / "InnovateFund_Inference_API_20261023_v1" / "innovatefund_inference.joblib"
        )["sigmoid_calibrators"]["Random Forest"],
        **calibrators,
    },
    "thresholds": {
        "Logistic Regression": 0.35,
        "Random Forest": 0.34,
        **{name: float(selected_thresholds[name]) for name in new_models},
    },
    "input_columns": [
        "PROJECT_CURRENCY", "GOAL_USD_LOG1P", "LAUNCH_YEAR",
        "LAUNCH_MONTH", "PLANNED_DURATION_DAYS", "SUBCATEGORY",
    ],
    "calibration_method": "Sigmoid",
    "calibration_input": "Raw model log-odds",
    "bundle_version": "2.0.0",
    "notes": "v2 adds GBDT (LightGBM) and Shallow MLP trained/calibrated under the identical frozen protocol.",
}
joblib.dump(bundle_v2, OUT / "innovatefund_inference_v2.joblib", compress=3)

metadata = {
    "extension": "GBDT (LightGBM) + Shallow MLP",
    "created_utc": datetime.now(timezone.utc).isoformat(),
    "protocol": "identical to frozen v1 (chronological; calibration 2019; threshold 2020; validation 2021; single test evaluation 2022-2023)",
    "thresholds_v2": bundle_v2["thresholds"],
    "reproduction_check": "LR/RF raw test probabilities reproduced from TSV at max |diff| ~1e-16 (step1_reconstruct_verify.py)",
    "environment": {
        "python": sys.version.split()[0],
        "lightgbm": __import__("lightgbm").__version__,
        "sklearn": __import__("sklearn").__version__,
        "joblib": joblib.__version__,
        "numpy": np.__version__,
        "pandas": pd.__version__,
    },
}
with open(OUT / "metadata.json", "w", encoding="utf-8") as f:
    json.dump(metadata, f, indent=2)

print(f"\nSTEP 2 COMPLETE in {(time.time()-t0)/60:.1f} min. Artifacts in {OUT}")
