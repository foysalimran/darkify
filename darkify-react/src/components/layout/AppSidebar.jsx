import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronRight, PanelLeftClose, LifeBuoy } from "lucide-react";

import { cn } from "@/lib/utils";
import { __ } from "@/lib/i18n";
import { navIcon } from "@/lib/navIcons";
import { DEFAULT_SECTION, HELP_ROUTE } from "@/routes";

const cfg = (typeof window !== "undefined" && window.darkifyAdmin) || {};
const APP_VERSION = cfg.version || "";

const COLLAPSE_KEY = "darkify_rail_collapsed";

function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Darkify's brand mark — the sun glyph matching the WordPress menu icon.
 */
function IconDarkify() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 44 44"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M23.5 1.5C23.5 0.671573 22.8284 0 22 0C21.1716 0 20.5 0.671573 20.5 1.5V4.5C20.5 5.32843 21.1716 6 22 6C22.8284 6 23.5 5.32843 23.5 4.5V1.5Z" />
      <path d="M34 22C34 28.6274 28.6274 34 22 34C15.3726 34 10 28.6274 10 22C10 15.3726 15.3726 10 22 10C28.6274 10 34 15.3726 34 22Z" />
      <path d="M22 38C22.8284 38 23.5 38.6716 23.5 39.5V42.5C23.5 43.3284 22.8284 44 22 44C21.1716 44 20.5 43.3284 20.5 42.5V39.5C20.5 38.6716 21.1716 38 22 38Z" />
      <path d="M10.6863 10.6863C10.1005 11.2721 9.15074 11.2721 8.56495 10.6863L6.44363 8.56498C5.85784 7.97919 5.85784 7.02945 6.44363 6.44366C7.02942 5.85787 7.97916 5.85787 8.56495 6.44366L10.6863 8.56498C11.2721 9.15077 11.2721 10.1005 10.6863 10.6863Z" />
      <path d="M35.435 37.5564C36.0208 38.1421 36.9705 38.1421 37.5563 37.5564C38.1421 36.9706 38.1421 36.0208 37.5563 35.435L35.435 33.3137C34.8492 32.7279 33.8995 32.7279 33.3137 33.3137C32.7279 33.8995 32.7279 34.8493 33.3137 35.435L35.435 37.5564Z" />
      <path d="M10.6863 33.3137C11.2721 33.8995 11.2721 34.8492 10.6863 35.435L8.56495 37.5563C7.97916 38.1421 7.02942 38.1421 6.44363 37.5563C5.85784 36.9706 5.85784 36.0208 6.44363 35.435L8.56495 33.3137C9.15074 32.7279 10.1005 32.7279 10.6863 33.3137Z" />
      <path d="M37.5563 8.56496C38.1421 7.97918 38.1421 7.02943 37.5563 6.44364C36.9705 5.85786 36.0208 5.85786 35.435 6.44364L33.3137 8.56496C32.7279 9.15075 32.7279 10.1005 33.3137 10.6863C33.8995 11.2721 34.8492 11.2721 35.435 10.6863L37.5563 8.56496Z" />
      <path d="M6 22C6 22.8284 5.32843 23.5 4.5 23.5H1.5C0.671573 23.5 0 22.8284 0 22C0 21.1716 0.671573 20.5 1.5 20.5H4.5C5.32843 20.5 6 21.1716 6 22Z" />
      <path d="M42.5 23.5C43.3284 23.5 44 22.8284 44 22C44 21.1716 43.3284 20.5 42.5 20.5H39.5C38.6716 20.5 38 21.1716 38 22C38 22.8284 38.6716 23.5 39.5 23.5H42.5Z" />
    </svg>
  );
}

/**
 * The admin's primary navigation.
 *
 * Darkify has no top header (by design), so this rail is the only chrome: it
 * carries the plugin name and the full section tree. Always expanded on
 * desktop — there is no icon-only collapsed mode.
 *
 * Layout contract: the rail is exactly one viewport tall (desktop: sticky +
 * `height`, mobile drawer: fixed top/bottom), split into a pinned brand header
 * and a scrolling nav list beneath it — the logo never scrolls away, and only
 * the list gets a scrollbar, and only when it overflows.
 *
 * Nav contract:
 *   - A section with children renders as an expandable GROUP.
 *   - Clicking a group both expands it AND navigates to its first child, so a
 *     parent is never a dead end that merely toggles a disclosure. (`onSelect`
 *     is called with the section id and no tab; the router then resolves the
 *     first visible tab — see resolveSection in lib/navModel.)
 *   - Standard accordion: `expanded` holds at most one open group id, so
 *     opening a group collapses whichever one was open before it. The group
 *     stays highlighted while any of its children is active, and the active
 *     child gets its own left-border indicator (see NavItem).
 *   - A section with no children (License, Help) is a plain leaf item.
 */

