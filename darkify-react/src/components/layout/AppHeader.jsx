import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  LifeBuoy,
  Menu,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useSettings } from "@/lib/settingsStore";
import { buildNav } from "@/lib/navModel";
import { navIcon } from "@/lib/navIcons";
import { HELP_ROUTE } from "@/routes";
import { cn } from "@/lib/utils";
import { __ } from "@/lib/i18n";

/**
 * The admin header — Darkify's whole navigation, modelled on Chat Help Pro's
 * AppHeader (same dropdown interaction, same FluentCRM-style underline tabs, same
 * desktop-bar / mobile-sheet split).
 *
 * It replaces the old in-card section rail: the settings sections are now the
 * header's top-level items and each section's inner tabs are its dropdown
 * children, so the nav that used to live in the sidebar reads across the top
 * instead. The model is still derived from the REST schema via `buildNav()` — the
 * exact same source the rail used — so sections/tabs (and any `dependency` that
 * hides one) stay in lockstep with the PHP config without being declared twice.
 *
 * Routes are unchanged: a section is `/<sectionId>` and a tab is
 * `/<sectionId>?tab=<tabId>`, which is what SettingsPage already reads.
 */

const cfg = (typeof window !== "undefined" && window.darkifyAdmin) || {};

const DOCS_URL = cfg.docsUrl || "https://darkifywp.com/docs/";
const SUPPORT_URL =
  cfg.supportUrl || "https://themeatelier.net/create-support-ticket/";

/**
 * Darkify's brand mark — the same sun glyph the WordPress menu icon uses (see
 * `menu_icon` in src/Admin/Views/DarkifyProOptions.php), inlined so the header
 * logo and the WP admin menu icon are literally the same artwork. `currentColor`
 * lets the surrounding chip colour it.
 */
