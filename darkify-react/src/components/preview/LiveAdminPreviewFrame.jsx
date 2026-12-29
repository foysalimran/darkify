import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AlertCircle,
  Maximize2,
  Minimize2,
  Monitor,
  RotateCw,
  Smartphone,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getPresetColors, presetCssVars } from "@/lib/presetColors";
import { cn } from "@/lib/utils";
import { __ } from "@/lib/i18n";

const cfg = (typeof window !== "undefined" && window.darkifyAdmin) || {};

// How long to wait after the last *structural* change before re-rendering the
// homepage. Colours never wait — they patch live (see below). Same order of
// magnitude as Chat Help Pro's preview debounce and WordPress's own Customizer.
const RELOAD_DEBOUNCE_MS = 350;

// Colour fields are applied live via CSS variables, so they must NOT count as
// "structural" (which would trigger a full iframe reload). Everything else —
// switch style/size/position, animations, toggles, custom CSS, menu switch,
// accessibility, media — is server-rendered and does need a reload.
const COLOR_FIELD_RE =
  /^(color_pallets$|custom_palette$|dark_mode_(color|link_color|input_color|border_color|btn_color)_set)/;

// Height of the visible preview stage.
const PREVIEW_HEIGHT = 560;

// Vertical space the inline stage must leave free so the whole sticky preview
// column stays ABOVE wp-admin's footer (#wpfooter). The column is `position:
// fixed` while scrolled (see StickyColumn), pinned `topOffset` (~177px) below
// the viewport top, so it's anchored to the viewport — not the page flow — and
// on a laptop-height screen a `68vh` stage plus the panel's own header + note +
// padding pushed its bottom straight over the footer, hiding the version credit.
// Reserve the sticky offset (~177) + panel chrome (~82: header + the now two-line
// note + padding) + the footer bar and a gap (~63) so the panel always clears it.
// Only bites when the viewport is short enough that this is less than
// PREVIEW_HEIGHT; tall screens are unaffected.
const STICKY_STAGE_RESERVE = 322;

// Never let the stage shrink below this, even on a very short viewport — a
// preview only a couple of rows tall isn't useful. #wpfooter is now hidden
// outright (see index.css), so the original "leave room to clear the footer"
// reason STICKY_STAGE_RESERVE existed for no longer applies on its own; this
// floor is what actually protects usability on a short window now.
const MIN_PREVIEW_HEIGHT = 280;

// Virtual viewport widths the homepage is rendered at inside the iframe. The
// preview column is only ~440px wide — narrower than Darkify's own 600px
// mobile breakpoint — so rendering the page at the column's natural width
// would make every `@media` rule resolve as MOBILE. Most visibly, with
// "Different Switch in Mobile" enabled the default floating switch is
// `display: none` under 600px and the separate mobile switch shows instead,
// so edits to the (desktop) Floating Switch settings would never appear.
// Rendering at a real device width and scaling the frame down to fit keeps
// every breakpoint honest, exactly like the WordPress Customizer's preview.
const DEVICES = {
  desktop: { width: 1280 },
  mobile: { width: 390 },
};

/** A signature of everything that needs a server re-render (colours excluded). */
function structuralSignature(values) {
  const out = {};
  for (const key of Object.keys(values).sort()) {
    if (COLOR_FIELD_RE.test(key)) continue;
    out[key] = values[key];
  }
  return JSON.stringify(out);
}

// Query var PreviewRest carries on preview requests (PREVIEW_QUERY_VAR).
const PREVIEW_VAR = "darkify_preview";

/**
 * The page the preview is currently showing, or null if it can't be read.
 *
 * The iframe is same-origin, so this is readable — until the admin follows a
 * link off-site, where it throws and we fall back to the homepage.
 */
function currentFrameUrl(iframe) {
  try {
    const href = iframe?.contentWindow?.location?.href;
    return !href || href === "about:blank" ? null : href;
  } catch {
    return null;
  }
}

/**
 * Re-render the page the admin is actually looking at, not the homepage.
 *
 * Every settings change re-renders the preview, and it used to always reload
 * `base` (home + token) — so tweaking a setting while inspecting, say, the About
 * page threw you back to the front page and you lost the very view you were
 * checking. Keep the current path/query, refresh the token to the newly issued
 * one, and drop the previous cache-buster so it doesn't accumulate.
 */
