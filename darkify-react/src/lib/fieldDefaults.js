/**
 * Collect `{ [fieldId]: default }` for a fields array, preserving each field's
 * NESTED storage shape — the mirror of `AbstractRestController::collect_defaults()`
 * on the PHP side, so "reset to defaults" writes the same value map the server
 * serves on a fresh install.
 *
 * A `fieldset` stores its children under its own id as a nested object (the
 * shape the frontend and `FieldsetField` read), so its default is BUILT as that
 * nested object rather than flattening child defaults to the top level — which
 * left the fieldset itself value-less and every control empty. `group`/`repeater`
 * stay leaves: they store a LIST of rows and carry their own `default`; their
 * sub-fields are a per-row template (see `emptyRow`), not defaults here.
 * `section_tab` sub-tabs and `accordions` save their fields flat at the top.
 */
export function collectFieldDefaults(fields = [], out = {}) {
  fields.forEach((f) => {
    if (!f || typeof f !== "object") return;
    const { id, type } = f;

    if (type === "fieldset" && id && Array.isArray(f.fields)) {
      const nested = collectFieldDefaults(f.fields, {});
      if (Object.keys(nested).length) out[id] = nested;
      return;
    }

    if ((type === "group" || type === "repeater") && id) {
      out[id] = Array.isArray(f.default) ? f.default : [];
      return;
    }

    if (id) out[id] = f.default ?? "";

    if (Array.isArray(f.tabs)) {
      f.tabs.forEach((t) => collectFieldDefaults(t.fields || [], out));
    }
    if (Array.isArray(f.accordions)) {
      f.accordions.forEach((a) => collectFieldDefaults(a.fields || [], out));
    }
  });
  return out;
}
