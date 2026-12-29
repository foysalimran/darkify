/**
 * Bridge the plugin's Admin Panel Dark Mode into the React admin's own theme.
 *
 * Two separate systems describe "is the admin dark right now":
 *   - The legacy dark-mode engine (src/assets/js/client_main.js) toggles the
 *     class `darkify_dark_mode_enabled` on <html> and remembers the choice in
 *     `localStorage.darkify_admin_panel_last_state`. That's what the admin-bar
 *     switch flips.
 *   - The React admin has its own, purpose-built dark theme (see index.css),
 *     activated by the class `dark` on an ancestor. It styles both the React UI
 *     and the surrounding wp-admin chrome (`.dark #wpcontent`, …).
 *
 * Nothing connected the two, so the React admin stayed light no matter what the
 * legacy switch said, and only a full reload (which re-ran the server-rendered
 * markup) ever looked right. This module mirrors the legacy state onto `.dark`,
 * live — so toggling the switch re-themes the React admin instantly, and the
 * theme survives client-side route changes with no reload and no light flash.
 *
 * The initial `.dark` is set even earlier, in the PHP header script, so the very
 * first paint is already correct; this module keeps it in sync afterwards.
 */

const LEGACY_CLASS = "darkify_dark_mode_enabled";
const REACT_CLASS = "dark";
const LAST_STATE_KEY = "darkify_admin_panel_last_state";

/** Whether admin dark mode is currently active. */
function isAdminDark() {
  if (typeof document === "undefined") return false;
  // The live class wins (it reflects an in-page toggle immediately); the stored
  // last-state is the fallback before client_main.js has run on this load.
  if (document.documentElement.classList.contains(LEGACY_CLASS)) return true;
  try {
    return localStorage.getItem(LAST_STATE_KEY) === "1";
  } catch {
    return false;
  }
}

/** Apply/remove the React dark theme, only when it actually needs to change. */
function sync() {
  const html = document.documentElement;
  const shouldBeDark = isAdminDark();
  const isDark = html.classList.contains(REACT_CLASS);
  // The no-op guard matters: this runs from a MutationObserver that watches the
  // same element's class list, so blindly toggling would re-trigger the observer
  // in a loop. Bailing when nothing changes breaks that cycle.
  if (shouldBeDark === isDark) return;
  html.classList.toggle(REACT_CLASS, shouldBeDark);
}

/**
 * Start mirroring admin dark mode onto the React theme. Safe to call once at
 * startup; returns a teardown function (unused in the app, handy for tests).
 */
export function initAdminDarkMode() {
  if (typeof document === "undefined") return () => {};

  sync();

  // client_main.js flips `darkify_dark_mode_enabled` on <html> when the admin-bar
  // switch is clicked. Watching the class list re-themes the React admin the
  // instant that happens — no reload, no polling.
  const observer = new MutationObserver(sync);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });

  // A toggle made in another tab/window updates localStorage there; reflect it.
  const onStorage = (e) => {
    if (e.key === LAST_STATE_KEY) sync();
  };
  window.addEventListener("storage", onStorage);

  return () => {
    observer.disconnect();
    window.removeEventListener("storage", onStorage);
  };
}