/*
 * Motion tokens (defined on #darkify_react in index.css, where a
 * prefers-reduced-motion query can zero the duration for the whole rail at
 * once). Shared by the group disclosure animation (chevron + submenu) and the
 * mobile drawer's slide/fade.
 */
const D = "var(--darkify-rail-duration)";
const E = "var(--darkify-rail-ease)";

const RAIL_EXPANDED = 230;
const RAIL_COLLAPSED = 64;

const LABEL_STYLE = {
  marginLeft: 12,
  overflow: "hidden",
  whiteSpace: "nowrap",
};

/**
 * A nav node's icon: a lucide SVG resolved from the node's id (see lib/navIcons).
 * The schema's own `icon` value is an icofont class and is deliberately ignored —
 * the admin no longer ships that webfont.
 */
function NodeIcon({ id, className }) {
  const Icon = navIcon(id);
  return <Icon className={cn("size-4 shrink-0", className)} />;
}

function NavItem({ id, title, active, onClick, nested, collapsed }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      title={collapsed ? title : undefined}
      className={cn(
        "flex w-full cursor-pointer items-center overflow-hidden text-left text-sm transition-colors duration-150",
        collapsed
          ? "justify-center px-0 py-3"
          : nested
            ? "ml-3 border-l-2 py-1.5 pl-3 pr-4"
            : "px-4 py-3",
        // Submenu items never get a filled background — the active state is a
        // left border only (shadcn's subtle sub-item indicator). Top-level
        // leaf items (License, Help) keep the filled bg-accent treatment.
        active
          ? nested && !collapsed
            ? "border-primary font-medium text-foreground"
            : "bg-accent font-medium text-foreground"
          : nested && !collapsed
            ? "border-border text-muted-foreground hover:border-gray-400 hover:text-foreground"
            : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
      )}
    >
      <NodeIcon id={id} />
      {!collapsed && <span style={LABEL_STYLE}>{title}</span>}
    </button>
  );
}

function NavGroup({
  id,
  title,
  open,
  hasActive,
  onActivate,
  children,
  collapsed,
}) {
  return (
    <div>
      <button
        type="button"
        onClick={onActivate}
        aria-expanded={open}
        title={collapsed ? title : undefined}
        className={cn(
          "flex w-full cursor-pointer items-center overflow-hidden text-left text-sm transition-colors duration-150",
          collapsed ? "justify-center px-0 py-3" : "px-4 py-3",
          hasActive
            ? "bg-accent font-medium text-foreground"
            : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
        )}
      >
        <NodeIcon id={id} />
        {!collapsed && (
          <>
            <span className="flex-1 text-sm" style={LABEL_STYLE}>
              {title}
            </span>
            <ChevronRight
              className={cn(
                "size-3.5 shrink-0 text-muted-foreground/50",
                open && "rotate-90",
              )}
              style={{ transition: `transform ${D} ${E}` }}
            />
          </>
        )}
      </button>
      {/* Submenus are hidden entirely while collapsed — clicking the group icon
          navigates to its first child, so nothing is unreachable. */}
      {!collapsed && <NavGroupPanel open={open}>{children}</NavGroupPanel>}
    </div>
  );
}

/**
 * Bottom-of-rail "Get Help" entry. The Help page already gathers Documentation,
 * Support and What's New, so the rail links straight to it (one internal route)
 * instead of repeating those three external links.
 */
function RailFooter({ collapsed, onNavigate }) {
  const { pathname } = useLocation();
  const active =
    pathname === HELP_ROUTE || pathname.startsWith(`${HELP_ROUTE}/`);
  return (
    <div className="shrink-0 border-t py-2">
      <Link
        to={HELP_ROUTE}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        title={collapsed ? __("Get Help", "darkify") : undefined}
        className={cn(
          "flex w-full items-center text-sm no-underline transition-colors",
          collapsed ? "justify-center px-0 py-2.5" : "px-4 py-2.5",
          active
            ? "bg-accent font-medium text-foreground"
            : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
        )}
      >
        <LifeBuoy className="size-4 shrink-0" aria-hidden="true" />
        {!collapsed && (
          <span style={LABEL_STYLE}>{__("Get Help", "darkify")}</span>
        )}
      </Link>
    </div>
  );
}