function withFreshToken(base, current) {
  if (!current) return base;
  try {
    const fresh = new URL(base, window.location.href);
    const url = new URL(current, window.location.href);
    if (url.origin !== fresh.origin) return base;
    const token = fresh.searchParams.get(PREVIEW_VAR);
    url.searchParams.delete("_dt");
    if (token) url.searchParams.set(PREVIEW_VAR, token);
    return url.toString();
  } catch {
    return base;
  }
}

/** Apply the `"name:value;"` CSS-variable string to a document root. */
function applyVarString(root, varsKey) {
  if (!root) return;
  for (const decl of varsKey.split(";")) {
    if (!decl) continue;
    const idx = decl.indexOf(":");
    if (idx === -1) continue;
    root.style.setProperty(decl.slice(0, idx), decl.slice(idx + 1));
  }
}

/**
 * The wp-admin content column the expanded preview fills, measured live so a
 * folded menu, the responsive breakpoints and a hidden toolbar all resolve on
 * their own. Falls back to the whole viewport when wp-admin's markup isn't
 * present (the preview is still usable outside it).
 *
 * Read synchronously the instant the preview expands — BEFORE it first paints —
 * so the panel opens directly at the correct box. Measuring only afterwards (in
 * an effect) let the very first frame land at a full-window fallback and then
 * travel to the column, which read as the popup "flying in from the left" the
 * first time it was opened.
 */
function measureContentBox() {
  const bar =
    typeof document !== "undefined" && document.getElementById("wpadminbar");
  const top = bar ? bar.getBoundingClientRect().height : 0;
  const content =
    typeof document !== "undefined" && document.getElementById("wpcontent");
  if (!content) {
    return {
      left: 0,
      width: typeof window !== "undefined" ? window.innerWidth : 0,
      top,
    };
  }
  const rect = content.getBoundingClientRect();
  return { left: rect.left, width: rect.width, top };
}

/**
 * Live preview — the site's real frontend homepage in an iframe, with the
 * admin's *unsaved* settings applied.
 *
 * Same architecture as Chat Help Pro's LiveWidgetPreviewFrame: unsaved values
 * are pushed to a server endpoint (never persisted) and the iframe renders the
 * genuine frontend, so every setting that affects the site is reflected exactly.
 * The difference is only what's rendered — Darkify's "frontend output" is the
 * whole dark-moded page, so the iframe loads `home_url` (via PreviewRest, which
 * swaps the option for that one request) rather than an isolated widget.
 *
 * Update strategy (mirrors Chat Help's instant-patch + debounced-render split):
 *   - Colours patch the iframe's CSS variables **instantly**, no reload — the
 *     frontend already styles everything from `--darkify_dark_mode_*`.
 *   - Any other (structural) change POSTs the full values and reloads the iframe,
 *     debounced, so typing in a text field doesn't reload on every keystroke.
 */
