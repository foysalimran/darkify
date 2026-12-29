/**
 * Pro-feature lock helpers (non-component side of `@/components/pro/ProLock`).
 *
 * The REST layer stamps the schema it serves the free admin with `pro: true`
 * (a whole field, or a fieldset's children) and `pro_options: [...]` (specific
 * choices inside a field — e.g. the Pro switch styles). These predicates read
 * those flags; the matching UI primitives live in `@/components/pro/ProLock`.
 * Same contract as the Chat Help plugin.
 */

/** Whether `val` is one of a field's Pro-locked option keys. */
export function isProOption(field, val) {
  const locked = field?.pro_options;
  if (!Array.isArray(locked) || !locked.length) return false;
  return locked.map(String).includes(String(val));
}

/** Whether a schema node (field / tab) is Pro-locked. */
export function isPro(node) {
  return Boolean(node?.pro);
}

/**
 * A no-op onChange for locked controls, so a locked field can still render
 * through the normal Control switch without ever mutating the values map.
 */
export const noopChange = () => {};
