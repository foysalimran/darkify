import {
  ChevronsDown,
  Code2,
  EyeOff,
  FileCode2,
  HeartHandshake,
  Image,
  KeyRound,
  LayoutDashboard,
  LayoutGrid,
  LifeBuoy,
  Monitor,
  Move,
  Palette,
  Pipette,
  Settings,
  Settings2,
  Images,
  SlidersHorizontal,
  Smartphone,
  SunMoon,
  Paintbrush,
  ToggleLeft,
  Video,
  Wrench,
} from "lucide-react";

/**
 * Navigation icons for the admin sidebar.
 *
 * Darkify's PHP config still declares an icofont class per section/tab (`icon`
 * => 'icofont-settings-alt'), because those config files are deliberately left
 * untouched — they are the schema's source of truth and are shared with the free
 * plugin. The admin no longer loads the icofont webfont at all, though: icons are
 * now lucide SVG components, the same approach Chat Help Pro uses. So the schema's
 * `icon` value is ignored on the React side and the icon is resolved from the
 * node's stable id instead, which is what this map does.
 *
 * Keys are the section/tab ids the REST layer derives from the titles
 * (`sanitize_title`), so they are stable and shared with the routes.
 */
const ICONS = {
  // Sections
  controls: SlidersHorizontal,
  switches: ToggleLeft,
  colors: Palette,
  media: Images,
  advanced: Settings2,
  tools: Wrench,
  license: KeyRound,
  help: LifeBuoy,

  // Controls
  frontend: Monitor,
  admin: LayoutDashboard,

  // Switches
  "floating-switch": SunMoon,
  "mobile-switch": Smartphone,
  positioning: Move,
  "other-switches": LayoutGrid,

  // Colors
  preset: Paintbrush,
  "color-overrides": Pipette,
  "scroll-bar": ChevronsDown,

  // Media
  "image-controls": Image,
  "video-controls": Video,

  // Advanced
  "html-css-restriction": Code2,
  "page-posts-restriction": EyeOff,
  "custom-css": FileCode2,
  extras: HeartHandshake,
};

/**
 * The icon component for a nav node. Falls back to a generic settings glyph so a
 * section added to the PHP config later still renders an icon rather than a gap.
 *
 * @param {string} id A section or tab id.
 */
export function navIcon(id) {
  return ICONS[id] || Settings;
}
