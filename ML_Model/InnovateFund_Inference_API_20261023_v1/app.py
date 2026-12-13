import logging
import os
from pathlib import Path

import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, StrictInt, StrictStr

from inference import (
    build_explainers,
    load_bundle,
    predict_campaigns_with_shap,
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("innovatefund-inference")

BUNDLE_PATH = Path(
    os.environ.get(
        "INFERENCE_BUNDLE_PATH",
        str(Path(__file__).with_name("innovatefund_inference_v2.joblib"))
    )
)
# Fall back to the v1 bundle when the v2 artifact is not packaged.
if not BUNDLE_PATH.exists():
    BUNDLE_PATH = Path(__file__).with_name("innovatefund_inference.joblib")

bundle = None
shap_cache = None
bundle_load_error = False

app = FastAPI(
    title="InnovateFund Inference API",
    version="2.0.0",
    description=(
        "Frozen campaign-success prediction models (Logistic Regression, "
        "Random Forest, GBDT, Shallow MLP) with grouped SHAP feature "
        "contributions."
    ),
)


class CampaignRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    PROJECT_CURRENCY: StrictStr = Field(min_length=1, max_length=20)
    GOAL_USD_LOG1P: float = Field(ge=0, allow_inf_nan=False)
    LAUNCH_YEAR: StrictInt = Field(ge=2009, le=2100)
    LAUNCH_MONTH: StrictInt = Field(ge=1, le=12)
    PLANNED_DURATION_DAYS: StrictInt = Field(gt=0, le=3650)
    SUBCATEGORY: StrictStr = Field(min_length=1, max_length=100)


class GroupedShapContribution(BaseModel):
    feature: str
    shap_value: float
    direction: str


class ModelOutputs(BaseModel):
    raw_probability: float
    calibrated_probability: float
    threshold: float
    prediction: int


class PredictionResponse(BaseModel):
    # Per-model outputs. v1 fields remain required for backward
    # compatibility; extension-model fields are optional so the same
    # response model also validates a v1 bundle.
    logistic_regression: ModelOutputs
    random_forest: ModelOutputs
    gbdt: ModelOutputs | None = None
    mlp: ModelOutputs | None = None
    grouped_shap: dict[str, list[GroupedShapContribution]] = {}


@app.on_event("startup")
def load_inference_bundle():
    global bundle, shap_cache, bundle_load_error
    try:
        bundle = load_bundle(str(BUNDLE_PATH))
        bundle_load_error = False
        logger.info(
            "Inference bundle loaded: version %s (%s models).",
            bundle.get("bundle_version", "?"), len(bundle["models"]),
        )
    except Exception:
        bundle = None
        shap_cache = None
        bundle_load_error = True
        logger.exception("Inference bundle failed to load.")
        return

    try:
        shap_cache = build_explainers(bundle)
        logger.info("SHAP explainers initialized.")
    except Exception:
        shap_cache = None
        logger.exception(
            "SHAP explainer initialization failed; predictions will be "
            "served without grouped_shap."
        )


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/ready")
def readiness():
    if bundle is None or bundle_load_error:
        raise HTTPException(
            status_code=503,
            detail="Inference service is not ready."
        )
    return {"status": "ready"}


def _model_outputs(prefix: str, result: dict) -> ModelOutputs | None:
    raw_key = f"{prefix}_raw_probability"
    if raw_key not in result:
        return None
    return ModelOutputs(
        raw_probability=result[f"{prefix}_raw_probability"],
        calibrated_probability=result[f"{prefix}_calibrated_probability"],
        threshold=result[f"{prefix}_threshold"],
        prediction=int(result[f"{prefix}_prediction"]),
    )


@app.post("/predict", response_model=PredictionResponse)
def predict(request: CampaignRequest):
    if bundle is None or bundle_load_error:
        raise HTTPException(
            status_code=503,
            detail="Inference service is not ready."
        )

    try:
        campaigns = pd.DataFrame([request.model_dump()])
        output, grouped_shap = predict_campaigns_with_shap(bundle, shap_cache, campaigns)

        if len(output) != 1:
            raise ValueError("Unexpected inference output size.")

        result = output.iloc[0].to_dict()

        # Normalize NumPy scalar values for JSON serialization.
        result = {
            key: (
                int(value)
                if "prediction" in key
                else float(value)
            )
            for key, value in result.items()
        }

        response = PredictionResponse(
            logistic_regression=_model_outputs("logistic_regression", result),
            random_forest=_model_outputs("random_forest", result),
            gbdt=_model_outputs("gbdt", result),
            mlp=_model_outputs("mlp", result),
            grouped_shap={k: v[0] for k, v in grouped_shap.items()},
        )
        return response

    except HTTPException:
        raise
    except Exception:
        logger.exception("Prediction request failed.")
        raise HTTPException(
            status_code=500,
            detail="Prediction could not be completed."
        )


@app.exception_handler(RequestValidationError)
async def safe_validation_error_handler(request, exc):
    # Do not echo the rejected input: it may contain NaN or other
    # values that cannot be serialized as strict JSON.
    safe_errors = []
    for error in exc.errors():
        safe_errors.append({
            "loc": [
                item if isinstance(item, (str, int)) else str(item)
                for item in error.get("loc", ())
            ],
            "msg": str(error.get("msg", "Invalid request")),
            "type": str(error.get("type", "validation_error")),
        })
    return JSONResponse(
        status_code=422,
        content={"detail": safe_errors},
    )
