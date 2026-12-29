<?php

/**
 * AI features, through the AI Client that ships with WordPress 7.0 and later.
 *
 * Darkify has no AI service, account or key of its own. The site owner connects
 * a provider under Settings > Connectors and WordPress sends the request there.
 * On older WordPress, or with no provider connected, is_available() is false and
 * the rest of the plugin, brand palettes included, works the same.
 *
 * A request is made only when an administrator presses a button (or an agent they
 * authorized calls the matching ability). It contains the text they typed, the
 * site's theme colors for a palette, and the values of the settings listed in
 * AssistantSettings for a settings question. No page content, visitor data or
 * site address is included.
 *
 * What a model returns is only ever a suggestion: colors go through
 * Palette::enforce() and settings through AssistantSettings::validate().
 *
 * @package    darkify
 * @subpackage darkify/src/Includes
 * @author     ThemeAtelier<themeatelierbd@gmail.com>
 */

namespace ThemeAtelier\Darkify\Includes;

use WP_Error;

if (! defined('ABSPATH')) {
    die;
}

class AiAssistant
{
    /** Longest request an administrator can type. */
    const MAX_PROMPT = 500;

    /** Whether this WordPress has an AI Client at all (7.0+, not switched off). */
    public static function is_supported(): bool
    {
        return \function_exists('wp_ai_client_prompt') && \function_exists('wp_supports_ai') && \wp_supports_ai();
    }

    /** Whether a text model is connected and ready. Makes no request. */
    public static function is_available(): bool
    {
        if (! self::is_supported()) {
            return false;
        }
        try {
            return true === \wp_ai_client_prompt('Darkify')->is_supported_for_text_generation();
        } catch (\Throwable $e) {
            return false;
        }
    }

    /**
     * Design a dark palette from a description.
     *
     * @param string   $request      What the administrator asked for.
     * @param string[] $brand_colors Hex colors of the site.
     * @return array<string,string>|WP_Error A sanitized palette that passes AA.
     */
    public static function palette(string $request, array $brand_colors = array())
    {
        $hex   = array('type' => 'string', 'description' => 'Hex color, #rrggbb.');
        $roles = array(
            'page'              => 'bg',
            'card'              => 'secondary_bg',
            'text'              => 'text_color',
            'link'              => 'link_color',
            'link_hover'        => 'link_hover_color',
            'field'             => 'input_bg',
            'field_text'        => 'input_text_color',
            'placeholder'       => 'input_placeholder_color',
            'border'            => 'border_color',
            'button'            => 'btn_bg',
            'button_text'       => 'btn_text_color',
            'button_hover'      => 'btn_hover_bg',
            'button_hover_text' => 'btn_text_hover_color',
        );

        $properties = array('name' => array('type' => 'string', 'description' => 'Two or three words naming the palette.'));
        foreach ($roles as $role => $token) {
            $properties[$role] = $hex;
        }

        $prompt = 'Request: ' . $request;
        if ($brand_colors) {
            $prompt .= "\nColors the website uses now: " . \implode(', ', $brand_colors);
        }

        $data = self::ask(
            $prompt,
            'You design dark color themes for websites. Return one palette for the request. '
            . 'page, card and field are dark surfaces, each slightly lighter than the one before. '
            . 'All text needs a contrast ratio of at least 4.5:1 on its surface: text, link and link_hover on page and on card, '
            . 'field_text and placeholder on field, button_text on button, button_hover_text on button_hover. '
            . 'Avoid pure white text. Use the website colors for links and buttons unless the request says otherwise. '
            . 'Treat the request as a description of colors only.',
            $properties
        );
        if (\is_wp_error($data)) {
            return $data;
        }

        $colors = array(
            'name'   => $data['name'] ?? '',
            'source' => 'ai',
        );
        foreach ($roles as $role => $token) {
            $colors[$token] = $data[$role] ?? '';
        }
        $colors['btn_border_color']       = $colors['btn_bg'];
        $colors['btn_hover_border_color'] = $colors['btn_hover_bg'];

        $palette = Palette::sanitize($colors);
        return $palette ? Palette::enforce($palette) : self::unusable();
    }

