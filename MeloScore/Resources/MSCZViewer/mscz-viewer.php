<?php
/**
 * Plugin Name: MSCZ Viewer
 * Description: WordPress 樂譜檢視及播放外掛，支援 MSCZ 上載、樂器播放、鋼琴和弦、播放游標及移調。
 * Version: 1.1.0
 * Requires at least: 6.0
 * Requires PHP: 7.4
 * License: GPL-3.0-or-later
 * Text Domain: mscz-viewer
 */

if (!defined('ABSPATH')) {
    exit;
}

final class MSCZ_Viewer_WordPress_Plugin {
    const VERSION = '1.1.0';
    const SCRIPT_HANDLE = 'mscz-viewer-wp-module';
    const BLOCK_NAME = 'mscz-viewer/player';
    private static $instance_count = 0;

    public static function init() {
        add_action('init', array(__CLASS__, 'register_block'));
        add_action('wp_enqueue_scripts', array(__CLASS__, 'enqueue_assets_when_content_has_player'));
        add_filter('upload_mimes', array(__CLASS__, 'allow_mscz_upload'));
        add_shortcode('mscz_viewer', array(__CLASS__, 'render_shortcode'));
        // Optional integration: getSync can transfer and remap MSCZ media attachments.
        add_filter('gtsync_build_payload', array(__CLASS__, 'prepare_getsync_payload'), 20, 2);
        add_filter('gtsync_dry_run_report', array(__CLASS__, 'append_getsync_diagnostics'), 20, 3);
    }

    private static function plugin_url($path = '') {
        return plugin_dir_url(__FILE__) . ltrim($path, '/');
    }

    public static function allow_mscz_upload($mimes) {
        $mimes['mscz'] = 'application/zip';
        return $mimes;
    }

    public static function register_block() {
        self::register_frontend_assets();

        wp_register_script(
            'mscz-viewer-block-editor',
            self::plugin_url('assets/js/mscz-viewer-block.js'),
            array('wp-blocks', 'wp-element', 'wp-i18n', 'wp-block-editor', 'wp-components'),
            self::VERSION,
            true
        );
        wp_register_style(
            'mscz-viewer-block-editor',
            self::plugin_url('assets/css/mscz-viewer-block-editor.css'),
            array(),
            self::VERSION
        );

        register_block_type(
            self::BLOCK_NAME,
            array(
                'api_version' => 2,
                'title' => 'MSCZ Viewer',
                'description' => '上載一份 MuseScore .mscz 樂譜，並在頁面顯示及播放。',
                'category' => 'media',
                'icon' => 'format-audio',
                'keywords' => array('樂譜', 'MuseScore', 'MSCZ', '音樂', 'piano'),
                'attributes' => array(
                    'attachmentId' => array('type' => 'number'),
                    'scoreUrl' => array('type' => 'string'),
                    'scoreMedia' => array('type' => 'object'),
                    'fileName' => array('type' => 'string'),
                    'volume' => array('type' => 'number', 'default' => -4),
                ),
                'supports' => array(
                    'html' => false,
                    'align' => array('wide', 'full'),
                    'spacing' => array('margin' => true),
                ),
                'editor_script' => 'mscz-viewer-block-editor',
                'editor_style' => 'mscz-viewer-block-editor',
                // WordPress enqueues the viewer module whenever this block is rendered.
                // Keep the explicit front-end enqueue below as a compatibility fallback.
                'view_script' => self::SCRIPT_HANDLE,
                'render_callback' => array(__CLASS__, 'render_block'),
            )
        );
    }

    public static function enqueue_assets_when_content_has_player() {
        if (is_admin()) {
            return;
        }
        global $post;
        if (!($post instanceof WP_Post)) {
            return;
        }
        $has_player_block = function_exists('has_block') && has_block(self::BLOCK_NAME, $post);
        $has_player_shortcode = function_exists('has_shortcode')
            && has_shortcode($post->post_content, 'mscz_viewer');
        if ($has_player_block || $has_player_shortcode) {
            self::enqueue_frontend_assets();
        }
    }

