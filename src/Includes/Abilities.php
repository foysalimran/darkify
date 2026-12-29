<?php

/**
 * Darkify's abilities, for the Abilities API in WordPress 6.9 and later.
 *
 * They let an AI agent the site owner has connected (through an MCP server, the
 * REST API or another plugin) read dark mode settings, generate palettes and
 * check contrast. None of them changes the website. Every ability
 * runs as the signed-in user and needs the capability the settings screen needs,
 * and can reach only the settings listed in AssistantSettings.
 *
 * @package    darkify
 * @subpackage darkify/src/Includes
 * @author     ThemeAtelier<themeatelierbd@gmail.com>
 */

namespace ThemeAtelier\Darkify\Includes;

use ThemeAtelier\Darkify\Admin\Rest\AssistantRest;
use WP_Error;

if (! defined('ABSPATH')) {
    die;
}

class Abilities
{
    const CATEGORY = 'darkify';

    /** @var AssistantRest */
    private $rest;

    public function __construct(AssistantRest $rest)
    {
        $this->rest = $rest;
        \add_action('wp_abilities_api_categories_init', array($this, 'register_category'));
        \add_action('wp_abilities_api_init', array($this, 'register'));
    }

    public function register_category(): void
    {
        \wp_register_ability_category(self::CATEGORY, array(
            'label'       => \__('Dark mode', 'darkify'),
            'description' => \__('Read the dark mode settings of this website and prepare palettes for it.', 'darkify'),
        ));
    }

    public function register(): void
    {
        /**
         * Filters whether Darkify offers its abilities to AI agents.
         *
         * @param bool $enabled Default true.
         */
        if (! \apply_filters('darkify_enable_abilities', true)) {
            return;
        }

        $token_properties = array();
        foreach (Palette::TOKENS as $token) {
            $token_properties[$token] = array('type' => 'string');
        }

        $this->add('darkify/get-settings', array(
            'label'            => \__('Get dark mode settings', 'darkify'),
            'description'      => \__('Returns the current dark mode settings: whether dark mode is on, device and schedule behavior, color preset, image dimming and admin dark mode. Also lists the color presets that can be selected.', 'darkify'),
            // `default` lets a client call it with no input at all.
            'input_schema'     => array('type' => 'object', 'properties' => array(), 'additionalProperties' => false, 'default' => array()),
            'output_schema'    => array(
                'type'       => 'object',
                'properties' => array(
                    'settings' => array('type' => 'object'),
                    'presets'  => array('type' => 'object'),
                ),
            ),
            'execute_callback' => array($this, 'get_settings'),
        ), array('readonly' => true, 'destructive' => false, 'idempotent' => true));

        $this->add('darkify/generate-palette', array(
            'label'            => \__('Generate a dark palette', 'darkify'),
            'description'      => \__('Builds a dark color palette from one brand color. All text and button pairs of the palette meet the WCAG AA contrast ratio. The palette is returned, not applied.', 'darkify'),
            'input_schema'     => array(
                'type'                 => 'object',
                'properties'           => array(
                    'brand_color' => array('type' => 'string', 'pattern' => '^#[0-9A-Fa-f]{6}$', 'description' => 'Hex color, #rrggbb.'),
                    'style'       => array(
                        'type'        => 'string',
                        'enum'        => Palette::STYLES,
                        'default'     => 'balanced',
                        'description' => 'balanced: near-black. soft: lighter surfaces and dimmer text. black: true black for OLED screens.',
                    ),
                ),
                'required'             => array('brand_color'),
                'additionalProperties' => false,
            ),
            'output_schema'    => array(
                'type'       => 'object',
                'properties' => array(
                    'palette' => array('type' => 'object'),
                ),
            ),
            'execute_callback' => array($this, 'generate_palette'),
        ), array('readonly' => true, 'destructive' => false, 'idempotent' => true));

        $this->add('darkify/check-contrast', array(
            'label'            => \__('Check dark palette contrast', 'darkify'),
            'description'      => \__('Measures the WCAG contrast ratio of every text and background pair in a dark palette and says which ones miss 4.5:1.', 'darkify'),
            'input_schema'     => array(
                'type'                 => 'object',
                'properties'           => array(
                    'colors' => array('type' => 'object', 'properties' => $token_properties, 'additionalProperties' => false),
                ),
                'required'             => array('colors'),
                'additionalProperties' => false,
            ),
            'output_schema'    => array(
                'type'       => 'object',
                'properties' => array(
                    'passes' => array('type' => 'boolean'),
                    'pairs'  => array('type' => 'array', 'items' => array('type' => 'object')),
                ),
            ),
            'execute_callback' => array($this, 'check_contrast'),
        ), array('readonly' => true, 'destructive' => false, 'idempotent' => true));
    }

    public function can_manage(): bool
    {
        return $this->rest->can_manage();
    }

    public function get_settings(): array
    {
        return array(
            'settings' => (object) AssistantSettings::read(),
            'presets'  => (object) AssistantSettings::presets(),
        );
    }

    /**
     * @param mixed $input
     * @return array|WP_Error
     */
    public function generate_palette($input)
    {
        $input   = (array) $input;
        $palette = AssistantRest::from_brand((string) ($input['brand_color'] ?? ''), (string) ($input['style'] ?? 'balanced'));
        if (! $palette) {
            return new WP_Error('darkify_bad_color', \__('Enter a hex color such as #2563eb.', 'darkify'), array('status' => 400));
        }
        return array('palette' => (object) $palette);
    }

    /**
     * @param mixed $input
     * @return array|WP_Error
     */
    public function check_contrast($input)
    {
        $input = (array) $input;
        $pairs = Palette::report((array) ($input['colors'] ?? array()));
        if (! $pairs) {
            return new WP_Error('darkify_no_pairs', \__('No text and background pair was found. Send hex colors for at least one text color and its background.', 'darkify'), array('status' => 400));
        }
        return array(
            'passes' => ! \in_array(false, \array_column($pairs, 'passes'), true),
            'pairs'  => $pairs,
        );
    }

    private function add(string $name, array $args, array $annotations): void
    {
        \wp_register_ability($name, $args + array(
            'category'            => self::CATEGORY,
            'permission_callback' => array($this, 'can_manage'),
            'meta'                => array(
                'annotations'  => $annotations,
                'public'       => true,
                'show_in_rest' => true,
                'mcp'          => array('public' => true),
            ),
        ));
    }
}