/**
 * The animated container for a group's children.
 *
 * Submenus used to be mounted conditionally, so they popped in and out in a
 * single frame — the one thing in the rail that never animated, and the most
 * visible on a click. Animating to `height: auto` isn't possible, so this uses
 * the grid `0fr → 1fr` technique: the row track interpolates, and the inner
 * `overflow-hidden` wrapper clips the children as it goes. No height
 * measurement, no ResizeObserver, and it adapts if a group's item count changes.
 *
 * The children stay mounted while closed, so `inert` takes them out of the tab
 * order and the accessibility tree — a zero-height clip alone would leave
 * invisible buttons focusable.
 */
function NavGroupPanel({ open, children }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateRows: open ? "1fr" : "0fr",
        transition: `grid-template-rows ${D} ${E}`,
      }}
      inert={!open}
      aria-hidden={!open}
    >
      <div style={{ overflow: "hidden", minHeight: 0 }}>
        <div className="flex flex-col">{children}</div>
      </div>
    </div>
  );
}

/** The rail body (brand + section tree), shared by desktop + mobile. Clicking
 *  the brand navigates to the default (Controls) section. */
function RailBody({
  nav,
  activeSection,
  activeTab,
  onSelect,
  expanded,
  mobile,
  onAfterSelect,
  collapsed = false,
  onToggleCollapse,
}) {
  const select = (sectionId, tabId) => {
    onSelect(sectionId, tabId);
    onAfterSelect?.();
  };

  return (
    /* Two rows: a pinned brand header and a scrolling nav list. The rail's own
       box is a fixed viewport height (`.darkify-rail-sticky` / the mobile
       drawer's top+bottom), so `h-full` here is a definite height and the list
       below can take the leftover space. The scroll deliberately lives on the
       list wrapper, never on this element or the sticky <nav> above it — see
       the `.darkify-rail-sticky` note in index.css. */
    <div className="flex h-full flex-col overflow-hidden">
      <div
        className={cn(
          // `min-h-15.25` matches the content toolbar's height (SettingsPage),
          // so the rail's brand header and the toolbar share one baseline and
          // their bottom borders line up across the divider.
          "flex min-h-15.25 shrink-0 items-center border-b px-4 py-2",
          collapsed ? "justify-center" : "justify-between",
        )}
      >
        <button
          type="button"
          // Collapsed: the logo IS the expand control (a single top icon, no
          // redundant panel button). Expanded: it navigates to Controls.
          onClick={
            collapsed && !mobile ? onToggleCollapse : () => select(DEFAULT_SECTION, null)
          }
          title={
            collapsed && !mobile
              ? __("Expand sidebar", "darkify")
              : __("Go to Controls", "darkify")
          }
          className={cn(
            "group flex min-w-0 cursor-pointer items-center rounded-md text-muted-foreground transition-colors",
            mobile && "gap-2",
          )}
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <IconDarkify />
          </span>
          {!collapsed && (
            <span
              style={mobile ? undefined : { marginLeft: 10 }}
              className="flex min-w-0 flex-col items-start text-left leading-tight"
            >
              <span
                className={cn(
                  "text-base font-semibold text-foreground",
                  mobile && "whitespace-nowrap",
                )}
              >
                {__("Darkify", "darkify")}
              </span>
              {APP_VERSION && (
                <span className="text-[11px] font-medium text-muted-foreground">
                  v{APP_VERSION}
                </span>
              )}
            </span>
          )}
        </button>
        {/* Desktop-only collapse toggle (the mobile drawer is always full). */}
        {!mobile && onToggleCollapse && !collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={__("Collapse sidebar", "darkify")}
            title={__("Collapse sidebar", "darkify")}
            className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <PanelLeftClose className="size-4.5" />
          </button>
        )}
      </div>

      {/* `min-h-0` is what actually lets this shrink below its content height —
          a flex child's default `min-height: auto` would otherwise size it to
          the full nav list and push the overflow past the rail's bottom edge
          instead of scrolling it. */}
      <div className="darkify-rail-scroll flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden pb-4">
        {nav.map((node) =>
          node.children.length ? (
            <NavGroup
              key={node.id}
              id={node.id}
              title={node.title}
              collapsed={collapsed}
              // `expanded` holds at most one open group id (accordion), so
              // only one group renders its children at a time.
              open={expanded === node.id}
              hasActive={activeSection === node.id}
              // Parent click: navigate to the section with no tab. resolveSection
              // then picks the first visible tab — that's the "first submenu item
              // becomes active and loads its page" behavior.
              onActivate={() => select(node.id, null)}
            >
              {node.children.map((child) => (
                <NavItem
                  key={child.id}
                  id={child.id}
                  title={child.title}
                  active={activeSection === node.id && activeTab === child.id}
                  onClick={() => select(node.id, child.id)}
                  nested
                />
              ))}
            </NavGroup>
          ) : (
            <NavItem
              key={node.id}
              id={node.id}
              title={node.title}
              collapsed={collapsed}
              active={activeSection === node.id}
              onClick={() => select(node.id, null)}
            />
          ),
        )}
      </div>

      <RailFooter collapsed={collapsed} onNavigate={onAfterSelect} />
    </div>
  );
}

