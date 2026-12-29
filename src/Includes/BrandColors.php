<?php

/**
 * The colors a site already uses, read from its own settings on this server.
 *
 * @package    darkify
 * @subpackage darkify/src/Includes
 * @author     ThemeAtelier<themeatelierbd@gmail.com>
 */

namespace ThemeAtelier\Darkify\Includes;

if (! defined('ABSPATH')) {
    die;
}

class BrandColors
{
    const LIMIT = 8;

    /**
     * Hex colors a palette can be built from, most specific source first: colors
     * the owner added in the Site Editor, the Elementor site kit, then the theme.
     * Grays are left out because they say nothing about the brand.
     *
     * @return string[]
     */
    public static function get(): array
    {
        $found = array();

        $palettes = \function_exists('wp_get_global_settings') ? \wp_get_global_settings(array('color', 'palette')) : array();
        $palettes = \is_array($palettes) ? $palettes : array();
        $found    = self::pluck($palettes['custom'] ?? array());

        $kit = (int) \get_option('elementor_active_kit');
        if ($kit) {
            $settings = \get_post_meta($kit, '_elementor_page_settings', true);
            foreach (array('system_colors', 'custom_colors') as $group) {
                $found = \array_merge($found, self::pluck(\is_array($settings) ? ($settings[$group] ?? array()) : array()));
            }
        }

        $found = \array_merge($found, self::pluck($palettes['theme'] ?? array()));

        $colors = array();
        foreach ($found as $color) {
            $hex = Palette::hex($color);
            if ('' !== $hex && Palette::is_colorful($hex)) {
                $colors[] = $hex;
            }
        }
        $colors = \array_slice(\array_values(\array_unique($colors)), 0, self::LIMIT);

        /**
         * Filters the brand colors Darkify offers for building a dark palette.
         *
         * @param string[] $colors Hex colors, #rrggbb.
         */
        $colors = (array) \apply_filters('darkify_brand_colors', $colors);
        return \array_values(\array_filter(\array_map(array(Palette::class, 'hex'), $colors)));
    }

    /** @param mixed $rows Lists of arrays with a `color` key. */
    private static function pluck($rows): array
    {
        return \is_array($rows) ? \array_values(\array_filter(\array_column($rows, 'color'), 'is_string')) : array();
    }
}
