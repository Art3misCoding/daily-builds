<?php
/**
 * Plugin Name:       Clinic Availability Block
 * Description:       Shows open appointment times for the days ahead, based on office hours, breaks, closures and existing bookings.
 * Version:           1.0.0
 * Requires at least: 6.4
 * Requires PHP:      8.0
 * Author:            Brett Warnebold
 * Author URI:        https://brettwarnebold.com
 * License:           GPL-2.0-or-later
 * Text Domain:       clinic-availability-block
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/includes/class-clinic-schedule.php';
require_once __DIR__ . '/includes/render.php';

add_action( 'init', function () {
	wp_register_script(
		'clinic-availability-editor',
		plugins_url( 'assets/editor.js', __FILE__ ),
		array( 'wp-blocks', 'wp-element', 'wp-block-editor', 'wp-components', 'wp-server-side-render', 'wp-i18n' ),
		'1.0.0',
		true
	);
	wp_register_script( 'clinic-availability-view', plugins_url( 'assets/view.js', __FILE__ ), array(), '1.0.0', array( 'strategy' => 'defer', 'in_footer' => true ) );
	wp_register_style( 'clinic-availability-style', plugins_url( 'assets/style.css', __FILE__ ), array(), '1.0.0' );

	register_block_type( __DIR__, array( 'render_callback' => 'clinic_availability_render_block' ) );
} );

/**
 * Fresh times for pages served from a full-page cache.
 *
 * The settings travel with the request, so they go through the same clean-up as block attributes.
 */
add_action( 'rest_api_init', function () {
	register_rest_route( 'clinic-availability/v1', '/days', array(
		'methods'             => 'GET',
		'permission_callback' => '__return_true',
		'args'                => array(
			'settings' => array( 'type' => 'string', 'required' => true ),
		),
		'callback'            => function ( WP_REST_Request $request ) {
			$settings = json_decode( $request['settings'], true );
			if ( ! is_array( $settings ) ) {
				return new WP_Error( 'clinic_bad_settings', __( 'Settings must be a JSON object.', 'clinic-availability-block' ), array( 'status' => 400 ) );
			}
			$response = rest_ensure_response( array( 'html' => clinic_availability_days_html( Clinic_Schedule::clean_settings( $settings ) ) ) );
			$response->header( 'Cache-Control', 'no-store' );
			return $response;
		},
	) );
} );
