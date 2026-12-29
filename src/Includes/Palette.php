<?php

/**
 * Dark palette maths: building a palette from one brand color, checking its
 * contrast, and repairing the pairs that are too hard to read.
 *
 * Nothing here talks to an AI service. Every generated palette, whether it came
 * from a brand color or from an AI model, passes through Palette::enforce(), so
 * the contrast guarantee is arithmetic and never depends on what a model says.
 *
 * Colors are adjusted in OKLCH (https://bottosson.github.io/posts/oklab/), where
 * changing lightness keeps the hue, so a repaired link still looks like the
 * brand. Contrast is the WCAG 2.x ratio.
 *
 * @package    darkify
 * @subpackage darkify/src/Includes
 * @author     ThemeAtelier<themeatelierbd@gmail.com>
 */

namespace ThemeAtelier\Darkify\Includes;

if (! defined('ABSPATH')) {
    die;
}

class Palette
{
    /** `color_pallets` value that selects the generated palette. */
    const PRESET_KEY = 'custom';

    /** Key inside the `darkify` option that holds the generated palette. */
    const OPTION_FIELD = 'custom_palette';

    /** WCAG 2.x AA for normal text. */
    const MIN_CONTRAST = 4.5;

    /** The lightest a page, card or field background may be (OKLCH lightness). */
    const MAX_SURFACE_LIGHTNESS = 0.40;

    /** Looks generate() can produce. */
    const STYLES = array('balanced', 'soft', 'black');

    /**
     * The color tokens of a palette. The names are the `--darkify_dark_mode_*`
     * CSS variables header_script.php prints, without the prefix.
     */
    const TOKENS = array(
        'bg',
        'secondary_bg',
        'text_color',
        'link_color',
        'link_hover_color',
        'input_bg',
        'input_text_color',
        'input_placeholder_color',
        'border_color',
        'btn_text_color',
        'btn_bg',
        'btn_text_hover_color',
        'btn_hover_bg',
        'btn_border_color',
        'btn_hover_border_color',
    );

    /** Text token => the backgrounds it has to be readable on. */
    const PAIRS = array(
        'text_color'              => array('bg', 'secondary_bg'),
        'link_color'              => array('bg', 'secondary_bg'),
        'link_hover_color'        => array('bg', 'secondary_bg'),
        'input_text_color'        => array('input_bg'),
        'input_placeholder_color' => array('input_bg'),
        'btn_text_color'          => array('btn_bg'),
        'btn_text_hover_color'    => array('btn_hover_bg'),
    );

    /**
     * Normalize a color to `#rrggbb`, or '' when it is not a hex color.
     *
     * @param mixed $color
     */
    public static function hex($color): string
    {
        if (! \is_string($color)) {
            return '';
        }
        $color = \ltrim(\trim($color), '#');
        if (\preg_match('/^[0-9a-f]{3}$/i', $color)) {
            $color = $color[0] . $color[0] . $color[1] . $color[1] . $color[2] . $color[2];
        }
        return \preg_match('/^[0-9a-f]{6}$/i', $color) ? '#' . \strtolower($color) : '';
    }

    /**
     * Reduce untrusted input to a stored palette: a name, where it came from and
     * all 15 tokens as hex. Returns an empty array unless every token is there, so
     * a half palette can never reach the site.
     *
     * @param mixed $input
     * @return array<string,string>
     */
    public static function sanitize($input): array
    {
        if (! \is_array($input)) {
            return array();
        }
        $source = isset($input['source']) && \is_scalar($input['source']) ? (string) $input['source'] : '';
        $name   = isset($input['name']) && \is_scalar($input['name']) ? \sanitize_text_field((string) $input['name']) : '';
        $clean  = array(
            'name'   => \function_exists('mb_substr') ? \mb_substr($name, 0, 60) : \substr($name, 0, 60),
            'source' => \in_array($source, array('brand', 'ai', 'repair'), true) ? $source : 'brand',
        );
        foreach (self::TOKENS as $token) {
            $hex = self::hex($input[$token] ?? '');
            if ('' === $hex) {
                return array();
            }
            $clean[$token] = $hex;
        }
        return $clean;
    }

    /** Whether a color has enough chroma to be told apart from gray. */
    public static function is_colorful(string $hex): bool
    {
        return self::to_oklch($hex)[1] >= 0.04;
    }

    /**
     * WCAG contrast ratio between two hex colors (1 to 21).
     */
    public static function contrast(string $a, string $b): float
    {
        $la = self::luminance($a);
        $lb = self::luminance($b);
        return (\max($la, $lb) + 0.05) / (\min($la, $lb) + 0.05);
    }

