"""
InnovateFund 2.0 — GBDT + MLP extension. STEP 1: reconstruct the modeling
frame exactly as the frozen audit notebook did and verify reproduction of
the archived Random Forest test probabilities.

Protocol (frozen, replicated 1:1 from InnovateFund_2_0_Dataset_Audit.ipynb):
  - Binary population: STATE in {successful, failed}; SUCCESS = 1 if successful.
  - Dates parsed ISO first, then %m/%d/%Y (both formats verified in audit).
  - Chronological splits: train <= 2018-12-31 (379,977); 2019-2021 (100,950);
    test >= 2022-01-01 (58,514). Test set is not touched in this step.
  - Frozen preprocessor from the archived experiment (fitted on train only).
Read-only with respect to all frozen artifacts.
"""
import sys
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

REPO = Path(__file__).resolve().parents[2]
DATA = REPO / "Data" / "38050-0001-Data.tsv"
ARCHIVE = REPO / "archive_research" / "Frozen_Experiment_20261023_052351" / "artifacts"

OUT = Path(__file__).resolve().parent
OUT.mkdir(exist_ok=True)

INPUT_COLUMNS = [
    "PROJECT_CURRENCY", "GOAL_USD_LOG1P", "LAUNCH_YEAR",
    "LAUNCH_MONTH", "PLANNED_DURATION_DAYS", "SUBCATEGORY",
]

print("=" * 70)
print("STEP 1 — LOAD AND RECONSTRUCT (no frozen artifact is modified)")
print("=" * 70)

df = pd.read_csv(DATA, sep="\t", dtype=str, keep_default_na=True)
print("Raw dataset shape:", df.shape)
assert df.shape == (610015, 20), f"Unexpected raw shape: {df.shape}"

# --- binary population (Step 4 of the audit notebook) ---
def parse_campaign_dates(series):
    text = series.astype("string").str.strip()
    iso = pd.to_datetime(text, format="%Y-%m-%d", errors="coerce")
    slash = pd.to_datetime(text, format="%m/%d/%Y", errors="coerce")
    return iso.fillna(slash)

eligible = df["STATE"].isin(["successful", "failed"])
analysis_df = df.loc[eligible].copy()
analysis_df["LAUNCHED_DATE_PARSED"] = parse_campaign_dates(analysis_df["LAUNCHED_DATE"])
analysis_df["DEADLINE_DATE_PARSED"] = parse_campaign_dates(analysis_df["DEADLINE_DATE"])
analysis_df["SUCCESS"] = (analysis_df["STATE"] == "successful").astype("int8")

print("Binary population:", f"{len(analysis_df):,}")
assert len(analysis_df) == 539441, len(analysis_df)
n_missing_launch = int(analysis_df["LAUNCHED_DATE_PARSED"].isna().sum())
print("Missing parsed launch dates:", f"{n_missing_launch:,}")
assert n_missing_launch == 0, "Audit notebook asserts all dates parse (Step 18A)"

# --- candidate features (Step 14) ---
candidate_df = analysis_df.copy(deep=True)
string_columns = candidate_df.select_dtypes(include=["object", "string"]).columns
for col in string_columns:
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

# --- modeling base (Step 16) ---
modeling_base = candidate_df.copy(deep=True)
for col in ["CATEGORY", "SUBCATEGORY", "PROJECT_CURRENCY"]:
    modeling_base[col] = modeling_base[col].astype("string")
modeling_base["GOAL_USD_LOG1P"] = np.log1p(modeling_base["GOAL_USD_NUMERIC"])

print("GOAL_USD_LOG1P NaN:", int(modeling_base["GOAL_USD_LOG1P"].isna().sum()),
      "| inf:", int(np.isinf(modeling_base["GOAL_USD_LOG1P"]).sum()))
print("Zero/negative goals:", int((modeling_base["GOAL_USD_NUMERIC"] <= 0).sum()))

# --- chronological splits (Step 18A, exact boundaries) ---
dates = pd.to_datetime(modeling_base["LAUNCHED_DATE_PARSED"], errors="coerce")
train_mask = dates <= pd.Timestamp("2018-12-31")
validation_mask = (dates >= pd.Timestamp("2019-01-01")) & (dates <= pd.Timestamp("2021-12-31"))
test_mask = dates >= pd.Timestamp("2022-01-01")

splits = {
    "train": modeling_base.loc[train_mask].copy(),
    "validation": modeling_base.loc[validation_mask].copy(),
    "test": modeling_base.loc[test_mask].copy(),
}
counts = [len(splits["train"]), len(splits["validation"]), len(splits["test"])]
print("Split sizes:", counts)
assert counts == [379977, 100950, 58514], counts
assert sum(counts) == len(modeling_base)

for name, frame in splits.items():
    years = frame["LAUNCH_YEAR"].astype(int)
    print(f"  {name}: years {years.min()}-{years.max()}, "
          f"prevalence {frame['SUCCESS'].mean():.4f}")

# --- frozen preprocessor (read-only load) ---
saved_preprocessor = joblib.load(ARCHIVE / "fitted_preprocessor.joblib")
feature_names = np.load(ARCHIVE / "feature_names.npy", allow_pickle=True)
print("Frozen preprocessor:", type(saved_preprocessor).__name__,
      "| outputs:", len(feature_names))

def transform_split(frame):
    X = frame[INPUT_COLUMNS].copy()
    X["PROJECT_CURRENCY"] = X["PROJECT_CURRENCY"].astype(str)
    X["SUBCATEGORY"] = X["SUBCATEGORY"].astype(str)
    return saved_preprocessor.transform(X)

transformed = {
    "train": transform_split(splits["train"]),
    "validation": transform_split(splits["validation"]),
    "test": transform_split(splits["test"]),
}
for name, X in transformed.items():
    print(f"transformed {name}: {X.shape}")

# --- reproduction check: RF raw test probabilities vs archive (Step 2B style) ---
fitted_models = joblib.load(ARCHIVE / "fitted_models.joblib")
archived_probs = joblib.load(ARCHIVE / "corrected_test_probabilities_step54.joblib")
rf = fitted_models["Random Forest"]
pos = list(rf.classes_).index(1)
rf_test_raw = rf.predict_proba(transformed["test"])[:, pos]
archived_rf_raw = np.asarray(archived_probs[("Random Forest", "Uncalibrated")], dtype=float)
max_diff = float(np.max(np.abs(rf_test_raw - archived_rf_raw)))
print(f"RF raw test-probability reproduction max |diff| vs archive: {max_diff:.3e}")
assert max_diff < 1e-8, "Reconstruction mismatch — stop before any training."

lr = fitted_models["Logistic Regression"]
lr_test_raw = lr.predict_proba(transformed["test"])[:, list(lr.classes_).index(1)]
max_diff_lr = float(np.max(np.abs(lr_test_raw - np.asarray(
    archived_probs[("Logistic Regression", "Uncalibrated")], dtype=float))))
print(f"LR raw test-probability reproduction max |diff| vs archive: {max_diff_lr:.3e}")

np.save(OUT / "reproduction_max_diff.npy", np.array([max_diff, max_diff_lr]))
print("\nPASS: modeling frame reproduces the frozen experiment exactly.")
print("Test set was loaded read-only for verification only; labels were not used.")
