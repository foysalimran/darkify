import { useCallback, useEffect, useMemo, useState } from "react";
import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  Check,
  EllipsisVertical,
  Eye,
  Menu,
  RotateCcw,
  Save,
  Search,
  Trash2,
} from "lucide-react";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import FieldRenderer from "@/components/fields/FieldRenderer";
import AppSidebar from "@/components/layout/AppSidebar";
import SettingsSearch from "@/components/SettingsSearch";
import ConfirmDialog from "@/components/ConfirmDialog";
import StickyColumn from "@/components/StickyColumn";
import { UpgradeToProOverlay } from "@/components/pro/ProLock";
import LiveAdminPreviewFrame from "@/components/preview/LiveAdminPreviewFrame";
import LivePreviewToggle from "@/components/preview/LivePreviewToggle";
import { useSettings } from "@/lib/settingsStore";
import { useAdminPalettePreview } from "@/hooks/useAdminPalettePreview";
import { buildNav, resolveSection } from "@/lib/navModel";
import { collectDependencyTargets } from "@/lib/dependency";
import { useLivePreviewVisible } from "@/hooks/useLivePreviewVisible";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useSaveShortcut } from "@/hooks/useSaveShortcut";
import { useSearchShortcut } from "@/hooks/useSearchShortcut";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { __, sprintf } from "@/lib/i18n";

/**
 * The schema-driven settings page — the layout behind every section except Help.
 *
 * One rounded Card holds BOTH the section rail (left, with its own header +
 * collapse toggle) and the content column (right, with a header row carrying the
 * active tab's name and the Save/Reset actions), so the two read as one rounded
 * container rather than the rail floating as a separate full-height sidebar.
 *
 * The rail and the app header (components/layout/AppHeader.jsx) are two views of
 * the SAME model — both are built from `buildNav(schema, values)` — so they can
 * never drift apart: the header gives one-hop access to any section/tab from
 * anywhere, and the rail keeps the current section's tabs visible in place while
 * editing. Both drive the same `/:section?tab=` routes.
 *
 * The rail's own state (which group is expanded) lives here because the rail
 * is part of this card. This component stays mounted while navigating between
 * sections — they all route to SettingsPage — so that state and the fetched
 * settings survive section changes without a reload.
 */

// Sub-tabs whose settings have no frontend rendering to preview — just the
// Admin tab (wp-admin dark mode). Extras used to hold data clean-up/backup
// fields (no frontend effect) but now holds Frontend Iframe Dark Mode, which
// IS previewable, so it's no longer on this list. The Live Preview column is
// hidden entirely on these, and the settings card takes the full width. Ids
// are the tabs' `sanitize_title`d titles (see
// AbstractRestController::normalize_sections()).
const PREVIEWLESS_TABS = ["admin"];

/**
 * Tabs whose toolbar shows an Enabled/Disabled status pill, mapped to the
 * master switch field whose value it reflects.
 */
const TAB_STATUS_FIELD = {
  frontend: "enable_dark_mode_switch",
};

/** One setting-row placeholder — matches the real switcher row: title +
 *  description on the LEFT, toggle on the RIGHT (`justify-between`). */
function SkeletonRow() {
  return (
    <div className="flex items-start justify-between gap-4 px-4 py-4 lg:px-5 lg:py-5">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Skeleton className="h-3.5 w-40" />
        <Skeleton className="h-3 w-full max-w-md" />
      </div>
      <Skeleton className="h-5 w-9 shrink-0 rounded-full" />
    </div>
  );
}

/** One section: an uppercase heading lifted ABOVE its bordered card, with
 *  `rows` divided setting rows inside. */
function SkeletonSection({ headingWidth, rows }) {
  return (
    <div>
      <Skeleton className={cn("mb-2.5 h-2.5", headingWidth)} />
      <div className="flex flex-col divide-y divide-border/60 overflow-hidden rounded-xl border border-border bg-card">
        {Array.from({ length: rows }).map((_, i) => (
          <SkeletonRow key={i} />
        ))}
      </div>
    </div>
  );
}

/**
 * Card-shaped loading state that mirrors the real layout — full-height rail
 * (brand header + nav + Get Help footer), breadcrumb toolbar, centered body of
 * section cards, and (when shown) the Live Preview panel.
 */
