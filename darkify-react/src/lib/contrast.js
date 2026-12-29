/**
 * WCAG contrast check for the active dark preset.
 *
 * The pairs mirror Palette::PAIRS in PHP. Only the check runs here, so it can
 * follow a color picker while it is dragged; repairing a palette is done in PHP.
 */
import { getPresetColors } from "@/lib/presetColors";
import { __ } from "@/lib/i18n";

export const MIN_CONTRAST = 4.5;

/** Palette token (PHP, stored) => key in getPresetColors(). */
export const TOKEN_KEYS = {
  bg: "bg",
  secondary_bg: "secondaryBg",
  text_color: "textColor",
  link_color: "linkColor",
  link_hover_color: "linkHoverColor",
  input_bg: "inputBg",
  input_text_color: "inputTextColor",
  input_placeholder_color: "inputPlaceholderColor",
  border_color: "borderColor",
  btn_text_color: "btnTextColor",
  btn_bg: "btnBg",
  btn_text_hover_color: "btnHoverTextColor",
  btn_hover_bg: "btnHoverBg",
  btn_border_color: "btnBorderColor",
  btn_hover_border_color: "btnHoverBorderColor",
};

const pairs = () => [
  [__("Text", "darkify"), "textColor", ["bg", "secondaryBg"]],
  [__("Links", "darkify"), "linkColor", ["bg", "secondaryBg"]],
  [__("Links on hover", "darkify"), "linkHoverColor", ["bg", "secondaryBg"]],
  [__("Form fields", "darkify"), "inputTextColor", ["inputBg"]],
  [__("Placeholders", "darkify"), "inputPlaceholderColor", ["inputBg"]],
  [__("Buttons", "darkify"), "btnTextColor", ["btnBg"]],
  [__("Buttons on hover", "darkify"), "btnHoverTextColor", ["btnHoverBg"]],
];

/** `#rgb` / `#rrggbb` to `#rrggbb`, or "" for anything else (rgba, hsl…). */
export function toHex(color) {
  const c = String(color || "").trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(c)) return c;
  if (/^#[0-9a-f]{3}$/.test(c)) return "#" + [...c.slice(1)].map((x) => x + x).join("");
  return "";
}

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * One row per kind of text: its lowest ratio over the backgrounds it sits on.
 * `ratio` is null when a color is not plain hex and cannot be measured.
 */
export function readabilityReport(values) {
  const colors = getPresetColors(values);
  return pairs().map(([label, text, backgrounds]) => {
    const fg = toHex(colors[text]);
    const bgs = backgrounds.map((b) => toHex(colors[b]));
    if (!fg || bgs.some((b) => !b)) return { label, ratio: null, passes: null };
    const ratio = Math.min(...bgs.map((b) => contrast(fg, b)));
    return { label, ratio, passes: ratio >= MIN_CONTRAST };
  });
}
