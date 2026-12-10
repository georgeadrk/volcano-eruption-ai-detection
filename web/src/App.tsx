// App.tsx - page layout and routes. A hash router (#/simulator) means a page
// refresh on GitHub Pages never 404s.
import { HashRouter, NavLink, Route, Routes } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Mountain, Presentation } from "lucide-react";
import Tour from "./components/Tour";
import { useTour } from "./lib/tour";
import { lazy, Suspense } from "react";
import Home from "./pages/Home";
// The other pages load when first opened, so Home appears quickly.
const Simulator = lazy(() => import("./pages/Simulator"));
const ModelLab = lazy(() => import("./pages/ModelLab"));
const System = lazy(() => import("./pages/System"));
const About = lazy(() => import("./pages/About"));

function Nav() {
  const { t, i18n } = useTranslation();
  const link = ({ isActive }: { isActive: boolean }) =>
    `px-3 py-1.5 rounded-md text-sm whitespace-nowrap ${isActive ? "bg-panel-2 text-ink" : "text-ink-2 hover:text-ink"}`;
  // On phones the page links move to a second, scrollable row.
  return (
    <header className="flex flex-wrap items-center gap-x-2 gap-y-1 px-4 py-2 md:py-0 md:h-12 border-b border-line bg-panel">
      <NavLink to="/" className="flex items-center gap-2 font-semibold md:mr-4">
        <Mountain size={18} className="text-ai" aria-hidden /> GunungAI
      </NavLink>
      <nav className="order-last md:order-none w-full md:w-auto flex gap-1 overflow-x-auto -mx-1 px-1">
        <NavLink to="/simulator" className={link}>{t("nav.simulator")}</NavLink>
        <NavLink to="/model" className={link}>{t("nav.modelLab")}</NavLink>
        <NavLink to="/system" className={link}>{t("nav.system")}</NavLink>
        <NavLink to="/about" className={link}>{t("nav.about")}</NavLink>
      </nav>
      <button onClick={() => useTour.getState().start()}
        aria-label={t("tour.start")}
        className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm border border-line hover:border-ai">
        <Presentation size={15} aria-hidden /> <span className="hidden sm:inline">{t("tour.start")}</span>
      </button>
      <div className="flex gap-1 text-sm" role="group" aria-label="Language">
        {(["id", "en"] as const).map((l) => (
          <button key={l} onClick={() => i18n.changeLanguage(l)}
            className={`px-2 py-1 rounded-md ${i18n.language === l ? "bg-panel-2 text-ink" : "text-ink-2"}`}>
            {l.toUpperCase()}
          </button>
        ))}
      </div>
    </header>
  );
}

export default function App() {
  return (
    <HashRouter>
      <div className="flex flex-col min-h-full">
        <Nav />
        <Tour />
        <main className="flex-1">
          <Suspense fallback={<div className="p-8 text-ink-2">…</div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/simulator" element={<Simulator />} />
            <Route path="/model" element={<ModelLab />} />
            <Route path="/system" element={<System />} />
            <Route path="/about" element={<About />} />
          </Routes>
          </Suspense>
        </main>
      </div>
    </HashRouter>
  );
}
