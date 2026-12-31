<?php
/** Approved answers: a private post type with an answer, other ways to ask, a link and a review date. */
defined( 'ABSPATH' ) || exit;

add_action( 'init', function () {
	register_post_type( 'clinic_faq', array(
		'labels'       => array(
			'name'          => __( 'Approved Answers', 'clinic-faq-assistant' ),
			'singular_name' => __( 'Approved Answer', 'clinic-faq-assistant' ),
			'add_new_item'  => __( 'Add Approved Answer', 'clinic-faq-assistant' ),
			'edit_item'     => __( 'Edit Approved Answer', 'clinic-faq-assistant' ),
		),
		'public'       => false,
		'show_ui'      => true,
		'menu_icon'    => 'dashicons-format-chat',
		'supports'     => array( 'title', 'revisions' ),
		'map_meta_cap' => true,
		// Only editors and administrators can write or approve an answer.
		'capabilities' => array_fill_keys( array( 'edit_posts', 'edit_others_posts', 'publish_posts', 'create_posts', 'delete_posts', 'read_private_posts' ), 'edit_others_posts' ),
	) );
} );

add_filter( 'enter_title_here', fn( $text, $post ) => 'clinic_faq' === $post->post_type ? __( 'Question, as a patient would ask it', 'clinic-faq-assistant' ) : $text, 10, 2 );

add_action( 'add_meta_boxes_clinic_faq', function () {
	add_meta_box( 'clinic-faq-answer', __( 'Answer', 'clinic-faq-assistant' ), 'clinic_faq_answer_box', 'clinic_faq', 'normal', 'high' );
} );

function clinic_faq_answer_box( WP_Post $post ): void {
	$value = fn( $key ) => (string) get_post_meta( $post->ID, "_clinic_faq_$key", true );
	wp_nonce_field( 'clinic_faq_save', 'clinic_faq_nonce' );
	?>
	<p><label for="clinic-faq-answer-text"><strong><?php esc_html_e( 'Approved answer', 'clinic-faq-assistant' ); ?></strong></label><br>
	<textarea class="widefat" rows="4" id="clinic-faq-answer-text" name="clinic_faq[answer]" required aria-describedby="clinic-faq-answer-help"><?php echo esc_textarea( $value( 'answer' ) ); ?></textarea><br>
	<span class="description" id="clinic-faq-answer-help"><?php esc_html_e( 'Patients see this text word for word.', 'clinic-faq-assistant' ); ?></span></p>
	<p><label for="clinic-faq-phrases"><strong><?php esc_html_e( 'Other ways to ask it, one per line', 'clinic-faq-assistant' ); ?></strong></label><br>
	<textarea class="widefat" rows="4" id="clinic-faq-phrases" name="clinic_faq[phrases]"><?php echo esc_textarea( $value( 'phrases' ) ); ?></textarea></p>
	<p><label for="clinic-faq-link"><strong><?php esc_html_e( 'Page with more details', 'clinic-faq-assistant' ); ?></strong></label><br>
	<input class="widefat" type="url" id="clinic-faq-link" name="clinic_faq[link]" value="<?php echo esc_url( $value( 'link' ) ); ?>"></p>
	<p><label for="clinic-faq-reviewed"><strong><?php esc_html_e( 'Last reviewed', 'clinic-faq-assistant' ); ?></strong></label><br>
	<input type="date" id="clinic-faq-reviewed" name="clinic_faq[reviewed]" max="<?php echo esc_attr( current_time( 'Y-m-d' ) ); ?>" value="<?php echo esc_attr( $value( 'reviewed' ) ); ?>" aria-describedby="clinic-faq-reviewed-help"><br>
	<span class="description" id="clinic-faq-reviewed-help"><?php esc_html_e( 'An answer without a review in the past year is held back until someone checks it.', 'clinic-faq-assistant' ); ?></span></p>
	<?php
}

add_action( 'save_post_clinic_faq', function ( $post_id ) {
	$nonce = sanitize_text_field( wp_unslash( $_POST['clinic_faq_nonce'] ?? '' ) );
	if ( ! wp_verify_nonce( $nonce, 'clinic_faq_save' ) || ! current_user_can( 'edit_post', $post_id ) || wp_is_post_autosave( $post_id ) || ! is_array( $_POST['clinic_faq'] ?? null ) ) {
		return;
	}
	$sent  = array_map( fn( $value ) => is_string( $value ) ? $value : '', wp_unslash( $_POST['clinic_faq'] ) ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput -- Cleaned below.
	$clean = array(
		'answer'   => sanitize_textarea_field( $sent['answer'] ?? '' ),
		'phrases'  => sanitize_textarea_field( $sent['phrases'] ?? '' ),
		'link'     => esc_url_raw( $sent['link'] ?? '' ),
		'reviewed' => preg_match( '/^\d{4}-\d{2}-\d{2}$/', $sent['reviewed'] ?? '' ) ? $sent['reviewed'] : '',
	);
	foreach ( $clean as $key => $value ) {
		update_post_meta( $post_id, "_clinic_faq_$key", wp_slash( $value ) );
	}
} );

/** Published answers in the shape the engine reads. Add include_overdue for the admin list only. */
function clinic_faq_answers( bool $include_overdue = false ): array {
	$posts   = get_posts( array( 'post_type' => 'clinic_faq', 'post_status' => 'publish', 'numberposts' => 200, 'orderby' => 'menu_order title', 'order' => 'ASC' ) );
	$answers = array();
	foreach ( $posts as $post ) {
		$meta      = fn( $key ) => (string) get_post_meta( $post->ID, "_clinic_faq_$key", true );
		$answers[] = array(
			'id'       => (string) $post->ID,
			'question' => $post->post_title,
			'phrases'  => array_values( array_filter( array_map( 'trim', explode( "\n", $meta( 'phrases' ) ) ) ) ),
			'answer'   => $meta( 'answer' ),
			'link'     => $meta( 'link' ),
			'reviewed' => $meta( 'reviewed' ),
		);
	}
	$answers = array_values( array_filter( $answers, fn( $answer ) => '' !== $answer['answer'] ) );
	return $include_overdue ? $answers : Clinic_FAQ_Engine::in_review( $answers, current_time( 'Y-m-d' ), (int) apply_filters( 'clinic_faq_review_days', 365 ) );
}

add_filter( 'manage_clinic_faq_posts_columns', fn( $columns ) => array_slice( $columns, 0, 2, true ) + array( 'clinic_faq_status' => __( 'Status', 'clinic-faq-assistant' ) ) + $columns );

add_action( 'manage_clinic_faq_posts_custom_column', function ( $column, $post_id ) {
	static $live;
	if ( 'clinic_faq_status' !== $column ) {
		return;
	}
	$live   ??= array_column( clinic_faq_answers(), 'id' );
	$reviewed = get_post_meta( $post_id, '_clinic_faq_reviewed', true );
	/* translators: %s: date of the last review. */
	$detail = $reviewed ? sprintf( __( 'Reviewed %s', 'clinic-faq-assistant' ), $reviewed ) : __( 'Never reviewed', 'clinic-faq-assistant' );
	echo '<strong>' . ( in_array( (string) $post_id, $live, true ) ? esc_html__( 'In use', 'clinic-faq-assistant' ) : esc_html__( 'Held back', 'clinic-faq-assistant' ) ) . '</strong><br>' . esc_html( $detail );
}, 10, 2 );
