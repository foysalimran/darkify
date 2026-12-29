import {
  Fragment,
  useState,
  useRef,
  useEffect,
  useId,
  useContext,
  createContext,
} from "react";
import {
  ExternalLink,
  Info,
  ImagePlus,
  Film,
  X,
  Check,
  Plus,
  GripVertical,
  Copy,
  Trash2,
  ChevronDown,
  Link as LinkIcon,
  Pencil,
  Keyboard,
  ArrowUp,
  ArrowRight,
  ArrowDown,
  ArrowLeft,
  Move,
  Monitor,
  Laptop,
  Tablet,
  TabletSmartphone,
  Smartphone,
  Download,
  UploadCloud,
  FileJson,
  Loader2,
  CheckCircle2,
  AlertCircle,
  CalendarIcon,
  RotateCcw,
  Inbox,
} from "lucide-react";
import { format, parse, isValid } from "date-fns";

import { Input } from "@/components/ui/input";
import {
  ColorPicker,
  ColorPickerSelection,
  ColorPickerHue,
  ColorPickerAlpha,
  ColorPickerEyeDropper,
  ColorPickerSwatches,
  ColorPickerOutput,
  ColorPickerFormat,
  isValidColor,
  parseColor as parseColorString,
  hsvaToHex,
} from "@/components/ui/color-picker";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Calendar } from "@/components/ui/calendar";
import CodeEditor from "@/components/CodeEditor";
import { isVisible, isTruthy } from "@/lib/dependency";
import {
  GOOGLE_FONTS,
  SAFE_WEB_FONTS,
  GOOGLE_FONTS_VARIANTS,
} from "@/lib/googleFonts";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { ToastAction } from "@/components/ui/toast";
import { __ } from "@/lib/i18n";
import {
  ProBadge,
  LockedControl,
  UpgradeToProCard,
} from "@/components/pro/ProLock";
import { isProOption, noopChange } from "@/lib/proLock";

/**
 * The outermost page/tab's full values object, exposed regardless of how many
 * `fieldset`/`repeater` levels a field is nested under. Each of those scopes
 * its own recursive `FieldRenderer` call to its OWN local slice of values (a
 * fieldset's nested object, a repeater row) — so a field several levels deep
 * (e.g. Menu Switches' shortcode, nested in `select_menus` → `show_in_menu`)
 * can't reach the true page-level values via ordinary prop drilling. Only the
 * outermost `FieldRenderer` call provides this (see its `rootValues` variable
 * below); nested recursive calls inherit it unchanged rather than re-providing
 * their own (nested) `values` as if it were the root.
 */
const RootValuesContext = createContext(null);

/* ── Chat Help specific field types ──────────────────────────────────────────
 * These extend the shared FieldRenderer with the field types this plugin's
 * Codestar config uses that the reference renderer didn't cover:
 * icon (icofont picker), date/time/datetime, accordion, tabbed (→ section_tab),
 * and backup (settings export/import). Function declarations hoist, so they can
 * be referenced from Control/Field defined further down.
 * ───────────────────────────────────────────────────────────────────────── */

/** Date / time / datetime field. Uses native inputs so the stored string format
 *  stays stable and locale-safe. */
const DATE_FMT = "yyyy-MM-dd";

/** Parse the stored value ("yyyy-MM-dd" or "yyyy-MM-dd HH:mm") into a Date. */
function parseStoredDate(value) {
  if (!value || typeof value !== "string") return undefined;
  const datePart = value.trim().split(/[ T]/)[0];
  const d = parse(datePart, DATE_FMT, new Date());
  return isValid(d) ? d : undefined;
}

/** Extract the "HH:mm" portion of a stored datetime value (default 00:00). */
function storedTime(value) {
  const m = typeof value === "string" ? value.match(/(\d{2}:\d{2})/) : null;
  return m ? m[1] : "";
}

/**
 * Date / datetime field — the official shadcn Date Picker (Popover + Calendar),
 * matching the rest of the admin. `datetime` adds a companion time input.
 * Plain `time` keeps a native time input (no calendar needed). Values persist
 * as "yyyy-MM-dd" (date) / "yyyy-MM-dd HH:mm" (datetime), which the existing
 * saved strings already use.
 *
 * A `datetime` field whose schema settings set `noCalendar: true` (the old
 * framework's Flatpickr "time only" mode — used by e.g. Time Based Auto Dark
 * Mode's From/To fields) is treated exactly like `time`: no date picker, a
 * bare "HH:mm" string is stored, matching what those fields already saved.
 */
function DateTimeField({ field, value, onChange }) {
  const [open, setOpen] = useState(false);

  if (field.type === "time" || field.settings?.noCalendar) {
    return (
      <Input
        type="time"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        className="max-w-xs"
      />
    );
  }

  const withTime = field.type === "datetime";
  const selected = parseStoredDate(value);
  const time = storedTime(value) || "00:00";

  const commit = (date, t) => {
    if (!date) {
      onChange("");
      return;
    }
    const base = format(date, DATE_FMT);
    onChange(withTime ? `${base} ${t || "00:00"}` : base);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            className={cn(
              "w-[220px] justify-start gap-2 font-normal",
              !selected && "text-muted-foreground",
            )}
          >
            <CalendarIcon className="size-4" />
            {selected
              ? format(selected, "PPP")
              : field.placeholder || __("Pick a date", "darkify")}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            selected={selected}
            onSelect={(d) => {
              commit(d, time);
              if (!withTime) setOpen(false);
            }}
            autoFocus
          />
        </PopoverContent>
      </Popover>
      {withTime && (
        <Input
          type="time"
          value={time}
          onChange={(e) => commit(selected || new Date(), e.target.value)}
          className="w-32"
        />
      )}
    </div>
  );
}

/** Backup row: title with an always-visible description, control below — the
 *  same stacked structure every other settings row uses. */
function BackupRow({ title, help, children }) {
  return (
    <div className="grid gap-3 px-4 py-4 lg:px-5 lg:py-5">
      <div className="grid gap-1">
        <span className="text-sm font-medium leading-none text-foreground">
          {title}
        </span>
        {help && <p className="m-0 text-sm text-muted-foreground">{help}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/**
 * shadcn-style drag-and-drop upload area for the settings import.
 * Supports drag & drop and click-to-browse, validates the file is JSON before
 * handing it off, and reflects the parent's import status (idle/loading/success/
 * error) with an icon, title, helper text and — once chosen — the file name.
 */
function Dropzone({
  onFile,
  status,
  fileName,
  error,
  accept = ".json,application/json",
}) {
  const inputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);
  const busy = status === "loading";

  const pick = (file) => {
    if (file) onFile(file);
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (busy) return;
    pick(e.dataTransfer.files?.[0]);
  };

  const onSelect = (e) => {
    pick(e.target.files?.[0]);
    // Reset so re-selecting the same file fires onChange again.
    e.target.value = "";
  };

  return (
    <div className="max-w-xl">
      <div
        role="button"
        tabIndex={0}
        aria-disabled={busy}
        onClick={() => !busy && inputRef.current?.click()}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !busy) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!busy) setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={cn(
          "flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-6 py-8 text-center outline-none transition-colors",
          "focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-ring/40",
          busy ? "cursor-wait" : "cursor-pointer",
          error
            ? "border-destructive/50 bg-destructive/5"
            : dragOver
              ? "border-primary bg-primary/5"
              : "border-border bg-muted/30 hover:border-primary/60 hover:bg-muted/50",
        )}
      >
        <span
          className={cn(
            "inline-flex size-11 items-center justify-center rounded-full",
            error
              ? "bg-destructive/10 text-destructive"
              : "bg-primary/10 text-primary",
          )}
        >
          {busy ? (
            <Loader2 className="size-5 animate-spin" />
          ) : error ? (
            <AlertCircle className="size-5" />
          ) : (
            <UploadCloud className="size-5" />
          )}
        </span>
        <div className="space-y-0.5">
          <p className="m-0 text-sm font-medium text-foreground">
            {busy
              ? __("Importing…", "darkify")
              : __("Drag & drop your backup file", "darkify")}
          </p>
          <p className="m-0 text-xs text-muted-foreground">
            {busy ? (
              __("Reading file, please wait", "darkify")
            ) : (
              <>
                {__("or ", "darkify")}
                <span className="font-medium text-primary">
                  {__("click to browse", "darkify")}
                </span>{" "}
                — {__("JSON files only", "darkify")}
              </>
            )}
          </p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          onChange={onSelect}
          className="hidden"
        />
      </div>

      {fileName && !error && (
        <div className="mt-3 flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm">
          {status === "success" ? (
            <CheckCircle2 className="size-4 shrink-0 text-foreground" />
          ) : (
            <FileJson className="size-4 shrink-0 text-muted-foreground" />
          )}
          <span
            className="min-w-0 flex-1 truncate text-foreground"
            title={fileName}
          >
            {fileName}
          </span>
        </div>
      )}
      {error && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-destructive">
          <AlertCircle className="size-3.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

/** Settings backup: export the current option values to a JSON file, or import
 *  them from one (values are staged into the form; the user then clicks Save). */
function BackupField({ values, onChange }) {
  const { toast } = useToast();
  const [exporting, setExporting] = useState(false);
  // Import UI state: idle | loading | success | error, plus the chosen file name.
  const [importStatus, setImportStatus] = useState("idle");
  const [importName, setImportName] = useState("");
  const [importError, setImportError] = useState("");

  const exportJson = () => {
    setExporting(true);
    try {
      const blob = new Blob([JSON.stringify(values ?? {}, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "darkify-settings.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast({
        title: __("Backup downloaded", "darkify"),
        description: __(
          "Your settings have been exported to a JSON file.",
          "darkify",
        ),
      });
    } finally {
      setExporting(false);
    }
  };

  const importJson = (file) => {
    const isJson =
      file.type === "application/json" || /\.json$/i.test(file.name || "");
    if (!isJson) {
      const msg = __(
        "Unsupported file type. Please choose a .json backup file.",
        "darkify",
      );
      setImportStatus("error");
      setImportName(file.name || "");
      setImportError(msg);
      toast({
        title: __("Import failed", "darkify"),
        description: msg,
        variant: "destructive",
      });
      return;
    }

    setImportStatus("loading");
    setImportName(file.name || "");
    setImportError("");

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        if (!data || typeof data !== "object" || Array.isArray(data)) {
          throw new Error("bad shape");
        }
        Object.entries(data).forEach(([k, v]) => onChange(k, v));
        setImportStatus("success");
        toast({
          title: __("Imported", "darkify"),
          description: __(
            "Settings loaded from file. Review and click Save to apply.",
            "darkify",
          ),
        });
      } catch {
        const msg = __(
          "The selected file is not a valid settings backup.",
          "darkify",
        );
        setImportStatus("error");
        setImportError(msg);
        toast({
          title: __("Import failed", "darkify"),
          description: msg,
          variant: "destructive",
        });
      }
    };
    reader.onerror = () => {
      const msg = __("Could not read the selected file.", "darkify");
      setImportStatus("error");
      setImportError(msg);
      toast({
        title: __("Import failed", "darkify"),
        description: msg,
        variant: "destructive",
      });
    };
    reader.readAsText(file);
  };

  return (
    <div className="flex flex-col divide-y divide-border/60">
      <BackupRow
        title={__("Export Settings", "darkify")}
        help={__(
          "Download all current plugin settings as a JSON file for backup or migration.",
          "darkify",
        )}
      >
        <Button
          type="button"
          onClick={exportJson}
          disabled={exporting}
          className="gap-2"
        >
          {exporting ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Download className="size-4" />
          )}
          {__("Download Backup", "darkify")}
        </Button>
      </BackupRow>

      <BackupRow
        title={__("Import Settings", "darkify")}
        help={__(
          "Upload a previously exported JSON file to restore your settings.",
          "darkify",
        )}
      >
        <Dropzone
          onFile={importJson}
          status={importStatus}
          fileName={importName}
          error={importStatus === "error" ? importError : ""}
        />
        {importStatus === "success" && (
          <div className="mt-3 flex max-w-xl items-start gap-2 rounded-md border bg-muted/50 px-3 py-2 text-sm text-foreground">
            <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <span>
              {__("After importing, click", "darkify")}{" "}
              <strong>{__("Save", "darkify")}</strong>{" "}
              {__("to apply.", "darkify")}
            </span>
          </div>
        )}
      </BackupRow>
    </div>
  );
}

/**
 * Copy text to the clipboard, resolving to whether it actually worked.
 *
 * `navigator.clipboard` only exists in a SECURE CONTEXT (https, or localhost).
 * Plenty of WordPress installs — every plain-http staging box, e.g.
 * `http://site.local` — are not one, so the modern API is simply undefined
 * there and the copy button appears to do nothing. Fall back to the legacy
 * `execCommand("copy")` over an offscreen textarea, which is deprecated but is
 * still the only thing that works outside a secure context.
 */
async function copyToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      /* denied / not permitted — try the legacy path below */
    }
  }

  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    // Offscreen but still focusable: `display:none` would make it unselectable,
    // and scrolling must not jump when it is focused.
    ta.style.position = "fixed";
    ta.style.top = "0";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, ta.value.length);
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

/** Render trusted plugin HTML (titles/help/desc come from PHP config). */
function Html({ html, className }) {
  if (!html) return null;
  return (
    <div className={className} dangerouslySetInnerHTML={{ __html: html }} />
  );
}

/**
 * Normalizes a field's `options` into an ordered `[key, label]` list.
 *
 * Two array shapes share the `Array.isArray` branch:
 *   - the REST layer's order-preserving `[key, label]` pairs (see
 *     AbstractRestController::clean_fields) — the normal case for any
 *     `options` PHP declared as an associative array. Serialized as pairs
 *     rather than a plain object because a canonical integer-looking key
 *     (e.g. Switch Size's "1" for "M", alongside "0.6" and "custom") would
 *     otherwise round-trip through JSON into a JS object that silently
 *     reorders — JS hoists integer-index-like keys to the front of a plain
 *     object's own-property order ahead of non-numeric ones, regardless of
 *     insertion order.
 *   - a plain list of raw values (value === its own label), for fields that
 *     declare `options` directly as a bare array rather than a map.
 * A pair is always a 2-element array; an option's own value is always a
 * scalar in every schema use, so that distinguishes the two. The plain
 * `Object.entries` fallback below is for any options map that reaches here
 * NOT already converted to pairs (e.g. built client-side) — subject to the
 * same key-order caveat the REST layer's conversion exists to avoid.
 */
function optionEntries(options) {
  if (!options) return [];
  if (Array.isArray(options)) {
    if (options.every((o) => Array.isArray(o) && o.length === 2)) {
      return options;
    }
    return options.map((o) => [o, o]);
  }
  return Object.entries(options);
}

/**
 * Narrow a field's options by the value of ANOTHER field (`options_by`).
 *
 *   options_by: { field: "fieldset_id.sub_id", map: { other_value: [allowed…] } }
 *
 * `field` is a dotted path read from the page-level values, not the local
 * scope — the field it names usually lives in a different fieldset, which an
 * ordinary `dependency` (scoped to its own fieldset) cannot reach. The allowed
 * list also sets the display order.
 *
 * A stored value the narrowed list no longer offers is shown as its mirror
 * (left ↔ right, top ↔ bottom) when that is offered, else as the first option.
 * It is only *shown* that way: nothing is written until the user picks, so
 * opening the page never marks it dirty. The frontend applies the same rule to
 * the stored value (Frontend/templates/views/switch.php).
 */
const OPTION_MIRROR = { left: "right", right: "left", top: "bottom", bottom: "top" };
function limitOptionsBy(field, opts, value, rootValues) {
  const rule = field.options_by;
  if (!rule || !rule.field || !rule.map) return { opts, value };
  const other = String(rule.field)
    .split(".")
    .reduce(
      (acc, part) => (acc && typeof acc === "object" ? acc[part] : undefined),
      rootValues,
    );
  const allowed = rule.map[other ?? rule.default] || rule.map[rule.default];
  if (!Array.isArray(allowed)) return { opts, value };
  const limited = allowed
    .map((key) => opts.find(([val]) => String(val) === String(key)))
    .filter(Boolean);
  if (limited.length === 0) return { opts, value };
  const has = (v) => limited.some(([val]) => String(val) === String(v));
  if (has(value)) return { opts: limited, value };
  const mirrored = OPTION_MIRROR[value];
  return { opts: limited, value: has(mirrored) ? mirrored : limited[0][0] };
}

/**
 * Plain-text label for a stored option value, or null if it can't be resolved.
 *
 * The text-only counterpart of <OptionLabel>, for the places that need a string
 * rather than markup — currently the repeater row headers, which show what a row
 * *is* (a menu's name) instead of what it stores (the menu's id). Codestar
 * option labels can be objects; `option_name` may carry trusted markup, so its
 * tags are stripped rather than rendered, because a row header is plain text.
 */
function optionLabelText(options, value) {
  if (value === null || value === undefined || value === "") return null;
  const hit = optionEntries(options).find(
    ([val]) => String(val) === String(value),
  );
  if (!hit) return null;
  const label = hit[1];
  if (label === null || label === undefined) return null;
  if (typeof label !== "object") return String(label);
  if (typeof label.text === "string") return label.text || null;
  if (typeof label.option_name === "string") {
    return label.option_name.replace(/<[^>]*>/g, "").trim() || null;
  }
  return null;
}

/**
 * Render an option's label, which may be a plain string OR a Codestar option
 * object: { option_name?: html, text?: string, image?: url }. `option_name`
 * (used by icon/image button-sets) can contain trusted plugin HTML — e.g. an
 * `<i class="icofont-…">` glyph — so it's rendered as markup. Rendering such an
 * object directly as a React child is what previously crashed whole sections.
 */
function OptionLabel({ label, fallback = null }) {
  if (label === null || label === undefined) return fallback;
  if (typeof label !== "object") return String(label);
  if (label.option_name !== undefined) {
    return (
      <span
        className="inline-flex items-center gap-1 [&_i]:text-base [&_i]:leading-none"
        dangerouslySetInnerHTML={{ __html: String(label.option_name) }}
      />
    );
  }
  /*
   * `swatch` is any CSS background value — a colour for the presets, a gradient
   * for "Auto", which has no single colour to show because Dark Reader derives
   * one per element. A ring rather than a border so the darkest swatches stay
   * visible against a dark menu without a hairline that reads as part of the
   * colour.
   */
  if (label.swatch !== undefined && label.text !== undefined) {
    return (
      <span className="inline-flex items-center gap-2">
        <span
          aria-hidden="true"
          className="h-4 w-4 shrink-0 rounded-full ring-1 ring-border"
          style={{ background: String(label.swatch) }}
        />
        {String(label.text)}
      </span>
    );
  }
  if (label.text !== undefined) return String(label.text);
  if (label.image) {
    return (
      <img src={label.image} alt="" className="h-6 w-auto object-contain" />
    );
  }
  return fallback;
}

/** Whether a button-set option is an icon/image (renders as a compact square)
 *  rather than text — i.e. its option_name is an `<i>` glyph, or it has an
 *  image. Used to size icon buttons like the reference (w-10 × h-9). */
function isIconOption(label) {
  if (!label || typeof label !== "object") return false;
  if (label.image) return true;
  return (
    typeof label.option_name === "string" && /<i[\s/>]/i.test(label.option_name)
  );
}

