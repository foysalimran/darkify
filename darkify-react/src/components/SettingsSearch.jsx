import { useEffect, useMemo, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Search, CornerDownLeft } from "lucide-react";

import { cn } from "@/lib/utils";
import { __ } from "@/lib/i18n";
import { buildSearchIndex, filterSearchIndex } from "@/lib/searchIndex";

/**
 * Cmd/Ctrl+K settings search — a "jump to setting" command palette, the same
 * feature the "Get a Quote for WooCommerce" plugin's admin has (spotlight-style
 * modal, arrow-key navigation, Enter/click jumps straight to the field and
 * flash-highlights it, opens on an empty query showing everything). Two things
 * are deliberately different from that plugin's version, to fit Darkify:
 *
 *  - The index is built dynamically from the live schema (see lib/searchIndex.js)
 *    instead of a hand-maintained ~85-entry array, since Darkify's whole admin
 *    is already schema-driven — a hand-kept list would drift the moment a field
 *    moves, the way that plugin's own already has to be manually kept in sync.
 *  - Badges use this admin's own neutral palette (bg-secondary), not a
 *    per-tab rainbow of colours — matching how every other multi-option
 *    control in this admin stays monochrome plus one accent, rather than
 *    introducing a new colour convention just for this one component.
 */
export default function SettingsSearch({
  schema,
  values,
  open,
  onOpenChange,
  onNavigate,
}) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);
  const itemRefs = useRef([]);

  const index = useMemo(
    () => buildSearchIndex(schema, values),
    [schema, values],
  );
  const results = useMemo(() => filterSearchIndex(index, query), [index, query]);

  // Reset query/selection every time the palette opens, and autofocus the
  // input — the short delay matches the reference implementation, giving the
  // open animation/portal mount a beat before stealing focus.
  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
    const t = setTimeout(() => inputRef.current?.focus(), 10);
    return () => clearTimeout(t);
  }, [open]);

  // Selection snaps back to the top whenever the result set changes.
  useEffect(() => {
    setActiveIndex(0);
  }, [results.length, query]);

  useEffect(() => {
    itemRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const select = (entry) => {
    if (!entry) return;
    onNavigate(entry);
    onOpenChange(false);
  };

  const onKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (results.length ? (i + 1) % results.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) =>
        results.length ? (i - 1 + results.length) % results.length : 0,
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      select(results[activeIndex]);
    }
    // Escape closing the whole palette is handled by Radix Dialog itself.
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className={cn(
            "fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]",
            "data-[state=open]:animate-in data-[state=closed]:animate-out",
            "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
          )}
        />
        <DialogPrimitive.Content
          onOpenAutoFocus={(e) => e.preventDefault()}
          className={cn(
            "fixed top-[12vh] left-1/2 z-50 w-[calc(100%-2rem)] max-w-160 -translate-x-1/2",
            "overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-2xl outline-none",
            "data-[state=open]:animate-in data-[state=closed]:animate-out",
            "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
            "data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
          )}
        >
          <DialogPrimitive.Title className="sr-only">
            {__("Search settings", "darkify")}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            {__(
              "Search across every Darkify setting and jump straight to it.",
              "darkify",
            )}
          </DialogPrimitive.Description>

          <div className="flex items-center gap-3 border-b px-4 py-4">
            <Search className="size-5 shrink-0 text-muted-foreground" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={__("Search settings…", "darkify")}
              className="min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground"
            />
            <kbd className="shrink-0 rounded-md border bg-muted px-2 py-1 font-sans text-xs font-medium text-muted-foreground">
              Esc
            </kbd>
          </div>

          <ul className="max-h-105 overflow-y-auto p-2">
            {results.length === 0 && (
              <li className="px-4 py-8 text-center text-sm text-muted-foreground">
                {__("No settings found.", "darkify")}
              </li>
            )}
            {results.map((entry, i) => {
              const active = i === activeIndex;
              return (
                <li key={`${entry.sectionId}-${entry.tabId}-${entry.id}`}>
                  <button
                    ref={(el) => (itemRefs.current[i] = el)}
                    type="button"
                    onMouseEnter={() => setActiveIndex(i)}
                    onClick={() => select(entry)}
                    className={cn(
                      "flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-3 text-left",
                      active ? "bg-accent" : "hover:bg-accent/60",
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-base font-semibold text-foreground">
                        {entry.title}
                      </div>
                      {entry.subtitle && (
                        <div className="mt-0.5 truncate text-sm text-muted-foreground">
                          {entry.subtitle}
                        </div>
                      )}
                    </div>
                    <span className="shrink-0 rounded-md bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
                      {entry.badge}
                    </span>
                    {active && (
                      <CornerDownLeft className="size-4 shrink-0 text-muted-foreground" />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="flex items-center justify-between border-t bg-muted/40 px-4 py-2.5 text-xs text-muted-foreground">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5">
                <kbd className="rounded-md border bg-card px-1.5 py-0.5 font-sans shadow-sm">
                  ↑↓
                </kbd>
                {__("navigate", "darkify")}
              </span>
              <span className="flex items-center gap-1.5">
                <kbd className="rounded-md border bg-card px-1.5 py-0.5 font-sans shadow-sm">
                  ↵
                </kbd>
                {__("go to setting", "darkify")}
              </span>
            </div>
            <kbd className="rounded-md border bg-card px-2 py-0.5 font-sans shadow-sm">
              ⌘K
            </kbd>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
