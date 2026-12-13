"""STEP 3 (fix-up): assemble inference bundle v2 from the saved step-2 artifacts.
Reads only frozen/archive objects; writes innovatefund_inference_v2.joblib."""
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

import joblib

sys.path.insert(0, str(Path(__file__).resolve().parent))
from protocol import ARCHIVE, OUT, REPO  # noqa: E402

API_DIR = REPO / "ML_Model" / "InnovateFund_Inference_API_20261023_v1"

v1_bundle = joblib.load(API_DIR / "innovatefund_inference.joblib")
new_models = joblib.load(OUT / "artifacts" / "extension_models.joblib")
new_calibrators = joblib.load(OUT / "artifacts" / "extension_calibrators.joblib")
with open(OUT / "artifacts" / "frozen_thresholds.json", encoding="utf-8") as f:
    new_thresholds = json.load(f)

bundle_v2 = {
    "preprocessor": joblib.load(ARCHIVE / "fitted_preprocessor.joblib"),
    "models": {
        "Logistic Regression": joblib.load(ARCHIVE / "fitted_models.joblib")["Logistic Regression"],
        "Random Forest": joblib.load(ARCHIVE / "fitted_models.joblib")["Random Forest"],
        **new_models,
    },
    "sigmoid_calibrators": {
        "Logistic Regression": v1_bundle["sigmoid_calibrators"]["Logistic Regression"],
        "Random Forest": v1_bundle["sigmoid_calibrators"]["Random Forest"],
        **new_calibrators,
    },
    "thresholds": {
        "Logistic Regression": 0.35,
        "Random Forest": 0.34,
        **new_thresholds,
    },
    "input_columns": v1_bundle["input_columns"],
    "calibration_method": "Sigmoid",
    "calibration_input": "Raw model log-odds",
    "bundle_version": "2.0.0",
    "notes": ("v2 adds GBDT (LightGBM) and Shallow MLP trained, calibrated, and "
              "threshold-selected under the identical frozen chronological protocol."),
}
out_path = OUT / "innovatefund_inference_v2.joblib"
joblib.dump(bundle_v2, out_path, compress=3)
print("Wrote", out_path, f"({out_path.stat().st_size/1e6:.1f} MB)")
print("models:", list(bundle_v2["models"]))
print("thresholds:", bundle_v2["thresholds"])

metadata = {
    "extension": "GBDT (LightGBM) + Shallow MLP",
    "created_utc": datetime.now(timezone.utc).isoformat(),
    "protocol": ("identical to frozen v1 (train <=2018; sigmoid calibration 2019; "
                 "threshold selection 2020 maximizing F1; validation 2021; "
                 "single test evaluation 2022-2023)"),
    "thresholds_v2": bundle_v2["thresholds"],
    "reproduction_check": ("LR/RF raw test probabilities reproduced from TSV at "
                           "max |diff| ~1e-16 (step1_reconstruct_verify.py)"),
    "environment": {
        "python": sys.version.split()[0],
        "lightgbm": __import__("lightgbm").__version__,
        "sklearn": __import__("sklearn").__version__,
        "joblib": joblib.__version__,
    },
}
with open(OUT / "metadata.json", "w", encoding="utf-8") as f:
    json.dump(metadata, f, indent=2)
print("metadata.json written")
