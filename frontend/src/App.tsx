import { lazy, Suspense, useEffect } from "react";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import { AppShell } from "./components/shell/AppShell";
import { LoadingSkeleton } from "./components/ui/States";
import { I18nProvider, useT } from "./lib/i18n";
import { usePrefs } from "./lib/prefs";
import { SelectionProvider } from "./lib/selection";
import Overview from "./pages/Overview";

const Farms = lazy(() => import("./pages/Farms"));
const Fields = lazy(() => import("./pages/Fields"));
const FieldDetail = lazy(() => import("./pages/FieldDetail"));
const Planner = lazy(() => import("./pages/Planner"));
const Weather = lazy(() => import("./pages/Weather"));
const Sensors = lazy(() => import("./pages/Sensors"));
const Analytics = lazy(() => import("./pages/Analytics"));
const Ai = lazy(() => import("./pages/Ai"));
const Logs = lazy(() => import("./pages/Logs"));
const DeveloperApi = lazy(() => import("./pages/DeveloperApi"));
const Docs = lazy(() => import("./pages/Docs"));
const Settings = lazy(() => import("./pages/Settings"));

const TITLES: Record<string, string> = {
  "/": "nav.overview",
  "/farms": "nav.farms",
  "/fields": "nav.fields",
  "/planner": "nav.planner",
  "/weather": "nav.weather",
  "/sensors": "nav.sensors",
  "/analytics": "nav.analytics",
  "/ai": "nav.ai",
  "/logs": "nav.logs",
  "/developer": "nav.api",
  "/docs": "nav.docs",
  "/settings": "nav.settings",
};

function TitleSync() {
  const { t } = useT();
  const { pathname } = useLocation();
  useEffect(() => {
    const key = TITLES[pathname] ?? (pathname.startsWith("/fields/") ? "nav.fields" : null);
    document.title = key ? `${t(key)} · SuAI` : "SuAI";
    window.scrollTo(0, 0);
  }, [pathname, t]);
  return null;
}

function NotFound() {
  const { t } = useT();
  return (
    <div className="py-16">
      <p className="num text-metric text-text-3">404</p>
      <p className="mt-2 text-text-2">{t("common.notFound")}</p>
      <Link to="/" className="mt-4 inline-block text-sm text-data-water hover:underline">
        {t("common.backHome")}
      </Link>
    </div>
  );
}

export default function App() {
  const { prefs } = usePrefs();
  return (
    <I18nProvider lang={prefs.lang}>
      <SelectionProvider>
        <TitleSync />
        <AppShell>
          <Suspense fallback={<LoadingSkeleton rows={4} height={300} />}>
            <Routes>
              <Route path="/" element={<Overview />} />
              <Route path="/farms" element={<Farms />} />
              <Route path="/fields" element={<Fields />} />
              <Route path="/fields/:id" element={<FieldDetail />} />
              <Route path="/planner" element={<Planner />} />
              <Route path="/weather" element={<Weather />} />
              <Route path="/sensors" element={<Sensors />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/ai" element={<Ai />} />
              <Route path="/logs" element={<Logs />} />
              <Route path="/developer" element={<DeveloperApi />} />
              <Route path="/docs" element={<Docs />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </AppShell>
      </SelectionProvider>
    </I18nProvider>
  );
}
