"""
Shared frozen-protocol reconstruction for the GBDT + MLP extension.
Replicates InnovateFund_2_0_Dataset_Audit.ipynb Steps 4-36 exactly.
No frozen artifact is modified by this module.
"""
import joblib
import numpy as np
import pandas as pd
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
DATA = REPO / "Data" / "38050-0001-Data.tsv"
ARCHIVE = (REPO / "archive_research" / "Frozen_Experiment_20261023_052351" / "artifacts")
OUT = Path(__file__).resolve().parent

INPUT_COLUMNS = [
    "PROJECT_CURRENCY", "GOAL_USD_LOG1P", "LAUNCH_YEAR",
    "LAUNCH_MONTH", "PLANNED_DURATION_DAYS", "SUBCATEGORY",
]
EPS = 1e-6

V1_MODEL_NAMES = ["Logistic Regression", "Random Forest"]


def parse_campaign_dates(series):
    """Audit-notebook Step 4 dual-format parser (ISO then m/d/Y)."""
    text = series.astype("string").str.strip()
    iso = pd.to_datetime(text, format="%Y-%m-%d", errors="coerce")
    slash = pd.to_datetime(text, format="%m/%d/%Y", errors="coerce")
    return iso.fillna(slash)


def build_modeling_frame():
    """Returns (df, analysis_df, modeling_base, splits, transformed, artifacts)."""
    df = pd.read_csv(DATA, sep="\t", dtype=str, keep_default_na=True)
    assert df.shape == (610015, 20)

    eligible = df["STATE"].isin(["successful", "failed"])
    analysis_df = df.loc[eligible].copy()
    analysis_df["LAUNCHED_DATE_PARSED"] = parse_campaign_dates(analysis_df["LAUNCHED_DATE"])
    analysis_df["DEADLINE_DATE_PARSED"] = parse_campaign_dates(analysis_df["DEADLINE_DATE"])
    analysis_df["SUCCESS"] = (analysis_df["STATE"] == "successful").astype("int8")
    assert len(analysis_df) == 539441
    assert int(analysis_df["LAUNCHED_DATE_PARSED"].isna().sum()) == 0

    candidate_df = analysis_df.copy(deep=True)
    for col in candidate_df.select_dtypes(include=["object", "string"]).columns:
        candidate_df[col] = candidate_df[col].replace(r"^\s*$", pd.NA, regex=True)
    for source_col, new_col in [
        ("GOAL_IN_USD", "GOAL_USD_NUMERIC"),
        ("GOAL_IN_ORIGINAL_CURRENCY", "GOAL_ORIGINAL_NUMERIC"),
    ]:
        candidate_df[new_col] = pd.to_numeric(
            candidate_df[source_col].astype("string")
            .str.replace(",", "", regex=False)
            .str.replace("$", "", regex=False)
            .str.strip(),
            errors="coerce",
        )
    candidate_df["LAUNCH_YEAR"] = pd.to_datetime(
        candidate_df["LAUNCHED_DATE_PARSED"], errors="coerce").dt.year
    candidate_df["LAUNCH_MONTH"] = pd.to_datetime(
        candidate_df["LAUNCHED_DATE_PARSED"], errors="coerce").dt.month
    candidate_df["PLANNED_DURATION_DAYS"] = (
        pd.to_datetime(candidate_df["DEADLINE_DATE_PARSED"], errors="coerce")
        - pd.to_datetime(candidate_df["LAUNCHED_DATE_PARSED"], errors="coerce")
    ).dt.days

    modeling_base = candidate_df.copy(deep=True)
    for col in ["CATEGORY", "SUBCATEGORY", "PROJECT_CURRENCY"]:
        modeling_base[col] = modeling_base[col].astype("string")
    modeling_base["GOAL_USD_LOG1P"] = np.log1p(modeling_base["GOAL_USD_NUMERIC"])
    assert int(modeling_base["GOAL_USD_LOG1P"].isna().sum()) == 0
    assert int(np.isinf(modeling_base["GOAL_USD_LOG1P"]).sum()) == 0

    dates = pd.to_datetime(modeling_base["LAUNCHED_DATE_PARSED"], errors="coerce")
    splits = {
        "train": modeling_base.loc[dates <= pd.Timestamp("2018-12-31")].copy(),
        "validation": modeling_base.loc[
            (dates >= pd.Timestamp("2019-01-01"))
            & (dates <= pd.Timestamp("2021-12-31"))
        ].copy(),
        "test": modeling_base.loc[dates >= pd.Timestamp("2022-01-01")].copy(),
    }
    counts = [len(splits["train"]), len(splits["validation"]), len(splits["test"])]
    assert counts == [379977, 100950, 58514], counts

    preprocessor = joblib.load(ARCHIVE / "fitted_preprocessor.joblib")
    feature_names = np.load(ARCHIVE / "feature_names.npy", allow_pickle=True)
    assert len(feature_names) == 188

    transformed = {}
    for name, frame in splits.items():
        X = frame[INPUT_COLUMNS].copy()
        X["PROJECT_CURRENCY"] = X["PROJECT_CURRENCY"].astype(str)
        X["SUBCATEGORY"] = X["SUBCATEGORY"].astype(str)
        transformed[name] = preprocessor.transform(X)
        assert transformed[name].shape[1] == 188

    artifacts = {
        "preprocessor": preprocessor,
        "feature_names": feature_names,
        "fitted_models": joblib.load(ARCHIVE / "fitted_models.joblib"),
        "archived_test_probs": joblib.load(
            ARCHIVE / "corrected_test_probabilities_step54.joblib"),
    }
    return df, analysis_df, modeling_base, splits, transformed, artifacts


