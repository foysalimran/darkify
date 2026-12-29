import { useEffect } from "react";

/**
 * Bind Ctrl/Cmd+K to open the settings search palette while the admin page is
 * open. Mirrors useSaveShortcut's pattern (and its `metaKey || ctrlKey` check,
 * rather than detecting the platform to pick one) for the same shortcut UX
 * used across the plugin admin.
 *
 * @param {() => void} onOpen  Called to open the search palette.
 */
export function useSearchShortcut(onOpen) {
  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        onOpen();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onOpen]);
}
