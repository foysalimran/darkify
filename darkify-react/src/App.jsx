import { memo } from "react";
import {
  HashRouter,
  Navigate,
  Route,
  Routes,
  useParams,
} from "react-router-dom";
import { Toaster } from "@/components/ui/toaster";
import ErrorBoundary from "@/components/ErrorBoundary";
import AppLayout from "@/components/layout/AppLayout";
import WpMenuBridge from "@/components/layout/WpMenuBridge";
import WpAdminBarBridge from "@/components/layout/WpAdminBarBridge";
import AdminMenuScrollFix from "@/components/layout/AdminMenuScrollFix";
import { SettingsProvider } from "@/lib/settingsStore";
import { componentForSection, DEFAULT_SECTION } from "./routes";

/**
 * Render the page for the `:section` route param.
 *
 * Every section is schema-driven and goes through SettingsPage; License and Help
 * are the two exceptions with dedicated pages (see PAGE_OVERRIDES in routes.js).
 * Keying the boundary on the section id means a crash in one section doesn't
 * wedge the whole SPA — navigating away remounts a clean subtree.
 */
function SectionRoute() {
  const { section } = useParams();
  const Page = componentForSection(section);
  return (
    <ErrorBoundary resetKey={section}>
      <Page />
    </ErrorBoundary>
  );
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<AppLayout />}>
        <Route
          index
          element={<Navigate to={`/${DEFAULT_SECTION}`} replace />}
        />
        <Route path=":section" element={<SectionRoute />} />
      </Route>
      {/* Unknown hash → the default section, so a stale or hand-edited URL never
          leaves the user staring at a blank admin page. */}
      <Route
        path="*"
        element={<Navigate to={`/${DEFAULT_SECTION}`} replace />}
      />
    </Routes>
  );
}

const MemoRoutes = memo(AppRoutes);

export default function App() {
  return (
    <HashRouter>
      {/* Renders nothing — keeps the WordPress admin menu in step with the
          router (click interception + active highlight). */}
      <WpMenuBridge />
      {/* Renders nothing — turns on internal scrolling for the pinned WP admin
          menu only when it genuinely overflows the viewport (see index.css). */}
      <AdminMenuScrollFix />
      <SettingsProvider>
        {/* Renders nothing — shows/hides the admin bar's Darkify icon the moment
            "Admin Panel Dark Mode" is toggled, instead of only after a reload.
            Must sit inside SettingsProvider: it reads the live values. */}
        <WpAdminBarBridge />
        <MemoRoutes />
        <Toaster />
      </SettingsProvider>
    </HashRouter>
  );
}
