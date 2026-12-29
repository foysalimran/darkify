import { isVisible } from "@/lib/dependency";
import { sectionTabOf } from "@/lib/navModel";

/**
 * Global settings search — a Cmd/Ctrl+K "jump to setting" palette, the same
 * feature the "Get a Quote for WooCommerce" plugin's admin has. That plugin's
 * version is a hand-authored, ~85-entry static array kept in sync with its
 * settings UI by hand. Darkify's whole admin is already schema-driven (the
 * REST layer serves sections → tabs → fields as data — see AbstractRestController
 * and lib/navModel.js), so the index here is built by walking that SAME schema
 * instead of duplicating it by hand: it can never drift out of sync with the
 * fields actually on screen.
 *
 * Each entry:
 *   id       - the field's own id, e.g. "enable_dark_mode_switch". Doubles as
 *              the DOM id FieldRenderer puts on that field's row (see
 *              components/fields/FieldRenderer.jsx), which is what lets the
 *              palette scroll straight to it after navigating.
 *   title    - the field's own title (what's actually typed against).
 *   subtitle - the nearest labelled group above it: the enclosing `heading`
 *              field in a flat tab (mirroring how the page visually groups
 *              fields under one), or the enclosing `fieldset`'s own title for
 *              a nested field (e.g. "Pick a Time"). Falls back to the tab/
 *              section title when nothing more specific applies.
 *   badge    - the top-level section title (Controls, Switches, Colors, …).
 *   sectionId, tabId - what to navigate to on selection.
 */

const SKIP_TYPES = new Set([
  "section_tab",
  "heading",
  "subheading",
  "notice",
  "submessage",
  "ta_help",
  "preview",
  "shortcode",
  "license",
  "backup",
]);

function headingText(field) {
  if (field.title) return field.title;
  if (field.content) return String(field.content).replace(/<[^>]*>/g, "").trim();
  return "";
}

function walkFields(fields, ctx, results, values) {
  let currentGroup = ctx.group;
  (fields || []).forEach((field) => {
    if (!field || typeof field !== "object") return;

    if (field.type === "heading" || field.type === "subheading") {
      const text = headingText(field);
      if (text) currentGroup = text;
      return;
    }

    // Skip whatever the field's own `dependency` currently hides — e.g. only
    // the currently-selected color preset's Background/Text/Input/Border/
    // Button fields are indexed, not all 11 presets' worth of same-titled
    // fields at once, which would otherwise show as confusing duplicate
    // "Background" results with no way to tell them apart.
    if (!isVisible(field.dependency, values || {})) return;

    if (SKIP_TYPES.has(field.type)) return;

    if (field.id && field.title) {
      results.push({
        id: field.id,
        title: field.title,
        // Subtitle is the tab the field lives on (e.g. "Frontend", "Admin") —
        // the section grouping the user recognises — not the in-page heading
        // band above it. `currentGroup` is still tracked for potential future
        // use but no longer surfaced here.
        subtitle: ctx.tabTitle || ctx.badge,
        badge: ctx.badge,
        sectionId: ctx.sectionId,
        tabId: ctx.tabId,
      });
    }

    // Recurse into a fixed, single-instance nested group (`fieldset`) — but
    // NOT `repeater`/`group`, whose fields repeat per-row and have no single
    // stable id to jump to (only the repeater's own id, already indexed above
    // if it has a title, is a meaningful search target). A fieldset's children
    // evaluate their own `dependency` against ITS scoped value object, not the
    // outer one (matching FieldsetField's own storage nesting).
    if (field.type === "fieldset" && Array.isArray(field.fields)) {
      const nested =
        values && typeof values === "object" && field.id
          ? values[field.id]
          : undefined;
      walkFields(
        field.fields,
        { ...ctx, group: field.title || currentGroup },
        results,
        nested && typeof nested === "object" ? nested : {},
      );
    }
  });
}

/**
 * Build the full, flat search index from the REST schema (all sections/tabs),
 * filtered against the CURRENT form values so only fields actually reachable
 * right now (given every `dependency` in play) are indexed.
 */
export function buildSearchIndex(schema = [], values = {}) {
  const results = [];

  schema.forEach((section) => {
    if (!section || typeof section !== "object") return;
    const tab = sectionTabOf(section);

    if (tab) {
      (tab.tabs || []).forEach((t) => {
        walkFields(
          t.fields,
          { badge: section.title, sectionId: section.id, tabId: t.id, tabTitle: t.title, group: t.title },
          results,
          values,
        );
      });
      // Fields declared outside the section_tab wrapper (e.g. a lead notice)
      // render above every tab — index them against the section itself, no tab.
      const lead = (section.fields || []).filter((f) => f !== tab);
      walkFields(
        lead,
        { badge: section.title, sectionId: section.id, tabId: null, tabTitle: section.title, group: section.title },
        results,
        values,
      );
    } else {
      walkFields(
        section.fields,
        { badge: section.title, sectionId: section.id, tabId: null, tabTitle: section.title, group: section.title },
        results,
        values,
      );
    }
  });

  return results;
}

/** Plain case-insensitive substring match over title + subtitle + badge. */
export function filterSearchIndex(index, query) {
  const q = query.trim().toLowerCase();
  if (!q) return index;
  return index.filter((entry) =>
    `${entry.title} ${entry.subtitle} ${entry.badge}`.toLowerCase().includes(q),
  );
}
