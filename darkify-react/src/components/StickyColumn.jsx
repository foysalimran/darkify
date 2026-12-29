import { useEffect, useRef, useState } from "react";

/**
 * JS-driven sticky column — used instead of plain CSS `position: sticky`
 * because that kept silently failing to stick (reported repeatedly) for
 * reasons that weren't reproducible from static code review alone (some
 * ancestor's overflow/containing-block interaction). This sidesteps the
 * question entirely: a same-size placeholder reserves the grid cell's normal
 * layout space, while the actual visible panel is positioned with plain
 * viewport math via scroll/resize listeners —
 *   - above the sticky point  → renders in normal flow (`static`)
 *   - within range            → `position: fixed` at `topOffset`
 *   - once the parent's own bottom edge catches up → `position: absolute`
 *     pinned to that bottom edge, so it scrolls away with the rest of the
 *     page instead of overrunning its container.
 *
 * Must be a direct child of a `position: relative` grid/flex row — the
 * "stop at the bottom" case positions against that parent, not the
 * placeholder.
 *
 * Below the `lg` breakpoint the host pages' grid collapses to a single
 * column, so this column stacks as a plain block underneath the main
 * content ("Responsive Preview") instead of sitting beside it. Sticky/fixed
 * positioning only makes sense for the side-by-side desktop layout, so it's
 * disabled below `lg` — the panel then just scrolls with the page like any
 * other block, staying in its natural place at the bottom.
 */
const DESKTOP_QUERY = "(min-width: 1024px)";

/**
 * `disabled` forces the plain-flow ("static") mode. The Live Preview uses it
 * while its full-screen view is open: a `position: fixed` element ALWAYS forms
 * a stacking context, so the fixed/absolute overlay below would trap the
 * full-screen panel's own `z-index` inside it — and since the overlay itself
 * has no z-index, the app's sticky header (z-30) would then paint on top of the
 * "full screen" preview. Dropping back to static while it's open removes that
 * stacking context, so the panel's z-index is compared at the root and wins.
 */
export default function StickyColumn({
  children,
  className,
  topOffset = 120,
  disabled = false,
}) {
  const placeholderRef = useRef(null);
  const [mode, setMode] = useState("static");
  const [rect, setRect] = useState(null);

  useEffect(() => {
    const placeholder = placeholderRef.current;
    const parent = placeholder?.parentElement;
    if (!placeholder || !parent) return;

    const mql = window.matchMedia(DESKTOP_QUERY);

    const update = () => {
      if (disabled || !mql.matches) {
        setMode("static");
        return;
      }

      const placeholderRectNow = placeholder.getBoundingClientRect();
      const parentRectNow = parent.getBoundingClientRect();
      const height = placeholderRectNow.height;

      setRect({ left: placeholderRectNow.left, width: placeholderRectNow.width });

      if (parentRectNow.top >= topOffset) {
        setMode("static");
      } else if (parentRectNow.bottom - topOffset <= height) {
        setMode("bottom");
      } else {
        setMode("fixed");
      }
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    mql.addEventListener("change", update);
    const ro = new ResizeObserver(update);
    ro.observe(placeholder);
    ro.observe(parent);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      mql.removeEventListener("change", update);
      ro.disconnect();
    };
  }, [topOffset, disabled]);

  const overlayStyle =
    mode === "fixed"
      ? { position: "fixed", top: topOffset, left: rect?.left, width: rect?.width, visibility: "visible", paddingRight: "20px" }
      : mode === "bottom"
        // Pinned to the bottom-right of the `relative` row (the column is the
        // row's rightmost item), keeping the column's own measured width —
        // NOT `left:0; width:100%`, which would span the full row width and
        // make the preview jump to full-page width at the bottom.
        ? { position: "absolute", bottom: 0, right: 0, width: rect?.width, visibility: "visible" }
        : { position: "static" };

  return (
    // The placeholder keeps the column's width/height reserved so the settings
    // column's layout never shifts when the overlay switches modes.
    // `visibility: hidden` (not `display: none`) so it still occupies space;
    // the overlay explicitly resets `visibility: visible` since it would
    // otherwise inherit the placeholder's hidden state despite being taken
    // out of flow by `position: fixed`/`absolute`.
    //
    // `className` MUST carry the column's own explicit width (e.g.
    // `lg:w-[380px]`): once the overlay goes `fixed`/`absolute` its child
    // leaves the flow, so in a flex row the placeholder would otherwise
    // collapse to 0 width, `rect.width` would measure 0, and the fixed overlay
    // would vanish. An explicit width survives the child leaving the flow. (In
    // the old grid layout the grid track supplied this width implicitly.)
    <div
      ref={placeholderRef}
      className={className}
      style={{ visibility: mode === "static" ? "visible" : "hidden" }}
    >
      <div style={mode === "static" ? undefined : overlayStyle}>{children}</div>
    </div>
  );
}
