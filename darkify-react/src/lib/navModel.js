import { isVisible } from "@/lib/dependency";

/**
 * Turn the REST schema into the sidebar model + per-section panels.
 *
 * Darkify's config (src/Admin/Views/*.php) registers each top-level section with
 * a single `section_tab` field holding that section's real tabs, optionally
 * preceded by plain fields (e.g. CONTROLS opens with a `notice`). So a section is:
 *
 *   { id: "controls", title: "CONTROLS", fields: [ notice, section_tab{ tabs:[…] } ] }
 *
 * which becomes a sidebar PARENT ("Controls") with one CHILD per inner tab
 * ("Frontend", "Admin"). Sections with no `section_tab` (License, Help) are leaf
 * items with no children.
 *
 * Fields that sit *outside* the `section_tab` are section-level: the old
 * framework rendered them above the tab strip, on every tab. They are returned
 * as `leadFields` and rendered above whichever tab is active, preserving that.
 */

/** Extract the `section_tab` field from a section's fields, if it has one. */
export function sectionTabOf(section) {
  return (section.fields || []).find(
    (f) => f?.type === "section_tab" && Array.isArray(f.tabs),
  );
}

/**
 * Sections that exist in the schema but are NOT listed in the nav.
 *
 * Currently a no-op safety net: Help is a dedicated React page rather than a
 * schema section (Help::options is never registered — see DarkifyProOptions and
 * PAGE_OVERRIDES in routes.js), so nothing matches this. It stays as the one
 * place to hide a section from the nav should one ever need it.
 */
const HIDDEN_SECTIONS = new Set(["help"]);

/**
 * Build the nav tree consumed by the app header (AppHeader): one entry per
 * section, with that section's inner tabs as its dropdown children.
 *
 * Tabs and sections may declare a `dependency`, so the tree is derived from the
 * current values and recomputed as they change — a tab hidden by its dependency
 * must not be reachable from the nav either.
 *
 * @param {Array} schema  Sections from GET /settings/darkify.
 * @param {Object} values Current field values (for dependency evaluation).
 * @returns {Array<{id,title,icon,children:Array<{id,title,icon}>}>}
 */
export function buildNav(schema = [], values = {}) {
  return schema
    .filter((section) => !HIDDEN_SECTIONS.has(section.id))
    .map((section) => {
      const tab = sectionTabOf(section);
      const children = (tab?.tabs || [])
        .filter((t) => isVisible(t.dependency, values))
        .map((t) => ({ id: t.id, title: t.title, icon: t.icon }));
      return {
        id: section.id,
        title: section.title,
        icon: section.icon,
        children,
      };
    });
}

/**
 * Resolve everything needed to render one section at one tab.
 *
 * `tabId` may be null (no `?tab=` in the URL yet) — in which case the section's
 * FIRST visible tab is used. This is what makes clicking a sidebar parent land
 * on its first child, per the nav contract.
 *
 * @returns {{section, tabs, activeTab, leadFields, fields}|null}
 */
export function resolveSection(schema = [], sectionId, tabId, values = {}) {
  const section = schema.find((s) => s.id === sectionId);
  if (!section) return null;

  const sectionTab = sectionTabOf(section);
  const tabs = (sectionTab?.tabs || []).filter((t) =>
    isVisible(t.dependency, values),
  );

  // Section-level fields (everything that isn't the section_tab wrapper).
  const leadFields = (section.fields || []).filter(
    (f) => f !== sectionTab && isVisible(f.dependency, values),
  );

  if (!tabs.length) {
    // Leaf section (License, Help): all its fields render directly.
    return {
      section,
      tabs: [],
      activeTab: null,
      leadFields: [],
      fields: section.fields || [],
    };
  }

  const activeTab = tabs.find((t) => t.id === tabId) || tabs[0];

  return {
    section,
    tabs,
    activeTab,
    leadFields,
    fields: activeTab.fields || [],
  };
}
