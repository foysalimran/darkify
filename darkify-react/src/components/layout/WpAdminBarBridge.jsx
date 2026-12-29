import { useEffect } from "react";

import { useSettings } from "@/lib/settingsStore";
import { isTruthy } from "@/lib/dependency";

/**
 * Keeps the WordPress admin bar in step with the "Admin Panel Dark Mode" option.
 *
 * The admin bar is server-rendered, so without this the Darkify icon only
 * appeared/disappeared after a reload. On Darkify's own screens the node, the
 * stylesheet and the engine are always loaded (see Admin::is_darkify_spa_page()),
 * with the node starting hidden while the option is off — so reflecting a change
 * is just a class flip here, and the revealed icon is immediately functional
 * because `darkify_switch_trigger()` is already on the page.
 *
 * Renders nothing.
 */
const NODE_ID = "wp-admin-bar-darkify_admin_bar_switch_container";
const HIDDEN_CLASS = "darkify_admin_bar_hidden";
const DARK_CLASS = "darkify_dark_mode_enabled";
const ADMIN_STATE_KEY = "darkify_admin_panel_last_state";

export default function WpAdminBarBridge() {
  const { values, loading } = useSettings();
  const enabled = isTruthy(values?.enable_admin_panel_dark_mode);

  useEffect(() => {
    /*
     * Wait for the settings to actually arrive.
     *
     * `values` is an empty object until the REST fetch resolves, so on the first
     * render `enable_admin_panel_dark_mode` reads as undefined — i.e. "off".
     * Without this guard the `!enabled` branch below then ran on EVERY page
     * load, stripping the dark class the header script had just restored and
     * overwriting `darkify_admin_panel_last_state` with "0". The admin therefore
     * fell back to light on every refresh and the remembered choice was lost.
     * Until the real value is known, leave the server-rendered state alone.
     */
    if (loading) return;

    const node = document.getElementById(NODE_ID);
    if (!node) return;

    node.classList.toggle(HIDDEN_CLASS, !enabled);

    // Turning the option off must also leave the admin light again — otherwise
    // the screen stays dark with no visible switch to undo it, and the next load
    // would still read `darkify_admin_panel_last_state = "1"`. Clearing the
    // remembered state keeps the engine's own preload check in agreement.
    if (!enabled) {
      document.documentElement.classList.remove(DARK_CLASS);
      try {
        localStorage.setItem(ADMIN_STATE_KEY, "0");
      } catch {
        /* private mode / storage disabled — the class removal above still holds */
      }

      /*
       * Removing the class is not enough on its own: the engine painted this
       * screen by writing the palette's colours into the app's own design
       * tokens (SELF_THEMED_TOKENS in src/assets/js/admin_darkreader.js), and
       * those inline values stay on <html> until it re-runs. Left behind, they
       * gave the now-light screen dark cards and unreadable text until a reload.
       * Re-applying clears them, because the engine only writes tokens while
       * isDark() holds.
       */
      const engine = window.darkifyAdminEngine;
      if (engine && typeof engine.reapply === "function") {
        engine.reapply();
      }
    }
  }, [enabled, loading]);

  return null;
}
