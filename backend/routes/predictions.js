import express from "express";
import Joi from "joi";
import Idea from "../models/Idea.js";
import { predictCampaign, isMlServiceReady } from "../services/mlService.js";

const router = express.Router();

/**
 * Campaign Success Prediction gateway.
 *
 * Accepts either raw campaign inputs or an existing ideaId, validates and
 * whitelists the payload (post-outcome leakage fields are structurally
 * impossible here because Joi forbids unknown keys), computes
 * GOAL_USD_LOG1P = Math.log1p(goalUsd) in Node, and forwards ONLY the 6
 * model input keys to the FastAPI microservice.
 */

// Post-outcome fields from the ICPSR Kickstarter dataset that must never
// reach the model. Explicitly rejected for defense in depth on top of
// unknown("forbid").
const LEAKAGE_FIELDS = [
  "PLEDGED_IN_USD",
  "PLEDGED_IN_ORIGINAL_CURRENCY",
  "BACKERS_COUNT",
  "STATE",
  "CASEID",
  "PID",
  "UID",
  "NAME",
  "URL_NAME",
  "PROJECT_PAGE_LOCATION_NAME",
  // camelCase equivalents a client might try
  "pledgedInUsd",
  "pledged",
  "backersCount",
  "currentFunding",
];

const evaluateSchema = Joi.object({
  currency: Joi.string().trim().min(1).max(20).required(),
  goalUsd: Joi.number().min(1).max(1000000000).required(),
  launchYear: Joi.number().integer().min(2009).max(2100).required(),
  launchMonth: Joi.number().integer().min(1).max(12).required(),
  durationDays: Joi.number().integer().min(1).max(3650).required(),
  subcategory: Joi.string().trim().min(1).max(100).required(),
  ideaId: Joi.string().hex().length(24).optional(),
}).unknown(true);

const evaluateIdeaSchema = Joi.object({
  ideaId: Joi.string().hex().length(24).required(),
}).unknown(true);

const rejectLeakageFields = (req, res, next) => {
  const present = LEAKAGE_FIELDS.filter((field) => field in req.body);
  if (present.length > 0) {
    return res.status(400).json({
      message: "Request contains post-outcome fields that are not model inputs.",
      rejectedFields: present,
    });
  }
  next();
};

// Map an Idea document onto the 6 raw model inputs. The Idea schema has no
// currency / launch-date / duration fields, so documented defaults are used:
// currency USD, launch = current date, planned duration 30 days.
const mapIdeaToCampaign = (idea) => ({
  currency: "USD",
  goalUsd: idea.fundingGoal,
  launchYear: new Date().getFullYear(),
  launchMonth: new Date().getMonth() + 1,
  durationDays: 30,
  subcategory: idea.category,
});

const buildMlPayload = (campaign) => ({
  PROJECT_CURRENCY: campaign.currency,
  GOAL_USD_LOG1P: Math.log1p(campaign.goalUsd),
  LAUNCH_YEAR: campaign.launchYear,
  LAUNCH_MONTH: campaign.launchMonth,
  PLANNED_DURATION_DAYS: campaign.durationDays,
  SUBCATEGORY: campaign.subcategory,
});

/**
 * POST /api/predictions
 * Body: raw campaign inputs (currency, goalUsd, launchYear, launchMonth,
 * durationDays, subcategory) OR { ideaId }.
 */
router.post("/", rejectLeakageFields, async (req, res, next) => {
  try {
    let campaign;
    if (req.body.ideaId) {
      const idea = await Idea.findById(req.body.ideaId).select(
        "fundingGoal category"
      );
      if (!idea) {
        return res.status(404).json({ message: "Idea not found" });
      }
      campaign = mapIdeaToCampaign(idea);
    } else {
      const { error } = evaluateSchema.validate(req.body, {
        abortEarly: false,
        presence: "required",
      });
      if (error) {
        return res.status(400).json({
          message: "Validation error",
          errors: error.details.map((d) => ({
            field: d.path[0],
            message: d.message,
          })),
        });
      }
      const { currency, goalUsd, launchYear, launchMonth, durationDays, subcategory } =
        req.body;
      campaign = { currency, goalUsd, launchYear, launchMonth, durationDays, subcategory };
    }

    const mlPayload = buildMlPayload(campaign);
    const result = await predictCampaign(mlPayload);

    // Bundle v2 response shape: nested per-model outputs.
    const models = {
      logistic_regression: result.logistic_regression,
      random_forest: result.random_forest,
      ...(result.gbdt ? { gbdt: result.gbdt } : {}),
      ...(result.mlp ? { mlp: result.mlp } : {}),
    };
    const primary = result.gbdt || result.random_forest;

    return res.json({
      success: true,
      prediction: {
        primaryModel: result.gbdt ? "gbdt" : "random_forest",
        probability: primary.calibrated_probability,
        threshold: primary.threshold,
        prediction: primary.prediction,
        models,
        logisticRegression: models.logistic_regression,
        groupedShap: result.grouped_shap,
      },
      inputs: {
        currency: campaign.currency,
        goalUsd: campaign.goalUsd,
        launchYear: campaign.launchYear,
        launchMonth: campaign.launchMonth,
        durationDays: campaign.durationDays,
        subcategory: campaign.subcategory,
      },
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({
        message: error.message,
        code: error.code,
        ...(error.detail ? { detail: error.detail } : {}),
      });
    }
    next(error);
  }
});

/**
 * GET /api/predictions/status
 * Lightweight readiness probe for the ML microservice (for dashboards).
 */
router.get("/status", async (req, res) => {
  const ready = await isMlServiceReady();
  return res.json({ mlServiceReady: ready });
});

export default router;
