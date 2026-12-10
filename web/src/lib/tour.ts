// tour.ts - the 90-second guided tour (SPEC.md: "so the demo can't go wrong
// live"). The script is data: each step says which page to show, how to set
// up the simulator, what to scroll to, its caption and how long it lasts.
// src/components/Tour.tsx plays it.
import { create } from "zustand";
import { usePlayer, type Role, type Speed } from "./player";
import { hourOf, type ScenarioId } from "./scenario";

export interface TourStep {
  key: string; // caption: tour.steps.<key>
  route: string;
  seconds: number;
  scrollTo?: string; // element id; default = top of the page
  sim?: { scenario: ScenarioId; hour: number | ((onset: number) => number); role: Role; speed?: Speed; play?: boolean; wind?: number };
}

// Hours are counted from each scenario's start; the comment beside each step
// says which real moment it is.
export const STEPS: TourStep[] = [
  { key: "home", route: "/", seconds: 7 },
  { key: "june", route: "/simulator?scenario=krakatau-2026", seconds: 9, sim: { scenario: "krakatau-2026", hour: 0, role: "officer" } },
  // 3 Jul 2026 00:00 = hour 552
  { key: "siaga", route: "/simulator?scenario=krakatau-2026", seconds: 9, sim: { scenario: "krakatau-2026", hour: 552, role: "officer" } },
  // first sustained AI warning, 19 Aug 07:00 = hour 1687 (+12 h so the gauge sits clearly above the line)
  { key: "warning", route: "/simulator?scenario=krakatau-2026", seconds: 9, sim: { scenario: "krakatau-2026", hour: 1699, role: "officer" } },
  // play into the eruption at "1 s = 1 hour"; playback stops on the onset card
  { key: "eruption", route: "/simulator?scenario=krakatau-2026", seconds: 7,
    sim: { scenario: "krakatau-2026", hour: (onset) => onset - 3, role: "aviation", speed: "hour", play: true } },
  { key: "ash", route: "/simulator?scenario=krakatau-2026", seconds: 9,
    sim: { scenario: "krakatau-2026", hour: (onset) => onset + 14, role: "aviation", wind: 75 } },
  // collapse 21:03 = hour 357.05; siren 21:09 = 357.15
  { key: "collapse", route: "/simulator?scenario=krakatau-2018", seconds: 10, sim: { scenario: "krakatau-2018", hour: 357.2, role: "coastal" } },
  // 5 Nov 2010 06:00 = hour 1566: Awas, 20 km zone
  { key: "merapi", route: "/simulator?scenario=merapi-2010", seconds: 10, sim: { scenario: "merapi-2010", hour: 1566, role: "resident" } },
  { key: "lab", route: "/model", seconds: 10, scrollTo: "lab-threshold" },
  { key: "system", route: "/system", seconds: 8, scrollTo: "sys-architecture" },
  { key: "end", route: "/", seconds: 5 },
];
export const TOTAL_SECONDS = STEPS.reduce((s, x) => s + x.seconds, 0);

/** Put the simulator in the state a step needs (scenario first, then the rest). */
export async function prepareSim(sim: NonNullable<TourStep["sim"]>, cancelled: () => boolean = () => false) {
  const p = usePlayer.getState();
  if (p.scenario?.id !== sim.scenario) await p.load(sim.scenario);
  // The presenter may have clicked Next while the scenario was loading.
  if (cancelled() || usePlayer.getState().scenario?.id !== sim.scenario) return;
  const sc = usePlayer.getState().scenario!;
  const hour = typeof sim.hour === "function" ? sim.hour(hourOf(sc, sc.onset)) : sim.hour;
  usePlayer.getState().setHour(hour);
  usePlayer.setState({ role: sim.role, speed: sim.speed ?? "day", playing: !!sim.play, card: null, ...(sim.wind != null ? { windDeg: sim.wind } : {}) });
}

interface TourState {
  active: boolean;
  step: number;
  elapsed: number; // seconds into the current step
  paused: boolean;
  start: () => void;
  stop: () => void;
  go: (step: number) => void;
  setPaused: (p: boolean) => void;
  tick: (dt: number) => void;
}

export const useTour = create<TourState>((set, get) => ({
  active: false,
  step: 0,
  elapsed: 0,
  paused: false,
  start: () => set({ active: true, step: 0, elapsed: 0, paused: false }),
  stop: () => { set({ active: false }); usePlayer.setState({ playing: false }); },
  go: (step) => set({ step: Math.max(0, Math.min(STEPS.length - 1, step)), elapsed: 0 }),
  setPaused: (p) => set({ paused: p }),
  tick(dt) {
    const { active, paused, step, elapsed } = get();
    if (!active || paused) return;
    const next = elapsed + dt;
    if (next < STEPS[step].seconds) return set({ elapsed: next });
    if (step < STEPS.length - 1) set({ step: step + 1, elapsed: 0 });
    else set({ elapsed: STEPS[step].seconds, paused: true }); // finished: stay on the last card
  },
}));
