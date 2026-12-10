// metrics.ts - loads model/metrics.json, written by ml/train.py. Every number
// on the Model Lab page comes from this file (hold-out = 887 recordings the
// model never saw in training).
export interface Scores { roc_auc: number; pr_auc: number; brier: number }
export interface CvScores { roc_auc: { mean: number; std: number }; pr_auc: { mean: number; std: number }; brier: { mean: number; std: number } }
export interface SweepRow {
  threshold: number; tp: number; fp: number; fn: number; tn: number;
  recall: number; precision: number; false_alarm_rate: number; alert_share: number;
}
export interface Metrics {
  dataset: { n_segments: number; n_train: number; n_holdout: number; n_features: number };
  chance_level: { roc_auc: number; pr_auc: number };
  cross_validation: Record<ModelKey, CvScores>;
  holdout: Record<ModelKey, Scores>;
  threshold: { value: number; chosen_by: string };
  threshold_sweep: SweepRow[];
  reliability_curve: { bin: string; n: number; mean_predicted: number; observed_rate: number }[];
  probability_by_time_to_eruption: { bucket: number; mean_probability: number; share_alerted: number }[];
  feature_importance: { feature: string; description: string; gain_share: number; permutation_pr_auc_drop: number; permutation_std: number }[];
}
export type ModelKey = "random_forest" | "lightgbm" | "lightgbm_calibrated";

let loading: Promise<Metrics> | null = null;
export function loadMetrics() {
  loading ??= fetch(`${import.meta.env.BASE_URL}model/metrics.json`).then((r) => r.json());
  return loading;
}

/** Number in the reader's language (Indonesian uses a decimal comma). */
export function fmt(n: number, lang: string, digits = 2) {
  return n.toLocaleString(lang === "id" ? "id-ID" : "en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
export const pct = (n: number) => Math.round(n * 100);