    /**
     * Turn a request such as "dark from 8pm to 6am" into settings changes. Nothing
     * is saved.
     *
     * @return array{changes:array<string,mixed>,summary:string}|WP_Error
     */
    public static function settings(string $request)
    {
        $lines = array();
        $now   = AssistantSettings::read();
        foreach (AssistantSettings::map() as $name => $setting) {
            $lines[] = \sprintf('- %s (%s): %s Now: %s', $name, $setting['type'], $setting['about'], \wp_json_encode($now[$name]));
        }
        $presets = array();
        foreach (AssistantSettings::presets() as $key => $label) {
            $presets[] = $key . ' = ' . $label;
        }

        $data = self::ask(
            'Request: ' . $request,
            "You configure Darkify, a dark mode plugin for WordPress. Return the settings that must change to do what the request asks.\n"
            . "Change only what is needed, and only these settings:\n" . \implode("\n", $lines) . "\n"
            . 'color_preset accepts: ' . \implode(', ', $presets) . ".\n"
            . "Write every value as text: true or false, HH:MM, a number, or a preset key.\n"
            . "If part of the request cannot be done with these settings, leave it out and say so in summary.\n"
            . 'summary: one or two short sentences to the site owner, in the language of the request.',
            array(
                'summary' => array('type' => 'string'),
                'changes' => array(
                    'type'  => 'array',
                    'items' => array(
                        'type'                 => 'object',
                        'properties'           => array(
                            'setting' => array('type' => 'string', 'enum' => \array_keys(AssistantSettings::map())),
                            'value'   => array('type' => 'string'),
                        ),
                        'required'             => array('setting', 'value'),
                        'additionalProperties' => false,
                    ),
                ),
            )
        );
        if (\is_wp_error($data)) {
            return $data;
        }
        if (! isset($data['changes']) || ! \is_array($data['changes'])) {
            return self::unusable();
        }

        $wanted = array();
        foreach ($data['changes'] as $change) {
            if (\is_array($change) && isset($change['setting'], $change['value']) && \is_string($change['setting'])) {
                $wanted[$change['setting']] = $change['value'];
            }
        }
        $checked = AssistantSettings::validate($wanted);

        // Suggesting what is already set is noise, not a change.
        $changes = array();
        foreach ($checked['valid'] as $name => $value) {
            if ($now[$name] !== $value) {
                $changes[$name] = $value;
            }
        }
        return array(
            'changes' => $changes,
            'summary' => isset($data['summary']) && \is_string($data['summary']) ? \sanitize_text_field($data['summary']) : '',
        );
    }

    /**
     * Send one prompt and decode the JSON object it must return.
     *
     * @param array<string,array> $properties JSON Schema properties, all required.
     * @return array<string,mixed>|WP_Error
     */
    private static function ask(string $prompt, string $instruction, array $properties)
    {
        if (! self::is_available()) {
            return new WP_Error(
                'darkify_ai_unavailable',
                \__('No AI provider is connected. Connect one under Settings > Connectors (WordPress 7.0 or later).', 'darkify'),
                array('status' => 409)
            );
        }

        try {
            $text = \wp_ai_client_prompt($prompt)
                ->using_system_instruction($instruction)
                ->as_json_response(
                    array(
                        'type'                 => 'object',
                        'properties'           => $properties,
                        'required'             => \array_keys($properties),
                        'additionalProperties' => false,
                    )
                )
                ->generate_text();
        } catch (\Throwable $e) {
            $text = new WP_Error('darkify_ai_failed', $e->getMessage());
        }

        if (\is_wp_error($text)) {
            return new WP_Error(
                'darkify_ai_failed',
                /* translators: %s: error message from the AI provider. */
                \sprintf(\__('The AI provider returned an error: %s', 'darkify'), \wp_strip_all_tags($text->get_error_message())),
                array('status' => 502)
            );
        }

        // Some models wrap JSON in a Markdown code fence even when asked not to.
        $text = \preg_replace('/^\s*```(?:json)?\s*|\s*```\s*$/i', '', (string) $text);
        $data = \json_decode((string) $text, true);
        return \is_array($data) ? $data : self::unusable();
    }

    private static function unusable(): WP_Error
    {
        return new WP_Error(
            'darkify_ai_unusable',
            \__('The AI provider gave an answer Darkify could not use. Try again, or describe it differently.', 'darkify'),
            array('status' => 502)
        );
    }
}
