// Tour - plays the guided tour from src/lib/tour.ts: sets up each step
// (simulator state, then page, then scroll), shows the caption card with a
// progress bar, and advances on a timer. Keys: Space pause, arrows back/next,
// Esc exit.
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, X } from "lucide-react";
import { prepareSim, STEPS, useTour } from "../lib/tour";

export default function Tour() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { active, step, elapsed, paused, stop, go, setPaused, start, tick } = useTour();
  const current = STEPS[step];
  const finished = active && step === STEPS.length - 1 && elapsed >= current.seconds;

  // Run each step: simulator state first (so the page opens already set up),
  // then the page, then scroll.
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    (async () => {
      if (current.sim) await prepareSim(current.sim, () => cancelled);
      if (cancelled) return;
      navigate(current.route);
      setTimeout(() => {
        const el = current.scrollTo && document.getElementById(current.scrollTo);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
        else window.scrollTo({ top: 0, behavior: "smooth" });
      }, 300);
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, step]);

  // The step timer.
  useEffect(() => {
    if (!active) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      tick((now - last) / 1000);
      last = now;
    }, 100);
    return () => window.clearInterval(id);
  }, [active, tick]);

  // Presenter keys.
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === " ") { e.preventDefault(); setPaused(!useTour.getState().paused); }
      else if (e.key === "ArrowRight") go(useTour.getState().step + 1);
      else if (e.key === "ArrowLeft") go(useTour.getState().step - 1);
      else if (e.key === "Escape") stop();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, go, setPaused, stop]);

  if (!active) return null;
  const progress = Math.min(1, elapsed / current.seconds);

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[min(640px,calc(100%-2rem))] panel shadow-2xl border-ai overflow-hidden"
      role="dialog" aria-label={t("tour.start")}>
      <div className="h-1 bg-panel-2"><div className="h-full bg-ai" style={{ width: `${progress * 100}%` }} /></div>
      <div className="p-4">
        <div className="flex items-center justify-between text-xs text-ink-3 mb-1.5">
          <span>{finished ? t("tour.finished") : t("tour.step", { n: step + 1, total: STEPS.length })}</span>
          <button onClick={stop} className="p-1 -m-1 hover:text-ink" aria-label={t("tour.exit")}><X size={16} aria-hidden /></button>
        </div>
        <p className="text-base leading-relaxed" aria-live="polite">{t(`tour.steps.${current.key}`)}</p>
        <div className="flex items-center gap-2 mt-3">
          <button onClick={() => go(step - 1)} disabled={step === 0}
            className="flex items-center gap-1 px-2 py-1 rounded-md border border-line text-sm disabled:opacity-40">
            <ChevronLeft size={16} aria-hidden />{t("tour.prev")}
          </button>
          {finished ? (
            <button onClick={start} className="flex items-center gap-1 px-3 py-1 rounded-md bg-ai text-white text-sm font-medium">
              <RotateCcw size={16} aria-hidden />{t("tour.restart")}
            </button>
          ) : (
            <button onClick={() => setPaused(!paused)} className="flex items-center gap-1 px-3 py-1 rounded-md bg-ai text-white text-sm font-medium">
              {paused ? <Play size={16} aria-hidden /> : <Pause size={16} aria-hidden />}{paused ? t("tour.resume") : t("tour.pause")}
            </button>
          )}
          <button onClick={() => go(step + 1)} disabled={step === STEPS.length - 1}
            className="flex items-center gap-1 px-2 py-1 rounded-md border border-line text-sm disabled:opacity-40">
            {t("tour.next")}<ChevronRight size={16} aria-hidden />
          </button>
          <span className="ml-auto text-[11px] text-ink-3 hidden sm:inline">{t("tour.keys")}</span>
        </div>
      </div>
    </div>
  );
}