function IconDarkify() {
  return (
    <svg
      width="20"
      height="20"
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
 * Left section: the logo ONLY (no plugin name), linking to the dashboard —
 * i.e. the app root, which redirects to the default section.
 */
function Brand() {
  return (
    <Link
      to="/"
      aria-label={__("Darkify dashboard", "darkify")}
      className="flex shrink-0 items-center"
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
        <IconDarkify />
      </span>
    </Link>
  );
}

/** FluentCRM-style nav item: full-height tab with a primary underline indicator
 *  on the active route. Used by both plain links and dropdown triggers. */
const navItemClass = (active) =>
  cn(
    "relative inline-flex h-16 flex-row items-center gap-1.5 whitespace-nowrap rounded-none px-3 py-0 text-sm font-medium transition-colors bg-transparent hover:bg-transparent focus:bg-transparent focus:outline-none cursor-pointer no-underline",
    "after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:transition-colors",
    active
      ? "text-primary after:bg-primary"
      : "text-muted-foreground hover:text-foreground after:bg-transparent",
  );

/** Vertical, pill-style item used for the sheet's footer links (Support, Docs). */
const mobileItemClass = (active) =>
  cn(
    "block rounded-md px-3 py-2.5 text-sm font-medium no-underline transition-colors",
    active
      ? "bg-primary/10 text-primary"
      : "text-muted-foreground hover:bg-accent hover:text-foreground",
  );

/*
 * The mobile sheet's nav rows deliberately reuse the in-app rail's visual
 * language verbatim (see NavItem/NavGroup in AppSidebar) so the two navigations
 * don't read as two different products. Full-bleed rows, no rounding, and — the
 * detail that matters most — submenu items are NEVER given a filled background:
 * their active state is a left border only, which is why each child carries its
 * own `border-l-2` rather than the parent drawing one continuous line. That is
 * what lets the active child's segment darken in place.
 */

/** A top-level row: a section trigger, or a leaf like Get Help. */
const mobileNodeClass = (active) =>
  cn(
    "flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left text-sm no-underline transition-colors duration-150 focus:outline-none focus:shadow-none",
    active
      ? "bg-accent font-medium text-foreground"
      : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
  );

/** A nested tab row. `py-2.5` rather than the rail's `py-1.5`: same look, but a
 *  finger-sized target — the rail is a pointer-only surface, this isn't. */
const mobileSubClass = (active) =>
  cn(
    "ml-4 flex items-center gap-3 border-l-2 py-2.5 pr-4 pl-4 text-sm no-underline transition-colors duration-150",
    active
      ? "border-primary font-medium text-foreground"
      : "border-border text-muted-foreground hover:border-gray-400 hover:text-foreground",
  );

/** The route for a section, and for one of its tabs. */
const sectionPath = (id) => `/${id}`;
const tabPath = (sectionId, tabId) => `/${sectionId}?tab=${tabId}`;

/**
 * Sections kept OUT of the header — hidden here only, not from the app.
 *
 * License still has its section, its `/license` route and its page, and is still
 * listed in the in-card rail; this only drops it from the top bar. Filtered here
 * rather than in `buildNav()` on purpose: that model also feeds the rail, so
 * hiding it there would remove it from both.
 */
const HEADER_HIDDEN_SECTIONS = new Set(["license"]);

/**
 * Turn the schema nav into the header model, and append Get Help.
 *
 * Help is NOT a schema section (it is a dedicated React page — see PAGE_OVERRIDES
 * in routes.js), so it has no entry in the REST-driven nav model; it is also
 * reachable from its own WP "Get Help" submenu (see routes.js's HELP_SLUG and
 * WpMenuBridge.jsx), but the header is kept in sync with that same route rather
 * than depending on it, so it is appended here as a plain item too.
 *
 * Returns `loading` alongside the model, because the two halves of that model do
 * NOT arrive together: the sections come from the REST schema, while Get Help is
 * a local constant. Until the fetch resolves `buildNav()` yields nothing, so
 * appending Help unconditionally made it the ONLY item on the first paint — the
 * whole navigation reduced to a lone "Get Help" for a beat, then everything else
 * popping in around it. An empty model while loading lets the header hold a
 * skeleton instead, so the real nav arrives in one piece.
 *
 * Memoised on its inputs: `buildNav()` rebuilds the entire tree on every call,
 * and a fresh array identity each render would re-render both navs (and reset
 * the mobile sheet's accordion) for no reason.
 */
function useHeaderNav() {
  const { schema, values, loading } = useSettings();

  const nav = useMemo(() => {
    if (loading) return [];
    return buildHeaderNav(schema, values);
  }, [schema, values, loading]);

  return { nav, loading };
}

function buildHeaderNav(schema, values) {
  return [
    ...buildNav(schema, values)
      .filter((section) => !HEADER_HIDDEN_SECTIONS.has(section.id))
      .map((section) => ({
        key: section.id,
        to: sectionPath(section.id),
        label: section.title,
        sectionId: section.id,
        children: (section.children || []).map((tab) => ({
          key: `${section.id}:${tab.id}`,
          to: tabPath(section.id, tab.id),
          label: tab.title,
          sectionId: section.id,
          tabId: tab.id,
        })),
      })),
    { key: "help", to: HELP_ROUTE, label: __("Get Help", "darkify") },
  ];
}

/**
 * Active-state helpers.
 *
 * A top-level item is active whenever the route is in its section, regardless of
 * which tab is open. A child is active only when its own tab is the open one —
 * and, so the first child doesn't look unselected on a bare `/<section>` URL
 * (SettingsPage falls back to the first tab when `?tab=` is absent), the first
 * child also counts as active in that case. This mirrors what the rail did.
 */
const isSectionActive = (pathname, sectionId) =>
  pathname === `/${sectionId}` || pathname.startsWith(`/${sectionId}/`);

function isTabActive(pathname, activeTabParam, child, isFirstChild) {
  if (!isSectionActive(pathname, child.sectionId)) return false;
  if (!activeTabParam) return isFirstChild;
  return activeTabParam === child.tabId;
}

/** A plain top-level nav link (a section with no tabs, or Get Help). */
function NavItem({ item, pathname }) {
  const active = item.sectionId
    ? isSectionActive(pathname, item.sectionId)
    : pathname === item.to || pathname.startsWith(`${item.to}/`);
  return (
    <Link
      to={item.to}
      aria-current={active ? "page" : undefined}
      className={navItemClass(active)}
    >
      {item.label}
    </Link>
  );
}

/**
 * A section rendered as a dropdown of its tabs, built on the shared DropdownMenu
 * (Radix, portaled → never clipped). Opens on hover AND click, with a short
 * close-delay so the pointer can travel from the trigger onto the panel (hover
 * bridge), and closes on navigation. `modal={false}` keeps hover from locking
 * page scroll. This is Chat Help Pro's NavDropdown behaviour, unchanged.
 */
function NavDropdown({ item, pathname, activeTabParam }) {
  const [open, setOpen] = useState(false);
  const timer = useRef(null);
  const location = useLocation();
  const active = isSectionActive(pathname, item.sectionId);

  const cancel = () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  };
  const openNow = () => {
    cancel();
    setOpen(true);
  };
  const closeSoon = () => {
    cancel();
    timer.current = setTimeout(() => setOpen(false), 160);
  };

  // Close after a navigation (e.g. a child link was clicked) and clean up.
  useEffect(() => setOpen(false), [location.pathname, location.search]);
  useEffect(() => cancel, []);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-expanded={open}
          onMouseEnter={openNow}
          onMouseLeave={closeSoon}
          className={cn(navItemClass(active), "gap-1")}
        >
          {item.label}
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "size-3.5 shrink-0 transition-transform duration-200",
              open && "rotate-180",
            )}
          />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={0}
        onMouseEnter={openNow}
        onMouseLeave={closeSoon}
        onCloseAutoFocus={(e) => e.preventDefault()}
        className="w-52"
      >
        {item.children.map((child, i) => {
          const childActive = isTabActive(
            pathname,
            activeTabParam,
            child,
            i === 0,
          );
          return (
            <DropdownMenuItem
              key={child.key}
              asChild
              className={cn(
                childActive && "bg-accent font-medium text-primary border-none",
              )}
            >
              <Link
                to={child.to}
                aria-current={childActive ? "page" : undefined}
                className="text-muted-foreground hover:text-foreground"
              >
                {child.label}
              </Link>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Desktop nav bar (≥1024px). Hidden on mobile, where the sheet takes over. */
function DesktopNav({ nav, pathname, activeTabParam }) {
  return (
    <nav className="hidden min-w-0 flex-1 items-center justify-center lg:flex">
      {nav.map((item) =>
        item.children?.length ? (
          <NavDropdown
            key={item.key}
            item={item}
            pathname={pathname}
            activeTabParam={activeTabParam}
          />
        ) : (
          <NavItem key={item.key} item={item} pathname={pathname} />
        ),
      )}
    </nav>
  );
}

/**
 * A collapsible section in the mobile sheet — the accordion equivalent of the
 * desktop dropdown, and the same interaction the in-app rail uses (AppSidebar's
 * NavGroup): icon, label, and a chevron that rotates as it opens.
 *
 * The trigger is a `<Link>`, not a button, because opening a section must also
 * *go* there: tapping a parent navigates to its first tab while expanding it, so
 * a section is never a dead end that only reveals more taps. It deliberately is
 * NOT wrapped in `SheetClose` — the sheet stays open so the newly expanded
 * submenu (with its first item now active) is actually visible. Only the leaf
 * links below close it.
 *
 * Open/close animates with the grid `0fr → 1fr` technique (see NavGroupPanel in
 * AppSidebar) so nothing jumps, and `inert` keeps the clipped-away links out of
 * the tab order while closed.
 */
function MobileNavGroup({
  item,
  open,
  onToggle,
  pathname,
  activeTabParam,
  firstChildTo,
}) {
  const Icon = navIcon(item.sectionId);
  const active = isSectionActive(pathname, item.sectionId);
  return (
    <div>
      <Link
        to={firstChildTo}
        onClick={onToggle}
        aria-expanded={open}
        className={mobileNodeClass(active)}
      >
        <Icon className="size-4 shrink-0" aria-hidden="true" />
        <span className="flex-1">{item.label}</span>
        <ChevronRight
          aria-hidden="true"
          className={cn(
            "size-3.5 shrink-0 text-muted-foreground/50 transition-transform duration-200",
            open && "rotate-90",
          )}
        />
      </Link>
      <div
        style={{
          display: "grid",
          gridTemplateRows: open ? "1fr" : "0fr",
          transition: "grid-template-rows 200ms ease",
        }}
        inert={!open}
        aria-hidden={!open}
      >
        <div style={{ overflow: "hidden", minHeight: 0 }}>
          <div className="flex flex-col">
            {item.children.map((child, i) => {
              const childActive = isTabActive(
                pathname,
                activeTabParam,
                child,
                i === 0,
              );
              const ChildIcon = navIcon(child.tabId);
              return (
                <SheetClose asChild key={child.key}>
                  <Link
                    to={child.to}
                    aria-current={childActive ? "page" : undefined}
                    className={mobileSubClass(childActive)}
                  >
                    <ChildIcon className="size-4 shrink-0" aria-hidden="true" />
                    <span>{child.label}</span>
                  </Link>
                </SheetClose>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * A leaf entry in the mobile sheet: a section with no tabs, or Get Help. Same
 * icon-and-label shape as a group trigger, minus the chevron, and it closes the
 * sheet on the way out.
 *
 * `active` is resolved once and drives both the styling and `aria-current`. They
 * used to be computed separately, and the `aria-current` copy always went
 * through `isSectionActive()` — which Get Help has no `sectionId` for, so the
 * one item most likely to be open was the one never announced as current.
 */
function MobileNavLink({ item, pathname }) {
  const Icon = navIcon(item.sectionId || item.key);
  const active = item.sectionId
    ? isSectionActive(pathname, item.sectionId)
    : pathname === item.to || pathname.startsWith(`${item.to}/`);
  return (
    <SheetClose asChild>
      <Link
        to={item.to}
        aria-current={active ? "page" : undefined}
        className={mobileNodeClass(active)}
      >
        <Icon className="size-4 shrink-0" aria-hidden="true" />
        <span className="flex-1">{item.label}</span>
      </Link>
    </SheetClose>
  );
}

/** Mobile nav (≤1023px): a hamburger opening a slide-in sheet that mirrors the
 *  Chat Help sidebar — a logo/title header over accordion sections. */
function MobileNav({ nav, pathname, activeTabParam, loading = false }) {
  const [open, setOpen] = useState(false);

  // The section the current route is in — the group that should already be open.
  const activeSectionId =
    nav.find((item) => item.sectionId && isSectionActive(pathname, item.sectionId))
      ?.sectionId ?? null;

  // One id, so opening a group closes whichever was open (accordion). Seeded
  // from the route: on open, and whenever navigation moves to another section,
  // that section is the expanded one — which keeps the parent tap that navigates
  // and the group that ends up open in agreement.
  const [expanded, setExpanded] = useState(activeSectionId);
  useEffect(() => {
    if (open) setExpanded(activeSectionId);
  }, [open, activeSectionId]);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className="lg:hidden"
          aria-label={__("Open menu", "darkify")}
        >
          <Menu />
        </Button>
      </SheetTrigger>
      {/* `darkify-mobile-sheet` insets the panel below the wp-admin bar — the sheet
          is portaled to <body> and pinned to the viewport top, so without it the
          header sits under the bar and the title/close button get clipped. */}
      <SheetContent
        side="right"
        className="darkify-mobile-sheet w-72 gap-0 overflow-y-auto p-0"
      >
        {/* Logo + name on the left, the sheet's own close button on the right —
            the same 16px-padded, bottom-bordered header bar the Chat Help rail
            uses. `pr-12` keeps the title clear of that close button. */}
        <SheetHeader className="flex-row items-center gap-2.5 space-y-0 border-b p-4 pr-12">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <IconDarkify />
          </span>
          <SheetTitle className="m-0 truncate text-base font-semibold">
            {__("Darkify", "darkify")}
          </SheetTitle>
          <SheetDescription className="sr-only">
            {__("Main navigation", "darkify")}
          </SheetDescription>
        </SheetHeader>
        <nav className="flex flex-col py-2">
          {loading
            ? Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 px-4 py-3">
                  <Skeleton className="size-4 shrink-0 rounded" />
                  <Skeleton className="h-4 w-32 rounded" />
                </div>
              ))
            : nav.map((item) =>
                item.children?.length ? (
                  <MobileNavGroup
                    key={item.key}
                    item={item}
                    open={expanded === item.sectionId}
                    onToggle={() =>
                      setExpanded((cur) =>
                        cur === item.sectionId ? null : item.sectionId,
                      )
                    }
                    pathname={pathname}
                    activeTabParam={activeTabParam}
                    firstChildTo={item.children[0].to}
                  />
                ) : (
                  <MobileNavLink
                    key={item.key}
                    item={item}
                    pathname={pathname}
                  />
                ),
              )}
        </nav>
        {/* The right-hand actions again, so they're reachable on mobile too. */}
        <div className="flex flex-col gap-1 border-t p-3">
          <a
            href={SUPPORT_URL}
            target="_blank"
            rel="noreferrer"
            className={mobileItemClass(false)}
          >
            {__("Support", "darkify")}
          </a>
          <a
            href={DOCS_URL}
            target="_blank"
            rel="noreferrer"
            className={mobileItemClass(false)}
          >
            {__("Docs", "darkify")}
          </a>
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** Right section: Support and Docs, pointing at Darkify's existing pages. */
function HeaderLinks() {
  return (
    <div className="hidden items-center gap-1 sm:flex">
      <Button
        asChild
        variant="ghost"
        size="sm"
        className="text-muted-foreground"
      >
        <a href={SUPPORT_URL} target="_blank" rel="noreferrer">
          <LifeBuoy />
          {__("Support", "darkify")}
        </a>
      </Button>
      <Button
        asChild
        variant="ghost"
        size="sm"
        className="text-muted-foreground"
      >
        <a href={DOCS_URL} target="_blank" rel="noreferrer">
          <BookOpen />
          {__("Docs", "darkify")}
        </a>
      </Button>
    </div>
  );
}

/**
 * The nav's placeholder while the schema loads.
 *
 * Sized to sit inside the header's own row (no height of its own that could
 * shift layout), it stands in for the whole navigation so nothing renders
 * piecemeal — the real items then replace it all at once. Desktop-only, matching
 * DesktopNav's `lg:flex`; on mobile the nav is a single hamburger with nothing to
 * pre-render.
 */
function NavSkeleton() {
  return (
    <div
      className="hidden min-w-0 flex-1 items-center justify-center gap-6 lg:flex"
      aria-hidden="true"
    >
      {Array.from({ length: 6 }).map((_, i) => (
        <Skeleton key={i} className="h-4 w-16 rounded-md" />
      ))}
    </div>
  );
}

function AppHeaderContent() {
  const { nav, loading } = useHeaderNav();
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const activeTabParam = searchParams.get("tab");

  return (
    // `darkify-app-header` (index.css) owns the sticky offset: the wp-admin bar is
    // position:fixed and 32px tall on desktop, so the header must stick BELOW it
    // at `top: 32px` — a plain `top-0` would slide it under the admin bar as the
    // page scrolls. Below 782px the admin bar turns position:absolute and scrolls
    // away, so that rule drops the offset back to 0. Deliberately NO `top-*`
    // utility here, so the offset lives in exactly one place (same as Chat Help
    // Pro's header).
    <header className="darkify-app-header sticky z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b bg-card px-4 sm:gap-4 sm:px-6">
      <div className="flex min-w-0 items-center">
        <Brand />
      </div>
      {loading ? (
        <NavSkeleton />
      ) : (
        <DesktopNav
          nav={nav}
          pathname={pathname}
          activeTabParam={activeTabParam}
        />
      )}
      <div className="flex shrink-0 items-center gap-2">
        <HeaderLinks />
        {/* The hamburger stays put; its sheet just opens to a skeleton until the
            nav is ready, so the header never renders a partial menu. */}
        <MobileNav
          nav={nav}
          pathname={pathname}
          activeTabParam={activeTabParam}
          loading={loading}
        />
      </div>
    </header>
  );
}

export default memo(AppHeaderContent);
