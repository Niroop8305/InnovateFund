"""STEP 4: generate publication figures from the frozen artifacts.
All numbers come from real model outputs on the frozen 2022-2023 test set
(exactly-once evaluation, already recorded in results CSVs; this script
re-computes probabilities read-only for plotting)."""
import sys
from pathlib import Path

import joblib
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from sklearn.metrics import roc_curve, auc

sys.path.insert(0, str(Path(__file__).resolve().parent))
from protocol import OUT, REPO, build_modeling_frame, positive_probability, logits  # noqa: E402

FIG = REPO / "Deliverables" / "figures"
FIG.mkdir(parents=True, exist_ok=True)

plt.rcParams.update({
    "font.size": 11, "axes.spines.top": False, "axes.spines.right": False,
    "figure.dpi": 200, "savefig.bbox": "tight",
})

_, _, _, splits, transformed, artifacts = build_modeling_frame()
preprocessor = artifacts["preprocessor"]
bundle_v2 = joblib.load(OUT / "innovatefund_inference_v2.joblib")

y_test = splits["test"]["SUCCESS"].astype(int).to_numpy()
X_test = transformed["test"]
X_test_dense = np.asarray(X_test.todense() if hasattr(X_test, "todense") else X_test,
                          dtype=np.float32)

MODEL_LABELS = {
    "Logistic Regression": "Logistic Regression",
    "Random Forest": "Random Forest",
    "GBDT (LightGBM)": "GBDT (LightGBM)",
    "Shallow MLP": "Shallow MLP",
}
COLORS = {
    "Logistic Regression": "#7f7f7f",
    "Random Forest": "#1f77b4",
    "GBDT (LightGBM)": "#d62728",
    "Shallow MLP": "#2ca02c",
}

# --- calibrated test probabilities for all four models -----------------------
cal_probs = {}
for name, model in bundle_v2["models"].items():
    X = X_test_dense if name == "Shallow MLP" else X_test
    p_raw = positive_probability(model, X)
    cal = bundle_v2["sigmoid_calibrators"][name].predict_proba(logits(p_raw))[:, 1]
    cal_probs[name] = cal
    print(f"{name}: test calibrated probs ready (n={len(cal)})")

# --- Fig 1: ROC curves -------------------------------------------------------
fig, ax = plt.subplots(figsize=(5.6, 4.4))
for name, p in cal_probs.items():
    fpr, tpr, _ = roc_curve(y_test, p)
    ax.plot(fpr, tpr, color=COLORS[name], lw=1.8,
            label=f"{MODEL_LABELS[name]} (AUC={auc(fpr, tpr):.4f})")
ax.plot([0, 1], [0, 1], "k--", lw=0.8, alpha=0.6)
ax.set_xlabel("False Positive Rate")
ax.set_ylabel("True Positive Rate")
ax.set_title("ROC curves — final test set (2022–2023, n=58,514)")
ax.legend(loc="lower right", fontsize=9)
fig.savefig(FIG / "fig_roc_test.png")
plt.close(fig)
print("fig_roc_test.png saved")

# --- Fig 2: calibration (reliability) curves --------------------------------
fig, ax = plt.subplots(figsize=(5.6, 4.4))
for name, p in cal_probs.items():
    bin_ids = np.minimum((p * 10).astype(int), 9)
    xs, ys = [], []
    for b in range(10):
        m = bin_ids == b
        if m.any():
            xs.append(p[m].mean())
            ys.append(y_test[m].mean())
    ax.plot(xs, ys, "o-", color=COLORS[name], lw=1.4, ms=4,
            label=MODEL_LABELS[name])
ax.plot([0, 1], [0, 1], "k--", lw=0.8, alpha=0.6)
ax.set_xlabel("Mean predicted probability")
ax.set_ylabel("Observed success rate")
ax.set_title("Reliability diagrams — final test set (10 equal-width bins)")
ax.legend(loc="upper left", fontsize=9)
fig.savefig(FIG / "fig_calibration_test.png")
plt.close(fig)
print("fig_calibration_test.png saved")

# --- Fig 3: grouped SHAP summary for GBDT over 1,000 test campaigns ----------
import shap  # noqa: E402

raw_cols = [
    "PROJECT_CURRENCY", "GOAL_USD_LOG1P", "LAUNCH_YEAR",
    "LAUNCH_MONTH", "PLANNED_DURATION_DAYS", "SUBCATEGORY",
]
rng = np.random.default_rng(20261023)
idx = np.sort(rng.choice(X_test.shape[0], size=1000, replace=False))
X_raw_sample = splits["test"][raw_cols].iloc[idx].copy().reset_index(drop=True)
X_raw_sample["PROJECT_CURRENCY"] = X_raw_sample["PROJECT_CURRENCY"].astype(str)
X_raw_sample["SUBCATEGORY"] = X_raw_sample["SUBCATEGORY"].astype(str)
Z_sample = preprocessor.transform(X_raw_sample)
Z_dense = np.asarray(Z_sample.todense() if hasattr(Z_sample, "todense") else Z_sample,
                     dtype=float)
