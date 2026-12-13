import { useState } from "react";
import {
  TrendingUp,
  TrendingDown,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
  Info,
  BarChart3,
} from "lucide-react";

const formatPercent = (value) => `${(value * 100).toFixed(1)}%`;

const HUMAN_FEATURE_NAMES = {
  SUBCATEGORY: "Subcategory",
  GOAL_USD_LOG1P: "Funding goal",
  PLANNED_DURATION_DAYS: "Campaign duration",
  PROJECT_CURRENCY: "Currency",
  LAUNCH_YEAR: "Launch year",
  LAUNCH_MONTH: "Launch month",
};

const ShapContributionBar = ({ contribution, maxAbsValue }) => {
  const { feature, shap_value: shapValue, direction } = contribution;
  const widthPercent = maxAbsValue > 0 ? Math.abs(shapValue) / maxAbsValue * 100 : 0;
  const positive = direction === "positive";

  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="w-36 shrink-0 text-gray-700 dark:text-gray-300">
        {HUMAN_FEATURE_NAMES[feature] || feature}
      </span>
      <div className="relative h-3 flex-1 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
        <div
          className={`absolute inset-y-0 rounded-full ${
            positive ? "bg-green-500" : "bg-red-500"
          }`}
          style={{ width: `${widthPercent}%` }}
        />
      </div>
      <span
        className={`w-28 shrink-0 text-right font-mono text-xs ${
          positive ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"
        }`}
      >
        {shapValue >= 0 ? "+" : ""}
        {shapValue.toFixed(4)} {positive ? "↑" : "↓"}
      </span>
    </div>
  );
};

/**
 * Campaign Success Prediction & SHAP Explanation card.
 *
 * Displays the Random Forest calibrated success probability (threshold 0.34)
 * as the primary output, the grouped 6-driver SHAP contribution bars, and an
 * optional details toggle with the Logistic Regression output (threshold 0.35).
 *
 * @param {Object} result - the gateway response: { prediction: {...}, inputs: {...} }
 */
