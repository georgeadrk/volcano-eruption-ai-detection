// scenario.ts - the scenario timeline files built by ml/build_scenarios.py.
// Each file is an hourly timeline: hour 0 = `start`, one row of real INGV
// features per hour, plus real events (with sources) and simulated streams.

export const SCENARIO_IDS = ["krakatau-2026", "krakatau-2018", "merapi-2010"] as const;
export type ScenarioId = (typeof SCENARIO_IDS)[number];

export interface ScenarioEvent {
  time: string;
  type: string;
  title: string;
  real: boolean;
  time_known: boolean;
  source: string | null;
  level: number | null;
  radius_km: number | null;
  pause: boolean;
  note: string | null;
}

export interface Stream {
  values: (number | null)[];
  real: boolean | "partly";
  note?: string;
}

export interface Scenario {
  id: ScenarioId;
  title: string;
  hazard: string;
  volcano: { name: string; lat: number; lon: number };
  timezone: string;
  start: string;
  step_hours: number;
  n_hours: number;
  onset: string;
  threshold: number;
  time_mapping: { explanation: string; unique_recordings_used: number };
  feature_order: string[];
  features: number[][];
  segment_id: number[];
  expected_probability: number[];
  ai_warning: boolean[];
  official_level: number[];
  exclusion_radius_km: (number | null)[];
  events: ScenarioEvent[];
  streams: {
    sea_level_m?: Stream;
    sea_level_detail?: { start: string; step_minutes: number; values_m: number[]; siren_threshold_m: number };
    deformation_cm?: Stream;
    plume_height_m?: Stream;
  };
  summary: {
    warning_rule: string;
    first_sustained_warning: string | null;
    first_official_siaga_or_higher: string | null;
    hours_warning_before_onset: number | null;
    hours_ai_ahead_of_official_siaga: number | null;
    lead_time_caveat: string;
  };
  data_used: { real: string[]; simulated: string[] };
}

const cache = new Map<ScenarioId, Promise<Scenario>>();

export function loadScenario(id: ScenarioId): Promise<Scenario> {
  if (!cache.has(id)) {
    cache.set(id, fetch(`${import.meta.env.BASE_URL}scenarios/${id}.json`).then((r) => r.json()));
  }
  return cache.get(id)!;
}

/** Hours since the scenario start for an ISO time. */
export function hourOf(sc: Scenario, iso: string) {
  return (Date.parse(iso) - Date.parse(sc.start)) / 3_600_000;
}

/** Date + time of a (fractional) scenario hour, shown in WIB. */
export function formatHour(sc: Scenario, hour: number, lang: string, withTime = true) {
  const d = new Date(Date.parse(sc.start) + hour * 3_600_000);
  return d.toLocaleString(lang === "id" ? "id-ID" : "en-GB", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit", hour12: false } : {}),
  });
}

/** Linear interpolation of an hourly series at a fractional hour (for smooth 60 fps motion). */
export function lerpAt(values: ArrayLike<number | null>, hour: number): number | null {
  const i = Math.max(0, Math.min(values.length - 1, Math.floor(hour)));
  const j = Math.min(values.length - 1, i + 1);
  const a = values[i];
  const b = values[j];
  if (a == null) return null;
  if (b == null) return a;
  const t = hour - Math.floor(hour);
  return a + (b - a) * t;
}

/** Trailing moving average (same rule as the warning: mean of the last `window` hours). */
export function trailingMean(values: ArrayLike<number>, window: number) {
  const out = new Float32Array(values.length);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= window) sum -= values[i - window];
    out[i] = sum / Math.min(i + 1, window);
  }
  return out;
}