function LoadingSkeleton({ showPreview = false }) {
  return (
    <div className="">
      <Card className="overflow-hidden p-0">
        <div className="grid md:min-h-[calc(100vh-32px)] md:grid-cols-[230px_1fr]">
          {/* Rail: brand header + nav rows + Get Help footer. */}
          <div className="flex flex-col border-b bg-card md:border-b-0 md:border-r">
            <div className="flex min-h-15.25 items-center gap-2.5 border-b px-4 py-2">
              <Skeleton className="size-8 shrink-0 rounded-lg" />
              <div className="flex flex-col gap-1.5">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-2 w-10" />
              </div>
            </div>
            <div className="flex-1 py-2">
              {Array.from({ length: 7 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 px-4 py-3">
                  <Skeleton className="size-4 shrink-0 rounded" />
                  <Skeleton className="h-3 w-24" />
                </div>
              ))}
            </div>
            <div className="border-t py-2">
              <div className="flex items-center gap-3 px-4 py-2.5">
                <Skeleton className="size-4 shrink-0 rounded" />
                <Skeleton className="h-3 w-20" />
              </div>
            </div>
          </div>

          {/* Content: toolbar bar + body (+ preview) — mirrors the loaded region. */}
          <div className="min-w-0">
            {/* Toolbar: breadcrumb (kicker + title) left, actions right. */}
            <div className="flex min-h-15.25 items-center justify-between gap-3 border-b bg-card px-4 py-2">
              <div className="flex flex-col gap-1.5">
                <Skeleton className="h-2 w-16" />
                <Skeleton className="h-4 w-28" />
              </div>
              <div className="flex items-center gap-2">
                <Skeleton className="size-8 rounded-md" />
                <Skeleton className="h-8 w-28 rounded-md" />
                <Skeleton className="h-8 w-20 rounded-md" />
                <Skeleton className="size-8 rounded-md" />
              </div>
            </div>

            {/* Body | preview row, matching the loaded layout below the toolbar. */}
            <div
              className={cn(
                showPreview && "flex flex-col items-start lg:flex-row",
              )}
            >
              {/* Body — centered, capped column: a hint line then section cards. */}
              <div className="w-full min-w-0 flex-1">
                <div className="mx-auto w-full max-w-200 p-5">
                  <Skeleton className="mb-6 h-3 w-80 max-w-full" />
                  <div className="flex flex-col gap-7">
                    <SkeletonSection headingWidth="w-24" rows={3} />
                    <SkeletonSection headingWidth="w-28" rows={2} />
                  </div>
                </div>
              </div>

              {/* Live Preview panel placeholder — header bar + stage + note. */}
              {showPreview && (
                <div className="hidden shrink-0 pr-5 lg:block lg:w-95 xl:w-120">
                  <div className="flex flex-col gap-2 overflow-hidden rounded-xl border border-border bg-card py-3">
                    <div className="flex items-center justify-between gap-2 px-3">
                      <Skeleton className="h-3 w-28" />
                      <div className="flex items-center gap-1">
                        {Array.from({ length: 4 }).map((_, i) => (
                          <Skeleton key={i} className="size-6 rounded" />
                        ))}
                      </div>
                    </div>
                    <Skeleton
                      className="w-full rounded-none"
                      style={{ height: "min(560px, calc(100vh - 322px))" }}
                    />
                    <div className="flex flex-col gap-1.5 px-3">
                      <Skeleton className="h-2.5 w-full" />
                      <Skeleton className="h-2.5 w-2/3" />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}

export default function SettingsPage() {
  // Palette pickers show their effect while being chosen, not after a save.
  useAdminPalettePreview();

  const { section: sectionId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabId = searchParams.get("tab");
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();

  const {
    schema,
    values,
    setField,
    save,
    autoSaveField,
    resetFields,
    dirty,
    saving,
    saved,
    loading,
    error,
  } = useSettings();

  // ── Navigation model (the in-card rail) ──────────────────────────────────
  // The same model the app header is built from (see AppHeader), so the two
  // navigations always agree.
  const nav = useMemo(() => buildNav(schema, values), [schema, values]);

  // Field ids that some *other* field's `dependency` reads, anywhere in the
  // schema — a switch on that list drives visibility elsewhere and so is
  // excluded from auto-save (see the eligibility check in FieldRenderer's
  // `Field`), even though the switch itself carries no dependency.
  const dependencyTargetIds = useMemo(
    () => collectDependencyTargets(schema),
    [schema],
  );

  // Every field in the whole schema, flattened — the target for "Reset all
  // settings". Each section's `fields` already nests its tabs/accordions, and
  // `resetFields` → `collectFieldDefaults` walks that nesting, so concatenating
  // the sections' top-level `fields` reaches every stored value.
  const allFields = useMemo(
    () => schema.flatMap((s) => s.fields || []),
    [schema],
  );

  const [mobileOpen, setMobileOpen] = useState(false);
  const [resetSectionConfirmOpen, setResetSectionConfirmOpen] = useState(false);
  const [resetAllConfirmOpen, setResetAllConfirmOpen] = useState(false);

  const [previewVisible, togglePreviewVisible] = useLivePreviewVisible();
  // Mirrors the Live Preview's full-screen state. While it's open the preview
  // column drops out of sticky positioning, so the full-screen panel isn't
  // trapped in the sticky wrapper's stacking context (see StickyColumn).
  const [previewExpanded, setPreviewExpanded] = useState(false);

  // At ≤1200px the inline preview column is too cramped to be useful, so it's
  // dropped there and the same preview opens in a modal instead (below). The
  // desktop (>1200px) inline experience is unchanged.
  const isCompact = useMediaQuery("(max-width: 1200px)");
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  // Standard accordion: at most one group open at a time. `null` means every
  // group is collapsed (only possible transiently — the effect below always
  // opens the group owning the active section).
  const [expanded, setExpanded] = useState(null);

  // Keep the group owning the active section expanded — and every other group
  // collapsed — so a deep link or refresh lands with the active child visible,
  // and switching sections never leaves two groups open at once.
  useEffect(() => {
    if (!sectionId) return;
    setExpanded(sectionId);
  }, [sectionId]);

  const select = useCallback(
    (targetSection, targetTab) => {
      // Re-clicking the already-open parent collapses it — the one case where a
      // parent click is a pure disclosure toggle, since navigating to the section
      // it already shows would be a no-op.
      if (
        !targetTab &&
        targetSection === sectionId &&
        expanded === targetSection &&
        nav.find((n) => n.id === targetSection)?.children.length
      ) {
        setExpanded(null);
        return;
      }
      setExpanded(targetSection);
      navigate(
        targetTab ? `/${targetSection}?tab=${targetTab}` : `/${targetSection}`,
      );
    },
    [sectionId, expanded, nav, navigate],
  );

  // ── Settings search (Cmd/Ctrl+K "jump to setting") ───────────────────────
  const [searchOpen, setSearchOpen] = useState(false);
  useSearchShortcut(() => setSearchOpen(true));

  // Navigating to a search result works like any other sidebar click, plus it
  // carries the target field's id as router location `state` — ephemeral (not
  // a query param — it shouldn't be bookmarkable/shareable, just a one-shot
  // "scroll there once" instruction for the effect below).
  const goToSearchResult = useCallback(
    (entry) => {
      setExpanded(entry.sectionId);
      const path = entry.tabId
        ? `/${entry.sectionId}?tab=${entry.tabId}`
        : `/${entry.sectionId}`;
      navigate(path, { state: { scrollToFieldId: entry.id } });
    },
    [navigate],
  );

  // Once the target tab's fields have rendered, scroll to and flash-highlight
  // the field the search result pointed at. The short delay gives the newly
  // navigated-to tab's FieldRenderer a beat to mount before it's queried by
  // id. Clears the location state afterward so a later refresh/back/forward
  // doesn't repeat the scroll.
  useEffect(() => {
    const targetId = location.state?.scrollToFieldId;
    if (!targetId) return undefined;
    const t = setTimeout(() => {
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.classList.add("darkify-field-highlight");
        setTimeout(() => el.classList.remove("darkify-field-highlight"), 1600);
      }
      navigate(location.pathname + location.search, {
        replace: true,
        state: {},
      });
    }, 120);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state?.scrollToFieldId]);

  // ── Active section / tab content ─────────────────────────────────────────
  const resolved = useMemo(
    () => resolveSection(schema, sectionId, tabId, values),
    [schema, sectionId, tabId, values],
  );
  const activeTabId = resolved?.activeTab?.id ?? null;

  // Live preview of the site's frontend with the current settings applied —
  // shown wherever the settings being edited are visible on the frontend.
  // Hidden where they aren't: the License section and the Tools section (data
  // clean-up / backup — plugin housekeeping, no frontend effect), plus
  // whichever tabs PREVIEWLESS_TABS names (currently just Admin, wp-admin dark
  // mode). Those screens give the settings content the full width instead.
  const showPreview =
    !!sectionId &&
    sectionId !== "license" &&
    sectionId !== "tools" &&
    !PREVIEWLESS_TABS.includes(activeTabId);

  // The inline preview column is desktop-only (>1200px). At ≤1200px the same
  // preview is available through the modal instead, so the inline column and its
  // side-by-side row layout are dropped and the settings body takes full width.
  const showInlinePreview = showPreview && !isCompact;

  // "Open the live preview" links inside a tab's intro hint dispatch this event
  // instead of reaching into preview state directly. Opens (never toggles) it.
  useEffect(() => {
    const openPreview = () => {
      if (!showPreview) return;
      if (isCompact) setPreviewModalOpen(true);
      else if (!previewVisible) togglePreviewVisible();
    };
    window.addEventListener("darkify:open-preview", openPreview);
    return () => window.removeEventListener("darkify:open-preview", openPreview);
  }, [showPreview, isCompact, previewVisible, togglePreviewVisible]);

  // Give the active tab its own permalink. Landing on a section with no `?tab=`
  // (i.e. having clicked a rail parent) resolves to its first tab; writing that
  // back — with `replace`, so it adds no history entry — means refresh,
  // back/forward and link-sharing all behave.
  useEffect(() => {
    if (!activeTabId || tabId === activeTabId) return;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("tab", activeTabId);
        return next;
      },
      { replace: true },
    );
  }, [activeTabId, tabId, setSearchParams]);

  // Sections/tabs swap in entirely different content that can be much shorter
  // than whatever was scrolled to before — e.g. leaving the long grid of
  // colour Presets for the 2-row Scroll Bar tab. Nothing here is a full page
  // navigation, so the browser otherwise keeps the old scroll position,
  // landing past the end of the new, shorter content: read as a leftover
  // blank gap at the bottom with a scrollbar that no longer matches what's on
  // screen. Resetting to the top on every section/tab change is what a normal
  // page load would have done anyway.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [sectionId, activeTabId]);

  // Ctrl/Cmd+S saves from anywhere on the page.
  useSaveShortcut(save, saving);

  if (loading)
    return <LoadingSkeleton showPreview={showInlinePreview && previewVisible} />;

  if (error) {
    return (
      <div className="">
        <Card className="border-destructive/30 bg-destructive/5">
          <div className="p-6 text-sm text-destructive">
            {__("Failed to load settings. Please refresh.", "darkify")}
          </div>
        </Card>
      </div>
    );
  }

  if (!resolved) {
    return (
      <div className="">
        <Card>
          <div className="p-6 text-sm text-muted-foreground">
            {__("This settings section no longer exists.", "darkify")}
          </div>
        </Card>
      </div>
    );
  }

  const { section, activeTab, leadFields, fields } = resolved;

  const saveableFields = fields.filter((f) => f.id && f.type !== "license");

  // A tab where every saveable field is Pro-locked (Advanced → HTML/CSS and
  // Page/Posts Restriction in the free build) is locked as a whole: one
  // Upgrade card over the faded settings instead of a PRO badge on every row.
  // In Darkify Pro nothing is stamped `pro`, so this never fires.
  const tabLocked =
    saveableFields.length > 0 && saveableFields.every((f) => f.pro);

  // Show Save/Reset only where there is something to save: a field that stores a
  // value (has an id) and isn't the license card, which owns its own actions.
  // The Extras tab pairs Backup with a saveable checkbox, so it keeps the button.
  const hasSaveableField = saveableFields.length > 0 && !tabLocked;

  const actions = (
    <div className="flex flex-wrap items-center gap-2">
      {/* Preview control in the toolbar (not floating), beside Save. Above
          1200px it toggles the inline preview column; at ≤1200px, where there's
          no room for that, it opens the preview in a modal instead. */}
      {showPreview &&
        (isCompact ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => setPreviewModalOpen(true)}
          >
            <Eye />
            <span className="hidden sm:inline">
              {__("Live Preview", "darkify")}
            </span>
          </Button>
        ) : (
          <LivePreviewToggle
            visible={previewVisible}
            onToggle={togglePreviewVisible}
            variant="outline"
          />
        ))}
      <Button
        type="button"
        onClick={save}
        disabled={saving || (!dirty && !saved)}
        className="min-w-25"
      >
        {saved ? <Check /> : <Save />}
        {saving
          ? __("Saving…", "darkify")
          : saved
            ? __("Saved", "darkify")
            : __("Save", "darkify")}
      </Button>
      {/* Reset actions collapse into a kebab menu: the everyday "this section"
          reset, plus a destructive "all settings" reset that returns every
          section to its defaults. */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={saving}
            aria-label={__("More actions", "darkify")}
          >
            <EllipsisVertical />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem
            onSelect={() => setResetSectionConfirmOpen(true)}
          >
            <RotateCcw />
            {__("Reset this section", "darkify")}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            onSelect={() => setResetAllConfirmOpen(true)}
          >
            <Trash2 />
            {__("Reset all settings", "darkify")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );

  return (
    <div className="">
      <SettingsSearch
        schema={schema}
        values={values}
        open={searchOpen}
        onOpenChange={setSearchOpen}
        onNavigate={goToSearchResult}
      />
      <ConfirmDialog
        open={resetSectionConfirmOpen}
        onOpenChange={setResetSectionConfirmOpen}
        title={__("Reset Section to Default?", "darkify")}
        description={__(
          "This section's settings will be reset to their default values. This action cannot be undone.",
          "darkify",
        )}
        confirmLabel={__("Yes, Reset Section", "darkify")}
        onConfirm={() =>
          resetFields(fields).then((ok) => {
            if (ok) {
              toast({
                title: __(
                  "This section has been reset to its default values.",
                  "darkify",
                ),
              });
            }
          })
        }
      />
      <ConfirmDialog
        open={resetAllConfirmOpen}
        onOpenChange={setResetAllConfirmOpen}
        title={__("Reset ALL Settings to Default?", "darkify")}
        description={__(
          "Every section's settings will be reset to their default values. This action cannot be undone.",
          "darkify",
        )}
        confirmLabel={__("Yes, Reset All Settings", "darkify")}
        onConfirm={() =>
          resetFields(allFields).then((ok) => {
            if (ok) {
              toast({
                title: __(
                  "All settings have been reset to their default values.",
                  "darkify",
                ),
              });
            }
          })
        }
      />
      {/* One card holds BOTH the section rail (left, starting at the top) and
          the content region (right). Keeping the rail INSIDE the card — rather
          than under a full-width bar — is what puts its "Darkify" header
          level with the toolbar instead of pushed down below it.

          `overflow-clip` (not `overflow-hidden`): both clip the rounded corners,
          but hidden makes the card a scroll container, which would anchor the
          sticky rail/toolbar to the card instead of the viewport. `clip` is not a
          scroll container, so they stick correctly.

          `items-start` on the row below: flex's default `align-items: stretch`
          would otherwise force the content column to match the rail's height
          (or vice versa) even when one side is much shorter — e.g. the rail's
          own nav list next to a two-field tab like Scroll Bar — leaving a block
          of blank space under the shorter side. `items-start` lets each side be
          exactly as tall as its own content; the rail still sticks/scrolls
          correctly beside a much taller tab like Preset via its own CSS (see
          `.darkify-rail-sticky`). */}
      <Card className="relative overflow-clip p-0">
        <div className="darkify-settings-row flex items-start">
          <AppSidebar
            nav={nav}
            activeSection={sectionId}
            activeTab={activeTabId}
            onSelect={select}
            expanded={expanded}
            mobileOpen={mobileOpen}
            setMobileOpen={setMobileOpen}
          />

          <div className="min-w-0 flex-1">
            {/* Toolbar — the active tab's name and Save/Preview/Reset. It spans
                this whole region (the settings body AND the preview column), so
                opening the Live Preview splits the row BELOW it without ever
                shrinking the bar. Sticks under the app header, level with the
                rail's own header across the divider. */}
            <div className="darkify-below-header flex min-h-15.25 flex-wrap items-center justify-between gap-3 border-b bg-card px-4 py-2">
              <div className="flex items-center gap-2">
                {/* Hamburger + "Menu" label in a bordered button so it reads as
                    a tappable menu opener on small screens. */}
                <button
                  type="button"
                  onClick={() => setMobileOpen((o) => !o)}
                  aria-expanded={mobileOpen}
                  className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-input bg-card px-2.5 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-accent md:hidden"
                  aria-label={
                    mobileOpen
                      ? __("Close sections", "darkify")
                      : __("Open sections", "darkify")
                  }
                >
                  <Menu className="size-4" />
                  {__("Menu", "darkify")}
                </button>
                {/* Breadcrumb: section name as a small kicker over the tab title;
                    plus a live status pill for tabs with a master switch. */}
                <div className="flex min-w-0 flex-col">
                  {activeTab && section?.title && (
                    <span className="text-[11px] font-medium uppercase leading-none tracking-wide text-muted-foreground">
                      {section.title}
                    </span>
                  )}
                  <h2 className="m-0 mt-0.5 truncate text-sm font-semibold text-foreground 2xl:text-base">
                    {activeTab ? activeTab.title : section.title}
                  </h2>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => setSearchOpen(true)}
                  aria-label={__("Search settings", "darkify")}
                  title={__("Search settings (Ctrl/Cmd+K)", "darkify")}
                >
                  <Search />
                </Button>
                {hasSaveableField && actions}
              </div>
            </div>

            {/* Body | preview row, below the toolbar. `relative` anchors
                StickyColumn's "stop at the bottom" mode; flex (not grid) so the
                preview's width is a plain animatable number — hiding it collapses
                it to 0 and lets the body reclaim the space. */}
            <div
              className={cn(
                showInlinePreview &&
                  "relative flex flex-col items-start lg:flex-row",
              )}
            >
              <div className="w-full min-w-0 flex-1">
                {/* Centered, capped body — the settings read as one comfortable
                    column (max 800px) like the reference UI. */}
                <div className="mx-auto w-full max-w-200 p-5 pb-10">
                  {/* Section-level fields (declared outside the section_tab,
                      e.g. the CONTROLS notice) render above every tab's fields. */}
                  {leadFields.length > 0 && (
                    <div className="border-b">
                      <FieldRenderer
                        fields={leadFields}
                        values={values}
                        onChange={setField}
                        onAutoSaveField={autoSaveField}
                        dependencyTargetIds={dependencyTargetIds}
                        variant="row"
                      />
                    </div>
                  )}

                  {/* Free build: a Pro-only tab renders its fields behind the
                      upgrade overlay instead of as live controls. `onAutoSaveField`
                      is deliberately omitted on that branch — a locked tab must
                      never commit a value. */}
                  {tabLocked ? (
                    <UpgradeToProOverlay
                      pitch={sprintf(
                        /* translators: %s: settings tab name, e.g. "HTML/CSS Restriction". */
                        __(
                          "Unlock %s and take full control of how dark mode applies across your site with Darkify Pro.",
                          "darkify",
                        ),
                        activeTab ? activeTab.title : section.title,
                      )}
                    >
                      <FieldRenderer
                        fields={fields}
                        values={values}
                        onChange={setField}
                        dependencyTargetIds={dependencyTargetIds}
                        variant="row"
                      />
                    </UpgradeToProOverlay>
                  ) : (
                    <FieldRenderer
                      fields={fields}
                      values={values}
                      onChange={setField}
                      onAutoSaveField={autoSaveField}
                      dependencyTargetIds={dependencyTargetIds}
                      variant="row"
                    />
                  )}
                </div>
              </div>
              {showInlinePreview && (
                // Direct child of the relative flex row (StickyColumn measures
                // its parent). The width + show/hide collapse animation live on
                // the placeholder so it keeps an explicit width even once the
                // overlay goes fixed — otherwise the flex placeholder would
                // collapse to 0 and the preview would vanish on scroll.
                <StickyColumn
                  disabled={previewExpanded}
                  // Rest below the toolbar (admin bar 32px + toolbar ~61px + gap),
                  // so the preview never tucks under it.
                  topOffset={113}
                  className={cn(
                    "pr-5 w-full shrink-0 overflow-hidden opacity-100 transition-[width,opacity] duration-300 ease-in-out",
                    previewVisible ? "lg:w-95 xl:w-120" : "lg:w-0 lg:opacity-0",
                  )}
                >
                  <LiveAdminPreviewFrame
                    values={values}
                    onExpandedChange={setPreviewExpanded}
                  />
                </StickyColumn>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* ≤1200px: the same Live Preview, opened as the frame's own full-screen
          ("expanded") overlay instead of the inline column — the panel is
          measured against #wpcontent so it overlays the admin content area (like
          the reference), with a smooth fade+zoom open/close animation. It's
          `position: fixed`, so it's never clipped by a parent's overflow or
          stacking context. Mounted only while open and only where a preview
          exists, so exactly ONE preview instance runs, live-synced with `values`.
          Exiting (minimise / Esc / click-away) plays the close animation, then
          reports `false`, which unmounts it. */}
      {showPreview && isCompact && previewModalOpen && (
        <LiveAdminPreviewFrame
          values={values}
          autoExpand
          onExpandedChange={(open) => {
            if (!open) setPreviewModalOpen(false);
          }}
        />
      )}
    </div>
  );
}