    private static function register_frontend_assets() {
        if (!wp_style_is('mscz-viewer-notation', 'registered')) {
            $notation_css_path = plugin_dir_path(__FILE__) . 'mscz-viewer-notation.css';
            $notation_css_version = is_file($notation_css_path)
                ? (string) filemtime($notation_css_path)
                : self::VERSION;
            wp_register_style(
                'mscz-viewer-notation',
                self::plugin_url('mscz-viewer-notation.css'),
                array(),
                $notation_css_version
            );
        }
        if (!wp_style_is('mscz-viewer-wordpress', 'registered')) {
            wp_register_style(
                'mscz-viewer-wordpress',
                self::plugin_url('assets/mscz-viewer-wordpress.css'),
                array('mscz-viewer-notation'),
                self::VERSION
            );
        }
        if (!wp_script_is(self::SCRIPT_HANDLE, 'registered')) {
            $module_js_path = plugin_dir_path(__FILE__) . 'assets/js/mscz-viewer-wordpress.js';
            $module_js_version = is_file($module_js_path)
                ? (string) filemtime($module_js_path)
                : self::VERSION;
            wp_register_script(
                self::SCRIPT_HANDLE,
                self::plugin_url('assets/js/mscz-viewer-wordpress.js'),
                array(),
                $module_js_version,
                true
            );
        }
        add_filter('script_loader_tag', array(__CLASS__, 'set_module_script_type'), 10, 3);
    }

    private static function enqueue_frontend_assets() {
        self::register_frontend_assets();
        wp_enqueue_style('mscz-viewer-notation');
        wp_enqueue_style('mscz-viewer-wordpress');
        wp_enqueue_script(self::SCRIPT_HANDLE);
    }

    public static function set_module_script_type($tag, $handle, $src) {
        if ($handle !== self::SCRIPT_HANDLE) {
            return $tag;
        }
        if (strpos($tag, 'type="module"') !== false || strpos($tag, "type='module'") !== false) {
            return $tag;
        }
        return preg_replace('/<script\\b/', '<script type="module"', $tag, 1);
    }

    private static function render_player($score_url, $volume = -4.0) {
        if (!$score_url) {
            return '';
        }
        self::enqueue_frontend_assets();
        self::$instance_count++;

        $volume = is_numeric($volume) ? (float) $volume : -4.0;
        $volume = max(-36.0, min(6.0, $volume));
        $instance_id = 'mscz-viewer-' . self::$instance_count;
        $fonts_url = self::plugin_url('fonts/');

        ob_start();
        ?>
        <h2 class="wp-block-heading">歌譜</h2>
        <div class="mscz-viewer-wp-instance" id="<?php echo esc_attr($instance_id); ?>" data-mscz-viewer-root>
            <div
                class="mscz-viewer-wp-viewer"
                data-mscz-viewer-viewer
                data-score-url="<?php echo esc_url($score_url); ?>"
                data-fonts-url="<?php echo esc_url($fonts_url); ?>"
                data-playback-volume-db="<?php echo esc_attr((string) $volume); ?>"
            ></div>
        </div>
        <?php
        return ob_get_clean();
    }

    private static function attachment_score_url($attachment_id) {
        $attachment_id = absint($attachment_id);
        if (!$attachment_id) {
            return '';
        }

        $attachment = get_post($attachment_id);
        if (!$attachment || $attachment->post_type !== 'attachment') {
            return '';
        }

        $file = get_attached_file($attachment_id);
        if (!$file || strtolower(pathinfo($file, PATHINFO_EXTENSION)) !== 'mscz') {
            return '';
        }

        $url = wp_get_attachment_url($attachment_id);
        return $url ? esc_url_raw($url, array('http', 'https')) : '';
    }

    public static function render_block($attributes = array(), $content = '') {
        $attributes = is_array($attributes) ? $attributes : array();

        // Prefer the portable media reference. getSync 1.0.2 remaps this
        // { id, url } object to the attachment ID on the receiving site.
        if (isset($attributes['scoreMedia']) && is_array($attributes['scoreMedia'])) {
            $portable_id = isset($attributes['scoreMedia']['id']) ? absint($attributes['scoreMedia']['id']) : 0;
            $score_url = self::attachment_score_url($portable_id);
        } else {
            // Backward compatibility for blocks saved before portable media refs.
            $score_url = self::attachment_score_url(isset($attributes['attachmentId']) ? $attributes['attachmentId'] : 0);
        }

        if (!$score_url) {
            return '';
        }
        $volume = isset($attributes['volume']) ? $attributes['volume'] : -4;
        return self::render_player($score_url, $volume);
    }

