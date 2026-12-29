import { useEffect } from "react";
import { useSettings } from "@/lib/settingsStore";

/**
 * Show the Admin Panel / Block Editor palette choices while they are being made.
 *
 * Both fields feed the Dark Reader admin engine
 * (src/assets/js/admin_darkreader.js), which normally reads the *saved* option.
 * That meant picking a palette did nothing visible until Save plus a reload —
 * on a colour control, the one setting where seeing the result is the point.
 *
 * This pushes the in-progress form values at the engine, which ranks them above
 * both the saved default and the per-user choice for as long as they are held.
 * Nothing is written anywhere: navigating away or discarding the form drops the
 * preview and the saved values take over again, so an abandoned edit leaves no
 * trace.
 */
export function useAdminPalettePreview() {
  const { values } = useSettings();

  const admin = values?.admin_panel_palette;
  const editor = values?.block_editor_palette;

  useEffect(() => {
    const engine = typeof window !== "undefined" && window.darkifyAdminEngine;
    if (!engine || typeof engine.preview !== "function") return undefined;

    engine.preview({ admin, editor });

    // Leaving the settings screen has to hand the colours back to whatever is
    // actually saved — otherwise an unsaved pick would follow the user around
    // the admin as if it had been applied.
    return () => engine.preview(null);
  }, [admin, editor]);
}
