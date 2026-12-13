import { useState } from "react";
import { Sparkles } from "lucide-react";
import toast from "react-hot-toast";

import SuccessPredictionCard from "../components/prediction/SuccessPredictionCard";
import { predictionService } from "../services/predictionService";
import { handleApiError } from "../services/api";

const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "CHF", "DKK", "HKD", "JPY", "NOK", "SEK"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const INITIAL_FORM = {
  currency: "USD",
  goalUsd: 25000,
  launchYear: new Date().getFullYear(),
  launchMonth: new Date().getMonth() + 1,
  durationDays: 30,
  subcategory: "product design",
};

const PredictionPage = () => {
  const [form, setForm] = useState(INITIAL_FORM);
  const [ideaId, setIdeaId] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const handleChange = (field) => (event) => {
    const value = event.target.value;
    setForm((prev) => ({
      ...prev,
      [field]:
        field === "goalUsd" || field === "launchYear" || field === "durationDays"
          ? Number(value)
          : field === "launchMonth"
            ? Number(value)
            : value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setResult(null);

    try {
      const payload = ideaId.trim()
        ? { ideaId: ideaId.trim() }
        : { ...form };
      const response = await predictionService.evaluate(payload);
      setResult(response.data);
      toast.success("Prediction generated");
    } catch (error) {
      toast.error(handleApiError(error) || "Prediction failed");
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white";

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="mb-6">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900 dark:text-white">
          <Sparkles className="h-6 w-6 text-indigo-600 dark:text-indigo-400" />
          Campaign Success Prediction
        </h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Estimate a crowdfunding campaign's probability of success with an
          explainable AI model trained on historical Kickstarter data
          (2009–2023).
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Input form */}
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800"
        >
          <h2 className="mb-4 text-sm font-semibold text-gray-900 dark:text-white">
            Campaign inputs
          </h2>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-300">
                  Currency
                </label>
                <select
                  value={form.currency}
                  onChange={handleChange("currency")}
                  className={inputClass}
                >
                  {CURRENCIES.map((currency) => (
                    <option key={currency} value={currency}>
                      {currency}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-300">
                  Funding goal (USD)
                </label>
                <input
                  type="number"
                  min="1"
                  value={form.goalUsd}
                  onChange={handleChange("goalUsd")}
                  className={inputClass}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-300">
                  Launch year
                </label>
                <input
                  type="number"
                  min="2009"
                  max="2100"
                  value={form.launchYear}
                  onChange={handleChange("launchYear")}
                  className={inputClass}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-300">
                  Launch month
                </label>
                <select
                  value={form.launchMonth}
                  onChange={handleChange("launchMonth")}
                  className={inputClass}
                >
                  {MONTHS.map((month, index) => (
                    <option key={month} value={index + 1}>
                      {month}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-300">
                Planned duration (days)
              </label>
              <input
                type="number"
                min="1"
                max="3650"
                value={form.durationDays}
                onChange={handleChange("durationDays")}
                className={inputClass}
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-300">
                Subcategory
              </label>
              <input
                type="text"
                maxLength={100}
                value={form.subcategory}
                onChange={handleChange("subcategory")}
                placeholder="e.g. product design, documentary, tabletop games"
                className={inputClass}
                required
              />
            </div>

            <div className="border-t border-gray-200 pt-4 dark:border-gray-700">
              <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-300">
                Or evaluate an existing idea (ID overrides the form)
              </label>
              <input
                type="text"
                value={ideaId}
                onChange={(event) => setIdeaId(event.target.value)}
                placeholder="MongoDB idea ID (optional)"
                className={inputClass}
              />
              <p className="mt-1 text-xs text-gray-400 dark:text-gray-500">
                Idea evaluations use its funding goal and category, with
                launch date set to today and a 30-day planned duration.
              </p>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Evaluating…" : "Predict success probability"}
            </button>
          </div>
        </form>

        {/* Result card */}
        <div>
          {result ? (
            <SuccessPredictionCard result={result} />
          ) : (
            <div className="flex h-full min-h-64 items-center justify-center rounded-xl border border-dashed border-gray-300 p-8 text-center text-sm text-gray-400 dark:border-gray-600 dark:text-gray-500">
              Fill in the campaign inputs and run a prediction to see the
              calibrated probability and its explanation here.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PredictionPage;