    /**
     * Add MSCZ attachments to getSync's media payload.
     *
     * getSync builds its normal media list before this filter runs, so older
     * MSCZ Viewer blocks (which only store attachmentId) must be exported here.
     * A small diagnostic marker is also carried to the receiver and exposed
     * in getSync's Preview report so a missing media item is explainable.
     *
     * @param array  $payload getSync payload.
     * @param object $post    Source post.
     * @return array
     */
    public static function prepare_getsync_payload($payload, $post = null) {
        if (!is_array($payload)) {
            return $payload;
        }

        $diagnostics = array(
            'plugin_version' => self::VERSION,
            'getsync_version' => defined('GTSYNC_VERSION') ? GTSYNC_VERSION : 'unknown',
            'blocks_found' => 0,
            'attachments_checked' => 0,
            'media_queued' => 0,
            'media_already_present' => 0,
            'issues' => array(),
        );

        $content = isset($payload['post']['content']) ? (string) $payload['post']['content'] : '';
        if ('' === $content || false === strpos($content, 'wp:' . self::BLOCK_NAME)) {
            return $payload;
        }
        if (!function_exists('parse_blocks') || !function_exists('serialize_blocks')) {
            $diagnostics['issues'][] = 'The source post content could not be parsed as Gutenberg blocks.';
            $payload['_mscz_viewer_sync'] = $diagnostics;
            return $payload;
        }

        $blocks = parse_blocks($content);
        if (!is_array($blocks) || empty($blocks)) {
            $diagnostics['issues'][] = 'No Gutenberg blocks were found in the source post content.';
            $payload['_mscz_viewer_sync'] = $diagnostics;
            return $payload;
        }

        $shipped_ids = array();
        if (!empty($payload['media']) && is_array($payload['media'])) {
            foreach ($payload['media'] as $media_item) {
                if (isset($media_item['source_id'])) {
                    $shipped_ids[absint($media_item['source_id'])] = true;
                }
            }
        }

        $changed = false;
        $blocks = self::prepare_getsync_block_tree(
            $blocks,
            $payload,
            $shipped_ids,
            $changed,
            $diagnostics
        );

        if ($changed) {
            $payload['post']['content'] = serialize_blocks($blocks);
        }

        // Unknown top-level payload keys are ignored by getSync's receiver.
        // This marker is only used by the receiver's dry-run report filter.
        $payload['_mscz_viewer_sync'] = $diagnostics;

        return $payload;
    }

    /**
     * Add a clear diagnostic line to getSync's Preview report on Production.
     *
     * @param array $report  getSync dry-run report.
     * @param array $payload Incoming payload.
     * @param int   $existing Existing target post ID, or 0.
     * @return array
     */
    public static function append_getsync_diagnostics($report, $payload, $existing = 0) {
        if (!is_array($report)) {
            $report = array();
        }
        if (!isset($report['lines']) || !is_array($report['lines'])) {
            $report['lines'] = array();
        }

        $post_content = isset($payload['post']['content']) ? (string) $payload['post']['content'] : '';
        if (false === strpos($post_content, 'wp:' . self::BLOCK_NAME)) {
            return $report;
        }
        if (empty($payload['_mscz_viewer_sync']) || !is_array($payload['_mscz_viewer_sync'])) {
            $report['lines'][] = 'MSCZ Viewer: no sync diagnostic arrived from the NAS site. Confirm MSCZ Viewer 1.0.4 or later is active on the NAS and that the getSync payload hook is running.';
            return $report;
        }

        $diag = $payload['_mscz_viewer_sync'];
        $report['lines'][] = sprintf(
            'MSCZ Viewer: %d score block(s) found; %d attachment(s) checked; %d MSCZ file(s) queued; %d already included.',
            isset($diag['blocks_found']) ? absint($diag['blocks_found']) : 0,
            isset($diag['attachments_checked']) ? absint($diag['attachments_checked']) : 0,
            isset($diag['media_queued']) ? absint($diag['media_queued']) : 0,
            isset($diag['media_already_present']) ? absint($diag['media_already_present']) : 0
        );

        if (!empty($diag['issues']) && is_array($diag['issues'])) {
            foreach (array_slice($diag['issues'], 0, 5) as $issue) {
                $report['lines'][] = 'MSCZ Viewer: ' . sanitize_text_field((string) $issue);
            }
        }

        return $report;
    }

