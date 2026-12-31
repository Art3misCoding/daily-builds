<?php
defined( 'ABSPATH' ) || exit;

/** The assistant and, below it, every approved answer, so nothing is lost without JavaScript. */
function clinic_faq_render( $settings ): string {
	$settings = shortcode_atts( array( 'title' => __( 'Ask the clinic', 'clinic-faq-assistant' ), 'contact_url' => '' ), (array) $settings );
	$answers  = clinic_faq_answers();
	$id       = wp_unique_id( 'clinic-faq-' );
	wp_enqueue_style( 'clinic-faq-style' );
	wp_enqueue_script( 'clinic-faq-view' );

	ob_start();
	?>
	<section class="clinic-faq" aria-labelledby="<?php echo esc_attr( $id ); ?>-title" data-endpoint="<?php echo esc_url( rest_url( 'clinic-faq/v1/ask' ) ); ?>" data-contact="<?php echo esc_url( $settings['contact_url'] ); ?>">
		<h2 class="clinic-faq__title" id="<?php echo esc_attr( $id ); ?>-title"><?php echo esc_html( $settings['title'] ); ?></h2>
		<form class="clinic-faq__form" hidden>
			<label for="<?php echo esc_attr( $id ); ?>-question"><?php esc_html_e( 'Your question', 'clinic-faq-assistant' ); ?></label>
			<div class="clinic-faq__row">
				<input id="<?php echo esc_attr( $id ); ?>-question" name="question" type="text" minlength="2" maxlength="300" required autocomplete="off" aria-describedby="<?php echo esc_attr( $id ); ?>-hint">
				<button type="submit"><?php esc_html_e( 'Ask', 'clinic-faq-assistant' ); ?></button>
			</div>
			<p class="clinic-faq__hint" id="<?php echo esc_attr( $id ); ?>-hint"><?php esc_html_e( 'Please leave out names, birth dates and health details.', 'clinic-faq-assistant' ); ?></p>
		</form>
		<div class="clinic-faq__reply" role="status"></div>
		<?php if ( $answers ) : ?>
		<details class="clinic-faq__all">
			<summary><?php esc_html_e( 'See every question we can answer', 'clinic-faq-assistant' ); ?></summary>
			<dl>
				<?php foreach ( $answers as $answer ) : ?>
				<dt><?php echo esc_html( $answer['question'] ); ?></dt>
				<dd><?php echo nl2br( esc_html( $answer['answer'] ) ); ?></dd>
				<?php endforeach; ?>
			</dl>
		</details>
		<?php endif; ?>
	</section>
	<?php
	return ob_get_clean();
}
