// System - the IoT side (SPEC.md): architecture from sensors to warnings,
// and the sensor-health demo on a map of the Sunda Strait network.
import { useTranslation } from "react-i18next";
import Architecture from "../components/system/Architecture";
import SensorHealth from "../components/system/SensorHealth";

export default function System() {
  const { t } = useTranslation();
  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-5">
      <header>
        <h1 className="text-3xl font-semibold">{t("sys.title")}</h1>
        <p className="text-ink-2 mt-2 max-w-3xl">{t("sys.intro")}</p>
      </header>
      <section id="sys-architecture" className="panel p-5 scroll-mt-16">
        <h2 className="text-lg font-semibold">{t("sys.archTitle")}</h2>
        <p className="text-sm text-ink-2 mt-1">{t("sys.archHint")}</p>
        <div className="mt-4"><Architecture /></div>
      </section>
      <section className="panel p-5">
        <h2 className="text-lg font-semibold">{t("sys.healthTitle")}</h2>
        <p className="text-sm text-ink-2 mt-1 max-w-3xl">{t("sys.healthIntro")}</p>
        <div className="mt-4"><SensorHealth /></div>
        <p className="text-sm mt-4 font-medium">{t("sys.lesson")}</p>
      </section>
    </div>
  );
}
