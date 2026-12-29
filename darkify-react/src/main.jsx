import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { resolveInitialRoute } from "./routes";
import { initAdminDarkMode } from "./lib/adminDarkMode";

// Keep the React admin's theme in step with Admin Panel Dark Mode (the admin-bar
// switch). Started before render so `.dark` is settled ahead of the first paint,
// and it then follows the switch live — no reload needed to see the change.
initAdminDarkMode();

// Decide the starting route before the router mounts.
//
//  - Old Codestar deep links (`?page=darkify#tab=license`) are still in the wild:
//    in bookmarks, in the plugin row's "Activate license" link, in support docs.
//    HashRouter would read `#tab=license` as the path "tab=license", fall through
//    to the catch-all, and silently drop the user on Controls.
//  - The "Get Help" WP menu entry loads `?page=darkify-help` with no hash at all,
//    and must open the Help page rather than the default section.
//
// Rewriting the hash here turns both into the right route. `replace` keeps the
// pre-rewrite URL out of the history stack, so Back doesn't bounce through it.
const initialRoute = resolveInitialRoute();
if (initialRoute) {
  window.location.replace(
    `${window.location.pathname}${window.location.search}#${initialRoute}`,
  );
}

// In dev the Vite dev server serves this module on every wp-admin screen, so
// only mount where the plugin actually printed its root node.
const container = document.getElementById("darkify_react");

if (container) {
  createRoot(container).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
