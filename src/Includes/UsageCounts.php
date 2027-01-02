<?php

/**
 * Usage counts: how many page views are in light and in dark mode, and how
 * often visitors switch. Off until the site owner turns it on.
 *
 * Only daily totals are kept: one row per day with four numbers. There is no IP
 * address, no user, no cookie, and nothing is stored in the browser for it.
 * One in ten page views reports itself and counts for ten, so a busy site
 * behind a page cache stays as fast as before; the numbers are estimates.
 *
 * @package    darkify
 * @subpackage darkify/src/Includes
 */

namespace ThemeAtelier\Darkify\Includes;

use ThemeAtelier\Darkify\Admin\Rest\AbstractRestController;

if (! defined('ABSPATH')) {
    die;
}

class UsageCounts
{
    const TABLE  = 'darkify_usage';
    /** Option: set once the table exists. */
    const READY  = 'darkify_usage_table';
    const EVENTS = array('light', 'dark', 'to_light', 'to_dark');
    const MONTHS = 13;

    public function __construct()
    {
        \add_action('rest_api_init', array($this, 'register_routes'));
        \add_action('wp_dashboard_setup', array($this, 'add_dashboard_widget'));
        \add_action('admin_init', array($this, 'add_privacy_text'));
    }

    public static function enabled(): bool
    {
        $options = \get_option('darkify');
        return \is_array($options) && ! empty($options['usage_counts']);
    }

    /** One in this many page views is counted, and stands for all of them. */
    private static function rate(): int
    {
        return \max(1, (int) \apply_filters('darkify_usage_sample_rate', 10));
    }

    /**
     * What the browser needs to report a page view, or null when this one must
     * not count. People who can edit posts would count their own work.
     *
     * @return array{u:string,r:int}|null
     */
    public static function browser_config()
    {
        if (! self::enabled() || \is_admin() || \is_preview() || \is_customize_preview() || \current_user_can('edit_posts')) {
            return null;
        }
        return array('u' => \rest_url(AbstractRestController::NS . '/usage'), 'r' => self::rate());
    }

    public function register_routes(): void
    {
        \register_rest_route(AbstractRestController::NS, '/usage', array(
            array(
                // Open to everyone, like the page it counts. A nonce would be
                // out of date on a cached page, and there is nothing to protect:
                // the request can only add to one of four totals.
                'methods'             => 'POST',
                'callback'            => array($this, 'count'),
                'permission_callback' => '__return_true',
                'args'                => array(
                    'event' => array('type' => 'string', 'enum' => self::EVENTS, 'required' => true),
                ),
            ),
            array(
                'methods'             => 'GET',
                'callback'            => array($this, 'get_report'),
                'permission_callback' => static function () {
                    return \current_user_can('manage_options');
                },
                'args'                => array(
                    'days' => array('type' => 'integer', 'enum' => array(30, 90, 365), 'default' => 30),
                ),
            ),
        ));
    }

    public function count(\WP_REST_Request $request)
    {
        $origin = \wp_parse_url((string) \get_http_origin(), PHP_URL_HOST);
        $host   = isset($_SERVER['HTTP_HOST']) ? \sanitize_text_field(\wp_unslash($_SERVER['HTTP_HOST'])) : '';
        if (! self::enabled() || ($origin && \strtok($host, ':') !== $origin)) {
            return new \WP_REST_Response(null, 403);
        }
        self::add((string) $request->get_param('event'));
        return new \WP_REST_Response(null, 204);
    }

    public function get_report(\WP_REST_Request $request)
    {
        return \rest_ensure_response(self::report((int) $request->get_param('days')));
    }

    private static function table(): string
    {
        global $wpdb;
        return $wpdb->prefix . self::TABLE;
    }

