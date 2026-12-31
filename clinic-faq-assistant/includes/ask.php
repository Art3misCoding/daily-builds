<?php
/** The REST route patients' questions go to. Questions are never stored or logged. */
defined( 'ABSPATH' ) || exit;

add_action( 'rest_api_init', function () {
	register_rest_route( 'clinic-faq/v1', '/ask', array(
		'methods'             => 'POST',
		// Public and read-only. A nonce would expire on pages served from a full-page cache.
		'permission_callback' => '__return_true',
		'args'                => array(
			'question' => array( 'type' => 'string', 'required' => true, 'minLength' => 2, 'maxLength' => 300, 'validate_callback' => 'rest_validate_request_arg', 'sanitize_callback' => 'sanitize_text_field' ),
		),
		'callback'            => function ( WP_REST_Request $request ) {
			$response = rest_ensure_response( clinic_faq_reply( $request['question'] ) );
			$response->header( 'Cache-Control', 'no-store' );
			return $response;
		},
	) );
} );

function clinic_faq_reply( string $question ): array {
	$answers = array_column( clinic_faq_answers(), null, 'id' );
	$rules   = json_decode( file_get_contents( __DIR__ . '/../rules.json' ), true );
	$engine  = new Clinic_FAQ_Engine( apply_filters( 'clinic_faq_rules', $rules ), array_values( $answers ) );

	$choose = function ( $question, $ids ) use ( $answers ) {
		// The closest 40 answers keep the request small. Past the limit, word matching takes over.
		$near = array_map( fn( $id ) => $answers[ $id ], array_slice( $ids, 0, 40 ) );
		return clinic_faq_model_allowed() ? Clinic_FAQ_Model::choose( $question, $near ) : null;
	};
	$result = $engine->respond( $question, Clinic_FAQ_Model::is_on() ? $choose : null );

	if ( 'answer' === $result['kind'] ) {
		$found = $answers[ $result['id'] ];
		return array(
			'kind'     => 'answer',
			'heading'  => $found['question'],
			'text'     => $found['answer'],
			'link'     => esc_url_raw( $found['link'] ),
			/* translators: %s: date the answer was last reviewed. */
			'note'     => sprintf( __( 'Approved answer, reviewed %s', 'clinic-faq-assistant' ), wp_date( get_option( 'date_format' ), strtotime( $found['reviewed'] . ' 12:00 UTC' ), new DateTimeZone( 'UTC' ) ) ),
			'suggestions' => array(),
		);
	}
	$message = clinic_faq_messages()[ $result['kind'] ];
	return array( 'kind' => $result['kind'], 'suggestions' => array_map( fn( $id ) => $answers[ $id ]['question'], $result['suggestions'] ) ) + $message;
}

/** What patients read when there is no approved answer to show. */
function clinic_faq_messages(): array {
	return apply_filters( 'clinic_faq_messages', array(
		'crisis'    => array(
			'heading' => __( 'Please reach someone now', 'clinic-faq-assistant' ),
			'text'    => __( 'You deserve support right now. In the US, call or text 988 any time to talk with someone. If you are in danger, call 911.', 'clinic-faq-assistant' ),
		),
		'emergency' => array(
			'heading' => __( 'This may be an emergency', 'clinic-faq-assistant' ),
			'text'    => __( 'Call 911 or go to the nearest emergency room now. This assistant can\'t help with urgent symptoms.', 'clinic-faq-assistant' ),
		),
		'private'   => array(
			'heading' => __( 'Please leave out personal details', 'clinic-faq-assistant' ),
			'text'    => __( 'Your question seems to include a name, date of birth, contact detail or ID number. It was not saved or shared. Ask again without it, or contact the office.', 'clinic-faq-assistant' ),
		),
		'advice'    => array(
			'heading' => __( 'That is a question for your care team', 'clinic-faq-assistant' ),
			'text'    => __( 'This assistant answers questions about the clinic and can\'t give medical advice. Please contact the office so a clinician can help you.', 'clinic-faq-assistant' ),
		),
		'unknown'   => array(
			'heading' => __( 'I don\'t have an approved answer for that', 'clinic-faq-assistant' ),
			'text'    => __( 'Rather than guess, I suggest asking the front desk.', 'clinic-faq-assistant' ),
		),
	) );
}

/** Caps model requests to 10 a minute for each visitor and 200 an hour for the site. The visitor key is a salted hash that expires in a minute. */
function clinic_faq_model_allowed(): bool {
	$ip     = sanitize_text_field( wp_unslash( $_SERVER['REMOTE_ADDR'] ?? '' ) );
	$limits = apply_filters( 'clinic_faq_model_limits', array( 'visitor' => 10, 'site' => 200 ) );
	$keys   = array(
		'visitor' => array( 'clinic_faq_v_' . substr( wp_hash( $ip . gmdate( 'YmdHi' ) ), 0, 20 ), MINUTE_IN_SECONDS ),
		'site'    => array( 'clinic_faq_s_' . gmdate( 'YmdH' ), HOUR_IN_SECONDS ),
	);
	foreach ( $keys as $who => list( $key, $seconds ) ) {
		$used = (int) get_transient( $key );
		if ( $used >= $limits[ $who ] ) {
			return false;
		}
		set_transient( $key, $used + 1, $seconds );
	}
	return true;
}
