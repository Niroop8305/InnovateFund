InnovateFund Frozen Inference API
=================================

Contents
--------
app.py
inference.py
innovatefund_inference.joblib
metadata.json
requirements.txt

Local setup
-----------
1. Create a Python environment compatible with the bundled scikit-learn artifact.
2. Install dependencies:
   pip install -r requirements.txt
3. Start the API from this directory:
   uvicorn app:app --host 127.0.0.1 --port 8000
4. Check readiness:
   GET http://127.0.0.1:8000/ready
5. Interactive API documentation:
   http://127.0.0.1:8000/docs

Endpoints
---------
GET  /health
GET  /ready
POST /predict

The prediction request requires:
PROJECT_CURRENCY
GOAL_USD_LOG1P
LAUNCH_YEAR
LAUNCH_MONTH
PLANNED_DURATION_DAYS
SUBCATEGORY

GOAL_USD_LOG1P must already be log-transformed.
SUBCATEGORY is passed as a string.
The API uses the frozen sigmoid calibrators and frozen thresholds.
It does not train or recalibrate models.

Explainability
--------------
POST /predict also returns "grouped_shap": the 188 per-column SHAP
contributions (shap.TreeExplainer for Random Forest, shap.LinearExplainer
for Logistic Regression against a zero baseline) aggregated into the 6 raw
input features (PROJECT_CURRENCY, GOAL_USD_LOG1P, LAUNCH_YEAR,
LAUNCH_MONTH, PLANNED_DURATION_DAYS, SUBCATEGORY), sorted by absolute
impact. SHAP values explain the pre-calibration model score; the sigmoid
calibrator is a monotone transform of the raw score and is not explained
by SHAP directly.

Security
--------
This service is not production-hardened by packaging alone.
Keep it on a private network and expose it only through a trusted
application backend. Add authentication between services, request
limits, monitoring, and deployment-specific secret management before
production use. Do not expose the model artifact publicly.

Reproducibility
---------------
Consult metadata.json for model protocol and package versions.
Validate the environment before deployment.