export default function AppSidebar({
  nav,
  activeSection,
  activeTab,
  onSelect,
  expanded,
  mobileOpen,
  setMobileOpen,
}) {
  // Desktop rail collapse (icon-only), persisted so it survives reloads.
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const toggleCollapse = () =>
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
      } catch {
        /* ignore storage failures (private mode, etc.) */
      }
      return next;
    });

  // While the mobile drawer is open, Esc closes it and the page behind it is
  // frozen — the standard drawer contract, so a background scroll doesn't slide
  // the content around under the overlay.
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      html.style.overflow = prevOverflow;
    };
  }, [mobileOpen, setMobileOpen]);

  return (
    <>
      {/* Mobile backdrop — fades rather than popping in/out. */}
      <div
        className="fixed inset-0 z-20 md:hidden"
        onClick={() => setMobileOpen(false)}
        style={{
          background: "rgba(0,0,0,0.3)",
          opacity: mobileOpen ? 1 : 0,
          pointerEvents: mobileOpen ? "auto" : "none",
          transition: `opacity ${D} ${E}`,
        }}
      />

      {/* Desktop rail — a fixed width, always expanded. It sticks below the app
          header (see `.darkify-rail-sticky` in index.css, which gives it
          `height: calc(100vh - 32px)` so it fills the viewport edge to edge and
          never more). The brand header stays pinned and a nav list taller than
          the remaining space scrolls inside RailBody's own scroll region — the
          page no longer scrolls the logo away with it. This does NOT drag the
          content column along — SettingsPage's flex row uses `items-start`, so
          the rail's height is independent of how tall the active tab's own
          content happens to be. `overflow: hidden` (both axes explicit): the
          rail must not become a scroll container of its own — that's the
          sticky/scroll-container conflict documented in index.css. */}
      <nav
        className="darkify-rail-sticky hidden shrink-0 bg-card md:block border-r"
        style={{
          width: collapsed ? RAIL_COLLAPSED : RAIL_EXPANDED,
          overflow: "hidden",
          transition: `width ${D} ${E}`,
        }}
      >
        <RailBody
          nav={nav}
          activeSection={activeSection}
          activeTab={activeTab}
          onSelect={onSelect}
          expanded={expanded}
          collapsed={collapsed}
          onToggleCollapse={toggleCollapse}
        />
      </nav>

      {/* Mobile rail — slides in from the left over the content. `darkify-mobile-rail`
          (index.css) offsets its top below the wp-admin bar so the "Darkify"
          header isn't clipped under the fixed bar; `inset-y-0` (top:0) is dropped
          so that CSS top/bottom win. The transform + shared duration give the
          smooth slide; the backdrop above fades in step. */}
      <nav
        className="darkify-mobile-rail fixed left-0 z-30 w-64 border-r bg-card md:hidden"
        style={{
          transform: mobileOpen ? "translateX(0)" : "translateX(-100%)",
          transition: `transform ${D} ${E}`,
          willChange: "transform",
        }}
      >
        <RailBody
          nav={nav}
          activeSection={activeSection}
          activeTab={activeTab}
          onSelect={onSelect}
          expanded={expanded}
          mobile
          onAfterSelect={() => setMobileOpen(false)}
        />
      </nav>
    </>
  );
}
