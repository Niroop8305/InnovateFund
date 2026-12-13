import joblib
import numpy as np
import pandas as pd
import shap

INPUT_COLUMNS = [
    "PROJECT_CURRENCY",
    "GOAL_USD_LOG1P",
    "LAUNCH_YEAR",
    "LAUNCH_MONTH",
    "PLANNED_DURATION_DAYS",
    "SUBCATEGORY"
]

# Bundle v1.0.0 shipped two models; v2.0.0 adds GBDT and a shallow MLP
# trained under the identical frozen protocol. Response-field prefixes:
MODEL_PREFIXES = {
    "Logistic Regression": "logistic_regression",
    "Random Forest": "random_forest",
    "GBDT (LightGBM)": "gbdt",
    "Shallow MLP": "mlp",
}

# SHAP support: exact tree explainers for the ensembles, a linear
# explainer for logistic regression. The MLP has no closed-form explainer
# in this deployment (KernelExplainer is too slow per request), so its
# grouped contributions are reported as an empty list.
SHAP_TREE_MODELS = ("Random Forest", "GBDT (LightGBM)")
SHAP_LINEAR_MODEL = "Logistic Regression"

# Feature-name prefixes produced by the fitted ColumnTransformer.
_CURRENCY_PREFIX = "categorical__PROJECT_CURRENCY"
_SUBCATEGORY_PREFIX = "categorical__SUBCATEGORY"
_NUMERIC_PREFIX = "numeric__"


def load_bundle(path):
    """Load the trusted InnovateFund frozen inference bundle."""
    return joblib.load(path)


def _group_for_feature(feature_name):
    """Map one of the 188 transformed columns back to its raw input feature."""
    if feature_name.startswith(_CURRENCY_PREFIX):
        return "PROJECT_CURRENCY"
    if feature_name.startswith(_SUBCATEGORY_PREFIX):
        return "SUBCATEGORY"
    if feature_name.startswith(_NUMERIC_PREFIX):
        return feature_name[len(_NUMERIC_PREFIX):]
    return feature_name


def _dense_float(matrix):
    """ColumnTransformer output -> dense float ndarray for SHAP."""
    if hasattr(matrix, "toarray"):
        matrix = matrix.toarray()
    return np.asarray(matrix, dtype=float)


def prepare_transformed(bundle, campaigns):
    """Validate raw campaign rows and transform them into the 188-feature space."""
    if not isinstance(campaigns, pd.DataFrame):
        raise TypeError("campaigns must be a pandas DataFrame")

    missing = [c for c in INPUT_COLUMNS if c not in campaigns.columns]
    if missing:
        raise ValueError(f"Missing required columns: {missing}")
    if campaigns.empty:
        raise ValueError("Provide at least one campaign")

    X = campaigns[INPUT_COLUMNS].copy()
    if X.isna().any().any():
        raise ValueError("Missing input values are not supported")

    X["PROJECT_CURRENCY"] = X["PROJECT_CURRENCY"].astype(str)
    X["SUBCATEGORY"] = X["SUBCATEGORY"].astype(str)

    numeric_columns = [
        "GOAL_USD_LOG1P", "LAUNCH_YEAR", "LAUNCH_MONTH",
        "PLANNED_DURATION_DAYS"
    ]
    for col in numeric_columns:
        X[col] = pd.to_numeric(X[col], errors="raise")

    return X, _dense_float(bundle["preprocessor"].transform(X))