/**
 * Whether a URL points at something an <img> can actually render.
 *
 * Extension-based on purpose: the value is free text, so there is nothing to ask
 * but the URL itself. Anything unrecognised (a video, a YouTube link, a CDN URL
 * with no extension) simply gets no thumbnail rather than a broken one.
 */
function isPreviewableImage(url) {
  return (
    typeof url === "string" &&
    /\.(jpe?g|gif|png|svg|webp|avif)(\?.*)?$/i.test(url.trim())
  );
}

/** Open the WordPress media modal and resolve to the chosen attachment. */
function pickMedia(onPick, library) {
  const wp = window.wp;
  if (!wp || !wp.media) {
    alert(
      __(
        "WordPress media library is unavailable on this screen.",
        "darkify",
      ),
    );
    return;
  }
  const frame = wp.media({
    title: __("Select media", "darkify"),
    multiple: false,
    // Restrict the library when the schema declares one ('image' / 'video').
    ...(library ? { library: { type: library } } : {}),
  });
  frame.on("select", () => {
    const a = frame.state().get("selection").first().toJSON();
    onPick({ id: a.id, url: a.url, alt: a.alt, title: a.title });
  });
  frame.open();
}

// ─── Composite field components ────────────────────────────────────────────────

/**
 * Media picker, supporting the two storage shapes the schema uses.
 *
 * `upload` (Darkify's image/video controls) stores a bare URL **string** — the
 * frontend templates interpolate that value straight into a `src` attribute, so
 * the stored shape must not change. `media` stores the richer
 * `{id, url, alt, title}` object. Both go through the same WP media frame; only
 * what gets persisted differs, keyed off the field type.
 *
 * Clearing writes back the empty value the type expects (`""` vs `null`) rather
 * than a blanket `null`, which a URL-string consumer would print as "null".
 */
function UploadField({ field, value, onChange }) {
  const isUrlString = field.type === "upload";
  const url = value && typeof value === "object" ? value.url : value;
  const previewable = isPreviewableImage(url);

  const pick = () =>
    pickMedia(
      (m) =>
        onChange(
          isUrlString
            ? m.url
            : value && typeof value === "object"
              ? { ...value, ...m }
              : m,
        ),
      field.library,
    );

  // The URL-string shape (Replace Images / Replace Videos) keeps the classic
  // two-source layout: a free-text URL input alongside the media-library
  // button, so any external URL can be used without going through wp.media.
  if (isUrlString) {
    return (
      <div className="flex w-full flex-wrap items-center gap-2">
        {previewable && (
          <img
            src={url}
            alt=""
            className="h-9 w-14 shrink-0 rounded border object-contain"
          />
        )}
        <Input
          type="url"
          value={typeof url === "string" ? url : ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder || __("URL", "darkify")}
          className="min-w-40 flex-1"
        />
        <Button type="button" size="sm" onClick={pick}>
          {field.button_title || __("Upload", "darkify")}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      {url ? (
        <div className="relative">
          {previewable ? (
            <img
              src={url}
              alt=""
              className="h-16 w-24 rounded border object-contain"
            />
          ) : (
            // Darkify's dark/normal-mode *video* uploads have no thumbnail —
            // show the file name rather than a broken image.
            <div className="flex h-16 w-24 items-center justify-center rounded border bg-muted px-2 text-center text-[10px] break-all text-muted-foreground">
              {String(url).split("/").pop()}
            </div>
          )}
          <button
            type="button"
            onClick={() => onChange(isUrlString ? "" : null)}
            aria-label={__("Remove", "darkify")}
            className="absolute -right-2 -top-2 flex size-5 items-center justify-center rounded-full bg-destructive text-destructive-foreground"
          >
            <X className="size-3" />
          </button>
        </div>
      ) : (
        <div className="flex h-16 w-16 items-center justify-center rounded-md border border-dashed text-muted-foreground">
          <ImagePlus className="size-5" />
        </div>
      )}
      <Button type="button" variant="outline" size="sm" onClick={pick}>
        {url
          ? __("Change", "darkify")
          : field.button_title || __("Upload", "darkify")}
      </Button>
    </div>
  );
}

/**
 * Parse a colour string into a base 6-digit hex + alpha (0..1). Accepts
 * #RGB, #RGBA, #RRGGBB, #RRGGBBAA, rgb() and rgba(). Falls back to opaque black.
 */
/**
 * Reduce any supported color string (HEX / RGB(A) / HSL(A)) to the opaque
 * `#rrggbb` used to paint the swatch preview, plus its alpha. Delegates to the
 * shared picker parser so the swatch understands exactly the formats the picker
 * accepts; an unparseable value falls back to opaque black.
 */
function parseColor(v) {
  const hsva = typeof v === "string" ? parseColorString(v) : null;
  if (!hsva) return { hex: "#000000", alpha: 1 };
  return { hex: hsvaToHex({ ...hsva, a: 1 }), alpha: hsva.a };
}

/**
 * The one color field every "color"/"color_group" field (and every inline
 * normal/hover pair — border, icon, button colors, …) renders through, so
 * every color control in the admin looks and behaves identically. The swatch
 * opens the shared `ColorPicker` (gradient area + hue/alpha sliders +
 * eyedropper + hex/percent fields), and a Clear action resets the field.
 */
function ColorField({ value, onChange, defaultValue = "" }) {
  const v = typeof value === "string" ? value : "";
  const { hex } = parseColor(v);
  // Shown only once the value actually differs from the field's own default —
  // resetting an already-default color would be a no-op affordance.
  const canReset = v !== (defaultValue || "");

  // The text field accepts HEX / RGB(A) / HSL(A). It commits on blur/Enter so
  // an invalid, half-typed value never reaches storage; a valid value is
  // stored verbatim (CSS accepts all three formats, so the frontend applies it
  // unchanged). The picker still commits live as the user drags.
  const [draft, setDraft] = useState(v);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    setDraft(v);
    setInvalid(false);
  }, [v]);

  const commit = (raw) => {
    const trimmed = raw.trim();
    if (trimmed === "") {
      setInvalid(false);
      onChange("");
      return;
    }
    if (!isValidColor(trimmed)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    onChange(trimmed);
  };

  return (
    <div className="flex flex-col gap-1">
      {/* One bordered pill holding the swatch, the hex text and the reset
          button, rather than a separate swatch button beside a separate
          bordered input — the border/focus ring live on this shared
          container, so the text is a plain borderless `<input>` (fighting
          the shared `Input` component's own baked-in border/padding/focus
          classes here would be more fragile than just not using it). */}
      <div
        className={cn(
          // A fixed width rather than `w-full max-w-*`: this sits inside a
          // flex column whose own width is ambiguous (sized to its content,
          // which includes this very element), so a percentage width doesn't
          // reliably resolve against it — it rendered far wider than the cap
          // in practice. A definite width has no such dependency.
          "flex h-9 w-44 items-center gap-2 rounded-md border border-input bg-transparent px-2 shadow-xs transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50",
          invalid && "border-destructive focus-within:ring-destructive/20",
        )}
      >
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={__("Pick a color", "darkify")}
              // The inset ring is a colour-agnostic hairline: `ring-foreground`
              // is near-black in light mode and near-white in dark, at low alpha,
              // so a swatch whose fill matches the surface (e.g. a near-black
              // colour on the dark theme) still reads as a distinct control.
              className="size-6 shrink-0 cursor-pointer rounded ring-1 ring-inset ring-foreground/20 transition-colors hover:ring-ring"
              style={{ backgroundColor: hex }}
            />
          </PopoverTrigger>
          <PopoverContent className="w-72 space-y-3 p-3" align="start">
            <ColorPicker value={v} onChange={onChange}>
              <ColorPickerSelection />
              <ColorPickerHue />
              <ColorPickerAlpha />
              <ColorPickerSwatches />
              <div className="flex items-start gap-2">
                <ColorPickerEyeDropper />
                <ColorPickerOutput />
                <ColorPickerFormat className="flex-1" />
              </div>
            </ColorPicker>
          </PopoverContent>
        </Popover>
        <input
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            if (invalid) setInvalid(false);
          }}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit(e.currentTarget.value);
          }}
          placeholder="#000000"
          aria-invalid={invalid}
          className="min-w-0 flex-1 bg-transparent font-mono text-xs text-foreground outline-none placeholder:text-muted-foreground"
        />
        {canReset && (
          <button
            type="button"
            onClick={() => onChange(defaultValue)}
            aria-label={__("Reset to default", "darkify")}
            title={__("Reset to default", "darkify")}
            className="shrink-0 text-muted-foreground transition-colors hover:text-foreground"
          >
            <RotateCcw className="size-3.5" />
          </button>
        )}
      </div>
      {invalid && (
        <p className="text-[11px] leading-tight text-destructive">
          {__("Enter a valid HEX, RGB(A) or HSL(A) color.", "darkify")}
        </p>
      )}
    </div>
  );
}

/**
 * Whether every comma-separated entry in `raw` is a syntactically valid CSS
 * selector. Delegates to the browser's own selector parser (`querySelector`
 * throws a `SyntaxError` on anything invalid) rather than reimplementing CSS
 * selector grammar. An empty/blank list is considered valid — the field is
 * optional.
 */
function isValidSelectorList(raw) {
  const parts = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length === 0) return true;
  return parts.every((sel) => {
    try {
      document.querySelector(sel);
      return true;
    } catch {
      return false;
    }
  });
}

/**
 * A plain text field that only commits comma-separated values which are all
 * syntactically valid CSS selectors (e.g. "Alternative Switch Selectors"),
 * following the same commit-on-blur/Enter + inline-error pattern as
 * `ColorField` so an invalid, half-typed value never reaches storage.
 */
function CssSelectorField({ value, onChange, placeholder }) {
  const v = typeof value === "string" ? value : "";
  const [draft, setDraft] = useState(v);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    setDraft(v);
    setInvalid(false);
  }, [v]);

  const commit = (raw) => {
    if (raw.trim() === "" || isValidSelectorList(raw)) {
      setInvalid(false);
      onChange(raw);
      return;
    }
    setInvalid(true);
  };

  return (
    <div className="flex flex-col gap-1">
      <Input
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          if (invalid) setInvalid(false);
        }}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit(e.currentTarget.value);
        }}
        placeholder={placeholder || ""}
        aria-invalid={invalid}
        className={cn(
          "max-w-xl font-mono text-xs",
          invalid && "border-destructive focus-visible:ring-destructive/40",
        )}
      />
      {invalid && (
        <p className="text-[11px] leading-tight text-destructive">
          {__("Enter valid CSS selectors, separated by commas.", "darkify")}
        </p>
      )}
    </div>
  );
}

function ColorGroupField({ field, value, onChange }) {
  const obj = value && typeof value === "object" ? value : {};
  // Each colour is a labelled column (label above the swatch + hex), laid out
  // side-by-side (e.g. Normal / Hover) — matching the reference design.
  return (
    <div className="flex flex-wrap gap-6">
      {optionEntries(field.options).map(([key, label]) => (
        <div key={key} className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">
            <OptionLabel label={label} fallback={String(key)} />
          </span>
          <ColorField
            value={obj[key]}
            onChange={(c) => onChange({ ...obj, [key]: c })}
            defaultValue={field.default?.[key]}
          />
        </div>
      ))}
    </div>
  );
}

function SliderField({ field, value, onChange }) {
  const min = field.min ?? 0;
  const max = field.max ?? 100;
  const step = field.step ?? 1;
  const num = value === "" || value === undefined ? min : Number(value);
  return (
    <div className="flex w-full items-center gap-4">
      <Slider
        min={min}
        max={max}
        step={step}
        value={[num]}
        onValueChange={([v]) => onChange(v)}
        className="flex-1"
      />
      <Input
        type="number"
        min={min}
        max={max}
        step={step}
        value={num}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-20 shrink-0"
      />
      {field.unit && (
        <span className="text-sm text-muted-foreground">{field.unit}</span>
      )}
    </div>
  );
}

/**
 * Boolean switch (the framework's `switcher` type), rendered with the stock
 * shadcn <Switch>. Persists the framework's "1"/"0" strings so saved values
 * round-trip unchanged.
 */
function SwitcherField({ id, value, onChange, pro = false }) {
  // Pro-locked preview: an always-off, non-interactive switch (span, no
  // handler). The "PRO" tag it used to carry in the knob now sits after the
  // row's label, so the control reads as a normal switch that happens to be
  // locked.
  if (pro) {
    return (
      <span
        role="switch"
        aria-checked={false}
        aria-disabled="true"
        aria-label={__("Pro feature", "darkify")}
        className="relative inline-flex h-[1.15rem] w-8 shrink-0 select-none items-center rounded-full bg-input opacity-80 dark:bg-input/80"
      >
        <span className="absolute left-0.5 top-1/2 size-4 -translate-y-1/2 rounded-full bg-background shadow dark:bg-foreground" />
      </span>
    );
  }

  return (
    <Switch
      id={id}
      checked={isTruthy(value)}
      onCheckedChange={(c) => onChange(c ? "1" : "0")}
    />
  );
}

/**
 * Keyboard-shortcut editor (`keyboard_shortcut`). Stores a normalized combo
 * string (e.g. "ctrl+alt+d") the frontend runtime parses; caps are relabelled
 * per-OS. "Change shortcut" captures the next keydown (modifier + key), matched
 * by physical `e.code` so macOS Option-diacritics don't break it.
 */
const KB_ORDER = ["ctrl", "alt", "shift", "meta"];
const KB_LABELS = {
  ctrl: { win: "Ctrl", mac: "Control" },
  alt: { win: "Alt", mac: "Option" },
  shift: { win: "Shift", mac: "Shift" },
  meta: { win: "Win", mac: "Cmd" },
};

function parseCombo(combo) {
  const parts = String(combo || "")
    .toLowerCase()
    .split("+")
    .map((p) => p.trim())
    .filter(Boolean);
  const mods = KB_ORDER.filter((m) => parts.includes(m));
  const key = parts.find((p) => !KB_ORDER.includes(p)) || "";
  return { mods, key };
}

function KeyCaps({ combo, os }) {
  const { mods, key } = parseCombo(combo);
  const caps = [...mods.map((m) => KB_LABELS[m][os]), key.toUpperCase()].filter(
    Boolean,
  );
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {caps.map((cap, i) => (
        <span key={i} className="flex items-center gap-1.5">
          {i > 0 && <span className="text-xs text-muted-foreground">+</span>}
          <kbd className="inline-flex min-w-7 items-center justify-center rounded-md border border-border bg-card px-2 py-1 text-xs font-semibold text-foreground shadow-sm">
            {cap}
          </kbd>
        </span>
      ))}
    </div>
  );
}

