import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";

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
  parseColor,
  hsvaToHex,
} from "@/components/ui/color-picker";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { __ } from "@/lib/i18n";

/**
 * Reduce any supported color string (HEX / RGB(A) / HSL(A)) to the opaque
 * `#rrggbb` used to paint the swatch preview, plus its alpha. Delegates to the
 * shared picker parser so the swatch understands exactly the formats the picker
 * accepts; an unparseable value falls back to opaque black.
 */
function toSwatch(v) {
  const hsva = typeof v === "string" ? parseColor(v) : null;
  if (!hsva) return { hex: "#000000", alpha: 1 };
  return { hex: hsvaToHex({ ...hsva, a: 1 }), alpha: hsva.a };
}

/**
 * The one color field every "color"/"color_group" field (and every inline
 * normal/hover pair — border, icon, button colors, …) renders through, so
 * every color control in the admin looks and behaves identically. The swatch
 * opens the shared `ColorPicker` (gradient area + hue/alpha sliders +
 * eyedropper + hex/percent fields), and a Clear action resets the field.
 *
 * `opaque` is for generated palettes, which are stored as plain `#rrggbb` so
 * their contrast can be measured: no opacity or format controls, a typed RGB or
 * HSL color becomes HEX, and the field cannot be left empty.
 */
export function ColorField({
  value,
  onChange,
  defaultValue = "",
  opaque = false,
  id,
  label,
}) {
  const v = typeof value === "string" ? value : "";
  const { hex } = toSwatch(v);
  // Shown only once the value actually differs from the field's own default —
  // resetting an already-default color would be a no-op affordance.
  const canReset =
    v !== (defaultValue || "") && (!opaque || Boolean(defaultValue));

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
      if (opaque) {
        setDraft(v);
        return;
      }
      onChange("");
      return;
    }
    if (!isValidColor(trimmed)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    if (opaque) {
      const next = toSwatch(trimmed).hex;
      setDraft(next);
      if (next !== v) onChange(next);
      return;
    }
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
              aria-label={
                label ? `${label}: ${__("Pick a color", "darkify")}` : __("Pick a color", "darkify")
              }
              // The inset ring is a colour-agnostic hairline: `ring-foreground`
              // is near-black in light mode and near-white in dark, at low alpha,
              // so a swatch whose fill matches the surface (e.g. a near-black
              // colour on the dark theme) still reads as a distinct control.
              className="size-6 shrink-0 cursor-pointer rounded ring-1 ring-inset ring-foreground/20 transition-colors hover:ring-ring"
              style={{ backgroundColor: hex }}
            />
          </PopoverTrigger>
          <PopoverContent className="w-72 space-y-3 p-3" align="start">
            <ColorPicker value={v} onChange={onChange} opaque={opaque}>
              <ColorPickerSelection />
              <ColorPickerHue />
              {!opaque && <ColorPickerAlpha />}
              <ColorPickerSwatches />
              <div className="flex items-start gap-2">
                <ColorPickerEyeDropper />
                {!opaque && <ColorPickerOutput />}
                <ColorPickerFormat className="flex-1" />
              </div>
            </ColorPicker>
          </PopoverContent>
        </Popover>
        <input
          id={id}
          aria-label={label}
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
