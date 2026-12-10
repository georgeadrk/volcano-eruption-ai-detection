// SeismoDrum - a scrolling "drum" seismograph. The trace is SYNTHETIC (random
// noise); only its amplitude is real: it follows the current RSAM relative to
// its normal level. It makes the screen look alive between hourly rows.
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { usePlayer } from "../lib/player";
import { lerpAt } from "../lib/scenario";
import { loadModel } from "../lib/model";

export default function SeismoDrum() {
  const { t } = useTranslation();
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvas.current!;
    const ctx = c.getContext("2d")!;
    let normal = 1;
    loadModel().then(({ info }) => (normal = info.features.find((f) => f.name === "rsam_max")!.median));
    const trace: number[] = new Array(c.width).fill(0);
    let raf = 0, phase = 0, smooth = 0;
    const draw = () => {
      const { scenario: sc, hour, playing } = usePlayer.getState();
      if (sc && playing) {
        const col = sc.feature_order.indexOf("rsam_max");
        const rsam = lerpAt(sc.features.map((r) => r[col]), hour) ?? normal;
        const amp = Math.min(1, 0.12 * (rsam / normal)); // 1x normal -> small wiggle
        for (let k = 0; k < 3; k++) {
          phase += 0.9;
          smooth = 0.6 * smooth + 0.4 * (Math.random() * 2 - 1);
          trace.push(amp * (0.7 * smooth + 0.3 * Math.sin(phase)));
          trace.shift();
        }
      }
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.strokeStyle = "#303030";
      ctx.beginPath(); ctx.moveTo(0, c.height / 2); ctx.lineTo(c.width, c.height / 2); ctx.stroke();
      ctx.strokeStyle = "#d0d4da";
      ctx.lineWidth = 1;
      ctx.beginPath();
      trace.forEach((v, x) => (x ? ctx.lineTo(x, c.height / 2 - v * (c.height / 2 - 2)) : ctx.moveTo(x, c.height / 2)));
      ctx.stroke();
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div>
      <div className="label flex justify-between"><span>{t("sim.drum")}</span><span className="text-ink-3">{t("sim.drumNote")}</span></div>
      <canvas ref={canvas} width={600} height={70} className="w-full h-[70px] block" aria-hidden />
    </div>
  );
}
