import { axiosInstance } from "./api";

/**
 * Campaign Success Prediction service.
 *
 * Calls the Express gateway (POST /api/predictions), which validates the
 * payload, computes GOAL_USD_LOG1P server-side, and forwards the 6
 * whitelisted inputs to the FastAPI inference microservice.
 */
export const predictionService = {
  /**
   * @param {Object} payload - either raw campaign inputs
   *   { currency, goalUsd, launchYear, launchMonth, durationDays, subcategory }
   *   or { ideaId } to evaluate an existing idea.
   */
  evaluate: (payload) => axiosInstance.post("/predictions", payload),

  /** Readiness probe for the ML microservice behind the gateway. */
  status: () => axiosInstance.get("/predictions/status"),
};
