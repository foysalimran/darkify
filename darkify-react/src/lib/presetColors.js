/**
 * Resolve the *active* dark-mode preset's colours from the current form values.
 *
 * Darkify stores one set of colour fields per preset, suffixed with the set id
 * (`dark_mode_color_set5`, `dark_mode_link_color_set5`, …). Which set is live is
 * the `color_pallets` value. This reads exactly the fields the frontend dark-mode
 * engine reads (see src/Frontend/templates/header_script.php), with the same
 * defaults, so the preview matches what actually renders on the site — down to
 * the same fallback colour when a field is left blank.
 *
 * Returned keys map 1:1 onto the `--darkify_dark_mode_*` CSS variables the engine
 * sets, so the preview can be driven purely by patching those variables.
 *
 * @param {Object} values The full settings form state.
 * @returns {Object} Resolved colours for the active preset.
 */
function asObject(v) {
  return v && typeof v === "object" && !Array.isArray(v) ? v : {};
}

function firstColor(...candidates) {
  for (const c of candidates) {
    if (typeof c === "string" && c.trim() !== "") return c;
  }
  return candidates[candidates.length - 1];
}

export function getPresetColors(values = {}) {
  const own = values.custom_palette;
  // The generated palette is complete or absent; without it the site falls back
  // to set1 (see header_script.php).
  if (values.color_pallets === "custom" && own?.bg) {
    return {
      bg: own.bg,
      secondaryBg: own.secondary_bg,
      textColor: own.text_color,
      linkColor: own.link_color,
      linkHoverColor: own.link_hover_color,
      inputBg: own.input_bg,
      inputTextColor: own.input_text_color,
      inputPlaceholderColor: own.input_placeholder_color,
      borderColor: own.border_color,
      btnBg: own.btn_bg,
      btnTextColor: own.btn_text_color,
      btnHoverBg: own.btn_hover_bg,
      btnHoverTextColor: own.btn_text_hover_color,
      btnBorderColor: own.btn_border_color,
      btnHoverBorderColor: own.btn_hover_border_color,
    };
  }
  const chosen = values.color_pallets || "set1";
  const set = chosen === "custom" ? "set1" : chosen;

  const bg = asObject(values[`dark_mode_color_${set}`]);
  const text = asObject(values[`dark_mode_link_color_${set}`]);
  const input = asObject(values[`dark_mode_input_color_${set}`]);
  const border = values[`dark_mode_border_color_${set}`];
  const btn = asObject(values[`dark_mode_btn_color_${set}`]);

  // Defaults mirror set1 (Carbon Mist) — the same fallbacks header_script.php
  // uses when a value is missing.
  return {
    bg: firstColor(bg.background, "#0F0F0F"),
    secondaryBg: firstColor(bg.secondary_background, "#171717"),
    textColor: firstColor(text.text, "#BEBEBE"),
    linkColor: firstColor(text.color, "#E7E7E7"),
    linkHoverColor: firstColor(text.hover, "#BEBEBE"),
    inputBg: firstColor(input.background, "#2D2D2D"),
    inputTextColor: firstColor(input.color, "#BEBEBE"),
    inputPlaceholderColor: firstColor(input.placeholder, "#BEBEBE"),
    borderColor: firstColor(typeof border === "string" ? border : "", "#4A4A4A"),
    btnBg: firstColor(btn.background, "#4A4A4A"),
    btnTextColor: firstColor(btn.color, "#BEBEBE"),
    btnHoverBg: firstColor(btn.hover_background, "#2D2D2D"),
    btnHoverTextColor: firstColor(btn.hover_color, "#BEBEBE"),
    // Default to the button fill, matching the option defaults: a solid button
    // then looks exactly as it did before these tokens existed.
    btnBorderColor: firstColor(btn.border, firstColor(btn.background, "#4A4A4A")),
    btnHoverBorderColor: firstColor(
      btn.hover_border,
      firstColor(btn.hover_background, "#2D2D2D"),
    ),
  };
}

/**
 * The `--darkify_dark_mode_*` custom properties for a resolved colour set — the
 * exact variable names the frontend engine writes, so the preview iframe styles
 * against the same contract the real site does.
 */
export function presetCssVars(colors) {
  return {
    "--darkify_dark_mode_bg": colors.bg,
    "--darkify_dark_mode_secondary_bg": colors.secondaryBg,
    "--darkify_dark_mode_text_color": colors.textColor,
    "--darkify_dark_mode_link_color": colors.linkColor,
    "--darkify_dark_mode_link_hover_color": colors.linkHoverColor,
    "--darkify_dark_mode_input_bg": colors.inputBg,
    "--darkify_dark_mode_input_text_color": colors.inputTextColor,
    "--darkify_dark_mode_input_placeholder_color": colors.inputPlaceholderColor,
    "--darkify_dark_mode_border_color": colors.borderColor,
    "--darkify_dark_mode_btn_bg": colors.btnBg,
    "--darkify_dark_mode_btn_text_color": colors.btnTextColor,
    "--darkify_dark_mode_btn_hover_bg": colors.btnHoverBg,
    "--darkify_dark_mode_btn_text_hover_color": colors.btnHoverTextColor,
    "--darkify_dark_mode_btn_border_color": colors.btnBorderColor,
    "--darkify_dark_mode_btn_hover_border_color": colors.btnHoverBorderColor,
  };
}
