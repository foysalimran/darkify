<?php

/**
 * Palette generator and settings assistant for the React admin SPA.
 *
 * Both routes return suggestions. Nothing is saved here: the admin puts the
 * suggestion into the form, where the Live Preview shows it, and the normal Save
 * button stores it.
 *
 * @package    darkify
 * @subpackage darkify/src/Admin/Rest
 * @author     ThemeAtelier<themeatelierbd@gmail.com>
 */

namespace ThemeAtelier\Darkify\Admin\Rest;

use ThemeAtelier\Darkify\Includes\AiAssistant;
use ThemeAtelier\Darkify\Includes\AssistantSettings;
use ThemeAtelier\Darkify\Includes\BrandColors;
use ThemeAtelier\Darkify\Includes\Palette;
use WP_Error;
use WP_REST_Request;

if (! defined('ABSPATH')) {
    die;
}

class AssistantRest extends AbstractRestController
{
    public function register_routes(): void
    {
        $prompt = [
            'type'      => 'string',
            'minLength' => 3,
            'maxLength' => AiAssistant::MAX_PROMPT,
        ];

        \register_rest_route(self::NS, '/assistant/palette', [
            'methods'             => 'POST',
            'callback'            => [$this, 'palette'],
            'permission_callback' => [$this, 'can_manage'],
            'args'                => [
                'mode'   => ['type' => 'string', 'enum' => ['brand', 'describe', 'repair'], 'required' => true],
                'color'  => ['type' => 'string'],
                'style'  => ['type' => 'string', 'enum' => Palette::STYLES, 'default' => 'balanced'],
                'prompt' => $prompt,
                'colors' => ['type' => 'object'],
            ],
        ]);

        \register_rest_route(self::NS, '/assistant/settings', [
            'methods'             => 'POST',
            'callback'            => [$this, 'settings'],
            'permission_callback' => [$this, 'can_manage'],
            'args'                => ['prompt' => ['required' => true] + $prompt],
        ]);
    }

    /** What the SPA needs to decide which controls to show. */
    public static function config(): array
    {
        return [
            'supported'     => AiAssistant::is_supported(),
            'available'     => AiAssistant::is_available(),
            'connectorsUrl' => AiAssistant::is_supported() ? \esc_url_raw(\admin_url('options-connectors.php')) : '',
            'brandColors'   => BrandColors::get(),
            // Editing single colors of a palette is a Pro feature, as it is for
            // the ready-made presets.
            'editable'      => false,
        ];
    }

    /**
     * POST /assistant/palette
     *
     * @return \WP_REST_Response|WP_Error
     */
    public function palette(WP_REST_Request $request)
    {
        $mode = (string) $request->get_param('mode');

        if ('describe' === $mode) {
            $prompt = \sanitize_textarea_field((string) $request->get_param('prompt'));
            if ('' === $prompt) {
                return new WP_Error('darkify_empty_prompt', \__('Describe the look you want first.', 'darkify'), ['status' => 400]);
            }
            $palette = AiAssistant::palette($prompt, BrandColors::get());
        } elseif ('repair' === $mode) {
            $colors  = Palette::sanitize(\array_merge((array) $request->get_param('colors'), ['source' => 'repair']));
            $palette = $colors ? Palette::enforce($colors) : [];
        } else {
            $palette = self::from_brand((string) $request->get_param('color'), (string) $request->get_param('style'));
        }

        if (\is_wp_error($palette)) {
            return $palette;
        }
        if (! $palette) {
            return new WP_Error('darkify_bad_color', \__('Enter a hex color such as #2563eb.', 'darkify'), ['status' => 400]);
        }
        return \rest_ensure_response(['palette' => $palette]);
    }

    /**
     * A named palette from one brand color, or an empty array for a bad color.
     *
     * @return array<string,string>
     */
    public static function from_brand(string $color, string $style = 'balanced'): array
    {
        $colors = Palette::generate($color, $style);
        if (! $colors) {
            return [];
        }
        /* translators: %s: hex color the palette was built from. */
        $name = \sprintf(\__('Brand %s', 'darkify'), Palette::hex($color));
        return Palette::sanitize($colors + ['name' => $name, 'source' => 'brand']);
    }

    /**
     * POST /assistant/settings
     *
     * @return \WP_REST_Response|WP_Error
     */
    public function settings(WP_REST_Request $request)
    {
        $prompt = \sanitize_textarea_field((string) $request->get_param('prompt'));
        $answer = AiAssistant::settings($prompt);
        if (\is_wp_error($answer)) {
            return $answer;
        }

        $map     = AssistantSettings::map();
        $now     = AssistantSettings::read();
        $presets = AssistantSettings::presets();
        $rows    = [];
        foreach ($answer['changes'] as $name => $value) {
            $rows[] = [
                'label' => $map[$name]['label'],
                'from'  => self::display($now[$name], $map[$name], $presets),
                'to'    => self::display($value, $map[$name], $presets),
            ];
        }

        return \rest_ensure_response([
            'summary' => $answer['summary'],
            'changes' => $rows,
            // Cast so an empty result is `{}` in JSON, not `[]`.
            'values'  => (object) AssistantSettings::to_option_values($answer['changes'], false),
        ]);
    }

    /** @param mixed $value */
    private static function display($value, array $setting, array $presets): string
    {
        $type = $setting['type'];
        if ('boolean' === $type) {
            return $value ? \__('On', 'darkify') : \__('Off', 'darkify');
        }
        if ('percent' === $type) {
            return $value . '%';
        }
        if ('choice' === $type) {
            return $setting['choices'][$value] ?? (string) $value;
        }
        return 'preset' === $type && isset($presets[$value]) ? $presets[$value] : (string) $value;
    }
}