    /**
     * Walk block trees and export each referenced MSCZ attachment only once.
     *
     * @param array $blocks Parsed block tree.
     * @param array $payload Payload, modified by reference.
     * @param array $shipped_ids Attachment IDs already in the payload, by reference.
     * @param bool  $changed Whether serialized content changed, by reference.
     * @param array $diagnostics Diagnostic counters and issues, by reference.
     * @return array
     */
    private static function prepare_getsync_block_tree($blocks, &$payload, &$shipped_ids, &$changed, &$diagnostics) {
        foreach ($blocks as $index => $block) {
            if (!is_array($block)) {
                continue;
            }

            if (isset($block['blockName']) && self::BLOCK_NAME === $block['blockName']) {
                $diagnostics['blocks_found']++;
                $attrs = isset($block['attrs']) && is_array($block['attrs']) ? $block['attrs'] : array();
                $attachment_id = 0;

                if (isset($attrs['scoreMedia']['id'])) {
                    $attachment_id = absint($attrs['scoreMedia']['id']);
                }
                if (!$attachment_id && isset($attrs['attachmentId'])) {
                    $attachment_id = absint($attrs['attachmentId']);
                }

                $portable = false;
                $score_url = '';

                if (!$attachment_id) {
                    $diagnostics['issues'][] = 'A score block has no attachment ID.';
                } else {
                    $diagnostics['attachments_checked']++;
                    $attachment = get_post($attachment_id);
                    $file = get_attached_file($attachment_id);

                    if (!$attachment || 'attachment' !== $attachment->post_type) {
                        $diagnostics['issues'][] = sprintf('Attachment ID %d is not a Media Library attachment.', $attachment_id);
                    } elseif (!$file || !file_exists($file) || !is_readable($file)) {
                        $diagnostics['issues'][] = sprintf('The MSCZ file for attachment ID %d is missing or unreadable on the NAS file system.', $attachment_id);
                    } elseif ('mscz' !== strtolower(pathinfo($file, PATHINFO_EXTENSION))) {
                        $diagnostics['issues'][] = sprintf('Attachment ID %d does not point to an .mscz file.', $attachment_id);
                    } else {
                        $score_url = self::attachment_score_url($attachment_id);
                        if (!$score_url) {
                            $diagnostics['issues'][] = sprintf('WordPress could not resolve a valid MSCZ URL for attachment ID %d.', $attachment_id);
                        } elseif (isset($shipped_ids[$attachment_id])) {
                            $portable = true;
                            $diagnostics['media_already_present']++;
                        } elseif (!class_exists('Gtsync_Media')) {
                            $diagnostics['issues'][] = 'getSync media exporter is not available while building the payload.';
                        } else {
                            $file_size = (int) filesize($file);
                            $max_size = method_exists('Gtsync_Media', 'max_file_bytes')
                                ? (int) Gtsync_Media::max_file_bytes()
                                : (32 * 1024 * 1024);

                            if ($file_size > $max_size) {
                                $diagnostics['issues'][] = sprintf(
                                    'File %s is %s, above getSync\'s current limit of %s.',
                                    wp_basename($file),
                                    size_format($file_size),
                                    size_format($max_size)
                                );
                            } else {
                                $export = Gtsync_Media::export($attachment_id);
                                if (is_array($export) && !empty($export['data'])) {
                                    $export['source_url'] = $score_url;
                                    if (!isset($payload['media']) || !is_array($payload['media'])) {
                                        $payload['media'] = array();
                                    }
                                    $payload['media'][] = $export;
                                    $shipped_ids[$attachment_id] = true;
                                    $diagnostics['media_queued']++;
                                    $portable = true;
                                } else {
                                    $diagnostics['issues'][] = sprintf(
                                        'getSync could not read %s. The file is small enough; check the NAS PHP process can read the upload file.',
                                        wp_basename($file)
                                    );
                                }
                            }
                        }
                    }
                }

                if ($portable && $score_url) {
                    // The receiver rewrites this URL and remaps this ID to its
                    // own attachment, so render_block never trusts the NAS ID.
                    $attrs['scoreMedia'] = array('id' => $attachment_id, 'url' => $score_url);
                    $attrs['scoreUrl'] = $score_url;
                } elseif ($attachment_id) {
                    // Never let a failed export leave a source-site ID that
                    // could accidentally resolve to an unrelated target file.
                    $attrs['attachmentId'] = 0;
                    $attrs['scoreMedia'] = array('id' => 0, 'url' => '');
                    $attrs['scoreUrl'] = '';
                }

                if ($attrs !== (isset($block['attrs']) && is_array($block['attrs']) ? $block['attrs'] : array())) {
                    $block['attrs'] = $attrs;
                    $changed = true;
                }
            }

            if (!empty($block['innerBlocks']) && is_array($block['innerBlocks'])) {
                $block['innerBlocks'] = self::prepare_getsync_block_tree(
                    $block['innerBlocks'],
                    $payload,
                    $shipped_ids,
                    $changed,
                    $diagnostics
                );
            }

            $blocks[$index] = $block;
        }

        return $blocks;
    }

    public static function render_shortcode($atts = array()) {
        $atts = shortcode_atts(
            array(
                'score' => '',
                'volume' => '-4',
            ),
            is_array($atts) ? $atts : array(),
            'mscz_viewer'
        );

        $score = trim((string) $atts['score']);
        if ($score === '') {
            return '';
        }

        if (ctype_digit($score)) {
            $score_url = self::attachment_score_url((int) $score);
        } elseif (preg_match('#^https?://#i', $score)) {
            $score_url = esc_url_raw($score, array('http', 'https'));
        } else {
            $score_url = esc_url_raw(home_url('/' . ltrim($score, '/')), array('http', 'https'));
        }

        return self::render_player($score_url, $atts['volume']);
    }
}

MSCZ_Viewer_WordPress_Plugin::init();
