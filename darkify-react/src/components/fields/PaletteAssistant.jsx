/**
 * Palette generator, contrast check and settings assistant.
 *
 * All three only change the form: the Live Preview shows the result right away
 * and the normal Save button stores it.
 */
import { useId, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Palette, Sparkles } from "lucide-react";

import { ColorField } from "@/components/fields/ColorField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useSettings } from "@/lib/settingsStore";
import { getPresetColors } from "@/lib/presetColors";
import { MIN_CONTRAST, TOKEN_KEYS, readabilityReport, toHex } from "@/lib/contrast";
import { cn } from "@/lib/utils";
import { assistant } from "@/lib/assistant";
import { __, sprintf } from "@/lib/i18n";

const cfg = (typeof window !== "undefined" && window.darkifyAdmin) || {};

const MAX_PROMPT = 500;

/** Starting color when the theme has no brand colors. */
const DEFAULT_COLOR = "#2563eb";

/** POST to an assistant route; throws an Error carrying the server's message. */
async function ask(route, body) {
  let res;
  try {
    res = await fetch(`${cfg.restUrl}/assistant/${route}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-WP-Nonce": cfg.nonce },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(__("Could not reach your website. Check your connection and try again.", "darkify"));
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    throw new Error(data?.message || __("Something went wrong. Please try again.", "darkify"));
  }
  return data;
}

/** Busy and error state around one request at a time. */
function useRequest() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (fn) => {
    setBusy(true);
    setError("");
    try {
      return await fn();
    } catch (e) {
      setError(e.message);
      return null;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

function useApplyPalette() {
  const { setField } = useSettings();
  return (palette) => {
    setField("custom_palette", palette);
    setField("color_pallets", "custom");
  };
}

function ErrorNote({ children }) {
  return (
    <p role="alert" className="m-0 flex items-start gap-1.5 text-sm text-destructive">
      <AlertCircle className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

const styles = () => [
  ["balanced", __("Balanced", "darkify"), __("Near-black, tinted with your color", "darkify")],
  ["soft", __("Soft", "darkify"), __("Lighter gray and dimmer text, less glare", "darkify")],
  ["black", __("True black", "darkify"), __("For OLED screens", "darkify")],
];

export function PaletteGeneratorField({ value }) {
  const { values } = useSettings();
  const apply = useApplyPalette();
  const brand = assistant.brandColors || [];
  const [tab, setTab] = useState("brand");
  const [color, setColor] = useState(brand[0] || DEFAULT_COLOR);
  const [style, setStyle] = useState("balanced");
  const [prompt, setPrompt] = useState("");
  const { busy, error, run } = useRequest();
  const id = useId();

  const generate = async (body) => {
    const data = await run(() => ask("palette", body));
    if (data) apply(data.palette);
  };
  const fromBrand = (nextColor, nextStyle) =>
    generate({ mode: "brand", color: nextColor, style: nextStyle });

  const active = values.color_pallets === "custom" && value?.bg;
  const tabs = [
    ["brand", __("From your brand color", "darkify"), <Palette key="icon" />],
    ["describe", __("Describe it (AI)", "darkify"), <Sparkles key="icon" />],
  ];

  return (
    <div className="flex flex-col gap-4 px-4 py-4 lg:px-5">
      <div role="tablist" aria-label={__("Palette generator", "darkify")} className="flex flex-wrap gap-2">
        {tabs.map(([key, label, icon]) => (
          <Button
            key={key}
            type="button"
            size="sm"
            role="tab"
            id={`${id}-tab-${key}`}
            aria-selected={tab === key}
            aria-controls={`${id}-panel`}
            variant={tab === key ? "default" : "outline"}
            onClick={() => setTab(key)}
          >
            {icon}
            {label}
          </Button>
        ))}
      </div>

      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${tab}`} className="flex flex-col gap-4">
        {tab === "brand" && (
          <>
            {brand.length > 0 && (
              <div className="flex flex-col gap-2">
                <span className="text-sm text-muted-foreground">
                  {__("Colors your website uses:", "darkify")}
                </span>
                <div className="flex flex-wrap gap-2">
                  {brand.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      aria-pressed={toHex(color) === c}
                      aria-label={sprintf(/* translators: %s: hex color. */ __("Use %s", "darkify"), c)}
                      title={c}
                      className={cn(
                        "size-8 cursor-pointer rounded-md ring-1 ring-inset ring-foreground/20 outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring",
                        toHex(color) === c && "outline-2 outline-primary",
                      )}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-color`} className="text-sm font-medium text-foreground">
                {__("Brand color", "darkify")}
              </label>
              <ColorField
                id={`${id}-color`}
                value={color}
                onChange={setColor}
                defaultValue={brand[0] || DEFAULT_COLOR}
                opaque
              />
            </div>

            <fieldset className="m-0 border-0 p-0">
              <legend className="mb-1.5 p-0 text-sm font-medium text-foreground">{__("Look", "darkify")}</legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {styles().map(([key, label, hint]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={style === key}
                    onClick={() => setStyle(key)}
                    className={cn(
                      "flex cursor-pointer flex-col gap-0.5 rounded-lg border-2 bg-card p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                      style === key ? "border-primary" : "border-border hover:border-ring",
                    )}
                  >
                    <span className="text-sm font-semibold text-foreground">{label}</span>
                    <span className="text-xs text-muted-foreground">{hint}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            <div>
              <Button type="button" disabled={busy || !toHex(color)} onClick={() => fromBrand(toHex(color), style)}>
                {busy ? <Loader2 className="animate-spin" /> : <Palette />}
                {__("Make palette", "darkify")}
              </Button>
            </div>
          </>
        )}

        {tab === "describe" && !assistant.available && (
          <p className="m-0 text-sm text-muted-foreground [&_a]:font-medium [&_a]:text-primary [&_a]:underline">
            {assistant.supported ? (
              <>
                {__("This uses the AI provider connected to your WordPress. None is connected yet.", "darkify")}{" "}
                <a href={assistant.connectorsUrl}>{__("Open Settings > Connectors", "darkify")}</a>
              </>
            ) : (
              __(
                "This needs WordPress 7.0 or later with AI turned on. The brand color generator works without AI.",
                "darkify",
              )
            )}
          </p>
        )}

        {tab === "describe" && assistant.available && (
          <>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-prompt`} className="text-sm font-medium text-foreground">
                {__("What should dark mode look like?", "darkify")}
              </label>
              <Textarea
                id={`${id}-prompt`}
                value={prompt}
                maxLength={MAX_PROMPT}
                rows={3}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={__("Example: warm charcoal with our orange for links and buttons", "darkify")}
                aria-describedby={`${id}-note`}
              />
              <span id={`${id}-note`} className="text-xs text-muted-foreground">
                {__("Your text and the website colors are sent to your AI provider. Nothing else is.", "darkify")}
              </span>
            </div>
            <div>
              <Button
                type="button"
                disabled={busy || prompt.trim().length < 3}
                onClick={() => generate({ mode: "describe", prompt: prompt.trim() })}
              >
                {busy ? <Loader2 className="animate-spin" /> : <Sparkles />}
                {busy ? __("Designing…", "darkify") : __("Design palette", "darkify")}
              </Button>
            </div>
          </>
        )}

        {error && <ErrorNote>{error}</ErrorNote>}
      </div>

      {active && (
        <div role="status" className="flex flex-wrap items-center gap-3 border-t border-border/60 pt-4">
          <PaletteSample palette={value} />
          <p className="m-0 min-w-48 flex-1 text-sm text-muted-foreground">
            <strong className="text-foreground">{value.name || __("My palette", "darkify")}</strong>{" "}
            {__("is selected. Check the Live Preview, then save.", "darkify")}
          </p>
        </div>
      )}
      {active && assistant.editable && <PaletteEditor palette={value} onChange={apply} />}
    </div>
  );
}

const editorLabels = () => ({
  bg: __("Page background", "darkify"),
  secondary_bg: __("Card background", "darkify"),
  text_color: __("Text", "darkify"),
  link_color: __("Links", "darkify"),
  link_hover_color: __("Links on hover", "darkify"),
  border_color: __("Borders", "darkify"),
  input_bg: __("Field background", "darkify"),
  input_text_color: __("Field text", "darkify"),
  input_placeholder_color: __("Placeholders", "darkify"),
  btn_bg: __("Button", "darkify"),
  btn_text_color: __("Button text", "darkify"),
  btn_border_color: __("Button border", "darkify"),
  btn_hover_bg: __("Button on hover", "darkify"),
  btn_text_hover_color: __("Button text on hover", "darkify"),
  btn_hover_border_color: __("Button border on hover", "darkify"),
});

/** Every color of the generated palette, for fine-tuning. */
function PaletteEditor({ palette, onChange }) {
  return (
    <div className="flex flex-wrap gap-x-6 gap-y-4">
      {Object.entries(editorLabels()).map(([token, label]) => (
        <div key={token} className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">{label}</span>
          <ColorField
            label={label}
            value={palette[token]}
            onChange={(c) => onChange({ ...palette, [token]: c })}
            opaque
          />
        </div>
      ))}
    </div>
  );
}

/** A tiny page in the palette's own colors. */
function PaletteSample({ palette: p }) {
  return (
    <div
      aria-hidden="true"
      className="flex w-56 flex-col gap-2 rounded-lg p-3 text-xs ring-1 ring-inset ring-foreground/10"
      style={{ backgroundColor: p.bg, color: p.text_color }}
    >
      <div className="rounded-md p-2" style={{ backgroundColor: p.secondary_bg, border: `1px solid ${p.border_color}` }}>
        {__("Text and a", "darkify")} <span style={{ color: p.link_color, textDecoration: "underline" }}>{__("link", "darkify")}</span>
      </div>
      <span
        className="self-start rounded px-2 py-1 font-medium"
        style={{ backgroundColor: p.btn_bg, color: p.btn_text_color, border: `1px solid ${p.btn_border_color}` }}
      >
        {__("Button", "darkify")}
      </span>
    </div>
  );
}

export function ReadabilityField() {
  const { values } = useSettings();
  const apply = useApplyPalette();
  const { busy, error, run } = useRequest();
  const rows = readabilityReport(values);
  const failing = rows.filter((r) => r.passes === false);
  // A color saved as rgba() or hsl() cannot be measured or repaired here.
  const measurable = rows.every((r) => r.ratio !== null);

  const repair = async () => {
    const colors = getPresetColors(values);
    const tokens = Object.fromEntries(
      Object.entries(TOKEN_KEYS).map(([token, key]) => [token, toHex(colors[key])]),
    );
    const data = await run(() =>
      ask("palette", { mode: "repair", colors: { ...tokens, name: __("Readable version", "darkify") } }),
    );
    if (data) apply(data.palette);
  };

  return (
    <div className="flex flex-col gap-3 px-4 py-4 lg:px-5">
      <p className="m-0 text-sm text-muted-foreground">
        {sprintf(
          /* translators: %s: contrast ratio, e.g. 4.5. */
          __("Text needs a contrast of at least %s:1 with its background (WCAG AA). This checks the colors of the selected preset.", "darkify"),
          MIN_CONTRAST,
        )}
      </p>
      <ul className="m-0 grid list-none gap-x-6 gap-y-1.5 p-0 sm:grid-cols-2">
        {rows.map((row) => (
          <li key={row.label} className="m-0 flex items-center gap-2 text-sm">
            {row.passes === false ? (
              <AlertCircle className="size-4 shrink-0 text-destructive" />
            ) : (
              <CheckCircle2 className={cn("size-4 shrink-0", row.passes ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground/40")} />
            )}
            <span className="flex-1 text-foreground">{row.label}</span>
            <span className="font-mono text-xs text-muted-foreground">
              {row.ratio === null ? __("not measured", "darkify") : `${(Math.floor(row.ratio * 100) / 100).toFixed(2)}:1`}
            </span>
            <span className="sr-only">
              {row.passes === null ? "" : row.passes ? __("Passes", "darkify") : __("Too low", "darkify")}
            </span>
          </li>
        ))}
      </ul>
      {failing.length > 0 && measurable && (
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={repair}>
            {busy && <Loader2 className="animate-spin" />}
            {__("Make a readable version", "darkify")}
          </Button>
          <span className="text-xs text-muted-foreground">
            {__("Saves the adjusted colors as My palette. This preset stays as it is.", "darkify")}
          </span>
        </div>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
    </div>
  );
}

/** Put changed settings into a group, keeping the group's other (maybe unsaved) values. */
function mergeInto(current, change) {
  if (!change || typeof change !== "object") return change;
  const out = { ...current };
  Object.entries(change).forEach(([key, val]) => {
    out[key] = mergeInto(out[key], val);
  });
  return out;
}

export function SettingsAssistantField() {
  const { values, setField } = useSettings();
  const [prompt, setPrompt] = useState("");
  const [answer, setAnswer] = useState(null);
  const [applied, setApplied] = useState(false);
  const { busy, error, run } = useRequest();
  const id = useId();

  const submit = async (e) => {
    e.preventDefault();
    if (busy || prompt.trim().length < 3) return;
    setAnswer(null);
    setApplied(false);
    const data = await run(() => ask("settings", { prompt: prompt.trim() }));
    if (data) setAnswer(data);
  };
  const apply = () => {
    Object.entries(answer.values).forEach(([key, val]) => setField(key, mergeInto(values[key], val)));
    setApplied(true);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 px-4 py-4 lg:px-5">
      <label htmlFor={id} className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Sparkles className="size-4" />
        {__("Tell Darkify what you want", "darkify")}
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id={id}
          value={prompt}
          maxLength={MAX_PROMPT}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={__("Example: dark from 8 pm to 6 am, and follow the visitor's device", "darkify")}
          aria-describedby={`${id}-note`}
          className="flex-1"
        />
        <Button type="submit" disabled={busy || prompt.trim().length < 3}>
          {busy && <Loader2 className="animate-spin" />}
          {busy ? __("Thinking…", "darkify") : __("Suggest settings", "darkify")}
        </Button>
      </div>
      <span id={`${id}-note`} className="text-xs text-muted-foreground">
        {__("Your text and the current dark mode settings are sent to your AI provider. You approve every change.", "darkify")}
      </span>
      {error && <ErrorNote>{error}</ErrorNote>}
      {answer && (
        <div role="status" className="flex flex-col gap-3 rounded-lg bg-muted/50 p-3">
          {answer.summary && <p className="m-0 text-sm text-foreground">{answer.summary}</p>}
          {answer.changes.length > 0 ? (
            <>
              <ul className="m-0 flex list-none flex-col gap-1 p-0">
                {answer.changes.map((c) => (
                  <li key={c.label} className="m-0 text-sm text-foreground">
                    {c.label}: <span className="text-muted-foreground line-through">{c.from}</span>{" "}
                    <span className="sr-only">{__("becomes", "darkify")}</span> <strong>{c.to}</strong>
                  </li>
                ))}
              </ul>
              {applied ? (
                <p className="m-0 text-sm text-muted-foreground">
                  {__("Filled in below. Save to put them on your website.", "darkify")}
                </p>
              ) : (
                <div>
                  <Button type="button" size="sm" onClick={apply}>
                    {__("Use these settings", "darkify")}
                  </Button>
                </div>
              )}
            </>
          ) : (
            <p className="m-0 text-sm text-muted-foreground">{__("No setting needs to change.", "darkify")}</p>
          )}
        </div>
      )}
    </form>
  );
}
