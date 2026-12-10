// player.ts - the simulation clock (SPEC.md, "Simulation clock").
//
// One store holds the scenario, the model's probability for every hour, and
// the current (fractional) hour. A requestAnimationFrame loop advances the
// hour; every panel reads from this store, so they all stay in sync.
import { create } from "zustand";
import { hourOf, loadScenario, trailingMean, type Scenario, type ScenarioEvent, type ScenarioId } from "./scenario";

export const SPEEDS = {
  day: 24, // 1 s = 1 day   (whole build-up in ~90 s)
  hour: 1, // 1 s = 1 hour  (the final days)
  tenmin: 1 / 6, // 1 s = 10 min (the last hours)
} as const;
export type Speed = keyof typeof SPEEDS;
export type Role = "officer" | "resident" | "coastal" | "aviation";
export const WARNING_HOURS = 12; // AI warning = trailing 12-hour mean >= threshold

interface PlayerState {
  scenario: Scenario | null;
  probs: Float32Array | null; // model output per hour (computed in the browser)
  smooth: Float32Array | null; // trailing 12-hour mean
  parityMaxDiff: number | null; // browser model vs Python, max |difference|
  hour: number;
  playing: boolean;
  speed: Speed;
  role: Role;
  windDeg: number; // direction the wind blows TOWARD (simulated, slider)
  card: ScenarioEvent | null; // key-event card shown while paused
  loading: boolean;
  error: string | null;
  load: (id: ScenarioId) => Promise<void>;
  setHour: (h: number) => void;
  setPlaying: (p: boolean) => void;
  setSpeed: (s: Speed) => void;
  setRole: (r: Role) => void;
  setWind: (deg: number) => void;
  closeCard: () => void;
  tick: (seconds: number) => void;
}

export const usePlayer = create<PlayerState>((set, get) => ({
  scenario: null,
  probs: null,
  smooth: null,
  parityMaxDiff: null,
  hour: 0,
  playing: false,
  speed: "day",
  role: "officer",
  windDeg: 75,
  card: null,
  loading: false,
  error: null,

  async load(id) {
    set({ loading: true, error: null, playing: false, card: null });
    try {
      const sc = await loadScenario(id);
      // Score every hour in one batch with the ONNX model, in the browser.
      // The model code (and its 15 MB runtime) loads only when first needed.
      const { predict } = await import("./model");
      const probs = await predict(sc.features);
      // Self-check: the browser model must match the Python model (ml/export_onnx.py).
      let maxDiff = 0;
      probs.forEach((p, i) => (maxDiff = Math.max(maxDiff, Math.abs(p - sc.expected_probability[i]))));
      if (maxDiff > 1e-3) console.warn(`Model parity: max difference ${maxDiff} vs Python`);
      set({
        scenario: sc,
        probs,
        smooth: trailingMean(probs, WARNING_HOURS),
        parityMaxDiff: maxDiff,
        hour: 0,
        loading: false,
        role: id === "krakatau-2018" ? "coastal" : id === "krakatau-2026" ? "aviation" : "resident",
      });
    } catch (e) {
      set({ loading: false, error: String(e) });
    }
  },

  setHour: (h) => {
    const sc = get().scenario;
    if (sc) set({ hour: Math.max(0, Math.min(sc.n_hours - 1, h)), card: null });
  },
  setPlaying: (p) => set({ playing: p, card: p ? null : get().card }),
  setSpeed: (s) => set({ speed: s }),
  setRole: (r) => set({ role: r }),
  setWind: (deg) => set({ windDeg: deg }),
  closeCard: () => set({ card: null, playing: true }),

  tick(seconds) {
    const { scenario: sc, hour, speed, playing } = get();
    if (!sc || !playing) return;
    const keyEvents = sc.events.filter((e) => e.pause).map((e) => ({ e, h: hourOf(sc, e.time) }));

    // Auto-slow: at "1 s = 1 day", slow to a quarter speed in the 36 hours
    // before a key event, so the audience sees it coming.
    let rate = SPEEDS[speed];
    const next = keyEvents.find((k) => k.h > hour);
    if (speed === "day" && next && next.h - hour < 36) rate /= 4;

    const newHour = Math.min(sc.n_hours - 1, hour + seconds * rate);
    // Crossed a key event? Stop on it and show its card.
    const crossed = keyEvents.find((k) => k.h > hour && k.h <= newHour);
    if (crossed) {
      set({ hour: crossed.h, playing: false, card: crossed.e });
    } else {
      set({ hour: newHour, playing: newHour < sc.n_hours - 1 });
    }
  },
}));

/** Drive the clock from the browser's animation frames (60 fps). Call once. */
export function startClock() {
  let last = performance.now();
  const loop = (now: number) => {
    // Cap one step at 0.5 s: smooth on slow or busy machines, but no big jump
    // after the tab was hidden. Key events are still caught (tick checks the
    // whole step for crossings).
    usePlayer.getState().tick(Math.min(0.5, (now - last) / 1000));
    last = now;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
