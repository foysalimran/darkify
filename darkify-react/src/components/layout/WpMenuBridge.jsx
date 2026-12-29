import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  DEFAULT_SECTION,
  HELP_ROUTE,
  HELP_SLUG,
  SETTINGS_SLUG,
  pageSlugFromHref,
} from "@/routes";

/**
 * Bridges the WordPress admin sidebar with the React SPA (same job as chat-help's
 * `Layout.jsx`, adapted to Darkify's single-option/section-route model).
 *
 * Darkify registers three WP submenu entries under its top-level menu (see
 * src/Admin/Menu.php): the self-slug "Darkify" entry, "Get Help", and the
 * external "Upgrade To Pro!" link. The first two point at `?page=` values this
 * SPA already owns, so a plain `<a>` click on them would otherwise force a full
 * browser navigation/reload even though the destination is just a different
 * route in the SAME already-mounted app. This intercepts clicks on those two,
 * maps their `?page=` slug to a router path, and calls `navigate()` instead —
 * "Upgrade To Pro!" has no `?page=` param (it's an external URL) so
 * `pageSlugFromHref` returns null for it and the click is left alone.
 *
 * Also keeps the menu's active-item highlight in sync with the SPA's own route,
 * both on click and on browser Back/Forward (WordPress only paints the
 * `current`/`wp-has-current-submenu` classes once, at the initial page load, for
 * whichever slug the page happened to be requested with).
 */
const MENU_ID = "toplevel_page_darkify";

/** Map a WordPress `?page=` slug to its SPA route path (null if not ours). */
function slugToPath(slug) {
  if (slug === HELP_SLUG) return HELP_ROUTE;
  if (slug === SETTINGS_SLUG) return `/${DEFAULT_SECTION}`;
  return null;
}

/** True while the current route is the Help page. */
function isHelpRoute(pathname) {
  return pathname === HELP_ROUTE || pathname.startsWith(`${HELP_ROUTE}/`);
}

export default function WpMenuBridge() {
  const location = useLocation();
  const navigate = useNavigate();

  // Keep the latest navigate in a ref so the click listener can be registered
  // exactly once — re-registering it on every render could drop a click that
  // lands during the teardown/re-add window (the "needs two clicks" symptom).
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  useEffect(() => {
    const onClick = (e) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }
      const menu = document.getElementById(MENU_ID);
      if (!menu) return;

      const link = e.target.closest("a");
      if (!link || !menu.contains(link)) return;

      const slug = pageSlugFromHref(link.getAttribute("href") || "");
      const path = slug ? slugToPath(slug) : null;
      if (!path) return;

      e.preventDefault();
      navigateRef.current(path);
    };

    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  useEffect(() => {
    const menu = document.getElementById(MENU_ID);
    if (!menu) return;

    const help = isHelpRoute(location.pathname);
    const items = Array.from(menu.querySelectorAll(".wp-submenu > li"));
    items.forEach((li) => {
      const a = li.querySelector("a");
      const slug = a ? pageSlugFromHref(a.getAttribute("href") || "") : null;
      if (!slug) return;
      const active = slug === HELP_SLUG ? help : slug === SETTINGS_SLUG ? !help : false;
      li.classList.toggle("current", active);
    });

    // The plugin menu is always the active top-level menu while the SPA is open.
    menu.classList.add("current", "wp-has-current-submenu", "wp-menu-open");
    menu.classList.remove("wp-not-current-submenu");
  }, [location.pathname]);

  return null;
}
