<?php
/**
 * Plugin Name:       Clinic FAQ Assistant
 * Description:       Answers patient questions using only the answers your clinic has approved, and says so when it doesn't have one.
 * Version:           1.0.0
 * Requires at least: 6.4
 * Requires PHP:      8.1
 * Author:            Brett Warnebold
 * Author URI:        https://brettwarnebold.com
 * License:           GPL-2.0-or-later
 * Text Domain:       clinic-faq-assistant
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/includes/class-clinic-faq-engine.php';
require_once __DIR__ . '/includes/class-clinic-faq-model.php';
require_once __DIR__ . '/includes/answers.php';
require_once __DIR__ . '/includes/ask.php';
require_once __DIR__ . '/includes/render.php';

add_action( 'init', function () {
	wp_register_style( 'clinic-faq-style', plugins_url( 'assets/style.css', __FILE__ ), array(), '1.0.0' );
	wp_register_script( 'clinic-faq-view', plugins_url( 'assets/view.js', __FILE__ ), array( 'wp-i18n' ), '1.0.0', array( 'strategy' => 'defer', 'in_footer' => true ) );
	wp_set_script_translations( 'clinic-faq-view', 'clinic-faq-assistant' );
	add_shortcode( 'clinic_faq_assistant', 'clinic_faq_render' );
} );