const SuccessPredictionCard = ({ result, className = "" }) => {
  const [showLogisticRegression, setShowLogisticRegression] = useState(false);

  if (!result?.prediction) return null;

  const { prediction, inputs } = result;
  const primary = {
    probability: prediction.probability,
    threshold: prediction.threshold,
    prediction: prediction.prediction,
  };
  const MODEL_LABELS = {
    gbdt: "GBDT (LightGBM)",
    random_forest: "Random Forest",
    logistic_regression: "Logistic Regression",
    mlp: "Shallow MLP",
  };
  const modelEntries = Object.entries(prediction.models || {
    random_forest: prediction.models?.random_forest,
  }).filter(([, m]) => m);
  const logistic = prediction.logisticRegression;
  const rfShap = prediction.groupedShap?.random_forest || [];
  const lrShap = prediction.groupedShap?.logistic_regression || [];
  const gbdtShap = prediction.groupedShap?.gbdt || [];

  const rfMaxAbs = Math.max(...rfShap.map((c) => Math.abs(c.shap_value)), 1e-9);
  const lrMaxAbs = Math.max(...lrShap.map((c) => Math.abs(c.shap_value)), 1e-9);
  const gbdtMaxAbs = Math.max(...gbdtShap.map((c) => Math.abs(c.shap_value)), 1e-9);

  return (
    <div
      className={`overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800 ${className}`}
    >
      {/* Header: primary model output */}
      <div className="border-b border-gray-200 p-5 dark:border-gray-700">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-semibold text-gray-900 dark:text-white">
              <BarChart3 className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              Campaign Success Prediction
            </h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {MODEL_LABELS[prediction.primaryModel] || prediction.primaryModel} (calibrated)
              {primary.threshold != null && ` · threshold ${primary.threshold}`}
            </p>
          </div>
          <div className="text-right">
            <div className="text-3xl font-bold text-gray-900 dark:text-white">
              {formatPercent(primary.probability)}
            </div>
            <div
              className={`mt-1 inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium ${
                primary.prediction === 1
                  ? "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300"
                  : "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300"
              }`}
            >
              {primary.prediction === 1 ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <XCircle className="h-3.5 w-3.5" />
              )}
              {primary.prediction === 1 ? "Predicted success" : "Predicted failure"}
            </div>
          </div>
        </div>
      </div>

      {/* Grouped SHAP drivers */}
      <div className="p-5">
        <h4 className="mb-3 text-sm font-semibold text-gray-900 dark:text-white">
          What drove this score
        </h4>
        {gbdtShap.length > 0 ? (
          <div className="space-y-2.5">
            <p className="text-xs font-medium uppercase tracking-wide text-gray-400 dark:text-gray-500">
              GBDT (primary model)
            </p>
            {gbdtShap.map((contribution) => (
              <ShapContributionBar
                key={`gbdt-${contribution.feature}`}
                contribution={contribution}
                maxAbsValue={gbdtMaxAbs}
              />
            ))}
          </div>
        ) : rfShap.length > 0 ? (
          <div className="space-y-2.5">
            {rfShap.map((contribution) => (
              <ShapContributionBar
                key={contribution.feature}
                contribution={contribution}
                maxAbsValue={rfMaxAbs}
              />
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            SHAP explanations are not available right now.
          </p>
        )}

        <p className="mt-3 flex items-start gap-1.5 text-xs text-gray-500 dark:text-gray-400">
          <TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-green-500" />
          <TrendingDown className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />
          <span>
            Positive values push the predicted score up; negative values push it
            down, relative to a zero reference point.
          </span>
        </p>
      </div>

      {/* Logistic Regression details toggle */}
      <div className="border-t border-gray-200 dark:border-gray-700">
        <button
          type="button"
          onClick={() => setShowLogisticRegression((open) => !open)}
          className="flex w-full items-center justify-between px-5 py-3 text-sm font-medium text-gray-600 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-gray-700/50"
        >
          <span>All model outputs (calibrated probabilities and thresholds)</span>
          {showLogisticRegression ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </button>
        {showLogisticRegression && (
          <div className="space-y-3 px-5 pb-5">
            {modelEntries.map(([key, model]) => (
              <div key={key} className="flex items-center justify-between">
                <span className="text-sm text-gray-500 dark:text-gray-400">
                  {MODEL_LABELS[key] || key}
                </span>
                <span className="font-semibold text-gray-900 dark:text-white">
                  {formatPercent(model.calibrated_probability)} · thr {model.threshold} ·{" "}
                  {model.prediction === 1 ? "success" : "failure"}
                </span>
              </div>
            ))}
            {lrShap.length > 0 && (
              <div className="space-y-2.5">
                <p className="text-xs font-medium uppercase tracking-wide text-gray-400 dark:text-gray-500">
                  Logistic Regression feature contributions
                </p>
                {lrShap.map((contribution) => (
                  <ShapContributionBar
                    key={`lr-${contribution.feature}`}
                    contribution={contribution}
                    maxAbsValue={lrMaxAbs}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Disclaimers */}
      <div className="space-y-2 bg-gray-50 p-5 dark:bg-gray-900/40">
        <p className="flex items-start gap-2 text-xs text-gray-500 dark:text-gray-400">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            Feature contributions (SHAP) explain the model's pre-calibration
            score. The calibrated probability is a monotonic transformation of
            that score and is not directly decomposed by SHAP.
          </span>
        </p>
        <p className="flex items-start gap-2 text-xs text-gray-500 dark:text-gray-400">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            Predictions reflect historical Kickstarter campaign patterns
            (2009–2023). They are statistical estimates only — they do not
            guarantee campaign success and do not constitute investment advice.
          </span>
        </p>
      </div>
    </div>
  );
};

export default SuccessPredictionCard;
