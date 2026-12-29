import { useEffect, useState } from "react";

/**
 * Subscribe to a CSS media query and re-render when it flips.
 *
 * Seeded synchronously from `matchMedia` so the first paint already reflects the
 * real viewport (no flash of the wrong layout), then kept in sync via the
 * `change` event. SSR-safe: falls back to `false` where `window` is absent.
 *
 * @param {string} query e.g. "(max-width: 1200px)"
 */
export function useMediaQuery(query) {
  const [matches, setMatches] = useState(() =>
    typeof window !== "undefined" && "matchMedia" in window
      ? window.matchMedia(query).matches
      : false,
  );

  useEffect(() => {
    if (typeof window === "undefined" || !("matchMedia" in window)) return;
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    onChange();
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [query]);

  return matches;
}