def positive_probability(model, X):
    classes = np.asarray(model.classes_)
    pos = np.flatnonzero(classes == 1)
    if len(pos) != 1:
        raise RuntimeError(f"Cannot identify positive class: {classes}")
    return np.clip(model.predict_proba(X)[:, pos[0]], EPS, 1 - EPS)


def logits(p):
    p = np.clip(np.asarray(p, dtype=float), EPS, 1 - EPS)
    return np.log(p / (1 - p)).reshape(-1, 1)


def threshold_metrics(y, p, threshold):
    from sklearn.metrics import (
        precision_score, recall_score, f1_score,
        balanced_accuracy_score, accuracy_score, confusion_matrix,
    )
    pred = (np.asarray(p) >= threshold).astype(int)
    cm = confusion_matrix(np.asarray(y), pred, labels=[0, 1])
    tn, fp, fn, tp = cm.ravel()
    return {
        "Threshold": float(threshold),
        "Precision": precision_score(y, pred, zero_division=0),
        "Recall": recall_score(y, pred, zero_division=0),
        "F1": f1_score(y, pred, zero_division=0),
        "Balanced_Accuracy": balanced_accuracy_score(y, pred),
        "Accuracy": accuracy_score(y, pred),
        "TN": int(tn), "FP": int(fp), "FN": int(fn), "TP": int(tp),
    }


def select_threshold_2020(y2020, p2020):
    """Step 36 (CORRECTED) selection: grid 0.10..0.90 step 0.01,
    maximize F1 -> Balanced_Accuracy -> smallest distance from 0.5."""
    grid = np.round(np.arange(0.10, 0.901, 0.01), 2)
    candidates = pd.DataFrame([threshold_metrics(y2020, p2020, t) for t in grid])
    candidates["Distance_From_05"] = (candidates["Threshold"] - 0.50).abs()
    candidates = candidates.sort_values(
        ["F1", "Balanced_Accuracy", "Distance_From_05"],
        ascending=[False, False, True], kind="stable",
    )
    chosen = candidates.iloc[0]
    return float(chosen["Threshold"]), candidates


def probability_metrics(y, p):
    from sklearn.metrics import (
        roc_auc_score, average_precision_score, brier_score_loss, log_loss,
    )
    p = np.clip(np.asarray(p, dtype=float), EPS, 1 - EPS)
    y = np.asarray(y)
    bin_ids = np.minimum((p * 10).astype(int), 9)  # exact Step 42 ECE
    ece = 0.0
    for bin_id in range(10):
        m = bin_ids == bin_id
        if m.any():
            ece += m.mean() * abs(p[m].mean() - y[m].mean())
    return {
        "ROC_AUC": roc_auc_score(y, p),
        "Average_Precision": average_precision_score(y, p),
        "Brier_Score": brier_score_loss(y, p),
        "Log_Loss": log_loss(y, p, labels=[0, 1]),
        "Fixed_Bin_ECE_10": ece,
        "Observed_Rate": float(y.mean()),
        "Mean_Predicted": float(p.mean()),
    }


def classification_metrics_frozen(y, p, threshold):
    from sklearn.metrics import (
        precision_score, recall_score, f1_score,
        balanced_accuracy_score, accuracy_score, confusion_matrix,
    )
    pred = (np.asarray(p) >= float(threshold)).astype(int)
    cm = confusion_matrix(np.asarray(y), pred, labels=[0, 1])
    tn, fp, fn, tp = cm.ravel()
    return {
        "F1": f1_score(y, pred, zero_division=0),
        "Precision": precision_score(y, pred, zero_division=0),
        "Recall": recall_score(y, pred, zero_division=0),
        "Balanced_Accuracy": balanced_accuracy_score(y, pred),
        "Accuracy": accuracy_score(y, pred),
        "TN": int(tn), "FP": int(fp), "FN": int(fn), "TP": int(tp),
    }


def stratified_bootstrap_ci(y, p, threshold, n_boot=300, seed=20261023):
    """Step 44/55-style stratified bootstrap for frozen-threshold metrics."""
    from sklearn.metrics import (
        precision_score, recall_score, f1_score,
        balanced_accuracy_score, accuracy_score,
    )
    rng = np.random.default_rng(seed)
    y = np.asarray(y).astype(int)
    class_indices = {c: np.flatnonzero(y == c) for c in (0, 1)}

    def cls_metrics(y_true, probs):
        pred = (probs >= float(threshold)).astype(int)
        return {
            "F1": f1_score(y_true, pred, zero_division=0),
            "Precision": precision_score(y_true, pred, zero_division=0),
            "Recall": recall_score(y_true, pred, zero_division=0),
            "Balanced_Accuracy": balanced_accuracy_score(y_true, pred),
            "Accuracy": accuracy_score(y_true, pred),
        }

    point = cls_metrics(y, np.asarray(p, dtype=float))
    boots = {m: [] for m in point}
    for _ in range(n_boot):
        idx = np.concatenate([
            rng.choice(class_indices[0], size=len(class_indices[0]), replace=True),
            rng.choice(class_indices[1], size=len(class_indices[1]), replace=True),
        ])
        rng.shuffle(idx)
        for metric, value in cls_metrics(y[idx], np.asarray(p, dtype=float)[idx]).items():
            boots[metric].append(value)

    rows = []
    for metric, estimate in point.items():
        lower, upper = np.percentile(boots[metric], [2.5, 97.5])
        rows.append({"Metric": metric, "Estimate": estimate,
                     "CI95_Lower": lower, "CI95_Upper": upper})
    return pd.DataFrame(rows)