feature_names = list(preprocessor.get_feature_names_out())

explainer = shap.TreeExplainer(bundle_v2["models"]["GBDT (LightGBM)"])
sv = explainer.shap_values(Z_dense)
if isinstance(sv, list):
    sv = sv[1]
elif isinstance(sv, np.ndarray) and sv.ndim == 3:
    sv = sv[:, :, 1]

def group_of(fname):
    if fname.startswith("categorical__PROJECT_CURRENCY"):
        return "PROJECT_CURRENCY"
    if fname.startswith("categorical__SUBCATEGORY"):
        return "SUBCATEGORY"
    if fname.startswith("numeric__"):
        return fname[len("numeric__"):]
    return fname

groups = [group_of(f) for f in feature_names]
mean_abs = {g: 0.0 for g in set(groups)}
for g, col in zip(groups, np.abs(sv).T):
    mean_abs[g] += float(col.mean())
order = sorted(mean_abs, key=mean_abs.get)

fig, ax = plt.subplots(figsize=(5.6, 3.2))
ax.barh(order, [mean_abs[g] for g in order], color="#d62728", alpha=0.85)
ax.set_xlabel("Mean |SHAP value| (GBDT, margin space)")
ax.set_title("Grouped global feature importance — GBDT (1,000 test campaigns)")
fig.savefig(FIG / "fig_shap_gbdt_summary.png")
plt.close(fig)
print("fig_shap_gbdt_summary.png saved;", {g: round(mean_abs[g], 4) for g in order})

# --- Fig 4: threshold-F1 curves on 2020 --------------------------------------
y_val = splits["validation"]["SUCCESS"].astype(int).to_numpy()
val_years = splits["validation"]["LAUNCH_YEAR"].astype(int).to_numpy()
m2020 = val_years == 2020
grid = np.round(np.arange(0.10, 0.901, 0.01), 2)

fig, ax = plt.subplots(figsize=(5.6, 4.0))
from sklearn.metrics import f1_score  # noqa: E402
for name in ["Logistic Regression", "Random Forest", "GBDT (LightGBM)", "Shallow MLP"]:
    X = X_test  # placeholder, compute on validation instead
for name, model in bundle_v2["models"].items():
    Xv = X_val_dense = np.asarray(
        transformed["validation"].todense()
        if hasattr(transformed["validation"], "todense")
        else transformed["validation"], dtype=np.float32) \
        if name == "Shallow MLP" else transformed["validation"]
    p_raw = positive_probability(model, Xv)
    cal = bundle_v2["sigmoid_calibrators"][name].predict_proba(logits(p_raw))[:, 1]
    f1s = [f1_score(y_val[m2020], (cal[m2020] >= t).astype(int)) for t in grid]
    ax.plot(grid, f1s, color=COLORS[name], lw=1.6, label=MODEL_LABELS[name])
    ax.axvline(bundle_v2["thresholds"][name], color=COLORS[name],
               ls=":", lw=1.0, alpha=0.7)
ax.set_xlabel("Decision threshold")
ax.set_ylabel("F1 score (2020 threshold-selection year)")
ax.set_title("Threshold selection on 2020 — frozen thresholds marked (dotted)")
ax.legend(loc="lower right", fontsize=9)
fig.savefig(FIG / "fig_threshold_f1.png")
plt.close(fig)
print("fig_threshold_f1.png saved")

# --- Fig 5: statistical layer (success rate by category and currency) --------
df_full = None  # reuse from build? build_modeling_frame already loaded; re-derive quickly
import pandas as pd  # noqa: E402
from protocol import DATA, parse_campaign_dates  # noqa: E402
df = pd.read_csv(DATA, sep="\t", dtype=str, keep_default_na=True)
analysis = df[df["STATE"].isin(["successful", "failed"])].copy()
analysis["SUCCESS"] = (analysis["STATE"] == "successful").astype(int)

fig, axes = plt.subplots(1, 2, figsize=(10.5, 3.6))
cat_rates = analysis.groupby("CATEGORY")["SUCCESS"].agg(["mean", "size"])
cat_rates = cat_rates[cat_rates["size"] >= 2000].sort_values("mean", ascending=False)
axes[0].bar([str(c) for c in cat_rates.index], cat_rates["mean"] * 100,
            color="#1f77b4", alpha=0.85)
axes[0].set_title("Success rate by category (%)")
axes[0].set_xlabel("Category code")
axes[0].tick_params(axis="x", rotation=90)
cur_rates = analysis.groupby("PROJECT_CURRENCY")["SUCCESS"].agg(["mean", "size"])
cur_rates = cur_rates[cur_rates["size"] >= 1000].sort_values("mean", ascending=False)
axes[1].bar(list(cur_rates.index), cur_rates["mean"] * 100,
            color="#2ca02c", alpha=0.85)
axes[1].set_title("Success rate by currency (%)")
axes[1].set_xlabel("Currency")
for ax in axes:
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
fig.tight_layout()
fig.savefig(FIG / "fig_statistical_layer.png")
plt.close(fig)
print("fig_statistical_layer.png saved")

print("\nALL FIGURES DONE ->", FIG)