    /** Create the table the first time it is needed. */
    private static function ready(): void
    {
        if (\get_option(self::READY)) {
            return;
        }
        global $wpdb;
        require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        \dbDelta(
            'CREATE TABLE ' . self::table() . ' (
  day date NOT NULL,
  light int(10) unsigned NOT NULL DEFAULT 0,
  dark int(10) unsigned NOT NULL DEFAULT 0,
  to_light int(10) unsigned NOT NULL DEFAULT 0,
  to_dark int(10) unsigned NOT NULL DEFAULT 0,
  PRIMARY KEY  (day)
) ' . $wpdb->get_charset_collate() . ';'
        );
        \update_option(self::READY, '1');
    }

    /** Add one report to today's row, in one query so that none is lost. */
    public static function add(string $event): void
    {
        if (! \in_array($event, self::EVENTS, true)) {
            return;
        }
        global $wpdb;
        self::ready();
        $table  = self::table();
        $amount = \in_array($event, array('light', 'dark'), true) ? self::rate() : 1;

        // phpcs:disable WordPress.DB.DirectDatabaseQuery, WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- Own table; $event is one of EVENTS.
        $rows = $wpdb->query($wpdb->prepare(
            "INSERT INTO {$table} (day, {$event}) VALUES (%s, %d) ON DUPLICATE KEY UPDATE {$event} = {$event} + %d",
            \current_time('Y-m-d'),
            $amount,
            $amount
        ));
        if (1 === $rows) {
            // First report of the day (an update counts as 2): drop old days.
            $wpdb->query($wpdb->prepare("DELETE FROM {$table} WHERE day < %s", \gmdate('Y-m-d', \strtotime(\current_time('Y-m-d') . ' -' . self::MONTHS . ' months'))));
        }
        // phpcs:enable
    }

    /**
     * Daily rows from one day to another (both included), keyed by day.
     *
     * @return array<string,array<string,int>>
     */
    private static function rows(string $from, string $to): array
    {
        global $wpdb;
        self::ready();
        $table = self::table();
        // phpcs:ignore WordPress.DB.DirectDatabaseQuery, WordPress.DB.PreparedSQL.InterpolatedNotPrepared -- Own table.
        $found = $wpdb->get_results($wpdb->prepare("SELECT day, light, dark, to_light, to_dark FROM {$table} WHERE day BETWEEN %s AND %s", $from, $to), ARRAY_A);
        $out   = array();
        foreach ((array) $found as $row) {
            $day       = $row['day'];
            unset($row['day']);
            $out[$day] = \array_map('intval', $row);
        }
        return $out;
    }

    /** @return array<string,int> The four numbers added up over a range of days. */
    public static function totals(string $from, string $to): array
    {
        $sum = \array_fill_keys(self::EVENTS, 0);
        foreach (self::rows($from, $to) as $row) {
            foreach ($row as $event => $number) {
                $sum[$event] += $number;
            }
        }
        return $sum;
    }

    /** Share of page views in dark mode in whole percent, or null without any. */
    public static function dark_share(array $totals)
    {
        $views = $totals['light'] + $totals['dark'];
        return $views ? (int) \round($totals['dark'] * 100 / $views) : null;
    }

    /**
     * Totals and the columns of the chart: days for 30 days, weeks for 90 days,
     * months for a year. Days without visitors are there with zeros.
     */
    public static function report(int $days): array
    {
        $today  = \strtotime(\current_time('Y-m-d') . ' 00:00:00 UTC');
        $weeks  = 90 === $days;
        $span   = $weeks ? 91 : $days;
        $from   = $today - ($span - 1) * DAY_IN_SECONDS;
        if ($days > 90) {
            $from = \strtotime(\gmdate('Y-m-01', $today) . ' -11 months UTC');
        }
        $rows    = self::rows(\gmdate('Y-m-d', $from), \gmdate('Y-m-d', $today));
        $columns = array();
        $sum     = \array_fill_keys(self::EVENTS, 0);
        for ($time = $from, $i = 0; $time <= $today; $time += DAY_IN_SECONDS, $i++) {
            $key = $days > 90 ? \gmdate('Y-m', $time) : ($weeks ? (string) \intdiv($i, 7) : \gmdate('Y-m-d', $time));
            if (! isset($columns[$key])) {
                $columns[$key] = array(
                    'label' => \wp_date($days > 90 ? 'M Y' : 'j M', $time, new \DateTimeZone('UTC')),
                ) + \array_fill_keys(self::EVENTS, 0);
            }
            foreach ($rows[\gmdate('Y-m-d', $time)] ?? array() as $event => $number) {
                $columns[$key][$event] += $number;
                $sum[$event]           += $number;
            }
        }
        return array('columns' => \array_values($columns), 'totals' => $sum, 'share' => self::dark_share($sum), 'rate' => self::rate());
    }

    public function add_dashboard_widget(): void
    {
        if (self::enabled() && \current_user_can('manage_options')) {
            \wp_add_dashboard_widget('darkify_usage', \__('Dark mode use', 'darkify'), array($this, 'render_dashboard_widget'));
        }
    }

    public function render_dashboard_widget(): void
    {
        $report = self::report(30);
        $totals = $report['totals'];
        if (null === $report['share']) {
            echo '<p>' . \esc_html__('No page views counted yet. Check back in a day or two.', 'darkify') . '</p>';
        } else {
            $share = (int) $report['share'];
            /* translators: %s: percentage of page views. */
            echo '<p style="font-size:24px;font-weight:600;line-height:1.2;margin:0">' . \esc_html(\sprintf(\__('%s%% in dark mode', 'darkify'), \number_format_i18n($share))) . '</p>';
            /* translators: %s: number of page views. */
            echo '<p style="margin:4px 0 10px">' . \esc_html(\sprintf(\__('of about %s page views in the last 30 days', 'darkify'), \number_format_i18n($totals['light'] + $totals['dark']))) . '</p>';
            echo '<div aria-hidden="true" style="display:flex;gap:2px;height:10px;margin-bottom:10px">'
                . ($share > 0 ? '<span style="flex:' . \esc_attr((string) $share) . ';background:#4a3aa7;border-radius:2px"></span>' : '')
                . ($share < 100 ? '<span style="flex:' . \esc_attr((string) (100 - $share)) . ';background:#eda100;border-radius:2px"></span>' : '')
                . '</div>';
            /* translators: 1: number of switches to dark mode, 2: number of switches to light mode. */
            echo '<p>' . \esc_html(\sprintf(\__('Switched to dark: %1$s. Switched to light: %2$s.', 'darkify'), \number_format_i18n($totals['to_dark']), \number_format_i18n($totals['to_light']))) . '</p>';
        }
        echo '<p><a href="' . \esc_url(\admin_url('admin.php?page=darkify')) . '">' . \esc_html__('Darkify settings', 'darkify') . '</a></p>';
    }

    /** Suggested text for the site's privacy policy (Settings > Privacy). */
    public function add_privacy_text(): void
    {
        if (self::enabled() && \function_exists('wp_add_privacy_policy_content')) {
            \wp_add_privacy_policy_content(
                'Darkify',
                '<p>' . \esc_html__('We count how many pages are viewed in light and in dark mode, and how often visitors switch between them. We only keep totals per day. We do not store IP addresses, accounts or anything else that identifies a visitor, and no cookie is set for these counts.', 'darkify') . '</p>'
            );
        }
    }
}
