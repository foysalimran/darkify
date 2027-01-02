import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { __ } from "@/lib/i18n";

const cfg = window.darkifyAdmin || {};

/**
 * Two fixed colors, checked for color-blind readers on both backgrounds. Yellow
 * is light mode and violet is dark mode, here and on the dashboard widget.
 */
const SERIES = [
  { key: "dark", label: () => __("Dark mode", "darkify"), swatch: "bg-[#4a3aa7] dark:bg-[#9085e9]" },
  { key: "light", label: () => __("Light mode", "darkify"), swatch: "bg-[#eda100] dark:bg-[#c98500]" },
];

const PERIODS = [
  { days: 30, label: () => __("30 days", "darkify") },
  { days: 90, label: () => __("3 months", "darkify") },
  { days: 365, label: () => __("12 months", "darkify") },
];

const number = (n) => Number(n || 0).toLocaleString();

/** The next clean number at or above the highest column: 10, 20, 50, 100, … */
function axisTop(highest) {
  const power = 10 ** Math.floor(Math.log10(Math.max(highest, 10)));
  return [1, 2, 5, 10].map((n) => n * power).find((n) => n >= highest);
}

function Stat({ label, value }) {
  return (
    <div className="min-w-0">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-xl font-semibold text-foreground">{value}</div>
    </div>
  );
}

