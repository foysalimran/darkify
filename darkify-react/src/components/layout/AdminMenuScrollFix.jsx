import { useEffect } from "react";

/**
 * Keeps the pinned WP admin menu usable on Darkify's own screens: scrollable
 * when it is taller than the viewport, WITHOUT losing the hover flyouts.
 *
 * Two halves:
 *
 * 1. Toggles `.darkify-adminmenu-scrollable` on `#adminmenuwrap` (see index.css)
 *    exactly when the menu genuinely overflows. The menu is taken out of flow
 *    with `position: fixed` on our screens so a tall menu can't inflate the page
 *    height; only a menu taller than the viewport also needs to scroll, and that
 *    scroll costs us something (see below), so it is measured rather than baked
 *    in for everyone.
 *
 * 2. Re-anchors each submenu flyout while that scroll is active. `overflow-y`
 *    on the wrap necessarily clips them — `.wp-submenu` paints outside the
 *    160px-wide wrap via `position: absolute; left: 160px` (admin-menu.css), and
 *    once an ancestor's overflow is not `visible` on both axes the flyout is
 *    clipped to that ancestor's box. This was previously written off as an
 *    acceptable tradeoff for a "rare" install, but a menu taller than the
 *    viewport is the norm on a real site with a dozen plugins — it left every
 *    other plugin's submenu unreachable from our screens. Promoting the flyout
 *    to `position: fixed` with a measured top takes it out of the scroll
 *    container entirely, so it escapes the clip; no ancestor establishes a
 *    containing block for fixed positioning, so this holds.
 *
 * Re-measured on mount, on resize, and via a MutationObserver on the menu's own
 * child list — a plugin's admin-menu items don't change after this SPA loads,
 * but the menu's rendered height can (e.g. a submenu's `wp-has-current-submenu`
 * state adding an inline expanded block), so a mutation-triggered re-check is
 * cheap and avoids ever going stale between resizes.
 *
 * Renders nothing.
 */
const WRAP_ID = "adminmenuwrap";
const MENU_ID = "adminmenu";
const SCROLLABLE_CLASS = "darkify-adminmenu-scrollable";

// Gap kept between a bottom-clamped flyout and the viewport edge.
const EDGE_GAP = 8;
// The WP admin bar is 32px tall and fixed; nothing may slide under it.
const ADMIN_BAR_HEIGHT = 32;