function KeyboardShortcutField({ value, onChange }) {
  const combo = value || "ctrl+alt+d";
  const [capturing, setCapturing] = useState(false);

  useEffect(() => {
    if (!capturing) return undefined;
    const onKey = (e) => {
      e.preventDefault();
      if (e.key === "Escape") {
        setCapturing(false);
        return;
      }
      const isMod = ["Control", "Alt", "Shift", "Meta"].includes(e.key);
      if (isMod) return;
      const mods = [];
      if (e.ctrlKey) mods.push("ctrl");
      if (e.altKey) mods.push("alt");
      if (e.shiftKey) mods.push("shift");
      if (e.metaKey) mods.push("meta");
      if (mods.length === 0) return;
      const key = /^Key[A-Z]$/.test(e.code)
        ? e.code.slice(3).toLowerCase()
        : /^Digit[0-9]$/.test(e.code)
          ? e.code.slice(5)
          : e.key.toLowerCase();
      onChange([...KB_ORDER.filter((m) => mods.includes(m)), key].join("+"));
      setCapturing(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [capturing, onChange]);

  return (
    <div className="rounded-lg border border-border bg-muted/40 p-4">
      {capturing ? (
        <div className="flex flex-col items-center gap-2 py-2 text-center">
          <Keyboard className="size-5 text-primary" />
          <p className="m-0 text-sm font-medium text-foreground">
            {__("Press the new shortcut…", "darkify")}
          </p>
          <p className="m-0 text-xs text-muted-foreground">
            {__(
              "Hold one or more modifiers and press a key. Esc to cancel.",
              "darkify",
            )}
          </p>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-3">
              <span className="w-16 shrink-0 text-xs text-muted-foreground">
                {__("Windows", "darkify")}
              </span>
              <KeyCaps combo={combo} os="win" />
            </div>
            <div className="flex items-center gap-3">
              <span className="w-16 shrink-0 text-xs text-muted-foreground">
                {__("macOS", "darkify")}
              </span>
              <KeyCaps combo={combo} os="mac" />
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCapturing(true)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            <Pencil className="size-3.5" />
            {__("Change shortcut", "darkify")}
          </button>
        </div>
      )}
    </div>
  );
}

function ImageSelectField({ field, value, onChange }) {
  return (
    // `@container` makes the column count respond to this panel's width: large,
    // 8-across at full width, stepping down to 6- then 4-across as the Live
    // Preview squeezes the settings column.
    <div className="@container">
      <div className="grid grid-cols-4 gap-2.5 @md:grid-cols-6 @2xl:grid-cols-8">
        {optionEntries(field.options).map(([key, opt]) => {
          const src = opt && typeof opt === "object" ? opt.image : opt;
          const label = opt && typeof opt === "object" ? opt.text : "";
          const selected = String(value) === String(key);
          // A choice can be Pro-locked via the REST `pro_options` stamp or the
          // option's own `pro_only` flag (the free config's Pro-style marker).
          const locked =
            isProOption(field, key) ||
            Boolean(opt && typeof opt === "object" && opt.pro_only);
          return (
            <button
              key={key}
              type="button"
              disabled={locked}
              onClick={() => !locked && onChange(key)}
              aria-pressed={selected}
              title={label || key}
              className={cn(
                // Border wraps the whole tile (icon + label); `border-2` on every
                // state keeps the width fixed so selecting never reflows the row.
                "group relative flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 bg-card px-2 py-2.5 text-center transition-colors",
                selected ? "border-primary" : "border-border hover:border-ring",
                locked && "cursor-not-allowed opacity-70",
              )}
            >
              <img
                src={src}
                alt={label || key}
                className="h-8 w-auto max-w-full object-contain"
                onError={(e) => {
                  e.currentTarget.style.visibility = "hidden";
                }}
              />
              {label && (
                <span
                  className={cn(
                    "w-full truncate text-xs font-medium",
                    selected ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {label}
                </span>
              )}
              {locked && <ProBadge floating />}
              {selected && (
                <span className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground ring-2 ring-card">
                  <Check className="size-3" />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Corner-position picker (`position_select`).
 *
 * A screen-corner choice is spatial, so the tiles show *where* the switch lands
 * rather than spelling it out — the diagram is read faster than "Bottom Right"
 * and survives translation, since the label below can grow without the control
 * reflowing.
 *
 * The glyph is derived from the option key, which is already `{top|bottom}_{left
 * |right}` in the schema, so adding a corner needs no new asset: the dot is
 * simply placed at the named corner of the frame.
 */
function PositionSelectField({ field, value, onChange }) {
  return (
    // Fixed-width tiles in a wrapping row — compact and left-aligned.
    <div className="flex flex-wrap gap-2.5">
      {optionEntries(field.options).map(([key, label]) => {
        const k = String(key);
        const selected = String(value) === k;
        // Keys not shaped `vertical_horizontal` fall back to the top-left dot.
        const isBottom = k.startsWith("bottom");
        const isRight = k.endsWith("right");

        return (
          <button
            key={key}
            type="button"
            onClick={() => onChange(key)}
            aria-pressed={selected}
            className={cn(
              "relative flex w-32 cursor-pointer flex-col items-center gap-2 rounded-xl border-2 bg-card px-3 py-2.5 text-center transition-colors",
              selected ? "border-primary" : "border-border hover:border-ring",
            )}
          >
            {/* Filled mini-screen (landscape) with the dot at the chosen corner,
                inset from the edges so all four corners stay inside the frame. */}
            <div className="relative aspect-[4/3] w-full max-w-16 rounded-lg bg-muted">
              <span
                className={cn(
                  "absolute size-2 rounded-full transition-colors",
                  isBottom ? "bottom-1.5" : "top-1.5",
                  isRight ? "right-1.5" : "left-1.5",
                  selected ? "bg-foreground" : "bg-muted-foreground/50",
                )}
              />
            </div>
            <span
              className={cn(
                "w-full truncate text-xs font-medium",
                selected ? "text-foreground" : "text-muted-foreground",
              )}
            >
              <OptionLabel label={label} fallback={k} />
            </span>
            {selected && (
              <span className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground ring-2 ring-card">
                <Check className="size-3" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function LinkField({ value, onChange }) {
  const v =
    value && typeof value === "object"
      ? value
      : { url: "", text: "", target: "_self" };
  const hasLink = !!v.url;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(v);

  const openEditor = () => {
    setDraft(
      value && typeof value === "object"
        ? value
        : { url: "", text: "", target: "_self" },
    );
    setEditing(true);
  };
  const apply = () => {
    // Spread the draft first so any legacy keys saved by the old framework are preserved.
    const base = draft && typeof draft === "object" ? draft : {};
    onChange({
      ...base,
      url: draft.url || "",
      text: draft.text || "",
      target: draft.target || "_self",
    });
    setEditing(false);
  };
  const remove = () => {
    onChange({ url: "", text: "", target: "_self" });
    setEditing(false);
  };

  if (editing) {
    return (
      <div className="grid max-w-xl gap-3 rounded-md border bg-muted/20 p-3">
        <div className="grid gap-1.5">
          <span className="text-xs text-muted-foreground">URL</span>
          <Input
            autoFocus
            placeholder="https://example.com"
            value={draft.url || ""}
            onChange={(e) => setDraft({ ...draft, url: e.target.value })}
          />
        </div>
        <div className="grid gap-1.5">
          <span className="text-xs text-muted-foreground">
            {__("Link text", "darkify")}
          </span>
          <Input
            placeholder={__("Link text", "darkify")}
            value={draft.text || ""}
            onChange={(e) => setDraft({ ...draft, text: e.target.value })}
          />
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
          <Checkbox
            checked={draft.target === "_blank"}
            onCheckedChange={(c) =>
              setDraft({ ...draft, target: c ? "_blank" : "_self" })
            }
          />
          {__("Open in new tab", "darkify")}
        </label>
        <div className="flex gap-2">
          <Button type="button" size="sm" onClick={apply}>
            {__("Apply", "darkify")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setEditing(false)}
          >
            {__("Cancel", "darkify")}
          </Button>
        </div>
      </div>
    );
  }

  if (hasLink) {
    return (
      <div className="flex max-w-xl items-center gap-2 rounded-md border bg-muted/20 px-3 py-2">
        <LinkIcon className="size-4 shrink-0 text-muted-foreground" />
        <a
          href={v.url}
          target="_blank"
          rel="noreferrer"
          className="min-w-0 flex-1 truncate text-sm text-primary underline"
        >
          {v.text || v.url}
        </a>
        <button
          type="button"
          onClick={openEditor}
          title={__("Edit link", "darkify")}
          className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground cursor-pointer"
        >
          <Pencil className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={remove}
          title={__("Remove link", "darkify")}
          className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition hover:bg-destructive hover:text-destructive-foreground cursor-pointer"
        >
          <X className="size-3.5" />
        </button>
      </div>
    );
  }

  return (
    <Button type="button" size="sm" onClick={openEditor}>
      <LinkIcon /> Add Link
    </Button>
  );
}

function SpacingField({ field, value, onChange }) {
  const v = value && typeof value === "object" ? value : {};
  const units =
    Array.isArray(field.units) && field.units.length ? field.units : null;
  const unit = v.unit || field.unit || (units ? units[0] : "px");

  // Unit shown on the right of each input group: a select when several units are
  // available, otherwise a static suffix (matches the classic spacing field).
  const renderUnit = () =>
    units && units.length > 1 ? (
      <select
        value={unit}
        onChange={(e) => onChange({ ...v, unit: e.target.value })}
        className="h-9 cursor-pointer border-0 border-l bg-muted/50 px-1.5 text-xs text-muted-foreground outline-none"
      >
        {units.map((u) => (
          <option key={u} value={u}>
            {u}
          </option>
        ))}
      </select>
    ) : (
      <span className="flex h-9 items-center border-l bg-muted/50 px-2 text-xs text-muted-foreground">
        {unit}
      </span>
    );

  // Every current use of `spacing` is one of the 4 mutually-exclusive
  // per-corner switch-offset fields (only the one matching the selected
  // corner is ever visible — see `dependency` in SwitcherStyle.php), so a
  // plain per-side caption is already "dynamic" in effect: whichever field is
  // showing only ever has the 2 sides relevant to its own corner.
  const SIDE_LABELS = {
    top: __("Distance from top", "darkify"),
    right: __("Distance from right", "darkify"),
    bottom: __("Distance from bottom", "darkify"),
    left: __("Distance from left", "darkify"),
  };

  // One connected [icon | number | unit] group for a given side key, with an
  // explicit text caption underneath — the icon alone ("→", "↓") didn't say
  // which edge the number measured from.
  const group = (icon, side, caption) => (
    <div key={side} className="flex flex-col items-start gap-1">
      <div className="flex items-center overflow-hidden rounded border bg-background h-9">
        <span className="flex h-9 w-8 items-center justify-center border-r bg-muted/50 text-muted-foreground">
          {icon}
        </span>
        <input
          type="number"
          value={v[side] ?? ""}
          onChange={(e) => onChange({ ...v, [side]: e.target.value, unit })}
          className="h-9 w-14 border-0 bg-transparent px-2 text-sm outline-none"
          aria-label={caption}
        />
        {renderUnit()}
      </div>
      {caption && (
        <span className="text-[11px] text-muted-foreground">{caption}</span>
      )}
    </div>
  );

  // Single "all sides" input (field.all === true with an {all: …} value shape).
  if (field.all) {
    return (
      <div className="flex flex-wrap items-start gap-3">
        {group(<Move className="size-3.5" />, "all", null)}
      </div>
    );
  }

  // A side is opt-out: the schema turns one off with `'left' => false` (the
  // framework's convention), and omitting the key entirely means "show it".
  // These were previously hardcoded, so a field like "Margin From Top Right" —
  // which declares `left => false, bottom => false` — still rendered all four
  // inputs, leaving two permanently blank boxes that do nothing when filled.
  const sides = [
    ["top", <ArrowUp className="size-3.5" />],
    ["right", <ArrowRight className="size-3.5" />],
    ["bottom", <ArrowDown className="size-3.5" />],
    ["left", <ArrowLeft className="size-3.5" />],
  ].filter(([side]) => field[side] !== false);

  return (
    <div className="flex flex-wrap items-start gap-3">
      {sides.map(([side, icon]) => group(icon, side, SIDE_LABELS[side]))}
    </div>
  );
}

/** Responsive column count per breakpoint (type: "column"). */
function ColumnField({ value, onChange }) {
  const v = value && typeof value === "object" ? value : {};
  // Device icon per breakpoint (replaces the old IcoFont glyphs): sized largest
  // → smallest so the responsive order reads at a glance. The label stays as a
  // hover tooltip for accessibility.
  const breakpoints = [
    ["lg_desktop", __("Large Desktop", "darkify"), Monitor],
    ["desktop", __("Desktop", "darkify"), Laptop],
    ["tablet", __("Tablet", "darkify"), Tablet],
    [
      "mobile_landscape",
      __("Mobile Landscape", "darkify"),
      TabletSmartphone,
    ],
    ["mobile", __("Mobile", "darkify"), Smartphone],
  ];
  return (
    <div className="flex flex-wrap items-center gap-2">
      {breakpoints.map((bp) => {
        const [key, label, Icon] = bp;
        return (
          <div
            key={key}
            className="flex h-9 items-center overflow-hidden rounded-md border bg-background focus-within:ring-1 focus-within:ring-ring"
          >
            <span
              title={label}
              className="flex h-full items-center border-r bg-muted/40 px-2 text-muted-foreground"
            >
              <Icon className="size-4" aria-label={label} />
            </span>
            <Input
              type="number"
              min={1}
              value={v[key] ?? ""}
              onChange={(e) => onChange({ ...v, [key]: e.target.value })}
              className="h-full w-12 border-0 bg-transparent text-center shadow-none focus-visible:ring-0"
            />
          </div>
        );
      })}
    </div>
  );
}

/* ── Time range ("Pick a Time") ──────────────────────────────────────────── */

const TIME_RE = /^([01]?\d|2[0-3]):([0-5]\d)$/;

/** Parse a stored "HH:MM" into {h, m, total}; null if it isn't a valid time. */
function parseStoredTime(v) {
  const m = TIME_RE.exec(String(v ?? "").trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return { h, m: min, total: h * 60 + min };
}

/** "19:30" → "7:30 PM" (display only — the stored value stays 24-hour). */
function prettyTime(t) {
  const d = new Date();
  d.setHours(t.h, t.m, 0, 0);
  return format(d, "h:mm a");
}

function prettyDuration(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}

/**
 * Describe, in plain language, the schedule the ENGINE will actually run.
 *
 * Deliberately mirrors darkify_check_preloading() in client_main.js rather than
 * doing the intuitive thing: the engine picks its branch by comparing HOURS
 * only (`stop_hour >= start_hour`), not whole times. So 07:30 → 07:00 is NOT
 * treated as overnight — it lands in the same-day branch as an impossible
 * window and silently never activates. Saying so is the point: this summary
 * must never promise a schedule the engine doesn't keep.
 */
function scheduleSummary(start, end) {
  const s = parseStoredTime(start);
  const e = parseStoredTime(end);
  if (!s || !e) {
    return {
      tone: "muted",
      text: __("Set both times to schedule dark mode.", "darkify"),
    };
  }

  // The engine's own branch test.
  const sameDay = e.h >= s.h;

  if (sameDay && s.total >= e.total) {
    return {
      tone: "warn",
      text:
        s.total === e.total
          ? __(
              "Start and end are the same, so dark mode never turns on.",
              "darkify",
            )
          : __(
              "The end time is before the start but within the same hour, so dark mode never turns on. Choose an end time in an earlier hour for an overnight schedule.",
              "darkify",
            ),
    };
  }

  const from = __("Dark mode will be on from", "darkify");
  const until = __("until", "darkify");

  if (sameDay) {
    return {
      tone: "muted",
      text: `${from} ${prettyTime(s)} ${until} ${prettyTime(e)} — ${prettyDuration(e.total - s.total)}.`,
    };
  }

  return {
    tone: "muted",
    text: `${from} ${prettyTime(s)} ${until} ${prettyTime(e)} ${__("the next morning", "darkify")} — ${prettyDuration(1440 - s.total + e.total)}.`,
  };
}

/** One labelled time cell inside the range group. */
function TimeCell({ label, value, onChange }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-0.5">
      <label
        htmlFor={id}
        className="px-1 text-[10px] font-medium tracking-wide text-muted-foreground uppercase"
      >
        {label}
      </label>
      <input
        id={id}
        type="time"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        className="h-7 rounded-sm border-0 bg-transparent px-1 text-sm tabular-nums outline-none"
      />
    </div>
  );
}

/**
 * The "Pick a Time" range picker.
 *
 * shadcn/ui ships no time or time-range component; its own date-and-time picker
 * examples compose a native `<input type="time">` styled to match, which is what
 * this builds on. Native is also the safe choice here: whatever the browser
 * *displays* (en-US shows "7:00 PM", most locales show "19:00"), the element's
 * VALUE is always 24-hour "HH:MM" — precisely the format the option has always
 * stored and the engine parses with split(":"). The two times keep their own
 * sub-field ids, so the saved shape is identical to the two-input version.
 */
function TimeRangeField({ field, value, onChange }) {
  const current = value && typeof value === "object" ? value : {};
  const subs = field.fields || [];
  // Located by TYPE, not by position: the schema now leads with the `button_set`
  // mode toggle, so `fields[0]` is no longer the start time.
  const [startSub, endSub] = subs.filter((f) => f && f.type === "datetime");
  const modeSub = subs.find((f) => f && f.type === "button_set");
  if (!startSub || !endSub) return null;

  const set = (id, v) => onChange({ ...current, [id]: v });

  // Lite only ever runs the fixed window: "Sunrise & sunset" is Pro-locked, so
  // even a stored `suncycle` (from a Pro install's exported settings) still
  // shows the times the engine here actually uses.
  const mode = "fixed";

  return (
    <div className="flex flex-col gap-3">
      {modeSub && (
        <div className="inline-flex w-fit gap-1 rounded-lg bg-muted p-1">
          {optionEntries(modeSub.options).map(([val, opt]) => {
            const label =
              opt && typeof opt === "object" ? opt.text || opt.name || val : opt;
            // Locked via the REST `pro_options` stamp or the option row's own
            // `pro_only` flag — same two sources image_select reads.
            const locked =
              isProOption(modeSub, val) ||
              Boolean(opt && typeof opt === "object" && opt.pro_only);
            const active = mode === String(val);
            return (
              <button
                key={val}
                type="button"
                disabled={locked}
                aria-pressed={active}
                onClick={() => !locked && set(modeSub.id, String(val))}
                title={
                  locked
                    ? __(
                        "Sunrise & sunset scheduling is available in Darkify Pro.",
                        "darkify",
                      )
                    : undefined
                }
                className={cn(
                  "relative rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors",
                  "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                  active
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                  locked
                    ? "cursor-not-allowed pr-9 opacity-70 hover:text-muted-foreground"
                    : "cursor-pointer",
                )}
              >
                {label}
                {locked && <ProBadge floating />}
              </button>
            );
          })}
        </div>
      )}

      <TimeRangeInputs
        startSub={startSub}
        endSub={endSub}
        value={current}
        set={set}
      />
    </div>
  );
}

/** The fixed-window Start/End pair plus its plain-language schedule summary. */
function TimeRangeInputs({ startSub, endSub, value, set }) {
  const start = value[startSub.id] ?? "";
  const end = value[endSub.id] ?? "";
  const summary = scheduleSummary(start, end);

  return (
    <div className="flex flex-col gap-2">
      <div
        className={cn(
          "inline-flex w-fit items-center gap-3 rounded-md border bg-background px-2.5 py-1.5 shadow-xs",
          "transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50",
          summary.tone === "warn" && "border-destructive/50",
        )}
      >
        <TimeCell
          label={startSub.after || __("From", "darkify")}
          value={start}
          onChange={(v) => set(startSub.id, v)}
        />
        <ArrowRight
          aria-hidden="true"
          className="mt-3 size-3.5 shrink-0 text-muted-foreground/60"
        />
        <TimeCell
          label={endSub.after || __("To", "darkify")}
          value={end}
          onChange={(v) => set(endSub.id, v)}
        />
      </div>
      <p
        className={cn(
          "m-0 flex items-start gap-1.5 text-xs",
          summary.tone === "warn" ? "text-destructive" : "text-muted-foreground",
        )}
      >
        {summary.tone === "warn" && (
          <AlertCircle className="mt-px size-3.5 shrink-0" />
        )}
        <span>{summary.text}</span>
      </p>
    </div>
  );
}

/**
 * Border width + style + colours + radius (type: "border").
 *
 * Which controls appear is declared by the field itself — `all` (width),
 * `style`, `color`, `color2`, `color3` and `radius` — exactly as the schema
 * writes them. This used to render a hardcoded width/style/colour trio because
 * the REST layer stripped those flags before React saw them, so Switch Border
 * showed a style dropdown its schema had switched off while hiding the two
 * settings it actually uses: the dark-mode border colour (`color3`) and the
 * radius, both read by DarkifyUtils::generateSwitchStyles() and the [darkify]
 * shortcode. A field that declares none of the flags renders as it did before.
 */
function BorderField({ field = {}, value, onChange }) {
  const v = value && typeof value === "object" ? value : {};
  const upd = (patch) => onChange({ ...v, ...patch });
  const styles = ["solid", "dashed", "dotted", "double", "none"];
  const shows = (key, fallback) => (key in field ? !!field[key] : fallback);

  const numberControl = (key, caption) => (
    <div className="flex flex-col items-center gap-1">
      <Input
        type="number"
        min={0}
        value={v[key] ?? ""}
        onChange={(e) => upd({ [key]: e.target.value })}
        className="w-20"
      />
      <span className="text-[11px] text-muted-foreground">{caption}</span>
    </div>
  );

  const colorControl = (key, caption) => (
    <div className="flex flex-col gap-1">
      <ColorField
        value={v[key]}
        onChange={(c) => upd({ [key]: c })}
        defaultValue={field.default?.[key]}
      />
      <span className="text-[11px] text-muted-foreground">{caption}</span>
    </div>
  );

  // "light color" only reads as a distinction when the dark one is beside it.
  const hasDark = shows("color3", false);

  // A 0px border has no visible color or style, so those controls are just
  // noise until there's actually a border to color — hidden (not merely
  // disabled) rather than shown-but-inert. Radius stays: it rounds the
  // element's own corners regardless of whether a border is drawn.
  const widthValue = Number(v.all ?? field.default?.all ?? 0) || 0;
  const hasVisibleBorder = !shows("all", true) || widthValue > 0;

  return (
    <div className="flex flex-wrap items-center gap-3">
      {shows("all", true) && numberControl("all", __("width (px)", "darkify"))}
      {hasVisibleBorder && shows("style", true) && (
        <div className="flex flex-col gap-1">
          <Select
            value={String(v.style || "solid")}
            onValueChange={(s) => upd({ style: s })}
          >
            <SelectTrigger size="sm" className="w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {styles.map((s) => (
                <SelectItem key={s} value={s} className="capitalize">
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="text-[11px] text-muted-foreground">
            {__("style", "darkify")}
          </span>
        </div>
      )}
      {hasVisibleBorder &&
        shows("color", true) &&
        colorControl(
          "color",
          hasDark ? __("Light color", "darkify") : __("Color", "darkify"),
        )}
      {hasVisibleBorder &&
        shows("color2", false) &&
        colorControl("color2", __("color 2", "darkify"))}
      {hasVisibleBorder &&
        hasDark &&
        colorControl("color3", __("dark color", "darkify"))}
      {shows("radius", false) &&
        numberControl("radius", __("Radius (px)", "darkify"))}
    </div>
  );
}

/** Box-shadow editor (type: "box_shadow"). */
function BoxShadowField({ value, onChange }) {
  const v = value && typeof value === "object" ? value : {};
  const upd = (patch) => onChange({ ...v, ...patch });
  const nums = [
    ["horizontal", "X"],
    ["vertical", "Y"],
    ["blur", "Blur"],
    ["spread", "Spread"],
  ];
  return (
    <div className="flex flex-wrap items-center gap-3">
      {nums.map(([key, label]) => (
        <div key={key} className="flex flex-col items-center gap-1">
          <Input
            type="number"
            value={v[key] ?? ""}
            onChange={(e) => upd({ [key]: e.target.value })}
            className="w-20"
          />
          <span className="text-[11px] text-muted-foreground">{label}</span>
        </div>
      ))}
      <div className="flex flex-col gap-1">
        <ColorField value={v.color} onChange={(c) => upd({ color: c })} />
        <span className="text-[11px] text-muted-foreground">color</span>
      </div>
    </div>
  );
}

// Font-family choices for the typography control. The stored value is the
// family-name string (matches the front-end `font-family` key). Grouped into
// Safe Web Fonts + the full Google Fonts set (mirrors better-chat-support-pro).
const SAFE_FONT_OPTIONS = SAFE_WEB_FONTS.map((f) => ({ value: f, label: f }));
const GOOGLE_FONT_OPTIONS = GOOGLE_FONTS.map((f) => ({ value: f, label: f }));
const FONT_FAMILY_GROUPS = [
  { label: "Safe Web Fonts", options: SAFE_FONT_OPTIONS },
  { label: "Google Fonts", options: GOOGLE_FONT_OPTIONS },
];

// Google-font variant tokens (e.g. "normal", "italic", "700", "700italic") →
// { weight, style } and back, plus a human label (matches the Codestar field).
const WEIGHT_LABELS = {
  100: "Thin",
  200: "Extra-Light",
  300: "Light",
  400: "Normal",
  500: "Medium",
  600: "Semi-Bold",
  700: "Bold",
  800: "Extra-Bold",
  900: "Ultra-Bold",
};

function variantToWeightStyle(variant) {
  const italic = /italic$/.test(variant);
  let weight = variant.replace(/italic$/, "");
  if (weight === "" || weight === "normal" || weight === "regular")
    weight = "normal";
  return { weight, style: italic ? "italic" : "normal" };
}

function weightStyleToVariant(weight, style) {
  let w = String(weight ?? "").toLowerCase();
  if (w === "" || w === "normal" || w === "regular" || w === "400")
    w = "normal";
  if (w === "bold") w = "700";
  const italic = style === "italic";
  if (w === "normal") return italic ? "italic" : "normal";
  return italic ? `${w}italic` : w;
}

function variantLabel(variant) {
  const { weight, style } = variantToWeightStyle(variant);
  const num = weight === "normal" ? 400 : parseInt(weight, 10);
  const name = WEIGHT_LABELS[num] || weight;
  return `${name} ${num}${style === "italic" ? " Italic" : ""}`;
}

const TEXT_TRANSFORM_OPTIONS = [
  { value: "", label: "Default" },
  { value: "none", label: "None" },
  { value: "capitalize", label: "Capitalize" },
  { value: "uppercase", label: "Uppercase" },
  { value: "lowercase", label: "Lowercase" },
  { value: "initial", label: "Initial" },
  { value: "inherit", label: "Inherit" },
];

/**
 * Single-select combobox built from shadcn primitives (Popover + searchable
 * list). Accepts flat `[{value,label}]` options or grouped
 * `[{label, options:[…]}]`. The value is a plain string and `onChange` receives
 * a string ("" when cleared) — the same contract react-select exposed here, so
 * stored typography values keep working unchanged. Used for Font Family / Font
 * Style / Text Transform so they match the rest of the shadcn UI.
 */
function SearchSelect({
  options = [],
  value,
  onChange,
  placeholder,
  clearable = false,
  searchable = false,
}) {
  const groups =
    options.length && options[0] && options[0].options
      ? options
      : [{ label: null, options }];
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const allOpts = groups.flatMap((g) => g.options);
  const cur = String(value ?? "");
  const selected = allOpts.find((o) => String(o.value) === cur);
  // Show a previously-saved value that isn't in the list (e.g. a removed font)
  // rather than dropping it — mirrors react-select's synthesised option.
  const selectedLabel = selected ? selected.label : value ? String(value) : "";

  const q = query.trim().toLowerCase();
  const filteredGroups = q
    ? groups
        .map((g) => ({
          ...g,
          options: g.options.filter((o) => o.label.toLowerCase().includes(q)),
        }))
        .filter((g) => g.options.length)
    : groups;

  const choose = (val) => {
    onChange(val);
    setOpen(false);
    setQuery("");
  };

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setQuery("");
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          className={cn(
            "border-input flex h-9 w-full items-center justify-between gap-2 rounded border bg-transparent px-3 py-1 text-sm shadow-xs transition-[color,box-shadow] outline-none cursor-pointer",
            "focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]",
          )}
        >
          <span
            className={cn(
              "flex-1 truncate text-left",
              !selectedLabel && "text-muted-foreground",
            )}
          >
            {selectedLabel || placeholder}
          </span>
          {clearable && selectedLabel ? (
            <span
              role="button"
              tabIndex={-1}
              aria-label={__("Clear", "darkify")}
              onClick={(e) => {
                e.stopPropagation();
                choose("");
              }}
              className="flex size-4 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" />
            </span>
          ) : null}
          <ChevronDown className="size-4 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[var(--radix-popover-trigger-width)] p-0"
        align="start"
      >
        {searchable && (
          <div className="border-b p-2">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={__("Search…", "darkify")}
              className="h-8"
            />
          </div>
        )}
        <div className="max-h-60 overflow-y-auto p-1">
          {filteredGroups.length === 0 ? (
            <p className="px-2 py-4 text-center text-sm text-muted-foreground">
              {__("No options found", "darkify")}
            </p>
          ) : (
            filteredGroups.map((g, gi) => (
              <div key={g.label || gi}>
                {g.label && (
                  <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground">
                    {g.label}
                  </div>
                )}
                {g.options.map((o) => {
                  const isSel = String(o.value) === cur;
                  return (
                    <button
                      key={o.value}
                      type="button"
                      onClick={() => choose(o.value)}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent hover:text-accent-foreground cursor-pointer",
                        isSel && "bg-accent/60",
                      )}
                    >
                      <Check
                        className={cn(
                          "size-4 shrink-0",
                          isSel ? "opacity-100" : "opacity-0",
                        )}
                      />
                      <span className="flex-1 truncate">{o.label}</span>
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Numeric px field used for the responsive font-size / line-height controls. */
function TypoPxField({ label, value, onChange }) {
  return (
    <div className="grid gap-1.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <div className="relative">
        <Input
          inputMode="numeric"
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
          className="pr-9"
        />
        <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
          px
        </span>
      </div>
    </div>
  );
}

const _darkfiyLoadedFonts = new Set();
/** Inject a Google Font stylesheet so the preview renders in the chosen face. */
function loadGoogleFont(family) {
  if (!family || typeof document === "undefined") return;
  if (!GOOGLE_FONTS_VARIANTS[family] || _darkfiyLoadedFonts.has(family)) return;
  _darkfiyLoadedFonts.add(family);
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, "+")}&display=swap`;
  document.head.appendChild(link);
}

/**
 * Typography control matching the legacy framework field. Every key round-trips
 * to the front-end unchanged: font-family, text-transform, font-size,
 * line-height, {tablet,mobile}-{font-size,line-height}, color, hover_color.
 * Sizes are stored as raw numbers (the front-end appends `px`). Other saved
 * keys (font-weight, font-style, type, …) are preserved on every update.
 */
function TypographyField({ field, value, onChange }) {
  const v = value && typeof value === "object" ? value : {};
  const upd = (patch) => onChange({ ...v, ...patch });

  // Current font family. SearchSelect keeps a previously-saved value that isn't
  // in the list visible on its own, so no synthesised option is needed here.
  const fam = v["font-family"];

  // Font Style (variant) options come from the selected font's variants — like
  // the Codestar typography field. Selecting one drives font-weight/font-style.
  // Each sub-control is only shown when its matching schema flag isn't
  // explicitly `false` (the Codestar convention this field type follows —
  // omitting a flag defaults to shown, `false` hides it).
  const familyVariants = (fam && GOOGLE_FONTS_VARIANTS[fam]) || [];
  const hasStyle = field.font_style !== false && familyVariants.length > 0;
  const showTextTransform = field.text_transform !== false;
  const showFontSize = field.font_size !== false;
  const showLineHeight = field.line_height !== false;
  const styleOptions = familyVariants.map((vt) => ({
    value: vt,
    label: variantLabel(vt),
  }));
  const currentVariant = weightStyleToVariant(
    v["font-weight"],
    v["font-style"],
  );
  const styleValue =
    styleOptions.find((o) => o.value === currentVariant) || null;

  // Load the chosen Google font so the preview renders in that typeface.
  useEffect(() => {
    loadGoogleFont(fam);
  }, [fam]);

  const sizeFields = [
    showFontSize && { key: "font-size", label: __("Font Size", "darkify") },
    showLineHeight && {
      key: "line-height",
      label: __("Line Height", "darkify"),
    },
    showFontSize && {
      key: "tablet-font-size",
      label: __("Font Size (Tablet)", "darkify"),
    },
    showLineHeight && {
      key: "tablet-line-height",
      label: __("Line Height (Tablet)", "darkify"),
    },
    showFontSize && {
      key: "mobile-font-size",
      label: __("Font Size (Mobile)", "darkify"),
    },
    showLineHeight && {
      key: "mobile-line-height",
      label: __("Line Height (Mobile)", "darkify"),
    },
  ].filter(Boolean);

  const topControlCount = 1 + (hasStyle ? 1 : 0) + (showTextTransform ? 1 : 0);

  return (
    <div className="flex max-w-full flex-col gap-4">
      <div
        className={cn(
          "grid gap-3",
          topControlCount >= 3 ? "sm:grid-cols-3" : "sm:grid-cols-2",
        )}
      >
        <div className="grid gap-1.5">
          <span className="text-xs text-muted-foreground">
            {__("Font Family", "darkify")}
          </span>
          <SearchSelect
            searchable
            clearable
            options={FONT_FAMILY_GROUPS}
            value={fam || ""}
            onChange={(familyName) => {
              const vars = familyName
                ? GOOGLE_FONTS_VARIANTS[familyName] || []
                : [];
              const def = vars.includes("normal") ? "normal" : vars[0];
              const ws = def
                ? variantToWeightStyle(def)
                : { weight: "", style: "" };
              upd({
                "font-family": familyName,
                "font-weight": ws.weight,
                "font-style": ws.style,
              });
            }}
            placeholder={__("Select a font", "darkify")}
          />
        </div>
        {hasStyle && (
          <div className="grid gap-1.5">
            <span className="text-xs text-muted-foreground">
              {__("Font Style", "darkify")}
            </span>
            <SearchSelect
              clearable
              options={styleOptions}
              value={styleValue ? styleValue.value : ""}
              onChange={(variant) => {
                const ws = variant
                  ? variantToWeightStyle(variant)
                  : { weight: "", style: "" };
                upd({ "font-weight": ws.weight, "font-style": ws.style });
              }}
              placeholder={__("Select style", "darkify")}
            />
          </div>
        )}
        {showTextTransform && (
          <div className="grid gap-1.5">
            <span className="text-xs text-muted-foreground">
              {__("Text Transform", "darkify")}
            </span>
            <SearchSelect
              options={TEXT_TRANSFORM_OPTIONS}
              value={v["text-transform"] || ""}
              onChange={(val) => upd({ "text-transform": val })}
              placeholder={__("Default", "darkify")}
            />
          </div>
        )}
      </div>

      {sizeFields.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {sizeFields.map((f) => (
            <TypoPxField
              key={f.key}
              label={f.label}
              value={v[f.key]}
              onChange={(val) => upd({ [f.key]: val })}
            />
          ))}
        </div>
      )}

      {(field.color !== false || field.hover_color) && (
        <div className="flex flex-wrap gap-6">
          {field.color !== false && (
            <div className="grid gap-1.5">
              <span className="text-xs text-muted-foreground">
                {__("Font Color", "darkify")}
              </span>
              <ColorField value={v.color} onChange={(c) => upd({ color: c })} />
            </div>
          )}
          {field.hover_color && (
            <div className="grid gap-1.5">
              <span className="text-xs text-muted-foreground">
                {__("Hover Color", "darkify")}
              </span>
              <ColorField
                value={v.hover_color}
                onChange={(c) => upd({ hover_color: c })}
              />
            </div>
          )}
        </div>
      )}

      {fam && (
        <div
          className="rounded-md border bg-card px-4 py-3 text-foreground"
          style={{
            fontFamily: `'${fam}'`,
            fontWeight: v["font-weight"] || undefined,
            fontStyle: v["font-style"] || undefined,
            textTransform: v["text-transform"] || undefined,
            fontSize: v["font-size"] ? `${v["font-size"]}px` : undefined,
            lineHeight: v["line-height"] ? `${v["line-height"]}px` : undefined,
            color: v.color || undefined,
          }}
        >
          {__("The quick brown fox jumps over the lazy dog", "darkify")}
        </div>
      )}
    </div>
  );
}

function BackgroundField({ value, onChange }) {
  const v = value && typeof value === "object" ? value : {};
  const upd = (patch) => onChange({ ...v, ...patch });
  const selects = [
    ["background-repeat", ["repeat", "no-repeat", "repeat-x", "repeat-y"]],
    [
      "background-position",
      ["left top", "center top", "right top", "center center", "center bottom"],
    ],
    ["background-size", ["auto", "cover", "contain"]],
    ["background-attachment", ["scroll", "fixed"]],
  ];
  return (
    <div className="grid max-w-full gap-3 rounded-md border p-3">
      {/* A background image is stored as a bare URL inside the background
          object, so the picker runs in its URL-string mode. */}
      <UploadField
        field={{ type: "upload" }}
        value={v["background-image"]}
        onChange={(url) => upd({ "background-image": url || "" })}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        {selects.map(([key, opts]) => (
          <div key={key} className="grid gap-1.5">
            <span className="text-xs capitalize text-muted-foreground">
              {key.replace("background-", "")}
            </span>
            <Select
              value={String(v[key] ?? "")}
              onValueChange={(val) => upd({ [key]: val })}
            >
              <SelectTrigger>
                <SelectValue placeholder="—" />
              </SelectTrigger>
              <SelectContent>
                {opts.map((o) => (
                  <SelectItem key={o} value={o}>
                    {o}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ))}
      </div>
    </div>
  );
}

function JsonField({ value, onChange }) {
  const [text, setText] = useState(() => JSON.stringify(value ?? {}, null, 2));
  return (
    <Textarea
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        try {
          onChange(JSON.parse(e.target.value));
        } catch {
          /* keep typing until valid */
        }
      }}
      rows={5}
      spellCheck={false}
      className="max-w-full font-mono text-xs"
    />
  );
}

/**
 * A field's always-visible description, rendered directly below its title.
 *
 * The markup comes verbatim from the `title_help` strings in
 * src/Admin/Views/*.php (formerly shown inside a hover tooltip): a
 * `.darkify-info-label` / `.darkify-info-content` description plus optional
 * "Live Demo" / "Open Docs" links. Styling the plugin-authored classes here —
 * rather than editing the Views — keeps those config files untouched. The old
 * tooltip action buttons render as plain inline text links.
 */
function FieldHelp({ html, className }) {
  if (!html) return null;
  return (
    <div
      className={cn(
        "text-sm text-muted-foreground",
        "[&_.darkify-info-label]:m-0 [&_.darkify-info-content]:m-0 [&_.darkify-info-text]:m-0 [&_p]:m-0",
        "[&_b]:font-medium [&_b]:text-foreground",
        "[&_.darkify-img-tag]:mt-2 [&_.darkify-img-tag]:block [&_.darkify-img-tag_img]:max-w-xs [&_.darkify-img-tag_img]:rounded-md [&_.darkify-img-tag_img]:border",
        "[&_a]:mr-3 [&_a]:font-medium [&_a]:text-foreground [&_a]:underline [&_a]:underline-offset-4 [&_a:hover]:text-foreground/80",
        className,
      )}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/**
 * Does clicking this field's title actually flip its control?
 *
 * True only for the toggle-shaped fields — a switch, or a single (option-less)
 * checkbox — and only once `htmlFor` has wired the label to the control. Both
 * halves matter: a text/select/slider/colour label at most moves focus, and a
 * label with no `htmlFor` is inert text no matter what it labels. This is what
 * gates the pointer cursor, so it must stay honest — a pointer on a label that
 * does nothing promises an interaction the user won't get.
 */
function labelTogglesControl(field, htmlFor) {
  if (!htmlFor) return false;
  if (field.type === "switcher") return true;
  return (
    field.type === "checkbox" && optionEntries(field.options).length === 0
  );
}

/**
 * Field title with its description (the former tooltip content) directly
 * below. Shared by top-level fields and the sub-fields rendered inside
 * repeater/group rows so the structure is identical everywhere:
 *
 *   Setting Title
 *   Setting description
 */
function FieldLabel({ field, htmlFor }) {
  if (!field.title) return null;
  return (
    <div className="grid gap-1">
      {/* Pro-locked fields tag the label itself rather than floating a badge in
          the row's corner, so the lock reads as part of the setting's name. */}
      <div className="flex items-center gap-2">
        <Label
          htmlFor={htmlFor}
          className={cn(
            "text-sm font-medium leading-none text-foreground",
            labelTogglesControl(field, htmlFor) && "cursor-pointer",
          )}
        >
          {field.title}
        </Label>
        {field.pro && <ProBadge />}
      </div>
      <FieldHelp html={field.title_help} />
    </div>
  );
}

/**
 * Multi-select for `select` fields with `multiple: true` (e.g. Multi Page(s),
 * Include Only / Exclude domains). Built from shadcn primitives (Popover +
 * checkbox list + Badge chips) so it matches the rest of the admin UI. The
 * value is stored as an array of string ids — the exact shape the framework
 * persisted, so existing saved values keep working with no migration.
 */
function MultiSelectField({ field, value, onChange }) {
  const opts = optionEntries(field.options).map(([v, l]) => ({
    value: String(v),
    label: String(l),
  }));
  const current = Array.isArray(value)
    ? value.map(String)
    : value
      ? [String(value)]
      : [];

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const placeholder =
    field.placeholder || __("Select some options", "darkify");
  const emptyMessage =
    field.empty_message || __("No options found", "darkify");

  const toggle = (val) =>
    onChange(
      current.includes(val)
        ? current.filter((v) => v !== val)
        : [...current, val],
    );
  const remove = (val) => onChange(current.filter((v) => v !== val));

  const filtered = query
    ? opts.filter((o) => o.label.toLowerCase().includes(query.toLowerCase()))
    : opts;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          className={cn(
            "border-input flex min-h-9 w-full max-w-xl items-center justify-between gap-2 rounded border bg-transparent px-3 py-1.5 text-sm shadow-xs transition-[color,box-shadow] outline-none cursor-pointer",
            "focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]",
          )}
        >
          <span className="flex flex-1 flex-wrap items-center gap-1">
            {current.length === 0 ? (
              <span className="text-muted-foreground">{placeholder}</span>
            ) : (
              opts
                .filter((o) => current.includes(o.value))
                .map((o) => (
                  <Badge
                    key={o.value}
                    variant="secondary"
                    className="gap-1 pr-1"
                  >
                    {o.label}
                    <span
                      role="button"
                      tabIndex={-1}
                      aria-label={__("Remove", "darkify")}
                      onClick={(e) => {
                        e.stopPropagation();
                        remove(o.value);
                      }}
                      className="flex size-3.5 items-center justify-center rounded-sm hover:bg-background/60"
                    >
                      <X className="size-3" />
                    </span>
                  </Badge>
                ))
            )}
          </span>
          <ChevronDown className="size-4 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[var(--radix-popover-trigger-width)] overflow-hidden rounded-xl p-0 shadow-lg"
        align="start"
      >
        {opts.length > 8 && (
          <div className="border-b p-2">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={__("Search…", "darkify")}
              className="h-10 rounded-lg"
            />
          </div>
        )}
        <div className="max-h-72 overflow-y-auto p-1.5">
          {filtered.length === 0 ? (
            <p className="px-2 py-4 text-center text-sm text-muted-foreground">
              {emptyMessage}
            </p>
          ) : (
            filtered.map((o) => (
              <label
                key={o.value}
                className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] hover:bg-accent hover:text-accent-foreground"
              >
                <Checkbox
                  checked={current.includes(o.value)}
                  onCheckedChange={() => toggle(o.value)}
                  className="size-5 rounded-md"
                />
                <span className="flex-1">{o.label}</span>
              </label>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Build an empty row from a repeater/group's subfield defaults. */
function emptyRow(subFields) {
  const row = {};
  (subFields || []).forEach((f) => {
    if (f.id) row[f.id] = f.default ?? "";
  });
  return row;
}

/**
 * Repeater / group field: an ordered list of rows, each a record of the
 * subfields. The stored value is an array of objects keyed by subfield id,
 * matching the PHP framework's serialized shape (round-trips unchanged).
 */
/**
 * One [URL input + media button] cell of a replacement pair.
 *
 * Icon-only picker: the pair layout puts two of these side by side, and a
 * repeated "Add Image" text button either forces the URL fields uselessly narrow
 * or wraps the row. The column header (or the small-screen label below) already
 * names the field, and the button keeps its full text as its tooltip/aria-label.
 */
function ReplacementCell({ field, value, onChange }) {
  const isVideo = field.library === "video";
  const Icon = isVideo ? Film : ImagePlus;
  const label = field.button_title || __("Add", "darkify");
  const url = typeof value === "string" ? value : "";

  // A pasted URL can 404 or not be an image at all; drop the thumbnail instead
  // of leaving a broken-image glyph sitting in the row. Reset when the URL
  // changes so correcting a typo brings the preview back.
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [url]);
  const showThumb = isPreviewableImage(url) && !broken;

  return (
    <div className="flex min-w-0 flex-col gap-1">
      {/* Redundant on >=sm, where the column header names it once for all rows. */}
      <span className="text-xs font-medium text-foreground sm:hidden">
        {field.title}
      </span>
      <div className="flex min-w-0 items-center gap-1.5">
        {showThumb && (
          <img
            src={url}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setBroken(true)}
            className="size-9 shrink-0 rounded border bg-muted object-cover"
          />
        )}
        <Input
          type="url"
          value={url}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder || __("URL", "darkify")}
          className="min-w-0 flex-1"
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-9 shrink-0"
          onClick={() => pickMedia((m) => onChange(m.url), field.library)}
          title={label}
          aria-label={label}
        >
          <Icon className="size-4" />
        </Button>
      </div>
    </div>
  );
}

function RepeaterField({ field, value, onChange }) {
  const subFields = field.fields || [];
  // Seed the schema default rows when there is no saved array. A stored empty
  // string (legacy/never-populated value) overrides the PHP default via
  // array_merge server-side, so without this the repeater would render empty
  // instead of its documented defaults. Intentionally-emptied repeaters save a
  // real `[]`, which is honored (only non-array values fall back to the default).
  const rows = Array.isArray(value)
    ? value
    : Array.isArray(field.default)
      ? field.default
      : [];
  const max = field.max ? Number(field.max) : 0;
  const canAdd = !max || rows.length < max;
  // Label/value pair repeaters (Webhook Values, Analytics parameters) restore the
  // original two-column, label-on-top layout. Complex repeaters keep label-left rows.
  const pairLayout = (field.class || "").includes("google_analytics_repeater");
  // Replace Images / Replace Videos: each row is just a normal → dark URL pair,
  // so it gets a compact one-line layout instead of the collapsible card (see
  // the early return below).
  const replacementLayout =
    (field.class || "").includes("replacement_repeater") &&
    subFields.length === 2;
  // Replace Individual Colors: light color → dark color → scope. Same shape of
  // row as the URL pairs above (one independent mapping, no order, nothing to
  // collapse), so it gets the same one-line treatment (see the early return
  // below).
  const colorOverrideLayout =
    (field.class || "").includes("color_override_repeater") &&
    subFields.length === 3;
  // Menu Switches: adds explicit up/down reorder buttons (drag alone isn't
  // keyboard/screen-reader accessible), a duplicate menu+placement warning,
  // and an undo notice on delete instead of an instant, silent removal —
  // scoped to this one repeater via its schema `class` so every other
  // repeater/group in the admin keeps its existing (unprompted) delete.
  const menuSwitchLayout = (field.class || "").includes("select_menus");

  // Which rows are expanded. Track by index; adjusted on add/remove/reorder.
  const [openRows, setOpenRows] = useState(() => new Set());
  const dragIndex = useRef(null);
  const [dragOver, setDragOver] = useState(null);
  const { toast } = useToast();

  const commit = (next) => onChange(field.id, next);

  // A row "claims" a menu+placement once a menu has actually been picked
  // (an empty/new row's location is "", which never collides with anything).
  // Flags every row sharing that pair with at least one other row, so two
  // switches can still knowingly be placed in the same spot — this warns
  // rather than blocks, since nothing downstream actually forbids it.
  const duplicateKeys = new Set();
  if (menuSwitchLayout) {
    const seen = new Set();
    rows.forEach((row) => {
      const loc = row?.switch_in_menu_location;
      if (!loc) return;
      const key = `${loc}|${row?.select_menu_position ?? ""}`;
      if (seen.has(key)) duplicateKeys.add(key);
      seen.add(key);
    });
  }
  const isDuplicateRow = (row) => {
    if (!menuSwitchLayout || !row?.switch_in_menu_location) return false;
    return duplicateKeys.has(
      `${row.switch_in_menu_location}|${row.select_menu_position ?? ""}`,
    );
  };

  const toggleOpen = (index) =>
    setOpenRows((prev) => {
      const next = new Set(prev);
      next.has(index) ? next.delete(index) : next.add(index);
      return next;
    });

  // Takes a full patch (possibly several keys) rather than one (subId, val)
  // pair so a caller that needs to set two sibling keys atomically — e.g. the
  // menu switch shortcode field also flips its own "manually edited" flag —
  // can do it in one `commit`. Two separate calls in the same tick would each
  // rebuild the whole row from the same pre-update `rows` snapshot (this
  // function isn't itself a functional state update), so the second call
  // would silently discard the first's change.
  const updateRow = (index, patch) => {
    commit(
      rows.map((row, i) =>
        i === index ? { ...(row || {}), ...patch } : row,
      ),
    );
  };

  const addRow = () => {
    if (!canAdd) return;
    commit([...rows, emptyRow(subFields)]);
    setOpenRows((prev) => new Set(prev).add(rows.length)); // open the new row
  };

  const cloneRow = (index) => {
    if (!canAdd) return;
    const copy = JSON.parse(JSON.stringify(rows[index] || {}));
    commit([...rows.slice(0, index + 1), copy, ...rows.slice(index + 1)]);
  };

  const removeRow = (index) => {
    const removedRow = rows[index];
    const next = rows.filter((_, i) => i !== index);
    commit(next);
    setOpenRows((prev) => {
      // Drop the removed index and shift higher indices down by one.
      const collapsed = new Set();
      prev.forEach((i) => {
        if (i === index) return;
        collapsed.add(i > index ? i - 1 : i);
      });
      return collapsed;
    });
    if (menuSwitchLayout) {
      toast({
        title: __("Menu switch removed.", "darkify"),
        action: (
          <ToastAction
            altText={__("Undo", "darkify")}
            onClick={() =>
              commit([...next.slice(0, index), removedRow, ...next.slice(index)])
            }
          >
            {__("Undo", "darkify")}
          </ToastAction>
        ),
      });
    }
  };

  const moveRow = (from, to) => {
    if (from === to || to < 0 || to >= rows.length) return;
    const next = [...rows];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    commit(next);
  };

  // Header summary. Schemas that set `accordion_title_prefix` (e.g. Assign
  // Layouts, whose first subfield is a button_set mode toggle, not a
  // distinguishing label) opt out of the heuristic below and always get a
  // numbered "Prefix N" title instead.
  //
  // Otherwise this mirrors the old framework's `group` field (see
  // build/.../fields/group/group.php): the title comes from the row's value(s)
  // for `accordion_title_by` (a list of sub-field ids) — defaulting to just the
  // FIRST declared sub-field when `accordion_title_by` isn't set — optionally
  // numbered. A numbered "<title> #N" fallback covers the empty-row case
  // (nothing entered yet).
  //
  // Where a sub-field has options, the row is titled by the option's LABEL, not
  // by the key it stores: "Menu Switch Settings" rows are titled by a select, so
  // they used to read "1. 29" (the menu's id) instead of "1. Footer Menu". The
  // stored key is still the fallback for anything that can't be resolved.
  const rowSummary = (row, index) => {
    if (field.accordion_title_prefix) {
      return field.accordion_title_number === false
        ? field.accordion_title_prefix
        : `${field.accordion_title_prefix} ${index + 1}`;
    }

    const titleBy =
      Array.isArray(field.accordion_title_by) && field.accordion_title_by.length
        ? field.accordion_title_by
        : subFields[0]?.id
          ? [subFields[0].id]
          : [];
    const titleByPrefix = field.accordion_title_by_prefix ?? " ";
    // `accordion_title_require`: a sub-field id that must have a value before
    // ANY composed title is shown — without it, a row whose only "titled"
    // sub-field is one with an always-present default (e.g. "Switch Placement"
    // defaults to "after") would show just that default's label ("End of
    // Menu") instead of falling back to the numbered placeholder while the
    // row's real identifying field (the menu) is still unset.
    const requireId = field.accordion_title_require;
    const requireOk = !requireId || (row || {})[requireId];

    const titleValue =
      field.accordion_title_auto === false || !requireOk
        ? ""
        : titleBy
            .map((id) => {
              const raw = (row || {})[id];
              const sub = subFields.find((f) => f && f.id === id);
              return optionLabelText(sub?.options, raw) ?? raw;
            })
            .filter((v) => typeof v === "string" && v)
            .join(titleByPrefix);

    if (titleValue) {
      return field.accordion_title_number === false
        ? titleValue
        : `${index + 1}. ${titleValue}`;
    }
    // `row_title` is a singular label for the numbered fallback (e.g. "Menu
    // Switch #1"), distinct from `field.title` which stays plural ("Menu
    // Switches") since that also labels the whole group above the list.
    return `${field.row_title || field.title || "Item"} #${index + 1}`;
  };

  /*
   * Compact inline layout for Replace Individual Colors.
   *
   * A row is one pin — "this light color becomes that dark color, in these
   * places" — with no order and nothing to collapse. The generic card put the
   * three controls in stacked full-width rows behind a numbered accordion, so
   * the two halves of a single mapping couldn't be seen together and each pin
   * cost ~300px of vertical space. This lays them on one line,
   * `light → dark · scope`, naming the columns once instead of on every row.
   */
  if (colorOverrideLayout) {
    const [lightField, darkField, scopeField] = subFields;
    // Header cells and row cells share this template so the columns line up.
    // The two color columns are fixed at `ColorField`'s own 11rem width; the
    // scope select takes the remainder.
    const cols =
      "sm:grid-cols-[11rem_1rem_11rem_minmax(0,1fr)_2.25rem]";
    return (
      <div className="flex max-w-full flex-col gap-2">
        {rows.length > 0 && (
          <div className={cn("hidden items-center gap-2 px-1 sm:grid", cols)}>
            <span className="text-xs font-medium text-muted-foreground">
              {lightField.title}
            </span>
            <span />
            <span className="text-xs font-medium text-muted-foreground">
              {darkField.title}
            </span>
            <span className="text-xs font-medium text-muted-foreground">
              {scopeField.title}
            </span>
            <span />
          </div>
        )}

        {rows.map((row, index) => (
          <div
            key={index}
            className={cn(
              "grid items-center gap-2 rounded-md border bg-card p-2",
              cols,
            )}
          >
            {[lightField, darkField].map((sub, i) => (
              <Fragment key={sub.id}>
                {i === 1 && (
                  <ArrowRight
                    aria-hidden="true"
                    className="mx-auto hidden size-3.5 shrink-0 text-muted-foreground/60 sm:block"
                  />
                )}
                <div className="flex min-w-0 flex-col gap-1">
                  {/* Redundant on >=sm, where the column header names it once
                      for all rows. */}
                  <span className="text-xs font-medium text-foreground sm:hidden">
                    {sub.title}
                  </span>
                  <ColorField
                    value={(row || {})[sub.id]}
                    onChange={(v) => updateRow(index, { [sub.id]: v })}
                    defaultValue={sub.default || ""}
                  />
                </div>
              </Fragment>
            ))}
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-xs font-medium text-foreground sm:hidden">
                {scopeField.title}
              </span>
              <Control
                field={scopeField}
                value={(row || {})[scopeField.id]}
                values={row || {}}
                onChange={(subId, val) => updateRow(index, { [subId]: val })}
              />
            </div>
            <button
              type="button"
              onClick={() => removeRow(index)}
              title={__("Remove", "darkify")}
              aria-label={__("Remove", "darkify")}
              className="flex size-9 shrink-0 cursor-pointer items-center justify-center justify-self-end rounded-md text-muted-foreground transition hover:bg-destructive hover:text-destructive-foreground"
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        ))}

        {canAdd && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-fit"
            onClick={addRow}
          >
            <Plus />
            {field.add_button ||
              field.button_title ||
              __("Add New", "darkify")}
          </Button>
        )}
      </div>
    );
  }

  /*
   * Compact pair layout for Replace Images / Replace Videos.
   *
   * A row here is one mapping — "this URL becomes that URL in dark mode" — with
   * no order, no title and nothing to collapse. The generic card gave each pair
   * a numbered accordion header, a drag handle, a duplicate button and two
   * full-width stacked rows: ~140px of chrome to hold two text fields, and the
   * two halves of a single mapping couldn't even be seen together. This lays the
   * pair on one line, `normal → dark`, and names the columns once instead of on
   * every row. Reordering is dropped deliberately: the engine matches each row
   * independently, so order never meant anything (see darkify_replace_image).
   */
  if (replacementLayout) {
    const [normalField, darkField] = subFields;
    // Header cells and row cells share this template so the columns line up.
    const cols = "sm:grid-cols-[minmax(0,1fr)_1rem_minmax(0,1fr)_2.25rem]";
    return (
      <div className="flex max-w-full flex-col gap-2">
        {rows.length > 0 && (
          <div className={cn("hidden items-center gap-2 px-1 sm:grid", cols)}>
            <span className="text-xs font-medium text-muted-foreground">
              {normalField.title}
            </span>
            <span />
            <span className="text-xs font-medium text-muted-foreground">
              {darkField.title}
            </span>
            <span />
          </div>
        )}

        {rows.map((row, index) => (
          <div
            key={index}
            className={cn(
              "grid items-center gap-2 rounded-md border bg-card p-2",
              cols,
            )}
          >
            <ReplacementCell
              field={normalField}
              value={(row || {})[normalField.id]}
              onChange={(v) => updateRow(index, { [normalField.id]: v })}
            />
            <ArrowRight
              aria-hidden="true"
              className="mx-auto hidden size-3.5 shrink-0 text-muted-foreground/60 sm:block"
            />
            <ReplacementCell
              field={darkField}
              value={(row || {})[darkField.id]}
              onChange={(v) => updateRow(index, { [darkField.id]: v })}
            />
            <button
              type="button"
              onClick={() => removeRow(index)}
              title={__("Remove", "darkify")}
              aria-label={__("Remove", "darkify")}
              className="flex size-9 shrink-0 cursor-pointer items-center justify-center justify-self-end rounded-md text-muted-foreground transition hover:bg-destructive hover:text-destructive-foreground"
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        ))}

        {canAdd && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-fit"
            onClick={addRow}
          >
            <Plus />
            {field.add_button || __("Add New", "darkify")}
          </Button>
        )}
      </div>
    );
  }

  // A schema can opt into a prominent, specific empty state (`empty_title` +
  // `empty_desc`, e.g. "Menu Switches": "No menu switches configured" / "Add
  // a switch and choose the WordPress menu where it should appear") instead
  // of the generic one-line fallback every other repeater still gets. Its
  // own "Add" button replaces the plain one below while empty, so there is
  // only ever one add affordance on screen at a time.
  const hasCustomEmptyState = rows.length === 0 && field.empty_title;

  return (
    <div className="flex max-w-full flex-col gap-2">
      {rows.length === 0 &&
        (hasCustomEmptyState ? (
          <div className="flex flex-col items-center gap-3 rounded-md border border-dashed p-8 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Inbox className="size-5" />
            </span>
            <div className="grid gap-1">
              <p className="m-0 text-sm font-medium text-foreground">
                {field.empty_title}
              </p>
              {field.empty_desc && (
                <p className="m-0 max-w-sm text-sm text-muted-foreground">
                  {field.empty_desc}
                </p>
              )}
            </div>
            {canAdd && (
              <Button type="button" size="sm" onClick={addRow}>
                <Plus />
                {field.button_title ||
                  field.add_button ||
                  __("Add New", "darkify")}
              </Button>
            )}
          </div>
        ) : (
          <p className="m-0 text-sm text-muted-foreground">
            {__("No items yet.", "darkify")}
          </p>
        ))}
      {rows.map((row, index) => {
        const open = openRows.has(index);
        return (
          <div
            key={index}
            className={cn(
              "rounded border bg-card transition-colors",
              dragOver === index && "border-primary",
            )}
            onDragOver={(e) => {
              if (dragIndex.current === null) return;
              e.preventDefault();
              if (dragOver !== index) setDragOver(index);
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (dragIndex.current !== null) moveRow(dragIndex.current, index);
              dragIndex.current = null;
              setDragOver(null);
            }}
          >
            {/* The whole header row is the toggle target — clicking anywhere
                (padding/empty space included) opens the row. The drag handle and
                the duplicate/remove controls stopPropagation so they keep their
                own behavior. Keyboard: Enter/Space toggle. */}
            <div
              role="button"
              tabIndex={0}
              aria-expanded={open}
              onClick={() => toggleOpen(index)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  toggleOpen(index);
                }
              }}
              className={cn(
                "flex cursor-pointer items-center gap-1.5 rounded-t bg-muted/50 px-2 py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                !open && "rounded-b",
              )}
            >
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <ChevronDown
                  className={cn(
                    "size-4 shrink-0 text-muted-foreground transition-transform",
                    open ? "" : "-rotate-90",
                  )}
                />
                <span className="truncate text-sm font-medium text-foreground">
                  {rowSummary(row, index)}
                </span>
                {isDuplicateRow(row) && (
                  <span
                    title={__(
                      "Another switch already uses this menu and placement.",
                      "darkify",
                    )}
                    aria-label={__(
                      "Duplicate menu and placement warning",
                      "darkify",
                    )}
                    className="flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-600 dark:text-amber-400"
                  >
                    <AlertCircle className="size-3" />
                    {__("Duplicate", "darkify")}
                  </span>
                )}
              </div>
              {menuSwitchLayout && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      moveRow(index, index - 1);
                    }}
                    disabled={index === 0}
                    title={__("Move up", "darkify")}
                    aria-label={__("Move up", "darkify")}
                    className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                  >
                    <ArrowUp className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      moveRow(index, index + 1);
                    }}
                    disabled={index === rows.length - 1}
                    title={__("Move down", "darkify")}
                    aria-label={__("Move down", "darkify")}
                    className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                  >
                    <ArrowDown className="size-3.5" />
                  </button>
                </>
              )}
              <span
                draggable
                onClick={(e) => e.stopPropagation()}
                onDragStart={() => {
                  dragIndex.current = index;
                }}
                onDragEnd={() => {
                  dragIndex.current = null;
                  setDragOver(null);
                }}
                title={__("Drag to reorder", "darkify")}
                aria-label={__("Drag to reorder", "darkify")}
                className="flex size-7 cursor-grab items-center justify-center text-muted-foreground active:cursor-grabbing"
              >
                <GripVertical className="size-4" />
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  cloneRow(index);
                }}
                disabled={!canAdd}
                title={__("Duplicate", "darkify")}
                aria-label={__("Duplicate", "darkify")}
                className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                <Copy className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  removeRow(index);
                }}
                title={__("Remove", "darkify")}
                aria-label={__("Remove", "darkify")}
                className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition hover:bg-destructive hover:text-destructive-foreground cursor-pointer"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>

            {/* Smooth expand/collapse via the CSS grid-rows trick (0fr ↔ 1fr on
                the wrapper, clipped by overflow-hidden on the inner div) — no
                JS height measurement needed, and it still fits variable-height
                content (any number/type of sub-fields). */}
            <div
              className={cn(
                "grid transition-[grid-template-rows] duration-300 ease-in-out",
                open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
              )}
            >
              <div className="overflow-hidden">
                <div
                  className={cn(
                    "border-t",
                    pairLayout
                      ? "grid gap-x-6 gap-y-4 p-4 sm:grid-cols-2"
                      : "divide-y divide-border/60",
                  )}
                >
                  {subFields.map((sub, si) => {
                    if (!isVisible(sub.dependency, row || {})) return null;
                    const subKey = sub.id || `${sub.type}-${si}`;
                    // Bypasses `Control` entirely: this field needs to set its
                    // own shortcode string AND its sibling "manually edited"
                    // flag atomically (see `updateRow`'s comment above — two
                    // separate onChange calls in one tick would silently lose
                    // one of the two writes).
                    const control =
                      sub.type === "menu_switch_shortcode" ? (
                        <MenuSwitchShortcodeField
                          fieldId={sub.id}
                          value={sub.id ? (row || {})[sub.id] : undefined}
                          values={row || {}}
                          onPatch={(patch) => updateRow(index, patch)}
                        />
                      ) : (
                        <>
                          <Control
                            field={sub}
                            value={sub.id ? (row || {})[sub.id] : undefined}
                            values={row || {}}
                            onChange={(subId, val) =>
                              updateRow(index, { [subId]: val })
                            }
                          />
                          {sub.desc && (
                            <Html
                              html={sub.desc}
                              className="mt-2 text-sm text-muted-foreground [&_a]:underline [&_a]:underline-offset-4"
                            />
                          )}
                        </>
                      );
                    // Pair layout: label stacked on top of a full-width input, two
                    // fields side by side (matches the original design).
                    if (pairLayout) {
                      return (
                        <div key={subKey} className="min-w-0">
                          <div className="mb-1.5">
                            <FieldLabel field={sub} />
                          </div>
                          {control}
                        </div>
                      );
                    }
                    // Switch sub-rows: control on the left, title + description
                    // on the right (the shadcn switch-with-label pattern).
                    if (sub.type === "switcher") {
                      return (
                        <div
                          key={subKey}
                          className="flex items-start gap-3 p-4"
                        >
                          <Control
                            field={sub}
                            value={sub.id ? (row || {})[sub.id] : undefined}
                            onChange={(subId, val) =>
                              updateRow(index, { [subId]: val })
                            }
                          />
                          <div className="min-w-0 flex-1">
                            <FieldLabel field={sub} />
                            {sub.desc && (
                              <Html
                                html={sub.desc}
                                className="mt-1 text-sm text-muted-foreground [&_a]:underline [&_a]:underline-offset-4"
                              />
                            )}
                          </div>
                        </div>
                      );
                    }
                    // Standard sub-rows: title + description above the control.
                    return (
                      <div key={subKey} className="grid gap-3 p-4">
                        <FieldLabel field={sub} />
                        <div className="min-w-0">{control}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        );
      })}
      {canAdd && !hasCustomEmptyState && (
        <Button
          type="button"
          size="sm"
          className="mt-1 self-start"
          onClick={addRow}
        >
          <Plus />{" "}
          {field.button_title ||
            field.add_button ||
            __("Add New", "darkify")}
        </Button>
      )}
    </div>
  );
}

/**
 * License page card (type: "license") — free build.
 *
 * Darkify Lite needs no license key, so instead of the Pro activation card this
 * renders the same message the old framework's license field printed ("You're
 * using Darkify Lite — no license required") followed by the Chat-Help-style
 * Upgrade-to-Pro card.
 */
function LicenseField() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <p className="m-0 text-sm text-muted-foreground">
        {__("Manage your Darkify license.", "darkify")}
      </p>
      <div className="flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-5 py-4">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
          <Check className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="m-0 text-sm font-semibold text-foreground">
            {__("You're using Darkify Lite", "darkify")}
          </p>
          <p className="m-0 text-sm text-muted-foreground">
            {__("No license required — enjoy! 😊", "darkify")}
          </p>
        </div>
      </div>
      <UpgradeToProCard
        pitch={__(
          "Upgrade to Darkify Pro to unlock advanced features and full control.",
          "darkify",
        )}
      />
    </div>
  );
}

/**
 * Colour-preset picker (`palette`).
 *
 * Options are `{ key: { name, colors: [...], demo_url?, pro_only? } }` and the
 * stored value is the chosen key — the same contract the old framework used, so
 * an existing `color_pallets` value keeps selecting the same preset. Each card
 * shows the preset's colour swatches, which is what users actually pick by.
 */
function PaletteField({ field, value, onChange }) {
  const palettes = optionEntries(field.options);

  return (
    <div className="flex flex-col gap-3">
      {/* Short description above the swatch grid (the field's title is lifted to
          the section heading, so this is all that stays in-card). */}
      {field.title_help && (
        <Html
          html={field.title_help}
          className="text-sm text-muted-foreground [&_a]:underline"
        />
      )}
      {/* Even auto-fill grid so every card is the same width (roughly 5 across
          on a wide panel, matching the design). */}
      <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(150px,1fr))]">
        {palettes.map(([key, palette]) => {
          const opt = palette && typeof palette === "object" ? palette : {};
          const colors = Array.isArray(opt.colors) ? opt.colors : [];
          const name = opt.name || key;
          const demoUrl = opt.demo_url;
          const locked = !!opt.pro_only;
          const selected = String(value ?? "") === String(key);

          return (
            // Whole tile is one bordered card: a rounded swatch block on a padded
            // surface with the name inside it, check badge at the corner.
            <div
              key={key}
              className={cn(
                "relative flex flex-col rounded-xl border-2 bg-card transition-colors",
                locked
                  ? "opacity-50"
                  : selected
                    ? "border-primary"
                    : "border-border hover:border-ring",
              )}
            >
              <button
                type="button"
                disabled={locked}
                onClick={() => onChange(key)}
                aria-pressed={selected}
                title={name}
                className={cn(
                  // Padding on the button (not the card) so the whole card is
                  // clickable.
                  "flex w-full flex-col gap-2.5 p-3 text-center",
                  locked ? "cursor-not-allowed" : "cursor-pointer",
                )}
              >
                <span className="flex h-16 w-full overflow-hidden rounded-lg ring-1 ring-inset ring-foreground/10">
                  {colors.length > 0 ? (
                    colors.map((c, i) => (
                      <span
                        key={`${c}-${i}`}
                        aria-hidden="true"
                        style={{
                          backgroundColor: c,
                          flex: "1 1 0%",
                          height: "100%",
                          minWidth: "4px",
                          boxShadow:
                            i < colors.length - 1
                              ? "inset -1px 0 0 0 rgba(128,128,128,0.35)"
                              : undefined,
                        }}
                      />
                    ))
                  ) : (
                    <span className="flex-1 bg-muted" />
                  )}
                </span>

                <span className="truncate text-sm font-semibold text-foreground">
                  {name}
                </span>
              </button>

              {demoUrl && (
                <a
                  href={demoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-4 top-4 grid size-6 place-items-center rounded-md bg-card/80 text-muted-foreground shadow-sm backdrop-blur transition-colors hover:text-primary"
                  title={__("Live Demo", "darkify")}
                >
                  <ExternalLink className="size-3.5" />
                </a>
              )}

              {locked && <ProBadge floating />}
              {selected && (
                <span className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground ring-2 ring-card">
                  <Check className="size-3" />
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Live shortcode builder for `switcher_shortcode` / `switcher_shortcode_v2`.
 *
 * The attribute names, their px units and the switch-name → number map are the
 * contract of `DarkifyProShortcode::darkify_shortcode_parser()` — the values
 * become CSS custom properties verbatim, so units must be included here. The
 * shortcode is regenerated from the CURRENT (possibly unsaved) form values on
 * every render; nothing is written back to the option.
 */
const SWITCH_NUMBERS = {
  classic: "1",
  expand: "2",
  "inner-moon": "3",
  within: "4",
  orbit: "5",
  around: "6",
  "dark-side": "7",
  horizon: "8",
  eclipse: "9",
  lightbulb: "10",
  "dark-inner": "11",
  "half-sun": "12",
  simple: "13",
  duality: "14",
  dual: "15",
  shift: "16",
};

function buildSwitcherShortcode(values) {
  const num = (v, fallback) => {
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : fallback;
  };
  const toggler = values.enable_dark_switcher || "classic";
  const bg = values.switch_background || {};
  const icon = values.switch_icon_color || {};
  const text = values.switch_text_color || {};
  const border = values.switch_border || {};

  // The option stores a scale (0.6–1.6, or "custom" + a percentage slider);
  // the shortcode attribute is always the percentage.
  const size =
    values.switch_size === "custom"
      ? Math.round(num(values.switch_size_custom, 100))
      : Math.round(num(values.switch_size, 1) * 100);

  const atts = [
    ["switch", SWITCH_NUMBERS[toggler] || "1"],
    ["light_mode_bg", bg.switch_light_mode_bg || "#121116"],
    ["dark_mode_bg", bg.switch_dark_mode_bg || "#ffffff"],
  ];
  // Mirror the option page's own visibility: icon colors don't apply to the
  // text/track togglers (the field is hidden for them), and text colors only
  // exist on "dual".
  if (!["duality", "dual", "shift"].includes(toggler)) {
    atts.push(
      ["light_mode_color", icon.switch_light_mode_color || "#ffffff"],
      ["dark_mode_color", icon.switch_dark_mode_color || "#121116"],
    );
  }
  if (toggler === "dual") {
    atts.push(
      [
        "text_light_mode_color",
        text.switch_text_light_mode_color || "#121116",
      ],
      ["text_dark_mode_color", text.switch_text_dark_mode_color || "#ffffff"],
    );
  }
  atts.push(
    ["border", `${Math.round(num(border.all, 0))}px`],
    ["border_light_color", border.color || "#121116"],
    ["border_dark_color", border.color3 || "#ffffff"],
    ["border_radius", `${Math.round(num(border.radius, 7))}px`],
    ["switch_size", String(size)],
  );

  return `[darkify ${atts.map(([k, v]) => `${k}="${v}"`).join(" ")}]`;
}

const SWITCH_NAMES_BY_NUMBER = Object.fromEntries(
  Object.entries(SWITCH_NUMBERS).map(([name, n]) => [n, name]),
);

/**
 * The inverse of `buildSwitcherShortcode()` — reads a raw `[darkify …]`
 * string's own attributes back into `custom_switch_settings`-shaped values.
 *
 * Used only to migrate a Menu Switch row saved under the OLD "Shortcode for
 * Menu" textarea (before "Use Global Switch Settings" / "Custom Switch
 * Style" existed): that row has no `custom_switch_settings` of its own, so
 * without this its style panel would just show schema defaults instead of
 * what the preserved shortcode is actually rendering. Best-effort — an
 * attribute this can't map (e.g. a pre-`switch_size` shortcode using the
 * older `icon_size`, a different unit with no lossless conversion) is simply
 * left unset, falling back to the field's own default. That only affects
 * what the style panel *shows*; the shortcode string itself is never
 * touched, so the switch keeps rendering exactly as it did before.
 */
function parseSwitcherShortcode(raw) {
  const atts = {};
  const re = /([\w-]+)\s*=\s*"([^"]*)"/g;
  let m;
  while ((m = re.exec(raw))) {
    atts[m[1]] = m[2];
  }

  const settings = {};

  if (atts.switch && SWITCH_NAMES_BY_NUMBER[atts.switch]) {
    settings.enable_dark_switcher = SWITCH_NAMES_BY_NUMBER[atts.switch];
  }
  if (atts.light_mode_bg || atts.dark_mode_bg) {
    settings.switch_background = {
      switch_light_mode_bg: atts.light_mode_bg,
      switch_dark_mode_bg: atts.dark_mode_bg,
    };
  }
  if (atts.light_mode_color || atts.dark_mode_color) {
    settings.switch_icon_color = {
      switch_light_mode_color: atts.light_mode_color,
      switch_dark_mode_color: atts.dark_mode_color,
    };
  }
  if (atts.text_light_mode_color || atts.text_dark_mode_color) {
    settings.switch_text_color = {
      switch_text_light_mode_color: atts.text_light_mode_color,
      switch_text_dark_mode_color: atts.text_dark_mode_color,
    };
  }
  if (
    atts.border !== undefined ||
    atts.border_light_color ||
    atts.border_dark_color ||
    atts.border_radius !== undefined
  ) {
    settings.switch_border = {
      all: atts.border !== undefined ? parseInt(atts.border, 10) || 0 : undefined,
      color: atts.border_light_color,
      color3: atts.border_dark_color,
      radius:
        atts.border_radius !== undefined
          ? parseInt(atts.border_radius, 10) || 0
          : undefined,
    };
  }
  if (atts.switch_size !== undefined) {
    const pct = parseInt(atts.switch_size, 10);
    if (Number.isFinite(pct)) {
      const scale = pct / 100;
      const standard = [0.6, 0.8, 1, 1.2, 1.4, 1.6];
      const match = standard.find((s) => Math.abs(s - scale) < 0.001);
      if (match !== undefined) {
        settings.switch_size = String(match);
      } else {
        settings.switch_size = "custom";
        settings.switch_size_custom = String(pct);
      }
    }
  }

  return settings;
}

/**
 * Read-only code snippet: a header (label + copy button) over a horizontally
 * scrolling, non-resizable `<pre>` — replaces the plain `<textarea>` the
 * shortcode used to sit in, which not only resized (nothing here is
 * editable) but wrapped long shortcodes onto several lines instead of
 * scrolling. `aria-live` on the button's own label means "Copied!" is
 * announced even independent of whether the app's toast happens to be
 * visible/focused.
 */
function CodeBlock({ code, label, copied, onCopy }) {
  return (
    <div className="overflow-hidden rounded-md border bg-muted/20">
      <div className="flex items-center justify-between gap-2 border-b bg-muted/50 px-3 py-1.5">
        <span className="text-xs font-medium text-muted-foreground">
          {label}
        </span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onCopy}
          className="h-7 gap-1.5 px-2 text-xs"
        >
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          <span role="status" aria-live="polite">
            {copied ? __("Copied!", "darkify") : __("Copy", "darkify")}
          </span>
        </Button>
      </div>
      <pre className="m-0 overflow-x-auto p-3">
        <code className="whitespace-pre font-mono text-xs text-foreground">
          {code}
        </code>
      </pre>
    </div>
  );
}

function ShortcodeField({ field, values }) {
  const [copiedMinimal, setCopiedMinimal] = useState(false);
  const [copiedFull, setCopiedFull] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const { toast } = useToast();

  // "Use Global Switch Settings" (default on): the shortcode normally tracks
  // the site-wide Floating Switch style, same as before. Turning it off lets
  // this shortcode use its OWN style/size/colors (`shortcode_custom_switch_settings`
  // — a sibling top-level fieldset with the exact same field ids as the
  // Floating Switch controls, so `buildSwitcherShortcode()` works unchanged
  // on it) without touching the real floating switch's settings — for anyone
  // who wants a differently-styled switch pasted into content, without a
  // trip to the Floating Switch tab.
  const useGlobalRaw = values?.shortcode_use_global_switch_settings;
  const useGlobal = useGlobalRaw === undefined ? true : isTruthy(useGlobalRaw);
  const styleSource = useGlobal
    ? values || {}
    : values?.shortcode_custom_switch_settings || {};

  // `field.shortcode` (the static PHP template) is only the fallback for a
  // render with no values at all — normally the shortcode tracks the live
  // form. The minimal version drops every styling attribute down to just
  // `switch`, matching whatever look the current toggler style needs — the
  // full, fully-parameterized one (everything the styling page currently
  // has set) lives under "Advanced" for anyone who wants an exact copy of
  // their customized colors/border/size instead of the frontend's defaults.
  const fullShortcode = values
    ? buildSwitcherShortcode(styleSource)
    : field.shortcode || "";
  const switchNumber = values
    ? SWITCH_NUMBERS[styleSource.enable_dark_switcher || "classic"] || "1"
    : /switch="(\d+)"/.exec(field.shortcode || "")?.[1] || "1";
  const minimalShortcode = `[darkify switch="${switchNumber}"]`;

  const copy = async (text, setCopied) => {
    if (await copyToClipboard(text)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast({ title: __("Shortcode copied to clipboard.", "darkify") });
      return;
    }
    toast({
      variant: "destructive",
      title: __("Couldn't copy the shortcode.", "darkify"),
      description: __(
        "Select the shortcode above and copy it manually.",
        "darkify",
      ),
    });
  };

  return (
    <div className="flex max-w-full flex-col gap-2">
      <CodeBlock
        code={minimalShortcode}
        label={__("Shortcode", "darkify")}
        copied={copiedMinimal}
        onCopy={() => copy(minimalShortcode, setCopiedMinimal)}
      />
      <button
        type="button"
        onClick={() => setShowAdvanced((v) => !v)}
        aria-expanded={showAdvanced}
        className="flex cursor-pointer items-center gap-1.5 self-start text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ChevronDown
          className={cn(
            "size-3.5 transition-transform",
            showAdvanced ? "" : "-rotate-90",
          )}
        />
        {__("Advanced shortcode parameters", "darkify")}
      </button>
      {showAdvanced && (
        <CodeBlock
          code={fullShortcode}
          label={__(
            "Full shortcode — matches your current styling",
            "darkify",
          )}
          copied={copiedFull}
          onCopy={() => copy(fullShortcode, setCopiedFull)}
        />
      )}
    </div>
  );
}

/** A `[darkify …]` shortcode string, loosely — tag plus optional attributes. */
function isValidDarkifyShortcode(raw) {
  return /^\[darkify(\s[^[\]]*)?\]$/.test(raw.trim());
}

/**
 * Per-row shortcode for a Menu Switch (`darkify_menu_shortcode_helper`) — the
 * ONLY thing `Frontend::darkify_switch_in_menu()` actually runs (`do_shortcode()`
 * on this exact stored string), so whatever this renders/stores must always be
 * a valid, complete `[darkify …]` shortcode.
 *
 * Auto-generated by default from the row's own `use_global_switch_settings` /
 * `custom_switch_settings` sibling fields — reuses `buildSwitcherShortcode()`
 * unchanged by giving the nested `custom_switch_settings` fieldset the exact
 * same field ids as the global Floating Switch style controls. Stays in sync
 * (via the effect below) as long as the row's own `darkify_menu_shortcode_manual`
 * flag is unset; once someone edits the raw shortcode under "Advanced" into
 * something else, that flag is set and this is left alone until "Reset to
 * Defaults" is used. Tracked as an explicit sibling flag rather than inferred
 * by comparing the stored string to the freshly-computed one, since the two
 * can legitimately still match right after a manual edit (typing the same
 * value back) — a derived comparison would silently drop back into "auto"
 * there.
 *
 * `onPatch` (not the usual single-field `onChange`) is a full row PATCH —
 * needed because this field sometimes has to set both its own value AND that
 * sibling flag in one go. `RepeaterField.updateRow` rebuilds the whole row
 * from a plain closed-over `rows` snapshot rather than a functional update, so
 * two separate same-tick `onChange` calls for two different keys would each
 * read that same stale snapshot and the second call would silently discard
 * the first's write.
 *
 * Legacy rows — saved under the OLD Menu Switch UI, before "Use Global Switch
 * Settings" existed at all — have neither `use_global_switch_settings` nor
 * `darkify_menu_shortcode_manual`, exactly like a brand-new row. Without the
 * migration below, that made this field indistinguishable from "new row,
 * please auto-generate": the sync effect would immediately overwrite the
 * row's real, working shortcode with one built from the GLOBAL floating
 * switch's style — the customization it held was gone the moment the row was
 * first rendered, whether or not the admin touched anything. The one thing
 * that tells a legacy row apart from a real new one is that it already has a
 * non-trivial stored value; see `needsLegacyMigration` below.
 */
function MenuSwitchShortcodeField({ fieldId, value, values, onPatch }) {
  const rootValues = useContext(RootValuesContext) || {};
  const globalAutoShortcode = `[darkify switch="${
    SWITCH_NUMBERS[rootValues.enable_dark_switcher || "classic"] || "1"
  }"]`;

  const useGlobalRaw = (values || {}).use_global_switch_settings;
  const manualRaw = (values || {}).darkify_menu_shortcode_manual;
  const hasStoredValue = typeof value === "string" && value.trim() !== "";
  // Both flags unset AND a real, non-default shortcode already saved: this is
  // a pre-existing row from before either flag existed, not a fresh one. A
  // row that already matches the trivial global form is left alone — it was
  // equivalent to "use global" anyway, so there's nothing to preserve.
  const needsLegacyMigration =
    useGlobalRaw === undefined &&
    manualRaw === undefined &&
    hasStoredValue &&
    value.trim() !== globalAutoShortcode;

  useEffect(() => {
    if (!needsLegacyMigration) return;
    onPatch({
      use_global_switch_settings: false,
      custom_switch_settings: {
        ...(values || {}).custom_switch_settings,
        ...parseSwitcherShortcode(value),
      },
      darkify_menu_shortcode_manual: true,
    });
    // Runs once per row, exactly when it flips from "unmigrated" to
    // migrated — after the patch above, `useGlobalRaw`/`manualRaw` are both
    // defined, so `needsLegacyMigration` is false on the next render and
    // this never fires again for the same row.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsLegacyMigration]);

  // Unset (a genuinely new row, or the split second before the migration
  // effect above has run) defaults to "on", matching the schema's own
  // `'default' => true`. Once set, the switch stores "1"/"0" strings (see
  // `SwitcherField`), not booleans, so this must go through `isTruthy()` — a
  // strict `!== false` check would never match "0" and the toggle would
  // appear to do nothing.
  const useGlobal = needsLegacyMigration
    ? false
    : useGlobalRaw === undefined
      ? true
      : isTruthy(useGlobalRaw);
  const custom = (values || {}).custom_switch_settings || {};

  const autoShortcode = useGlobal
    ? globalAutoShortcode
    : buildSwitcherShortcode(custom);

  const isManual = needsLegacyMigration
    ? true
    : isTruthy((values || {}).darkify_menu_shortcode_manual);
  const stored = typeof value === "string" && value ? value : autoShortcode;

  useEffect(() => {
    if (!isManual && value !== autoShortcode) {
      onPatch({ [fieldId]: autoShortcode });
    }
    // Only the auto-generated target and the manual-override flag should
    // re-trigger the sync — not every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoShortcode, isManual, fieldId]);

  const [showAdvanced, setShowAdvanced] = useState(false);
  const [copied, setCopied] = useState(false);
  const [draft, setDraft] = useState(stored);
  const [invalid, setInvalid] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    setDraft(stored);
    setInvalid(false);
  }, [stored]);

  const commit = (raw) => {
    const trimmed = raw.trim();
    if (!isValidDarkifyShortcode(trimmed)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    onPatch({
      [fieldId]: trimmed,
      darkify_menu_shortcode_manual: trimmed !== autoShortcode,
    });
  };

  const copy = async () => {
    if (await copyToClipboard(stored)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast({ title: __("Shortcode copied to clipboard.", "darkify") });
      return;
    }
    toast({
      variant: "destructive",
      title: __("Couldn't copy the shortcode.", "darkify"),
    });
  };

  return (
    <div className="flex max-w-full flex-col gap-2">
      <CodeBlock
        code={stored}
        label={__("Shortcode", "darkify")}
        copied={copied}
        onCopy={copy}
      />
      {isManual && (
        <p className="m-0 text-[11px] leading-tight text-muted-foreground">
          {__(
            "This shortcode was edited manually and won't update automatically. Use Reset to Defaults to resume automatic generation.",
            "darkify",
          )}
        </p>
      )}
      <button
        type="button"
        onClick={() => setShowAdvanced((v) => !v)}
        aria-expanded={showAdvanced}
        className="flex cursor-pointer items-center gap-1.5 self-start text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ChevronDown
          className={cn(
            "size-3.5 transition-transform",
            showAdvanced ? "" : "-rotate-90",
          )}
        />
        {__("Advanced", "darkify")}
      </button>
      {showAdvanced && (
        <div className="flex flex-col gap-2 rounded-md border p-3">
          <p className="m-0 text-xs text-muted-foreground">
            {__(
              "Edit the raw shortcode directly. This overrides the settings above until you reset it.",
              "darkify",
            )}
          </p>
          <Textarea
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              if (invalid) setInvalid(false);
            }}
            onBlur={(e) => commit(e.target.value)}
            rows={3}
            aria-invalid={invalid}
            className={cn(
              "font-mono text-xs",
              invalid && "border-destructive focus-visible:ring-destructive/40",
            )}
          />
          {invalid && (
            <p className="m-0 text-[11px] leading-tight text-destructive">
              {__(
                'Enter a valid shortcode, e.g. [darkify switch="1"].',
                "darkify",
              )}
            </p>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-fit gap-1.5"
            onClick={() => {
              onPatch({
                [fieldId]: autoShortcode,
                darkify_menu_shortcode_manual: false,
              });
              setDraft(autoShortcode);
              setInvalid(false);
            }}
          >
            <RotateCcw className="size-3.5" />
            {__("Reset to Defaults", "darkify")}
          </Button>
        </div>
      )}
    </div>
  );
}

/**
 * Grouped sub-fields (`fieldset`).
 *
 * The value is an object keyed by the sub-field ids, and the sub-fields keep
 * their own ids inside it — matching how the old framework stored a fieldset, so
 * saved data round-trips untouched. Dependencies inside a fieldset resolve
 * against the fieldset's own value object (a sibling within the group), which is
 * how the framework scoped them too.
 */
function FieldsetField({ field, value, onChange }) {
  const current = value && typeof value === "object" ? value : {};

  // "Pick a Time" (Time Based Auto Dark Mode's From/To fields) renders as two
  // compact boxes side by side, each with its own small caption underneath —
  // the original layout — rather than the standard stacked title/description/
  // control row every other field uses. Scoped to this exact fieldset via its
  // schema `class`, so no other fieldset (none of which set one) is affected.
  if ((field.class || "").includes("enable_time_fields")) {
    return (
      <div className="px-4 py-4 lg:px-5">
        {field.title && (
          <div className="mb-3">
            <FieldLabel field={field} />
          </div>
        )}
        <TimeRangeField field={field} value={current} onChange={onChange} />
      </div>
    );
  }

  // No wrapper of its own: the children render as flush rows in the panel's
  // single divide-y flow, aligned with every other field. A bordered, tinted
  // sub-card here would stack a second container (and a second layer of padding
  // and borders) inside the panel card — the doubled-up look this fixes. The
  // fieldset's only job is to scope its children's values to the nested object
  // stored under its own id, which the onChange below preserves.
  //
  // `grouped` disables auto-save for every switch inside: a fieldset scopes
  // its children's storage to its own nested object (the onChange above), so
  // "save just this switch" isn't a well-formed action the way it is for a
  // true top-level field — it stays on the normal manual Save workflow.
  // `class: "fieldset-divided"` opts a fieldset into hairline dividers between
  // its rows (e.g. a master toggle above a per-item group). `card={false}` keeps
  // those rows flowing into the surrounding card instead of nesting a box.
  const fsDivided = (field.class || "").includes("fieldset-divided");
  return (
    <FieldRenderer
      fields={field.fields || []}
      values={current}
      onChange={(id, val) => onChange({ ...current, [id]: val })}
      variant="row"
      divided={fsDivided}
      card={false}
      grouped
    />
  );
}

/**
 * Render one field's *control* (the input itself, without label/description).
 * `values` is the whole option map, which container fields (fieldset, repeater,
 * group) need in order to evaluate their children's dependencies.
 */
function Control({ field, value: storedValue, values, onChange }) {
  const { id, type } = field;
  const set = (v) => onChange(id, v);
  const rootValues = useContext(RootValuesContext) || values || {};
  let value = storedValue;

  switch (type) {
    case "text":
    case "password":
    case "number":
    case "spinner": {
      if (type === "text" && field.validate === "css_selectors") {
        return (
          <CssSelectorField
            value={value}
            onChange={set}
            placeholder={field.placeholder}
          />
        );
      }
      return (
        <Input
          type={
            type === "password"
              ? "password"
              : type === "number" || type === "spinner"
                ? "number"
                : "text"
          }
          value={value ?? ""}
          placeholder={field.placeholder || ""}
          onChange={(e) => set(e.target.value)}
          className="max-w-xl"
        />
      );
    }

    case "textarea":
      return (
        <Textarea
          value={value ?? ""}
          placeholder={field.placeholder || ""}
          onChange={(e) => set(e.target.value)}
          rows={5}
          // Taller default so multi-line settings (custom text/CSS/snippets)
          // have room to read without scrolling. Overrides the base min-h-16.
          className="max-w-full min-h-[130px]"
        />
      );

    case "code_editor": {
      const mode =
        field.settings?.mode === "js"
          ? "javascript"
          : field.settings?.mode || "css";
      return (
        <CodeEditor
          language={mode}
          label={mode === "javascript" ? "JS" : "CSS"}
          value={value ?? ""}
          onChange={set}
          className="max-w-full"
        />
      );
    }

    case "select": {
      if (field.multiple) {
        return <MultiSelectField field={field} value={value} onChange={set} />;
      }
      const entries = optionEntries(field.options);
      // Searchable dropdown for `chosen` fields (e.g. Timezone) or any long
      // option list — a large native <select> is unusable. Reuses SearchSelect.
      const searchable = field.chosen || entries.length > 12;
      if (searchable) {
        return (
          <div className="max-w-sm">
            <SearchSelect
              options={entries.map(([val, label]) => ({
                value: String(val),
                label:
                  typeof label === "string"
                    ? label
                    : (label?.text ?? String(val)),
              }))}
              value={String(value ?? "")}
              onChange={set}
              placeholder={field.placeholder || __("Select…", "darkify")}
              searchable
            />
          </div>
        );
      }
      // Zero options (e.g. Select Menu before any WordPress menu exists) used to
      // still render a Select — technically correct, but an empty, clickable
      // dropdown gives no clue *why* it's empty or what to do about it. Fields
      // that need one (like Select Menu) declare `empty_message` for exactly
      // this, so show that instead of a dropdown nobody can use.
      if (entries.length === 0 && field.empty_message) {
        return (
          <p className="max-w-xl text-sm text-muted-foreground">
            {field.empty_message}
          </p>
        );
      }
      return (
        <Select value={String(value ?? "")} onValueChange={set}>
          <SelectTrigger className="max-w-xs">
            <SelectValue
              placeholder={field.placeholder || __("Select…", "darkify")}
            />
          </SelectTrigger>
          {/* Cap long option lists (e.g. the page picker) at 250px; the
              viewport scrolls when the content overflows. */}
          <SelectContent className="max-h-[250px]">
            {entries.map(([val, label]) => {
              // A choice can be Pro-locked via the REST `pro_options` stamp or
              // the option's own `pro_only` flag (the free config's marker) —
              // the same pair `button_set` and `image_select` already honour.
              const locked =
                isProOption(field, val) ||
                Boolean(label && typeof label === "object" && label.pro_only);
              return (
                <SelectItem
                  key={val}
                  value={String(val)}
                  disabled={locked}
                  // Radix skips disabled items when typing to search, but leaves
                  // them readable; the badge is what says why it cannot be
                  // picked, so it has to render inside the row rather than as a
                  // tooltip.
                  className={cn(locked && "cursor-not-allowed opacity-70")}
                >
                  <span className="inline-flex items-center gap-2">
                    <OptionLabel label={label} fallback={String(val)} />
                    {locked && <ProBadge />}
                  </span>
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>
      );
    }

    case "radio":
      return (
        <RadioGroup
          value={String(value ?? "")}
          onValueChange={set}
          className={field.inline ? "flex flex-wrap gap-5" : "gap-2"}
        >
          {optionEntries(field.options).map(([val, label]) => (
            <label
              key={val}
              className="flex items-center gap-2 text-sm cursor-pointer"
            >
              <RadioGroupItem value={String(val)} />{" "}
              <OptionLabel label={label} fallback={String(val)} />
            </label>
          ))}
        </RadioGroup>
      );

    case "switcher":
      return (
        <SwitcherField value={value} onChange={set} pro={!!field.pro} />
      );

    case "button_set": {
      const limited = limitOptionsBy(
        field,
        optionEntries(field.options),
        value,
        rootValues,
      );
      const opts = limited.opts;
      value = limited.value;
      // Rounded pill segmented control (a soft rounded track holding pill
      // segments, the active one filled solid) rather than the old bordered
      // square-button row — but kept on this admin's own colour convention:
      // the active segment fills with bg-primary/text-primary-foreground,
      // the same solid-fill used for every other selected state in the app
      // (image_select checkmarks, position_select cards, the pill toggles),
      // not the reference design's own blue/white scheme.
      const btnClass = (label, active) =>
        cn(
          "relative rounded-md text-sm font-medium transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
          isIconOption(label)
            ? "inline-flex size-8 items-center justify-center text-lg leading-none"
            : "px-3.5 py-1.5",
          active
            ? "bg-primary text-primary-foreground shadow-sm"
            : "text-muted-foreground hover:text-foreground",
        );

      if (!field.multiple) {
        return (
          <div className="inline-flex flex-wrap gap-1 rounded-lg border border-border bg-muted p-1">
            {opts.map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => set(val)}
                title={isIconOption(label) ? String(val) : undefined}
                className={btnClass(label, String(value) === String(val))}
              >
                <OptionLabel label={label} fallback={String(val)} />
              </button>
            ))}
          </div>
        );
      }

      // Multi-select toggle buttons — same pill look; each selected option fills.
      const current = Array.isArray(value) ? value : value ? [value] : [];
      const toggle = (val) =>
        set(
          current.includes(val)
            ? current.filter((v) => v !== val)
            : [...current, val],
        );
      return (
        <div className="inline-flex flex-wrap gap-1 rounded-lg border border-border bg-muted p-1">
          {opts.map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => toggle(val)}
              title={isIconOption(label) ? String(val) : undefined}
              className={btnClass(label, current.includes(val))}
            >
              <OptionLabel label={label} fallback={String(val)} />
            </button>
          ))}
        </div>
      );
    }

    case "checkbox": {
      const opts = optionEntries(field.options);
      if (opts.length === 0) {
        return (
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <Checkbox
              checked={isTruthy(value)}
              onCheckedChange={(c) => set(c ? "1" : "0")}
            />
            {field.label || ""}
          </label>
        );
      }
      // Normalise to an array of checked keys, tolerating the legacy object form
      // ({ key: "1" }) so previously-saved values keep loading. Saved back as a
      // sequential array — the shape the frontend reads via in_array().
      const current = Array.isArray(value)
        ? value
        : value && typeof value === "object"
          ? Object.entries(value)
              .filter(([, v]) => isTruthy(v))
              .map(([k]) => k)
          : value
            ? [value]
            : [];
      const toggle = (val) =>
        set(
          current.includes(val)
            ? current.filter((v) => v !== val)
            : [...current, val],
        );
      // Responsive multi-column grid (matches better-chat-support-pro and the
      // original two-column layout) unless the field opts into an inline row.
      const cols = Number(field.columns) > 0 ? Number(field.columns) : 2;
      return (
        <div
          className={cn(
            field.inline
              ? "flex flex-wrap gap-x-6 gap-y-2.5"
              : "grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2",
            !field.inline && cols === 3 && "sm:grid-cols-2 lg:grid-cols-3",
          )}
        >
          {opts.map(([val, label]) => (
            <label
              key={val}
              className="flex items-center gap-2 text-sm text-foreground cursor-pointer"
            >
              <Checkbox
                checked={current.includes(val)}
                onCheckedChange={() => toggle(val)}
              />
              <OptionLabel label={label} fallback={String(val)} />
            </label>
          ))}
        </div>
      );
    }

    case "date":
    case "time":
    case "datetime":
      return <DateTimeField field={field} value={value} onChange={set} />;
    case "backup":
      return <BackupField values={values} onChange={onChange} />;
    case "media":
    case "upload":
      return <UploadField field={field} value={value} onChange={set} />;
    case "color":
    case "link_color":
      return (
        <ColorField value={value} onChange={set} defaultValue={field.default} />
      );
    case "color_group":
      return <ColorGroupField field={field} value={value} onChange={set} />;
    case "slider":
      return <SliderField field={field} value={value} onChange={set} />;
    case "image_select":
      return <ImageSelectField field={field} value={value} onChange={set} />;
    case "keyboard_shortcut":
      return <KeyboardShortcutField value={value} onChange={set} />;
    case "position_select":
      return <PositionSelectField field={field} value={value} onChange={set} />;
    case "palette":
      return <PaletteField field={field} value={value} onChange={set} />;
    case "switcher_shortcode":
    case "switcher_shortcode_v2":
      return <ShortcodeField field={field} values={values} />;
    case "fieldset":
      return (
        <FieldsetField
          field={field}
          value={value}
          values={values}
          onChange={set}
        />
      );
    case "link":
      return <LinkField value={value} onChange={set} />;
    case "spacing":
    case "dimensions":
      return <SpacingField field={field} value={value} onChange={set} />;
    case "column":
      return <ColumnField field={field} value={value} onChange={set} />;
    case "border":
      return <BorderField field={field} value={value} onChange={set} />;
    case "box_shadow":
      return <BoxShadowField field={field} value={value} onChange={set} />;
    case "typography":
      return <TypographyField field={field} value={value} onChange={set} />;
    case "background":
      return <BackgroundField value={value} onChange={set} />;
    case "repeater":
    case "group":
      return <RepeaterField field={field} value={value} onChange={onChange} />;

    case "license":
      return <LicenseField />;

    default:
      // Structure-preserving fallback (border, box_shadow, repeater, group, …).
      if (value && typeof value === "object") {
        return <JsonField value={value} onChange={set} />;
      }
      return (
        <Input
          value={value ?? ""}
          onChange={(e) => set(e.target.value)}
          className="max-w-xl"
        />
      );
  }
}

/* Decorative/structural field types that carry no user input — they are never
 * dimmed or badged even when they sit inside a Pro-locked fieldset, otherwise
 * a locked group would render its headings and notices greyed out. */
const NON_INTERACTIVE_TYPES = [
  "heading",
  "subheading",
  "submessage",
  "notice",
  "ta_help",
  "preview",
  "shortcode",
];

/**
 * Pro-lock wrapper around a field row (free build). A field the REST layer
 * stamped `pro` renders its real control as a read-only preview: dimmed,
 * non-interactive, `onChange` neutered, and tagged with a "PRO" badge.
 * Container types (fieldset / backup) are passed straight through so their
 * *inner* fields lock individually rather than the whole panel going flat —
 * the same pattern as Chat Help's free admin.
 */
function Field(props) {
  const { field } = props;
  const type = field?.type;
  const isContainer = type === "fieldset" || type === "backup";

  if (!field?.pro || isContainer || NON_INTERACTIVE_TYPES.includes(type)) {
    return <FieldInner {...props} />;
  }

  // Locked switchers draw their own PRO pill (see SwitcherField), so the row
  // keeps its normal label contrast and needs no dim wrapper or floating
  // badge. Auto-save is stripped too — a locked switch must never commit.
  if (type === "switcher") {
    return (
      <FieldInner
        {...props}
        onChange={noopChange}
        onAutoSaveField={undefined}
      />
    );
  }

  // The PRO tag rides on the field's label (see FieldLabel), so the row only
  // needs the dimmed, inert preview around the control.
  return (
    <LockedControl>
      <FieldInner {...props} onChange={noopChange} onAutoSaveField={undefined} />
    </LockedControl>
  );
}

function FieldInner({
  field,
  value,
  values,
  onChange,
  variant,
  onAutoSaveField,
  dependencyTargetIds,
  grouped,
}) {
  const { type, desc } = field;
  // Stable id wiring the switch/label pair (clicking the title toggles it).
  const controlId = useId();

  // `conditional_group` hides a whole run of top-level fields behind ONE
  // `dependency` (e.g. all of "Mobile Switch" behind "Hide Switch On: Mobile"
  // being unchecked) without nesting their storage the way `fieldset` would —
  // its children keep their own top-level ids. The group itself is just a
  // normal field for visibility purposes: the surrounding FieldRenderer's own
  // `isVisible(field.dependency, values)` filter already hides/shows it as a
  // unit, so this only has to render its children when it's visible at all.
  // `onAutoSaveField`/`dependencyTargetIds` pass straight through — same
  // reason `tab_group` bypasses `Control` below, which can't carry them.
  if (type === "conditional_group") {
    return (
      <FieldRenderer
        fields={field.fields || []}
        values={values}
        onChange={onChange}
        variant="row"
        // Divided rows so the group's fields get the same divider the card uses;
        // `card={false}` keeps them flowing into the surrounding card.
        divided={true}
        card={false}
        onAutoSaveField={onAutoSaveField}
        dependencyTargetIds={dependencyTargetIds}
      />
    );
  }

  // Full-width field that manages its own internal layout, so it skips the
  // two-column row wrapper below: fieldset renders its children as flush rows
  // straight into the panel's flow (see FieldsetField). Wrapping it in the row
  // grid would indent the whole group and add a second layer of padding around
  // it. (`backup` is NOT included here — see the image_select-style block below,
  // which gives it a title+description above its own full-width card instead of
  // silently dropping them.)
  if (type === "fieldset") {
    return (
      <div id={field.id || undefined}>
        <Control
          field={field}
          value={value}
          values={values}
          onChange={onChange}
        />
      </div>
    );
  }
  if (type === "page_hint") {
    return (
      // Plain intro line above a tab's section cards — flush-left (no card, no
      // box) with an inline docs link. Lifted out of the card stack by the chunk
      // splitter, same as a section heading. A link marked
      // `data-darkify-open-preview` opens the Live Preview instead of navigating
      // (SettingsPage listens for the dispatched event).
      <p
        onClick={(e) => {
          const trigger = e.target.closest?.("[data-darkify-open-preview]");
          if (trigger) {
            e.preventDefault();
            window.dispatchEvent(new CustomEvent("darkify:open-preview"));
          }
        }}
        className="m-0 text-sm text-muted-foreground [&_a]:cursor-pointer [&_a]:font-medium [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4"
      >
        {field.title ? (
          field.title
        ) : (
          <span dangerouslySetInnerHTML={{ __html: field.content || "" }} />
        )}
      </p>
    );
  }
  if (type === "heading") {
    return (
      <div className={cn(field.section_start ? "pt-6" : "pt-2", "first:pt-0")}>
        {/* Flush-left (no horizontal padding) so the title aligns with the
            card's outer edge, not its indented content. `pb-2.5` is the only gap
            to the card below; the space above comes from the chunk wrapper. */}
        <h3 className="m-0 pb-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {/* `content` is trusted HTML (kept entity-encoded by the schema); render
              it so entities like &amp; resolve. `title` is decoded plain text. */}
          {field.title ? (
            field.title
          ) : (
            <span dangerouslySetInnerHTML={{ __html: field.content || "" }} />
          )}
        </h3>
      </div>
    );
  }
  if (type === "subheading") {
    return (
      <h4 className="px-2 sm:px-3 py-4 m-0 text-base font-semibold text-foreground [&_a]:font-medium [&_a]:text-primary [&_a]:underline">
        {field.title ? (
          field.title
        ) : (
          <span dangerouslySetInnerHTML={{ __html: field.content || "" }} />
        )}
      </h4>
    );
  }
  if (type === "submessage" || type === "notice" || type === "ta_help") {
    // Two tones only, mirroring the stock shadcn Alert variants: destructive
    // for danger, the neutral default for everything else.
    const tone =
      field.style === "danger"
        ? "border-destructive/30 bg-card text-destructive"
        : field.style === "info"
          ? "border-primary/20 bg-primary/5 text-foreground [&_svg]:text-primary"
          : "bg-muted/50 text-foreground";
    return (
      <div className="px-4 py-3 lg:px-5">
        <div
          className={cn(
            "flex items-start gap-2 rounded-md border px-3 py-2 text-sm",
            tone,
          )}
        >
          <Info className="mt-0.5 size-4 shrink-0" />
          <Html
            html={field.content}
            className="[&_a]:font-medium [&_a]:underline [&_p]:m-0"
          />
        </div>
      </div>
    );
  }
  // Decorative framework chrome handled elsewhere in the SPA.
  if (type === "preview" || type === "shortcode") {
    return null;
  }

  // The switcher-style pickers (`image_select`), the corner pickers
  // (`position_select`), the colour presets (`palette`) and the
  // backup/restore card (`backup`) are wide, card-grid-ish controls — a
  // 200px label column beside them would squeeze them awkwardly. They
  // render their label above the control and take the full row width
  // instead.
  if (
    type === "image_select" ||
    type === "position_select" ||
    type === "palette" ||
    type === "backup" ||
    type === "keyboard_shortcut"
  ) {
    return (
      <div id={field.id || undefined} className="px-4 py-4 lg:px-5">
        {field.title && (
          <div className="mb-3">
            <FieldLabel field={field} />
          </div>
        )}
        <Control
          field={field}
          value={value}
          values={values}
          onChange={onChange}
        />
        {desc && (
          <Html
            html={desc}
            className="mt-2 text-sm text-muted-foreground [&_a]:underline [&_a]:underline-offset-4"
          />
        )}
      </div>
    );
  }

  const labelEl = field.title && (
    <FieldLabel field={field} htmlFor={controlId} />
  );

  // Full-width fields (e.g. the license card) ignore the row grid.
  if (field.type === "license") {
    return (
      <div id={field.id || undefined} className="px-2 py-4 sm:px-3">
        <Control
          field={field}
          value={value}
          values={values}
          onChange={onChange}
        />
      </div>
    );
  }

  // Switch rows follow the shadcn switch-with-label pattern: the control on
  // the left, the title with its description stacked to the right.
  if (type === "switcher") {
    // Auto-save eligibility: a self-contained switch — no dependency of its
    // own, nothing elsewhere in the schema depends on it, and it isn't inside
    // a fieldset/repeater (`grouped`, set by FieldsetField/RepeaterField's
    // container context) — commits immediately instead of waiting on the
    // manual Save button. Everything else keeps the normal workflow.
    // `auto_save: true` opts a master toggle back in even though other fields
    // depend on it (its dependents keep their manual-save workflow).
    const autoSaveEligible =
      typeof onAutoSaveField === "function" &&
      !grouped &&
      !field.dependency &&
      (field.auto_save === true || !dependencyTargetIds?.has(field.id));

    const handleChange = (v) => {
      if (autoSaveEligible) {
        onAutoSaveField(field.id, v);
      } else {
        onChange(field.id, v);
      }
    };

    // Right-aligned control with an On/Off status label (the standard settings
    // pattern). The whole row toggles on click, but the title/description stays
    // selectable (a click that ends a text selection is ignored), and clicks on
    // the switch / a link don't double-fire. Pro-locked rows never toggle.
    const rowOn = isTruthy(value);
    const onRowClick = (e) => {
      if (field.pro) return;
      if (e.target.closest?.('[data-slot="switch"], a, button')) return;
      const sel =
        typeof window !== "undefined" ? window.getSelection?.() : null;
      if (sel && !sel.isCollapsed && sel.toString().length > 0) return;
      handleChange(rowOn ? "0" : "1");
    };

    return (
      <div
        id={field.id || undefined}
        onClick={onRowClick}
        className={cn(
          "flex items-start justify-between gap-4",
          variant === "row" && "px-4 py-4 lg:px-5 lg:py-5",
        )}
      >
        <div className="min-w-0 flex-1">
          <FieldLabel field={field} />
          {desc && (
            <Html
              html={desc}
              className="mt-1 text-sm text-muted-foreground [&_a]:underline [&_a]:underline-offset-4"
            />
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {!field.pro && (
            <span
              className={cn(
                "text-sm font-medium",
                rowOn ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {rowOn ? __("On", "darkify") : __("Off", "darkify")}
            </span>
          )}
          <SwitcherField
            id={controlId}
            value={value}
            onChange={handleChange}
            pro={!!field.pro}
          />
        </div>
      </div>
    );
  }

  // A plain (option-less) checkbox — a single boolean toggle, same as a
  // switcher — follows the same left-control/right-label row pattern instead
  // of the standard title-above-control layout. A checkbox WITH options (a
  // multi-select grid) keeps the standard layout below; only the single-value
  // case reads as "one setting" the way a switch does.
  if (type === "checkbox" && optionEntries(field.options).length === 0) {
    return (
      <div
        id={field.id || undefined}
        className={cn(
          "flex items-start gap-3",
          variant === "row" && "px-4 py-4 lg:px-5 lg:py-5",
        )}
      >
        <Checkbox
          id={controlId}
          className="mt-0.5"
          checked={isTruthy(value)}
          onCheckedChange={(c) => onChange(field.id, c ? "1" : "0")}
        />
        <div className="min-w-0 flex-1">
          {labelEl}
          {desc && (
            <Html
              html={desc}
              className="mt-1 text-sm text-muted-foreground [&_a]:underline [&_a]:underline-offset-4"
            />
          )}
        </div>
      </div>
    );
  }

  // Standard layout: title, always-visible description, then the control.
  if (variant === "row") {
    return (
      <div
        id={field.id || undefined}
        className={cn(
          "grid gap-3 px-4 py-4 lg:px-5 lg:py-5",
          // `panel: true` (e.g. dependent "Level" sliders) sets the row on its
          // own tinted, inset card, tying a sub-control to the toggle above it.
          // `last:mb-4` restores a bottom gutter when it's the card's last row.
          field.panel &&
            "mx-4 my-1 rounded-xl border border-border bg-muted/60 last:mb-4 lg:mx-5",
        )}
      >
        {labelEl}
        <div className="min-w-0">
          <Control
            field={field}
            value={value}
            values={values}
            onChange={onChange}
          />
          {desc && (
            <Html
              html={desc}
              className="mt-2 text-sm text-muted-foreground [&_a]:underline [&_a]:underline-offset-4"
            />
          )}
        </div>
      </div>
    );
  }

  // Stacked layout (default — settings, choose-template).
  return (
    <div id={field.id || undefined} className="grid gap-2">
      {labelEl}
      <div className="pt-0.5">
        <Control
          field={field}
          value={value}
          values={values}
          onChange={onChange}
        />
      </div>
      {desc && (
        <Html
          html={desc}
          className="text-sm text-muted-foreground [&_a]:underline [&_a]:underline-offset-4"
        />
      )}
    </div>
  );
}

/**
 * Renders a list of framework fields against a values map.
 * `values` is the full object for the active blob (needed for dependency rules).
 * `variant`: "stacked" (default) or "row" (two-column settings row).
 */
export default function FieldRenderer({
  fields = [],
  values = {},
  onChange,
  variant = "stacked",
  divided = true,
  // Auto-save wiring for independent switches (see the eligibility check in
  // `Field`, below). `grouped` marks every field in this render as belonging
  // to a fieldset/repeater — set by FieldsetField when it recurses — which
  // alone disables auto-save regardless of the other two props.
  onAutoSaveField,
  dependencyTargetIds,
  grouped = false,
  // `card` (default true) wraps each `section_start` chunk in its own bordered
  // box with the heading lifted out above it. A transparent pass-through render
  // (e.g. `conditional_group`, whose children belong to the surrounding card)
  // passes `card={false}` so it contributes divided rows into that card.
  card = true,
}) {
  // Only the outermost call (no ancestor `FieldRenderer` already providing
  // one) establishes the root — a nested call (fieldset/repeater recursing
  // into its own locally-scoped `values`) inherits the ancestor's instead of
  // shadowing it with its own narrower slice.
  const inheritedRoot = useContext(RootValuesContext);
  const rootValues = inheritedRoot ?? values;

  const visible = fields.filter((f) => isVisible(f.dependency, values));

  // Never render truly blank: if a WHOLE PAGE's fields are all hidden by
  // dependencies for the current configuration, show a small empty state.
  // Scoped to `!grouped` on purpose: a small fieldset (like "Hide Detection
  // Method", one field that's only relevant once you've checked a device
  // above) hiding down to nothing is completely normal and expected — it
  // should just disappear, not show an error-shaped message in its place.
  if (!grouped && fields.length > 0 && visible.length === 0) {
    return (
      <RootValuesContext.Provider value={rootValues}>
        <div className="px-4 py-10 text-center text-sm text-muted-foreground lg:px-5">
          {__(
            "No settings available for the current selection.",
            "darkify",
          )}
        </div>
      </RootValuesContext.Provider>
    );
  }

  const renderField = (field, i) => {
    const key = field.id || `${field.type}-${i}`;
    return (
      <Field
        key={key}
        field={field}
        value={field.id ? values[field.id] : undefined}
        values={values}
        onChange={onChange}
        variant={variant}
        onAutoSaveField={onAutoSaveField}
        dependencyTargetIds={dependencyTargetIds}
        grouped={grouped}
      />
    );
  };

  // A page merged from several former tabs (e.g. Advanced: HTML/CSS
  // Restriction / Page/Posts Restriction / Custom CSS) marks the heading that
  // opens each former tab with `section_start`. Splitting on those boundaries
  // and giving each chunk its own `bg-card` box — with real gap, not just
  // padding, between them — is what makes the page actually read as separate
  // sections instead of one long card with a wider divider partway down.
  // Pages with no `section_start` anywhere produce a single chunk, so this is
  // a no-op for every section that hasn't opted in.
  const chunks = [];
  let current = [];
  visible.forEach((field) => {
    if (field.type === "heading" && field.section_start && current.length) {
      chunks.push(current);
      current = [];
    }
    current.push(field);
  });
  if (current.length) chunks.push(current);

  const cardClass = cn(
    variant === "row"
      ? // A group (fieldset) passes `divided={false}` so its rows have NO
        // internal separators — the whole group reads as one unified block.
        // The single divider above it (from the parent panel's own divide-y)
        // is the group's top border, and the next field's top divider is the
        // group's bottom border.
        divided
        ? "bg-card flex flex-col divide-y divide-border/60 rounded"
        : "flex flex-col"
      : "flex flex-col gap-6",
  );

  if (variant === "row" && divided && card) {
    return (
      <RootValuesContext.Provider value={rootValues}>
        <div className="flex flex-col gap-7">
          {chunks.map((chunkFields, ci) => {
            // A chunk's leading heading (section title) or a leading `page_hint`
            // (plain intro line) is lifted OUT of the box to sit on the page
            // background above it.
            const lead = chunkFields[0];
            const lifted =
              lead && (lead.type === "heading" || lead.type === "page_hint")
                ? lead
                : null;
            const body = lifted ? chunkFields.slice(1) : chunkFields;
            return (
              <div key={ci}>
                {lifted && renderField(lifted)}
                {body.length > 0 && (
                  <div className="flex flex-col divide-y divide-border/60 overflow-hidden rounded-xl border border-border bg-card">
                    {body.map(renderField)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </RootValuesContext.Provider>
    );
  }

  return (
    <RootValuesContext.Provider value={rootValues}>
      <div className={cardClass}>{visible.map(renderField)}</div>
    </RootValuesContext.Provider>
  );
}