    /**
     * Every text/background pair with its ratio and whether it passes AA.
     *
     * @param array<string,string> $colors Tokens as hex.
     * @return array<int,array{text:string,background:string,ratio:float,passes:bool}>
     */
    public static function report(array $colors): array
    {
        $rows = array();
        foreach (self::PAIRS as $text => $backgrounds) {
            foreach ($backgrounds as $background) {
                $fg = self::hex($colors[$text] ?? '');
                $bg = self::hex($colors[$background] ?? '');
                if ('' === $fg || '' === $bg) {
                    continue;
                }
                $ratio  = self::contrast($fg, $bg);
                $rows[] = array(
                    'text'       => $text,
                    'background' => $background,
                    // Rounded down, so 4.499 is never shown as a passing 4.5.
                    'ratio'      => \floor($ratio * 100) / 100,
                    'passes'     => $ratio >= self::MIN_CONTRAST,
                );
            }
        }
        return $rows;
    }

    /**
     * Build a full palette around one brand color.
     *
     * - balanced: near-black surfaces tinted with the brand hue.
     * - soft: lighter surfaces and dimmer text, for readers who see a glow around
     *   bright text on black.
     * - black: true black page, which OLED screens can switch off.
     */
    public static function generate(string $seed, string $style = 'balanced'): array
    {
        $seed = self::hex($seed);
        if ('' === $seed) {
            return array();
        }
        list($l, $c, $h) = self::to_oklch($seed);

        // Surfaces carry a hint of the brand hue; a gray seed stays gray.
        $tint = \min($c * 0.16, 0.024);
        $looks = array(
            //                  page  card  field border text
            'balanced' => array(0.180, 0.222, 0.265, 0.370, 0.900),
            'soft'     => array(0.245, 0.285, 0.325, 0.420, 0.845),
            'black'    => array(0.000, 0.165, 0.215, 0.330, 0.900),
        );
        $look = $looks[$style] ?? $looks['balanced'];

        // A very dark or very light brand color is hard to use as a button on a
        // dark page, so its lightness is brought into a usable range.
        $button = array(\max(0.42, \min(0.80, $l)), $c, $h);
        $text   = self::from_oklch($look[4], $tint * 0.5, $h);
        $btn_bg = self::from_oklch($button[0], $button[1], $button[2]);
        $btn_hv = self::from_oklch($button[0] + ($button[0] > 0.6 ? -0.07 : 0.07), $button[1], $button[2]);
        $link   = self::from_oklch(\max(0.74, $l), \min($c, 0.17), $h);
        $label  = function (string $background): string {
            return self::contrast('#ffffff', $background) >= self::MIN_CONTRAST ? '#ffffff' : '#111111';
        };

        return self::enforce(array(
            'bg'                      => self::from_oklch($look[0], 'black' === $style ? 0 : $tint, $h),
            'secondary_bg'            => self::from_oklch($look[1], $tint, $h),
            'text_color'              => $text,
            'link_color'              => $link,
            'link_hover_color'        => self::from_oklch(\max(0.84, \min(0.95, $l + 0.1)), \min($c, 0.12), $h),
            'input_bg'                => self::from_oklch($look[2], $tint, $h),
            'input_text_color'        => $text,
            'input_placeholder_color' => self::from_oklch(0.72, $tint, $h),
            'border_color'            => self::from_oklch($look[3], $tint, $h),
            'btn_text_color'          => $label($btn_bg),
            'btn_bg'                  => $btn_bg,
            'btn_text_hover_color'    => $label($btn_hv),
            'btn_hover_bg'            => $btn_hv,
            'btn_border_color'        => $btn_bg,
            'btn_hover_border_color'  => $btn_hv,
        ));
    }

    /**
     * Make a palette usable as a dark theme: surfaces are capped to dark, then
     * each text color that misses AA is moved, keeping its hue, until it passes
     * on every background it sits on.
     *
     * Colors that already pass are returned unchanged.
     *
     * @param array<string,string> $colors All 15 tokens as hex.
     * @return array<string,string>
     */
    public static function enforce(array $colors): array
    {
        foreach (array('bg', 'secondary_bg', 'input_bg') as $surface) {
            list($l, $c, $h) = self::to_oklch($colors[$surface]);
            // The margin absorbs hex rounding, so a capped surface is not capped again.
            if ($l > self::MAX_SURFACE_LIGHTNESS + 0.004) {
                $colors[$surface] = self::from_oklch(self::MAX_SURFACE_LIGHTNESS, \min($c, 0.06), $h);
            }
        }
        foreach (self::PAIRS as $text => $backgrounds) {
            $on = array();
            foreach ($backgrounds as $background) {
                $on[] = $colors[$background];
            }
            $colors[$text] = self::readable($colors[$text], $on);
        }
        return $colors;
    }

