<?php

/**
 * The settings an assistant may read or change, by plain names.
 *
 * One short allowlist shared by the settings assistant (AiAssistant) and by the
 * abilities outside agents call (Abilities). Everything not listed here, such as
 * custom CSS, the license key and the element and page rules, is out of reach of
 * both. Each entry maps a readable name to the path the value has inside the
 * `darkify` option.
 *
 * @package    darkify
 * @subpackage darkify/src/Includes
 * @author     ThemeAtelier<themeatelierbd@gmail.com>
 */

namespace ThemeAtelier\Darkify\Includes;

use ThemeAtelier\Darkify\Admin\Schema\SchemaDefaults;
use ThemeAtelier\Darkify\Admin\Schema\SchemaRegistry;

if (! defined('ABSPATH')) {
    die;
}

class AssistantSettings
{
    const OPTION = 'darkify';

    /**
     * @return array<string,array{path:string[],type:string,label:string,about:string,choices?:array<string,string>}>
     */
    public static function map(): array
    {
        return array(
            'frontend_dark_mode'     => array(
                'path'  => array('enable_dark_mode_switch'),
                'type'  => 'boolean',
                'label' => \__('Frontend Dark Mode', 'darkify'),
                'about' => 'Master switch for dark mode on the public website.',
            ),
            'dark_mode_devices'      => array(
                'path'    => array('dark_mode_devices'),
                'type'    => 'choice',
                'choices' => array(
                    'all'            => \__('All Devices', 'darkify'),
                    'phones_tablets' => \__('Phones and Tablets', 'darkify'),
                    'phones'         => \__('Phones', 'darkify'),
                    'computers'      => \__('Computers', 'darkify'),
                ),
                'label'   => \__('Devices with Dark Mode', 'darkify'),
                'about'   => 'Devices that get dark mode: all, phones_tablets, phones or computers. The others stay light.',
            ),
            'floating_switch'        => array(
                'path'  => array('show_floating_switch'),
                'type'  => 'boolean',
                'label' => \__('Floating Switch', 'darkify'),
                'about' => 'The floating switch on every page. Switches in menus, widgets and blocks stay.',
            ),
            'dark_by_default'        => array(
                'path'  => array('enable_default_dark_mode'),
                'type'  => 'boolean',
                'label' => \__('Default Dark Mode', 'darkify'),
                'about' => 'New visitors start in dark mode, whatever their device is set to.',
            ),
            'follow_device'          => array(
                'path'  => array('enable_os_aware'),
                'type'  => 'boolean',
                'label' => \__('OS Aware Dark Mode', 'darkify'),
                'about' => 'Visitors whose phone or computer is set to dark get dark mode.',
            ),
            'schedule'               => array(
                'path'  => array('enable_time', 'enable_time_based_dark'),
                'type'  => 'boolean',
                'label' => \__('Time Based Auto Dark Mode', 'darkify'),
                'about' => 'Dark mode turns on every day between schedule_start and schedule_end.',
            ),
            'schedule_start'         => array(
                'path'  => array('enable_time', 'enable_time_fields', 'time_based_dark_start'),
                'type'  => 'time',
                'label' => \__('Dark mode starts at', 'darkify'),
                'about' => 'Start of the daily schedule, 24-hour HH:MM.',
            ),
            'schedule_end'           => array(
                'path'  => array('enable_time', 'enable_time_fields', 'time_based_dark_end'),
                'type'  => 'time',
                'label' => \__('Dark mode ends at', 'darkify'),
                'about' => 'End of the daily schedule, 24-hour HH:MM.',
            ),
            'keyboard_shortcut'      => array(
                'path'  => array('enable_keyboard_shortcut'),
                'type'  => 'boolean',
                'label' => \__('Keyboard Shortcut', 'darkify'),
                'about' => 'Visitors can switch dark mode with a keyboard shortcut.',
            ),
            'usage_counts'           => array(
                'path'  => array('usage_counts'),
                'type'  => 'boolean',
                'label' => \__('Usage Counts', 'darkify'),
                'about' => 'Anonymous daily totals of light and dark page views and of switches.',
            ),
            'color_preset'           => array(
                'path'  => array('color_pallets'),
                'type'  => 'preset',
                'label' => \__('Color preset', 'darkify'),
                'about' => 'Dark color preset of the public website.',
            ),
            'dim_images'             => array(
                'path'  => array('brightness', 'enable_low_image_brightness'),
                'type'  => 'boolean',
                'label' => \__('Low Brightness Images', 'darkify'),
                'about' => 'Images are dimmed in dark mode.',
            ),
            'image_dim_percent'      => array(
                'path'  => array('brightness', 'low_image_brightness_label'),
                'type'  => 'percent',
                'label' => \__('Image dimming', 'darkify'),
                'about' => 'How much images are dimmed, 0 (not at all) to 100 (black).',
            ),
            'dark_scrollbar'         => array(
                'path'  => array('enable_scrollbar_dark'),
                'type'  => 'boolean',
                'label' => \__('Dark scrollbar', 'darkify'),
                'about' => 'The browser scrollbar is dark in dark mode.',
            ),
            'admin_dark_mode'        => array(
                'path'  => array('enable_admin_panel_dark_mode'),
                'type'  => 'boolean',
                'label' => \__('Admin Panel Dark Mode', 'darkify'),
                'about' => 'Dark mode for the WordPress dashboard.',
            ),
            'block_editor_dark_mode' => array(
                'path'  => array('block_editor_dark_mode'),
                'type'  => 'boolean',
                'label' => \__('Block Editor Dark Mode', 'darkify'),
                'about' => 'Dark mode for the block editor.',
            ),
        );
    }

