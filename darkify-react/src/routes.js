import SettingsPage from "./pages/SettingsPage";
import Help from "./pages/Help";

/**
 * Route table for the Darkify admin SPA.
 *
 * Darkify stores every setting under a single WordPress option (`darkify`) and
 * lives on a single WP menu page (`?page=darkify`), so — unlike a multi-option
 * plugin — routes here map to *sections of the schema*, not to separate option
 * keys. The section ids below are the ones the REST layer derives from the
 * section titles registered in src/Admin/Views/*.php (`sanitize_title($title)`),
 * so they stay in lockstep with the PHP config without being declared twice:
 *
 *   CONTROLS → controls   SWITCHES → switches   COLORS → colors
 *   Media    → media      ADVANCED → advanced   LICENSE → license   HELP → help
 *
 * Sections whose content is a `section_tab` (all but License/Help) expose their
 * inner tabs as nested sidebar children, selected via `?tab=<tabId>`.
 *
 * Sections render through the one schema-driven SettingsPage — including
 * License, whose section holds a single `license` field that the renderer turns
 * into the activation card (SettingsPage hides Save/Reset for it, since the card
 * owns its own actions).
 *
 * Help is the sole exception. It used to be a bespoke `ta_help` field that
 * existed only to print a slab of markup; it is now a real page, so it is routed
 * to its own component instead of round-tripping through the field renderer.
 */

/** Section ids that render a dedicated page instead of the schema renderer. */
export const PAGE_OVERRIDES = {
  help: Help,
};

/** The section shown when no section is in the URL. */
export const DEFAULT_SECTION = "controls";

/**
 * The Help route. Help is not a schema section (it has no entry in
 * SchemaRegistry — see PAGE_OVERRIDES above); it is reachable both from the WP
 * "Get Help" submenu (see SETTINGS_SLUG/HELP_SLUG below) and from the admin
 * header nav, which appends it by hand. Exported here rather than hard-coded
 * in either place so the path is declared exactly once.
 */
export const HELP_ROUTE = "/help";

/** Resolve the component for a section id. */
export function componentForSection(sectionId) {
  return PAGE_OVERRIDES[sectionId] || SettingsPage;
}

/**
 * Translate a legacy Codestar deep link into a router path.
 *
 * The old options framework linked its sections as `#tab=<slug>` on the same
 * admin page (e.g. the plugin row's "Activate license" link pointed at
 * `admin.php?page=darkify#tab=license`). Those slugs are `sanitize_title()` of
 * the section title — exactly the ids the new routes use — so an old bookmark
 * maps 1:1 onto the new hash route. Returns null when the hash isn't legacy.
 *
 * @param {string} hash e.g. "#tab=license"
 * @returns {string|null} e.g. "/license"
 */
export function legacyHashToPath(hash) {
  const match = /^#tab=([A-Za-z0-9_-]+)$/.exec(hash || "");
  return match ? `/${match[1]}` : null;
}

/* ── WordPress menu slugs ──────────────────────────────────────────────────
 * Darkify registers three WP submenu entries — the self-slug "Darkify" entry,
 * "Get Help", and the external "Upgrade To Pro!" link (see src/Admin/Menu.php)
 * — the first two rendering this same SPA. Which route the app opens on is
 * derived from the slug the page was loaded with, so "Get Help" in the WP
 * sidebar goes straight to the dedicated Help page rather than to the settings
 * screen. WpMenuBridge.jsx uses these same slugs to intercept clicks on those
 * two WP menu links mid-session, so navigating between them never reloads.
 * ─────────────────────────────────────────────────────────────────────────── */

export const SETTINGS_SLUG = "darkify";
export const HELP_SLUG = "darkify-help";

/** Extract the `?page=` slug from a WordPress admin href (null if absent). */
export function pageSlugFromHref(href) {
  try {
    return new URL(href, window.location.origin).searchParams.get("page");
  } catch {
    return null;
  }
}

/**
 * The route to open on first mount.
 *
 * An explicit hash always wins — it is either a real route the user deep-linked
 * or bookmarked, or a legacy `#tab=` link being upgraded. Only when there is no
 * hash at all does the `?page=` slug decide, which is what makes the "Get Help"
 * menu entry land on Help.
 *
 * @returns {string|null} A route path to redirect to, or null to leave the URL as-is.
 */
export function resolveInitialRoute() {
  const legacy = legacyHashToPath(window.location.hash);
  if (legacy) return legacy;

  // Any other hash is already a router path — leave the router to handle it.
  if (window.location.hash && window.location.hash !== "#") return null;

  const page = new URLSearchParams(window.location.search).get("page");
  return page === HELP_SLUG ? "/help" : null;
}