/** Stacked columns: page views in dark and light mode per day, week or month. */
function Chart({ columns }) {
  const [active, setActive] = useState(null);
  const top = axisTop(Math.max(...columns.map((c) => c.light + c.dark)));
  const shown = active === null ? null : columns[active];
  const middle = Math.floor((columns.length - 1) / 2);

  return (
    <div className="flex gap-2">
      <div className="relative h-40 w-12 shrink-0 text-right text-[11px] text-muted-foreground tabular-nums">
        <span className="absolute top-0 right-0 -translate-y-1/2">{number(top)}</span>
        <span className="absolute top-1/2 right-0 -translate-y-1/2">{number(top / 2)}</span>
        <span className="absolute right-0 bottom-0 translate-y-1/2">0</span>
      </div>
      <div className="relative min-w-0 flex-1">
        <div className="relative h-40" onMouseLeave={() => setActive(null)}>
          {["top-0", "top-1/2", "bottom-0"].map((at) => (
            <div key={at} className={cn("absolute inset-x-0 h-px bg-border", at)} />
          ))}
          <div className="absolute inset-0 flex items-end">
            {columns.map((c, i) => (
              <div
                key={c.label}
                onMouseEnter={() => setActive(i)}
                className={cn(
                  "flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-[2px] px-px",
                  active === i && "bg-foreground/5",
                )}
              >
                {[...SERIES].reverse().map((s, at) =>
                  c[s.key] > 0 ? (
                    <div
                      key={s.key}
                      className={cn(
                        "w-full max-w-6",
                        s.swatch,
                        (at === 0 || c.light === 0) && "rounded-t",
                      )}
                      style={{ height: `${(c[s.key] / top) * 100}%`, minHeight: 2 }}
                    />
                  ) : null,
                )}
              </div>
            ))}
          </div>
          {shown && (
            <div
              className="pointer-events-none absolute -top-2 z-10 rounded-lg border bg-popover px-3 py-2 text-xs whitespace-nowrap text-popover-foreground shadow-md"
              style={
                active > middle
                  ? { right: `${((columns.length - active) / columns.length) * 100}%` }
                  : { left: `${((active + 1) / columns.length) * 100}%` }
              }
            >
              <div className="mb-1 font-medium">{shown.label}</div>
              {SERIES.map((s) => (
                <div key={s.key} className="flex items-center gap-2">
                  <span className={cn("size-2 rounded-[2px]", s.swatch)} />
                  <span className="flex-1">{s.label()}</span>
                  <span className="tabular-nums">{number(shown[s.key])}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
          <span>{columns[0].label}</span>
          <span>{columns[middle].label}</span>
          <span>{columns[columns.length - 1].label}</span>
        </div>
      </div>
    </div>
  );
}

/** The usage counts under Controls > Frontend, shown while counting is on. */
export function UsageReport() {
  const [days, setDays] = useState(30);
  const [report, setReport] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const url = `${cfg.restUrl}/usage`;
    fetch(`${url}${url.includes("?") ? "&" : "?"}days=${days}`, {
      headers: { "X-WP-Nonce": cfg.nonce },
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error())))
      .then((data) => {
        if (!active) return;
        setReport(data);
        setFailed(false);
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [days]);

  if (failed) {
    return (
      <p className="m-0 px-4 py-4 text-sm text-muted-foreground lg:px-5">
        {__("The counts could not be loaded. Reload the page to try again.", "darkify")}
      </p>
    );
  }
  if (!report) {
    return <div className="h-64" aria-busy="true" />;
  }

  const { totals, columns, share, rate } = report;
  const empty = share === null;

  return (
    <div className="flex flex-col gap-5 px-4 py-4 lg:px-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-wrap gap-x-8 gap-y-3">
          <Stat label={__("Page views in dark mode", "darkify")} value={empty ? "–" : `${number(share)}%`} />
          <Stat label={__("Page views, about", "darkify")} value={number(totals.light + totals.dark)} />
          <Stat label={__("Switched to dark", "darkify")} value={number(totals.to_dark)} />
          <Stat label={__("Switched to light", "darkify")} value={number(totals.to_light)} />
        </div>
        <div className="flex gap-1" role="group" aria-label={__("Period", "darkify")}>
          {PERIODS.map((p) => (
            <Button
              key={p.days}
              type="button"
              size="sm"
              variant={p.days === days ? "secondary" : "ghost"}
              aria-pressed={p.days === days}
              onClick={() => setDays(p.days)}
            >
              {p.label()}
            </Button>
          ))}
        </div>
      </div>

      {empty ? (
        <p className="m-0 rounded-lg bg-muted px-4 py-6 text-center text-sm text-muted-foreground">
          {__("No page views counted in this period yet. Your own visits are not counted.", "darkify")}
        </p>
      ) : (
        <>
          <div className="flex flex-wrap gap-4 text-xs text-foreground">
            {SERIES.map((s) => (
              <span key={s.key} className="flex items-center gap-1.5">
                <span className={cn("size-2.5 rounded-[2px]", s.swatch)} />
                {s.label()}
              </span>
            ))}
          </div>
          <Chart columns={columns} />
          <details className="text-sm">
            <summary className="cursor-pointer text-muted-foreground">
              {__("Show the numbers as a table", "darkify")}
            </summary>
            <div className="mt-2 max-h-64 overflow-auto">
              <table className="w-full text-left text-xs tabular-nums">
                <thead className="text-muted-foreground">
                  <tr>
                    <th className="py-1.5 pr-3 font-medium">{__("Date", "darkify")}</th>
                    <th className="py-1.5 pr-3 font-medium">{__("Dark mode", "darkify")}</th>
                    <th className="py-1.5 pr-3 font-medium">{__("Light mode", "darkify")}</th>
                    <th className="py-1.5 pr-3 font-medium">{__("Switched to dark", "darkify")}</th>
                    <th className="py-1.5 font-medium">{__("Switched to light", "darkify")}</th>
                  </tr>
                </thead>
                <tbody>
                  {[...columns].reverse().map((c) => (
                    <tr key={c.label} className="border-t">
                      <td className="py-1.5 pr-3">{c.label}</td>
                      <td className="py-1.5 pr-3">{number(c.dark)}</td>
                      <td className="py-1.5 pr-3">{number(c.light)}</td>
                      <td className="py-1.5 pr-3">{number(c.to_dark)}</td>
                      <td className="py-1.5">{number(c.to_light)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}

      <p className="m-0 text-xs text-muted-foreground">
        {rate > 1
          ? __("Page views are estimates: a small share is counted and multiplied, which keeps your site fast. Switches are counted at most once per page view. Visits by people who can edit posts are left out.", "darkify")
          : __("Switches are counted at most once per page view. Visits by people who can edit posts are left out.", "darkify")}
      </p>
    </div>
  );
}