    /**
     * Presets this build may select: key => name. Pro-only presets are left out,
     * and the generated palette is offered only once there is one.
     *
     * @return array<string,string>
     */
    public static function presets(): array
    {
        $presets = array();
        $stored  = \get_option(self::OPTION, array());
        $field   = self::find_field(SchemaRegistry::$sections[self::OPTION] ?? array(), 'color_pallets');
        foreach ($field['options'] ?? array() as $key => $preset) {
            if (! \is_array($preset) || ! empty($preset['pro_only'])) {
                continue;
            }
            if (Palette::PRESET_KEY === $key && (! \is_array($stored) || ! Palette::sanitize($stored[Palette::OPTION_FIELD] ?? null))) {
                continue;
            }
            $presets[(string) $key] = \html_entity_decode((string) ($preset['name'] ?? $key), ENT_QUOTES, 'UTF-8');
        }
        return $presets;
    }

    /**
     * Current values by plain name. A setting never saved reads as its default.
     *
     * @return array<string,mixed>
     */
    public static function read(): array
    {
        $stored = \get_option(self::OPTION, array());
        $values = \array_replace_recursive(SchemaDefaults::for_option(self::OPTION), \is_array($stored) ? $stored : array());

        $out = array();
        foreach (self::map() as $name => $setting) {
            $value = $values;
            foreach ($setting['path'] as $step) {
                $value = \is_array($value) && isset($value[$step]) ? $value[$step] : null;
            }
            switch ($setting['type']) {
                case 'boolean':
                    $out[$name] = ! empty($value) && 'false' !== $value;
                    break;
                case 'percent':
                    $out[$name] = (int) $value;
                    break;
                case 'time':
                    // The hours header_script.php uses until some are saved.
                    $out[$name] = $value ? (string) $value : ('schedule_start' === $name ? '19:00' : '07:00');
                    break;
                default:
                    $out[$name] = (string) $value;
            }
        }
        return $out;
    }

    /**
     * Keep the requested changes that name a known setting with a usable value.
     *
     * @param array<string,mixed> $changes Plain name => value.
     * @return array{valid:array<string,mixed>,rejected:string[]}
     */
    public static function validate(array $changes): array
    {
        $map      = self::map();
        $valid    = array();
        $rejected = array();
        foreach ($changes as $name => $value) {
            $clean = isset($map[$name]) ? self::clean($value, $map[$name]) : null;
            if (null === $clean) {
                $rejected[] = \sanitize_text_field((string) $name);
                continue;
            }
            $valid[$name] = $clean;
        }
        return array('valid' => $valid, 'rejected' => $rejected);
    }

    /**
     * The changed settings in the shape the `darkify` option stores them, merged
     * into their current groups so the untouched siblings are kept.
     *
     * @param array<string,mixed> $valid Output of validate().
     * @param bool                $whole False leaves the siblings out. The settings
     *                                   screen then merges the changes into its form,
     *                                   which can hold edits that are not saved yet.
     * @return array<string,mixed> Top-level option keys to replace.
     */
    public static function to_option_values(array $valid, bool $whole = true): array
    {
        $stored = \get_option(self::OPTION, array());
        $values = \array_replace_recursive(SchemaDefaults::for_option(self::OPTION), \is_array($stored) ? $stored : array());
        $map    = self::map();
        $out    = array();
        foreach ($valid as $name => $value) {
            $path = $map[$name]['path'];
            $root = $path[0];
            if (! isset($out[$root])) {
                $out[$root] = $whole && \count($path) > 1 && isset($values[$root]) && \is_array($values[$root]) ? $values[$root] : array();
            }
            $ref = &$out;
            foreach ($path as $i => $step) {
                if ($i < \count($path) - 1) {
                    if (! isset($ref[$step]) || ! \is_array($ref[$step])) {
                        $ref[$step] = array();
                    }
                    $ref = &$ref[$step];
                    continue;
                }
                $ref[$step] = $value;
            }
            unset($ref);
        }
        // Hours only count on the fixed schedule, not on sunrise and sunset.
        if (isset($valid['schedule_start']) || isset($valid['schedule_end'])) {
            $out['enable_time']['enable_time_fields']['time_based_dark_mode'] = 'fixed';
        }
        return $out;
    }

    /**
     * @param mixed $value
     * @return mixed The value in its stored type, or null when unusable.
     */
    private static function clean($value, array $setting)
    {
        if (! \is_scalar($value)) {
            return null;
        }
        switch ($setting['type']) {
            case 'boolean':
                return \filter_var($value, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
            case 'percent':
                return \is_numeric($value) && $value >= 0 && $value <= 100 ? (int) $value : null;
            case 'time':
                return \preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', (string) $value) ? (string) $value : null;
            case 'choice':
                return isset($setting['choices'][(string) $value]) ? (string) $value : null;
            case 'preset':
                return \array_key_exists((string) $value, self::presets()) ? (string) $value : null;
        }
        return null;
    }

    /** Find a field config by id anywhere in the registered sections. */
    private static function find_field(array $nodes, string $id): array
    {
        foreach ($nodes as $node) {
            if (! \is_array($node)) {
                continue;
            }
            if (($node['id'] ?? '') === $id && isset($node['type'])) {
                return $node;
            }
            foreach (array('fields', 'tabs') as $children) {
                if (! empty($node[$children]) && \is_array($node[$children])) {
                    $found = self::find_field($node[$children], $id);
                    if ($found) {
                        return $found;
                    }
                }
            }
        }
        return array();
    }
}