    /**
     * The nearest shade of $color that passes AA on every given background.
     *
     * @param string   $color
     * @param string[] $backgrounds
     */
    private static function readable(string $color, array $backgrounds): string
    {
        if (self::worst($color, $backgrounds) >= self::MIN_CONTRAST) {
            return $color;
        }
        // One of the two always passes against a single background, and white
        // always passes against backgrounds enforce() has capped to dark.
        $target          = self::worst('#ffffff', $backgrounds) >= self::worst('#000000', $backgrounds) ? '#ffffff' : '#000000';
        $step            = '#ffffff' === $target ? 0.01 : -0.01;
        list($l, $c, $h) = self::to_oklch($color);
        for ($l += $step; $l > 0 && $l < 1; $l += $step) {
            $candidate = self::from_oklch($l, $c, $h);
            if (self::worst($candidate, $backgrounds) >= self::MIN_CONTRAST) {
                return $candidate;
            }
        }
        return $target;
    }

    /** Lowest contrast of a color across several backgrounds. */
    private static function worst(string $color, array $backgrounds): float
    {
        $worst = 21.0;
        foreach ($backgrounds as $background) {
            $worst = \min($worst, self::contrast($color, $background));
        }
        return $worst;
    }

    /** @return float[] Linear-light r, g, b. */
    private static function linear(string $hex): array
    {
        $out = array();
        foreach (array(1, 3, 5) as $i) {
            $v     = \hexdec(\substr($hex, $i, 2)) / 255;
            $out[] = $v <= 0.04045 ? $v / 12.92 : \pow(($v + 0.055) / 1.055, 2.4);
        }
        return $out;
    }

    private static function luminance(string $hex): float
    {
        list($r, $g, $b) = self::linear($hex);
        return 0.2126 * $r + 0.7152 * $g + 0.0722 * $b;
    }

    /** @return float[] Lightness 0-1, chroma, hue in radians. */
    private static function to_oklch(string $hex): array
    {
        list($r, $g, $b) = self::linear($hex);

        $l = \pow(0.4122214708 * $r + 0.5363325363 * $g + 0.0514459929 * $b, 1 / 3);
        $m = \pow(0.2119034982 * $r + 0.6806995451 * $g + 0.1073969566 * $b, 1 / 3);
        $s = \pow(0.0883024619 * $r + 0.2817188376 * $g + 0.6299787005 * $b, 1 / 3);

        $a  = 1.9779984951 * $l - 2.4285922050 * $m + 0.4505937099 * $s;
        $bb = 0.0259040371 * $l + 0.7827717662 * $m - 0.8086757660 * $s;

        return array(
            0.2104542553 * $l + 0.7936177850 * $m - 0.0040720468 * $s,
            \sqrt($a * $a + $bb * $bb),
            \atan2($bb, $a),
        );
    }

    /** OKLCH to hex. A color sRGB cannot show loses chroma, not lightness or hue. */
    private static function from_oklch(float $lightness, float $chroma, float $hue): string
    {
        for ($c = $chroma; ; $c = \max(0.0, $c - 0.004)) {
            $a = $c * \cos($hue);
            $b = $c * \sin($hue);

            $l = \pow($lightness + 0.3963377774 * $a + 0.2158037573 * $b, 3);
            $m = \pow($lightness - 0.1055613458 * $a - 0.0638541728 * $b, 3);
            $s = \pow($lightness - 0.0894841775 * $a - 1.2914855480 * $b, 3);

            $rgb = array(
                4.0767416621 * $l - 3.3077115913 * $m + 0.2309699292 * $s,
                -1.2684380046 * $l + 2.6097574011 * $m - 0.3413193965 * $s,
                -0.0041960863 * $l - 0.7034186147 * $m + 1.7076147010 * $s,
            );
            if ($c <= 0.0 || (\min($rgb) >= -0.0005 && \max($rgb) <= 1.0005)) {
                break;
            }
        }

        $hex = '#';
        foreach ($rgb as $v) {
            $v    = \max(0.0, \min(1.0, $v));
            $v    = $v <= 0.0031308 ? 12.92 * $v : 1.055 * \pow($v, 1 / 2.4) - 0.055;
            $hex .= \str_pad(\dechex((int) \round($v * 255)), 2, '0', STR_PAD_LEFT);
        }
        return $hex;
    }
}
