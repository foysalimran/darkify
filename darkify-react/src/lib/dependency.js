/**
 * Port of the options-framework field dependency engine.
 *
 * Field config shape: dependency = [keys, operators, values] where each part
 * may be "|"-separated to express multiple AND-ed conditions, e.g.
 *   ["a|b", "==|==", "true|v2"]
 *   ["form_options", "any", "get_proposal,both"]
 */

export function isTruthy(v) {
  return v === true || v === 1 || v === "1" || v === "true" || v === "on";
}

function toArray(v) {
  if (Array.isArray(v)) return v.map(String);
  if (v === undefined || v === null || v === "") return [];
  return [String(v)];
}

/**
 * Reads `key` out of `values`, supporting a dotted path (e.g.
 * "hide_on_mobile.hide_dark_mode_on_mobile") for a value nested inside a
 * `fieldset`'s own scoped object — needed when a field OUTSIDE that fieldset
 * depends on one of its children. A plain key with no dot is a direct lookup,
 * so every existing dependency (none of which use dots) is unaffected.
 */
function getValue(values, key) {
  if (!key.includes(".")) return values[key];
  return key
    .split(".")
    .reduce(
      (acc, part) => (acc && typeof acc === "object" ? acc[part] : undefined),
      values,
    );
}

function evalCondition(current, operator, expected) {
  switch (operator) {
    case "any": {
      const want = String(expected).split(",").map((s) => s.trim());
      const have = toArray(current);
      return want.some((w) => have.includes(w));
    }
    case "not-any": {
      const want = String(expected).split(",").map((s) => s.trim());
      const have = toArray(current);
      return !want.some((w) => have.includes(w));
    }
    case "!=":
      if (expected === "true") return !isTruthy(current);
      if (expected === "false") return isTruthy(current);
      return String(current ?? "") !== String(expected);
    case ">=":
      return parseFloat(current) >= parseFloat(expected);
    case "<=":
      return parseFloat(current) <= parseFloat(expected);
    case ">":
      return parseFloat(current) > parseFloat(expected);
    case "<":
      return parseFloat(current) < parseFloat(expected);
    case "==":
    case "=":
    default:
      if (expected === "true") return isTruthy(current);
      if (expected === "false") return !isTruthy(current);
      return String(current ?? "") === String(expected);
  }
}

/**
 * Returns true when a field should be visible given the current values.
 *
 * Supports both dependency shapes the Codestar configs use:
 *   1. Flat, pipe-separated:  ["a|b", "==|==", "1|v2"]
 *   2. Nested arrays (AND-ed): [["a","==","1"], ["b","==","2"]]
 * In both cases every condition must pass for the field to be visible.
 */
export function isVisible(dependency, values) {
  if (!dependency || !Array.isArray(dependency) || dependency.length < 1) {
    return true;
  }

  // Nested-array form: an array of [key, op, value] condition tuples.
  if (Array.isArray(dependency[0])) {
    return dependency.every((cond) => {
      if (!Array.isArray(cond) || cond.length < 3) return true;
      const key = String(cond[0]).trim();
      const op = String(cond[1] ?? "==").trim();
      const expected = String(cond[2] ?? "").trim();
      return evalCondition(getValue(values, key), op, expected);
    });
  }

  if (dependency.length < 3) {
    return true;
  }

  // Flat, pipe-separated form.
  const keys = String(dependency[0]).split("|");
  const ops = String(dependency[1]).split("|");
  const vals = String(dependency[2]).split("|");

  for (let i = 0; i < keys.length; i++) {
    const key = keys[i].trim();
    const op = (ops[i] ?? ops[0] ?? "==").trim();
    const expected = (vals[i] ?? "").trim();
    if (!evalCondition(getValue(values, key), op, expected)) {
      return false;
    }
  }
  return true;
}

/** The field id(s) a `dependency` array reads, in both supported shapes. */
function dependencyKeys(dependency) {
  if (!dependency || !Array.isArray(dependency) || dependency.length < 1) {
    return [];
  }
  if (Array.isArray(dependency[0])) {
    return dependency
      .filter((cond) => Array.isArray(cond) && cond.length >= 1)
      .map((cond) => String(cond[0]).trim());
  }
  return String(dependency[0])
    .split("|")
    .map((k) => k.trim());
}

/**
 * Every field id that some *other* field's `dependency` reads, anywhere in the
 * schema (sections → section_tab tabs → fieldset/repeater/group sub-fields,
 * recursively). Used to keep auto-save (see FieldRenderer's `Field`) off a
 * switch that drives another field's visibility elsewhere in the admin — even
 * on a different tab — since toggling it is not a self-contained change.
 */
export function collectDependencyTargets(schema = []) {
  const targets = new Set();

  const walkFields = (fields) => {
    (fields || []).forEach((field) => {
      if (!field || typeof field !== "object") return;
      dependencyKeys(field.dependency).forEach((key) => key && targets.add(key));
      if (Array.isArray(field.fields)) walkFields(field.fields);
      if (Array.isArray(field.tabs)) {
        field.tabs.forEach((tab) => {
          dependencyKeys(tab.dependency).forEach((key) => key && targets.add(key));
          walkFields(tab.fields);
        });
      }
    });
  };

  (schema || []).forEach((section) => walkFields(section.fields));
  return targets;
}
