import { useState } from "react";

const STORAGE_KEY = "darkify_live_preview_visible";

function readStored() {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v === null ? false : v === "1";
  } catch {
    return false;
  }
}

/**
 * Show/Hide Preview toggle state, persisted across reloads and shared by
 * every page that renders the Live Preview column (Global Chat settings,
 * per-widget layout editor) — hidden by default until the admin opts in; the
 * choice is then remembered from then on.
 */
export function useLivePreviewVisible() {
  const [visible, setVisible] = useState(readStored);

  const toggle = () => {
    setVisible((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {
        /* ignore storage failures (private mode, etc.) */
      }
      return next;
    });
  };

  return [visible, toggle];
}