export default function AdminMenuScrollFix() {
  useEffect(() => {
    const wrap = document.getElementById(WRAP_ID);
    const menu = document.getElementById(MENU_ID);
    if (!wrap) return undefined;

    /*
     * Deciding whether the menu overflows is a measurement that its own answer
     * changes: applying SCROLLABLE_CLASS gives the wrap `overflow-y: auto`, and
     * that alters the very scrollHeight/clientHeight the decision was read from.
     * With a single threshold, a menu sitting near the boundary toggles the
     * class, re-measures to the opposite answer, toggles back, and never
     * settles — which is what locked the page up while a resize drag held it at
     * that boundary.
     *
     * Two guards make it terminate:
     *
     *   Hysteresis. Turning the class ON needs real overflow; turning it OFF
     *   needs a comfortable margin of spare room. Between those the current
     *   state stands, so no measurement can flip its own answer back.
     *
     *   Frame coalescing. A resize drag fires continuously; one measurement per
     *   frame is all that can be observed anyway.
     */
    const OVERFLOW_ON = 1;
    const OVERFLOW_OFF = 8;

    let frame = 0;
    let writing = false;

    const measure = () => {
      frame = 0;

      if (window.innerWidth < 783) {
        writeClass(false);
        return;
      }

      const slack = wrap.clientHeight - wrap.scrollHeight;
      const on = wrap.classList.contains(SCROLLABLE_CLASS);
      if (!on && slack < -OVERFLOW_ON) writeClass(true);
      else if (on && slack > OVERFLOW_OFF) writeClass(false);
    };

    const writeClass = (on) => {
      if (wrap.classList.contains(SCROLLABLE_CLASS) === on) return;
      writing = true;
      wrap.classList.toggle(SCROLLABLE_CLASS, on);
      writing = false;
    };

    const check = () => {
      if (frame) return;
      frame = requestAnimationFrame(measure);
    };

    check();

    window.addEventListener("resize", check);

    /*
     * `attributes` is deliberately absent. This callback writes a class onto
     * `wrap` and `place()` writes inline styles onto submenus inside it, so
     * observing attributes here meant observing our own output — every write
     * scheduled another read. Only childList is actually informative: menu items
     * being added or removed genuinely changes whether the menu overflows.
     */
    const observer = new MutationObserver(() => {
      if (writing) return;
      check();
    });
    observer.observe(wrap, { childList: true, subtree: true });

    // ── Flyout rescue ───────────────────────────────────────────────────────
    let active = null;

    const submenuOf = (li) => li.querySelector(":scope > .wp-submenu");

    const reset = (li) => {
      const submenu = li && submenuOf(li);
      if (!submenu) return;
      for (const prop of ["position", "top", "left", "right", "bottom", "width"]) {
        submenu.style[prop] = "";
      }
    };

    const place = (li) => {
      const submenu = submenuOf(li);
      if (!submenu) return;

      // Clear first so the computed position below reflects the stylesheet's
      // own value rather than a `fixed` we set on a previous hover.
      reset(li);

      // WP renders the *current* menu's submenu inline inside the unfolded menu
      // (position: relative). Only the absolutely-positioned ones fly out past
      // the wrap's edge, and only those need rescuing — repositioning an inline
      // one would tear it out of the menu.
      if (getComputedStyle(submenu).position !== "absolute") return;

      const wrapRect = wrap.getBoundingClientRect();
      const itemRect = li.getBoundingClientRect();

      submenu.style.position = "fixed";
      submenu.style.bottom = "auto";

      // Mirror for RTL admins, where WP flies the submenu out to the left.
      if (document.body.classList.contains("rtl")) {
        submenu.style.right = `${window.innerWidth - wrapRect.left}px`;
        submenu.style.left = "auto";
      } else {
        submenu.style.left = `${wrapRect.right}px`;
        submenu.style.right = "auto";
      }

      // Hover has already revealed it, so its height is measurable. Clamp so a
      // long submenu near the bottom of a tall menu stays fully on screen.
      const height = submenu.offsetHeight;
      const maxTop = Math.max(
        ADMIN_BAR_HEIGHT,
        window.innerHeight - height - EDGE_GAP,
      );
      submenu.style.top = `${Math.min(Math.max(itemRect.top - 1, ADMIN_BAR_HEIGHT), maxTop)}px`;
    };

    const clear = () => {
      if (!active) return;
      reset(active);
      active = null;
    };

    const activate = (target) => {
      // Untouched unless the wrap is actually scrolling: with no overflow there
      // is no clip to escape, and WP's own positioning is pixel-perfect.
      if (!wrap.classList.contains(SCROLLABLE_CLASS)) {
        clear();
        return;
      }
      const li = target instanceof Element ? target.closest("li.menu-top") : null;
      if (!li || !menu || !menu.contains(li)) return;
      if (li === active) return;
      clear();
      active = li;
      place(li);
    };

    // `mouseover`/`mouseout` rather than `mouseenter`/`mouseleave` so a single
    // delegated pair covers every item, including ones added later.
    const onOver = (event) => activate(event.target);
    const onOut = (event) => {
      if (!active) return;
      const next = event.relatedTarget;
      if (next instanceof Node && active.contains(next)) return;
      clear();
    };
    const onFocusIn = (event) => activate(event.target);
    const onScroll = () => {
      if (active) place(active);
    };

    if (menu) {
      menu.addEventListener("mouseover", onOver);
      menu.addEventListener("mouseout", onOut);
      menu.addEventListener("focusin", onFocusIn);
    }
    wrap.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", clear);

    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("resize", check);
      window.removeEventListener("resize", clear);
      observer.disconnect();
      if (menu) {
        menu.removeEventListener("mouseover", onOver);
        menu.removeEventListener("mouseout", onOut);
        menu.removeEventListener("focusin", onFocusIn);
      }
      wrap.removeEventListener("scroll", onScroll);
      clear();
    };
  }, []);

  return null;
}