export default function LiveAdminPreviewFrame({
  values = {},
  onExpandedChange,
  // `autoExpand`: mount already in the full-screen ("expanded") overlay — the
  // ≤1200px Live Preview modal is exactly this component's expanded view opened
  // straight away, measured against #wpcontent so it overlays the admin content
  // as a proper modal (never clipped by a parent's overflow/stacking context).
  // Exiting it plays the close animation, then reports `false` so the host can
  // unmount it.
  autoExpand = false,
}) {
  const iframeRef = useRef(null);
  const valuesRef = useRef(values);
  valuesRef.current = values;

  const [status, setStatus] = useState("loading"); // loading | ready | error

  // Whether the frame has painted real content at least once. First load has
  // nothing to show yet → full skeleton; every reload after that keeps the
  // existing frame visible and shows only a thin top progress bar, so changing a
  // setting refreshes in place instead of blanking the whole preview.
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);

  // Desktop/mobile virtual viewport. Switching devices only resizes the frame
  // (media queries re-evaluate on their own) — no server re-render needed.
  const [device, setDevice] = useState("desktop");

  // Expanded ("fill the screen") mode. The preview column is only ~380–480px
  // wide, so a 1280px desktop render can only be shown at ~30% there — a
  // truthful render, but far too small to judge the switch or the menu. This
  // gives the same frame the whole window: on any screen wider than the device
  // width it lands at 1:1, i.e. exactly what a visitor sees.
  //
  // `closing` drives the exit animation: a close request flips it on so the
  // overlay animates OUT, and only after that does `expanded` actually go false
  // (which reports to the host / returns to the inline column) — so the modal
  // never just blinks away. `ANIM_MS` matches the CSS duration below.
  const ANIM_MS = 200;
  const [expanded, setExpanded] = useState(autoExpand);
  const [closing, setClosing] = useState(false);

  // The content column the expanded panel fills. Seeded synchronously so the
  // panel's FIRST painted frame is already at the right box (no fly-in): the
  // ≤1200px modal mounts expanded, so measure at init; the desktop panel expands
  // on click, so `openExpanded` measures then. `null` only for the collapsed
  // inline (>1200px) column, which never uses it.
  const [contentBox, setContentBox] = useState(() =>
    autoExpand ? measureContentBox() : null,
  );

  const openExpanded = useCallback(() => {
    // Measure and expand together so the first expanded render already knows the
    // box — the fix for the popup sliding in from the left on the first open.
    setContentBox(measureContentBox());
    setExpanded(true);
  }, []);

  const closeExpanded = useCallback(() => {
    setClosing(true);
    window.setTimeout(() => {
      setClosing(false);
      setExpanded(false);
    }, ANIM_MS);
  }, []);

  useEffect(() => {
    if (!expanded) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") closeExpanded();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [expanded, closeExpanded]);

  /*
   * Tell the host page whether the full-screen view is open, so it can drop the
   * sticky preview column back to plain flow while it is (see StickyColumn's
   * `disabled`). That column goes `position: fixed` once the page is scrolled,
   * which forms a stacking context and would otherwise trap this panel's
   * z-index beneath the app's sticky header — the header would then paint over
   * the "full screen" preview, but only after scrolling.
   *
   * useLayoutEffect (not useEffect) so the host's state change is flushed in
   * the SAME frame the panel expands: with a post-paint effect the browser
   * would paint one frame with the panel expanded but the column still fixed,
   * i.e. a visible flash of the header on top.
   */
  useLayoutEffect(() => {
    onExpandedChange?.(expanded);
  }, [expanded, onExpandedChange]);

  /*
   * While expanded, freeze the page underneath.
   *
   * The panel is `position: fixed`, so without this the admin scrolls away
   * behind it on any wheel/trackpad nudge: the panel appears welded to the
   * screen while the page slides around underneath — and scrolling "the thing
   * you're looking at" does nothing, which just reads as broken.
   *
   * This ONLY toggles `overflow`. It used to also write
   * `padding-right: <scrollbar>px` onto <html> to replace the width of the
   * scrollbar it was hiding — the standard dialog-library trick — and that
   * padding is what made closing the preview flicker: it changes the root's
   * content box, so the settings row, the preview column and everything else
   * re-lay out on open and lay back out on close. It also only ever ran on
   * machines with classic (space-taking) scrollbars, which is why it was
   * invisible on overlay-scrollbar setups.
   *
   * The width is now held steady by CSS instead — `scrollbar-gutter: stable`
   * on the root (see index.css) reserves the scrollbar's track permanently on
   * our screens, so hiding the scrollbar frees no space and NOTHING moves.
   * There is nothing left to compensate for, hence no padding.
   *
   * `removeProperty` (not "restore the previous value"): capturing and
   * restoring a previous value is what lets a double-apply bake `hidden` in
   * permanently — the second run captures the first run's `hidden` as the
   * "previous" value and restores that on cleanup, leaving the admin
   * unscrollable for good. Removing the property outright cannot leak.
   */
  useEffect(() => {
    if (!expanded) return undefined;
    const html = document.documentElement;
    html.style.setProperty("overflow", "hidden");
    return () => {
      html.style.removeProperty("overflow");
      // Belt and braces: clear any padding-right left behind by a previous
      // build of this component (a stuck value would offset the whole admin).
      html.style.removeProperty("padding-right");
    };
  }, [expanded]);

  /*
   * Expand within WordPress's own content column rather than over the whole
   * window, so the admin menu and toolbar stay visible and usable — the preview
   * grows to fill the plugin's area instead of taking the screen hostage.
   *
   * Measured from #wpcontent (and the toolbar's real height) instead of
   * hardcoding 160/32px: that way a folded menu, the responsive breakpoints and
   * a hidden toolbar all resolve on their own. Falls back to the full viewport
   * if wp-admin's markup isn't there (the preview is still usable outside it).
   *
   * useLayoutEffect (not useEffect) so #wpcontent is measured BEFORE the first
   * paint: otherwise the panel paints once at its `fixed inset-3` fallback and
   * then snaps to the measured box — a visible jump right as the open animation
   * plays. Measuring pre-paint means it opens directly at the correct position.
   */
  useLayoutEffect(() => {
    if (!expanded) return undefined;
    const measure = () => setContentBox(measureContentBox());
    // Re-measure (the open already seeded contentBox synchronously) and keep it
    // right as the window resizes / breakpoints change while expanded.
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [expanded]);

  // Inset the panel (and its dimmer) inside that column.
  const GAP = 12;
  const expandedStyle =
    expanded && contentBox
      ? {
          position: "fixed",
          top: contentBox.top + GAP,
          bottom: GAP,
          left: contentBox.left + GAP,
          width: Math.max(0, contentBox.width - GAP * 2),
        }
      : undefined;

  // Track the stage's rendered size so the scaled frame always fits it.
  //
  // Measured in a useLayoutEffect (not useEffect) so the width is known BEFORE
  // the browser first paints the iframe: the scale below falls back to 1 (i.e.
  // the full 1280px frame) whenever the width is still 0, and on a narrow
  // column that full-size frame overflows the stage and clips on the right.
  // Measuring pre-paint — plus a ResizeObserver AND a window-resize listener so
  // a live resize across a breakpoint (or one the observer coalesces away) can
  // never leave a stale width behind — keeps the frame correctly scaled in
  // every state (initial load, Show Preview toggle, device switch, scroll,
  // resize). `measured` also gates the frame's visibility as a final guard, so
  // an unscaled frame is never shown even for a single frame.
  const stageRef = useRef(null);
  const [stageWidth, setStageWidth] = useState(0);
  const [stageHeight, setStageHeight] = useState(PREVIEW_HEIGHT);
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0) setStageWidth(w);
      if (h > 0) setStageHeight(h);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  const frameWidth = DEVICES[device].width;
  const measured = stageWidth > 0;
  // Fit the whole device width into the stage (never upscale past 1:1). Height
  // then follows from the scale so the frame fills the stage exactly, so the
  // aspect ratio of what's shown is always the real device viewport's — never
  // stretched or cropped.
  const scale = measured ? Math.min(1, stageWidth / frameWidth) : 1;
  const scalePct = Math.round(scale * 100);
  // Whether the framed viewport is narrower than the stage (gutters show — the
  // mobile widths). When it is, outline the viewport and dim the gutters so the
  // real website edges are obvious.
  const hasGutters = measured && frameWidth * scale < stageWidth - 1;

  const varsKey = useMemo(
    () =>
      Object.entries(presetCssVars(getPresetColors(values)))
        .map(([k, v]) => `${k}:${v};`)
        .join(""),
    [values],
  );

  // Push the current values to the per-user transient, then reload the iframe at
  // the preview URL. A cache-buster guarantees the reload even though the URL is
  // otherwise unchanged.
  const render = useCallback(() => {
    setStatus("loading");
    fetch(`${cfg.restUrl}/preview`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-WP-Nonce": cfg.nonce },
      body: JSON.stringify({ values: valuesRef.current }),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error())))
      .then((d) => {
        const iframe = iframeRef.current;
        if (!iframe) return;
        const base =
          d.url || `${cfg.homeUrl}?darkify_preview=${cfg.previewNonce}`;
        // Assigning `src` with a fresh cache-buster is the single most reliable
        // cross-browser way to reload an iframe — it always triggers a navigation
        // (unlike contentWindow.location, which can silently no-op or throw on a
        // frame the browser considers cross-origin).
        const target = withFreshToken(base, currentFrameUrl(iframe));
        iframe.src = `${target}${target.includes("?") ? "&" : "?"}_dt=${Date.now()}`;
      })
      .catch(() => setStatus("error"));
  }, []);

  // Instant colour patch — runs on every colour change, no reload/reflow.
  useEffect(() => {
    try {
      const frame = iframeRef.current;
      applyVarString(frame?.contentDocument?.documentElement, varsKey);

      /*
       * Patching the variables is only half of a colour change.
       *
       * They reach every rule written as `var(--darkify_dark_mode_*)`, and those
       * update instantly. But the engine also writes colours *inline* on
       * individual elements as it walks the page — the adaptive layer, image and
       * gradient handling — and an inline declaration has no variable in it to
       * re-resolve. Those elements kept the previous preset's colours until the
       * frame was reloaded, which is why switching preset looked like it had
       * only partly applied.
       *
       * The engine already has the routine for exactly this: the sweep it runs
       * when dark mode is toggled, which re-runs those same writers against the
       * current variables. The frame is same-origin, so it can simply be asked.
       */
      const win = frame?.contentWindow;
      if (win && typeof win.darkify_repaint_palette === "function") {
        win.darkify_repaint_palette();
      } else if (win && typeof win.darkify_state_sweep === "function") {
        // Older engine in the frame: the sweep still repaints images and icons,
        // it just cannot reach gradients and overlays.
        win.darkify_state_sweep();
      }
    } catch {
      /* cross-origin/not-ready — the next reload seeds the correct colours */
    }
  }, [varsKey]);

  // Reload strategy — keyed on the FULL form state, exactly like Chat Help Pro's
  // preview (which depends on `values`). This effect therefore runs on EVERY
  // setting change, removing any doubt about whether a given field "counts":
  //   - first run  → initial load;
  //   - colour-only change → skip the reload (the live patch above already
  //     updated the iframe, instantly);
  //   - any other change → debounced iframe reload so the server re-renders the
  //     frontend with the new values.
  // The debounce timer lives in a ref (not the effect cleanup), so a colour edit
  // arriving during a pending structural reload can't cancel it.
  const lastStructuralRef = useRef(undefined);
  const reloadTimer = useRef(null);
  useEffect(() => {
    const sig = structuralSignature(values);
    if (lastStructuralRef.current === undefined) {
      lastStructuralRef.current = sig;
      render();
      return;
    }
    if (sig === lastStructuralRef.current) return;
    lastStructuralRef.current = sig;
    clearTimeout(reloadTimer.current);
    reloadTimer.current = setTimeout(render, RELOAD_DEBOUNCE_MS);
  }, [values, render]);
  useEffect(() => () => clearTimeout(reloadTimer.current), []);

  return (
    <>
      {/* Click-away / dim behind the expanded preview — over WordPress's content
          column only, so the admin menu and toolbar stay lit and clickable. */}
      {expanded && (
        <div
          className={cn(
            "fixed z-99998 bg-black/50 duration-200 fill-mode-forwards",
            closing ? "animate-out fade-out-0" : "animate-in fade-in-0",
          )}
          style={
            contentBox
              ? {
                  top: contentBox.top,
                  bottom: 0,
                  left: contentBox.left,
                  width: contentBox.width,
                }
              : { inset: 0 }
          }
          onClick={closeExpanded}
          aria-hidden="true"
        />
      )}
      <div
        className={cn(
          "flex flex-col gap-2 overflow-hidden rounded-xl border border-border bg-card py-3",
          expanded && "z-99999 shadow-2xl duration-200 fill-mode-forwards",
          // Smooth open/close: fade + zoom in on enter, fade + zoom out on exit
          // (GPU-friendly opacity + transform only), matching a shadcn dialog.
          expanded &&
            (closing
              ? "animate-out fade-out-0 zoom-out-95"
              : "animate-in fade-in-0 zoom-in-95"),
          // Only when wp-admin's column can't be measured: fill the window.
          expanded && !contentBox && "fixed inset-3",
        )}
        style={expandedStyle}
      >
        <div className="flex items-center justify-between gap-2 px-3">
          <div className="flex min-w-0 items-baseline gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {__("Live Preview", "darkify")}
            </span>
            {/* Says out loud what the frame is doing, so a shrunken desktop view
              reads as "zoomed out", not "broken". */}
            <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground/70">
              {frameWidth}px · {scalePct}%
            </span>
          </div>
          <div className="flex items-center gap-1">
            {[
              ["desktop", __("Desktop preview", "darkify")],
              ["mobile", __("Mobile preview", "darkify")],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setDevice(id)}
                title={label}
                aria-pressed={device === id}
                className={`flex size-6 items-center justify-center rounded transition-colors ${
                  device === id
                    ? "bg-accent text-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground"
                }`}
              >
                {id === "desktop" ? (
                  <Monitor className="size-3.5" />
                ) : (
                  <Smartphone className="size-3.5" />
                )}
              </button>
            ))}
            <button
              type="button"
              onClick={() => (expanded ? closeExpanded() : openExpanded())}
              title={
                expanded
                  ? __("Exit full screen (Esc)", "darkify")
                  : __("Full screen — see it at full size", "darkify")
              }
              aria-pressed={expanded}
              className="flex size-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              {expanded ? (
                <Minimize2 className="size-3.5" />
              ) : (
                <Maximize2 className="size-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={render}
              title={__("Refresh preview", "darkify")}
              className="flex size-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <RotateCw className="size-3.5" />
            </button>
            {/* Close — only in the expanded popup, where there's a full-screen
                overlay to dismiss (Esc and click-away close it too). */}
            {expanded && (
              <button
                type="button"
                onClick={closeExpanded}
                title={__("Close preview (Esc)", "darkify")}
                aria-label={__("Close preview", "darkify")}
                className="flex size-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        </div>

        <div
          ref={stageRef}
          className={cn(
            "relative w-full overflow-hidden border-t border-b bg-muted/20",
            expanded && "min-h-0 flex-1",
          )}
          // Cap the stage at PREVIEW_HEIGHT but let it shrink on short viewports
          // (see STICKY_STAGE_RESERVE) — clamped to never go below
          // MIN_PREVIEW_HEIGHT, so a very short window still shows a usable
          // preview instead of a sliver a couple of rows tall. Tall screens
          // keep the exact PREVIEW_HEIGHT, so nothing changes there.
          style={
            expanded
              ? undefined
              : {
                  height: `clamp(${MIN_PREVIEW_HEIGHT}px, calc(100vh - ${STICKY_STAGE_RESERVE}px), ${PREVIEW_HEIGHT}px)`,
                }
          }
        >
          {/* First load: full skeleton (no content to preserve yet). */}
          {status === "loading" && !hasLoadedOnce && (
            <div className="absolute inset-0 z-10 flex flex-col gap-3 bg-background p-4">
              <Skeleton className="h-8 w-2/3" />
              <Skeleton className="h-40 w-full" />
              <Skeleton className="h-8 w-1/2" />
              <Skeleton className="h-24 w-full" />
            </div>
          )}
          {/* Reload after the first paint: keep the current frame visible and run
              a thin indeterminate bar across the top — refresh-in-place, no
              blanking. The track is a hair tall so it reads as a browser-style
              loading bar, not a UI element. */}
          {status === "loading" && hasLoadedOnce && (
            <div
              className="absolute inset-x-0 top-0 z-10 h-0.75 overflow-hidden bg-primary/15"
              role="progressbar"
              aria-label={__("Refreshing preview", "darkify")}
            >
              <div className="darkify-preview-progress-bar" />
            </div>
          )}
          {status === "error" && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-background p-4 text-center">
              <AlertCircle className="size-5 text-destructive" />
              <p className="m-0 text-sm text-muted-foreground">
                {__("Couldn't load the preview.", "darkify")}
              </p>
              <Button type="button" size="sm" onClick={render}>
                {__("Try again", "darkify")}
              </Button>
            </div>
          )}
          <iframe
            ref={iframeRef}
            title={__("Frontend live preview", "darkify")}
            className="absolute top-0 border-0"
            style={{
              width: frameWidth,
              // Undo the scale so the frame still fills the stage vertically.
              height: (stageHeight || PREVIEW_HEIGHT) / scale,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
              left: Math.max(0, (stageWidth - frameWidth * scale) / 2),
              // Delineate the real viewport when gutters show (mobile widths): a
              // hairline outline plus a huge spread box-shadow that tints the
              // gutter area (clipped to the stage by its `overflow-hidden`).
              outline: hasGutters ? "1px solid var(--color-border)" : undefined,
              boxShadow: hasGutters
                ? "0 0 0 9999px rgba(0,0,0,0.05)"
                : undefined,
              // Hidden until the stage is measured, so the fallback full-size
              // (unscaled) frame is never painted, even for one frame.
              visibility: measured ? "visible" : "hidden",
            }}
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
            onLoad={() => {
              setStatus("ready");
              setHasLoadedOnce(true);
              // Seed the just-loaded document with the current colours so a
              // structural reload never briefly shows the saved palette.
              try {
                applyVarString(
                  iframeRef.current?.contentDocument?.documentElement,
                  varsKey,
                );
              } catch {
                /* ignore */
              }
            }}
          />
        </div>

        {/* Not "homepage": you can browse the preview, and it stays where you are
          across setting changes. The scale note only appears when the frame is
          actually zoomed out — at 1:1 there is nothing to explain. */}
        <p className="m-0 text-[11px] leading-snug text-muted-foreground px-3">
          {__(
            "Your unsaved settings, live — click through it like a visitor.",
            "darkify",
          )}
          {scale < 0.99 && (
            <>
              {" "}
              {__("Shown at", "darkify")} {scalePct}%{" "}
              {__(
                "to fit — open full screen for a true-to-size view.",
                "darkify",
              )}
            </>
          )}
        </p>
      </div>
    </>
  );
}
