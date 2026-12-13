import axios from "axios";

/**
 * Client for the InnovateFund FastAPI inference microservice.
 *
 * The Python ML service owns ALL preprocessing + model logic; this module
 * only forwards the 6 whitelisted raw campaign inputs over HTTP and maps
 * transport failures to clean gateway errors. Never duplicate Python
 * preprocessing or model logic in Node.
 */

const ML_API_URL = process.env.ML_API_URL || "http://127.0.0.1:8000";
const ML_TIMEOUT_MS = parseInt(process.env.ML_TIMEOUT_MS || "10000", 10);

const mlClient = axios.create({
  baseURL: ML_API_URL,
  timeout: ML_TIMEOUT_MS,
});

/**
 * Check ML service readiness. Returns true when the FastAPI service has
 * its frozen bundle loaded, false otherwise (never throws).
 */
export async function isMlServiceReady() {
  try {
    const response = await mlClient.get("/ready", { timeout: 3000 });
    return response.status === 200;
  } catch {
    return false;
  }
}

/**
 * Forward a validated campaign payload to POST /predict on FastAPI.
 *
 * @param {Object} campaignPayload - exactly the 6 keys FastAPI expects:
 *   PROJECT_CURRENCY, GOAL_USD_LOG1P, LAUNCH_YEAR, LAUNCH_MONTH,
 *   PLANNED_DURATION_DAYS, SUBCATEGORY
 * @returns {Promise<Object>} FastAPI PredictionResponse body
 * @throws {Error} with .status (502|503) and .code for gateway error mapping
 */
export async function predictCampaign(campaignPayload) {
  try {
    const response = await mlClient.post("/predict", campaignPayload);
    return response.data;
  } catch (error) {
    if (error.response) {
      // FastAPI answered with an error status.
      const { status, data } = error.response;
      if (status === 503) {
        const err = new Error("ML prediction service is not ready.");
        err.status = 503;
        err.code = "ML_SERVICE_NOT_READY";
        throw err;
      }
      if (status === 422) {
        const err = new Error("ML service rejected the campaign payload.");
        err.status = 422;
        err.code = "ML_VALIDATION_ERROR";
        err.detail = data?.detail;
        throw err;
      }
      const err = new Error("ML prediction service error.");
      err.status = 502;
      err.code = "ML_SERVICE_ERROR";
      throw err;
    }
    // Network / timeout failure: FastAPI unreachable.
    const err = new Error("ML prediction service is unavailable.");
    err.status = 502;
    err.code = "ML_SERVICE_UNAVAILABLE";
    throw err;
  }
}
