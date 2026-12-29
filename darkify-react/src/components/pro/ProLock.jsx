/**
 * Pro-feature locking UI primitives for the free plugin.
 *
 * The free admin renders the *same* schema shape as Darkify Pro so users can
 * see every feature, but anything the REST layer marked Pro-only comes back
 * stamped with `pro: true` (a whole field) or `pro_options: [...]` (specific
 * choices inside a field). These render those as read-only previews: the real
 * control is shown, visually dimmed, non-interactive, and tagged with a "PRO"
 * badge — the same presentation the Chat Help plugin uses for its locked
 * fields.
 *
 * Enforcement is defence-in-depth: even if a locked control were somehow
 * driven, `AbstractRestController::strip_pro_keys()` drops the key server-side,
 * so no Pro-only value is ever persisted.
 *
 * The predicates (`isProOption`, `isPro`, `noopChange`) live in `@/lib/proLock`.
 */

import { Crown } from "lucide-react";

import { cn } from "@/lib/utils";
import { __ } from "@/lib/i18n";

const cfg = (typeof window !== "undefined" && window.darkifyAdmin) || {};

export const UPGRADE_URL =
  cfg.upgradeUrl ||
  "https://darkifywp.com/pricing/?utm_source=darkify_plugin&utm_medium=react_admin&utm_campaign=pro_lock";

/** Small uppercase "PRO" chip. `floating` pins it to a card's top-right corner. */
export function ProBadge({ className, floating = false }) {
  return (
    <span
      aria-label={__("Pro feature", "darkify")}
      className={cn(
        "select-none rounded-[3px] bg-muted px-1 py-1 text-[10px] font-bold uppercase leading-none tracking-wide text-muted-foreground ring-1 ring-inset ring-border",
        floating && "absolute right-1 top-1 z-10 shadow-sm",
        className,
      )}
    >
      {__("Pro", "darkify")}
    </span>
  );
}

/**
 * Make a subtree a read-only preview: dimmed, not focusable, and immune to
 * pointer/keyboard interaction. `inert` also removes descendants from the a11y
 * tree and tab order; pointer-events + tabIndex keep the behaviour correct on
 * browsers that predate it.
 */
export function LockedControl({ children, className }) {
  return (
    <div
      inert=""
      aria-disabled="true"
      tabIndex={-1}
      className={cn(
        "pointer-events-none select-none opacity-60 [&_*]:cursor-not-allowed",
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * "Upgrade to Pro" card — used by the License page in the free build (there is
 * no license to activate in Darkify Lite) and available for any fully-locked
 * surface. Mirrors Chat Help's UpgradeToProOverlay card, inline rather than
 * floated since the free schema locks individual fields, not whole sections.
 */
export function UpgradeToProCard({ title, pitch, className }) {
  return (
    <div
      className={cn(
        "flex w-full flex-col items-center gap-4 rounded-xl border border-border bg-card px-6 py-10 text-center shadow-sm",
        className,
      )}
    >
      <Crown className="size-12 text-orange-500" fill="currentColor" />
      <h2 className="m-0 text-xl font-semibold text-foreground">
        {title || __("Upgrade to Pro", "darkify")}
      </h2>
      <p className="m-0 mx-auto max-w-[46ch] text-sm text-muted-foreground">
        {pitch ||
          __(
            "Unlock advanced dark-mode features and take full control of your site's look with Darkify Pro.",
            "darkify",
          )}
      </p>
      <a
        href={UPGRADE_URL}
        target="_blank"
        rel="noopener noreferrer"
        // `text-primary-foreground` (not a hardcoded `!text-white`): `--primary`
        // flips to a near-white background in dark mode (see index.css's `.dark`
        // tokens), so a fixed white text color landed white-on-near-white —
        // barely readable. The semantic foreground token always contrasts with
        // whatever `--primary` resolves to in either theme.
        className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground no-underline transition-colors hover:bg-black focus:outline-none focus:ring-2 focus:ring-primary dark:hover:bg-primary/90"
      >
        <Crown className="size-4" fill="currentColor" />
        {__("Upgrade to Pro", "darkify")}
      </a>
    </div>
  );
}

/**
 * Whole-surface lock: the real settings stay visible behind a faded, inert
 * layer with the Upgrade card floating over the middle. Used where *every*
 * field of a tab is Pro-only (the Advanced → Restriction tabs in Darkify Lite),
 * where badging each row individually would just be noise.
 */
export function UpgradeToProOverlay({ children, title, pitch }) {
  return (
    <div className="relative">
      <LockedControl className="opacity-45 blur-[1px]">{children}</LockedControl>
      {/* Centred on the panel. The card itself takes pointer events back so the
          Upgrade link stays clickable through the otherwise inert overlay. */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-6">
        <UpgradeToProCard
          title={title}
          pitch={pitch}
          className="pointer-events-auto max-w-96 shadow-lg"
        />
      </div>
    </div>
  );
}