def predict_campaigns(bundle, campaigns):
    """
    Return raw probabilities, sigmoid-calibrated probabilities,
    frozen thresholds, and binary predictions for every model in the bundle.
    """
    X, transformed = prepare_transformed(bundle, campaigns)
    output = pd.DataFrame(index=campaigns.index)

    for model_name, model in bundle["models"].items():
        calibrator = bundle["sigmoid_calibrators"][model_name]

        model_probs = model.predict_proba(transformed)
        positive_index = list(model.classes_).index(1)
        raw_p = model_probs[:, positive_index]

        clipped = np.clip(raw_p, 1e-12, 1 - 1e-12)
        log_odds = np.log(clipped / (1 - clipped)).reshape(-1, 1)

        calibrated_matrix = calibrator.predict_proba(log_odds)
        calibrated_index = list(calibrator.classes_).index(1)
        calibrated_p = calibrated_matrix[:, calibrated_index]

        threshold = bundle["thresholds"][model_name]
        prediction = (calibrated_p >= threshold).astype(int)
        prefix = MODEL_PREFIXES.get(
            model_name, model_name.lower().replace(" ", "_"))

        output[f"{prefix}_raw_probability"] = raw_p
        output[f"{prefix}_calibrated_probability"] = calibrated_p
        output[f"{prefix}_threshold"] = threshold
        output[f"{prefix}_prediction"] = prediction

    return output


def build_explainers(bundle):
    """
    Build and cache SHAP explainers for the bundle's models.

    - Random Forest / GBDT: shap.TreeExplainer (exact tree contributions,
      probability space for sklearn trees, margin space for LightGBM).
    - Logistic Regression: LinearExplainer against a zero baseline
      (all one-hot categories absent, numeric features 0) — a
      deterministic, data-free reference point requiring no training data.
    - Shallow MLP: no per-request explainer (excluded for latency).
    """
    feature_names = list(bundle["preprocessor"].get_feature_names_out())
    zero_baseline = np.zeros((1, len(feature_names)), dtype=float)

    explainers = {}
    for model_name, model in bundle["models"].items():
        if model_name in SHAP_TREE_MODELS:
            explainers[model_name] = shap.TreeExplainer(model)
        elif model_name == SHAP_LINEAR_MODEL:
            explainers[model_name] = shap.LinearExplainer(
                model, shap.maskers.Independent(zero_baseline, max_samples=1))
        # Other models (e.g. Shallow MLP): intentionally no explainer.

    return {"explainers": explainers, "feature_names": feature_names}


def _shap_matrix(explainer, transformed):
    """Run an explainer and normalize output to a (n_rows, n_features) array."""
    values = explainer.shap_values(transformed)
    if isinstance(values, list):
        values = values[1]
    elif isinstance(values, np.ndarray) and values.ndim == 3:
        values = values[:, :, 1]
    return np.asarray(values, dtype=float)


def grouped_shap_contributions(shap_cache, model_name, transformed):
    """
    Aggregate a (n_rows, 188) SHAP matrix into per-row groups over the
    6 raw input features, sorted by absolute impact.
    """
    explainer = shap_cache["explainers"].get(model_name)
    if explainer is None:
        return [[] for _ in range(transformed.shape[0])]

    feature_names = shap_cache["feature_names"]
    values = _shap_matrix(explainer, transformed)

    group_index = [_group_for_feature(name) for name in feature_names]
    group_order = []
    for g in group_index:
        if g not in group_order:
            group_order.append(g)

    rows = []
    for row_values in values:
        totals = {g: 0.0 for g in group_order}
        for group, value in zip(group_index, row_values):
            totals[group] += float(value)
        contributions = [
            {
                "feature": g,
                "shap_value": round(totals[g], 6),
                "direction": "positive" if totals[g] >= 0 else "negative",
            }
            for g in group_order
        ]
        contributions.sort(key=lambda item: abs(item["shap_value"]), reverse=True)
        rows.append(contributions)
    return rows


def predict_campaigns_with_shap(bundle, shap_cache, campaigns):
    """
    predict_campaigns() plus grouped SHAP contributions per model.
    Returns (output DataFrame, grouped_shap dict) where grouped_shap keys
    are snake_case model identifiers mapping to per-row contribution lists.
    """
    X, transformed = prepare_transformed(bundle, campaigns)
    output = predict_campaigns(bundle, X)

    grouped = {}
    if shap_cache is not None:
        for model_name in bundle["models"]:
            key = MODEL_PREFIXES.get(
                model_name, model_name.lower().replace(" ", "_"))
            grouped[key] = grouped_shap_contributions(
                shap_cache, model_name, transformed)
    return output, grouped
