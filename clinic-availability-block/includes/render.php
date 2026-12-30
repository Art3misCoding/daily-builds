<?php
/** Turns a schedule into HTML. Used by the block and by the REST route. */

function clinic_availability_render_block( array $attributes ): string {
	$settings = Clinic_Schedule::clean_settings( $attributes );
	$id       = wp_unique_id( 'clinic-availability-' );

	return sprintf(
		'<section %1$s aria-labelledby="%2$s" data-endpoint="%3$s" data-settings="%4$s"><h2 class="clinic-availability__title" id="%2$s">%5$s</h2><div data-days>%6$s</div></section>',
		get_block_wrapper_attributes( array( 'class' => 'clinic-availability' ) ),
		esc_attr( $id ),
		esc_url( rest_url( 'clinic-availability/v1/days' ) ),
		esc_attr( wp_json_encode( $settings ) ),
		esc_html( $settings['heading'] ),
		clinic_availability_days_html( $settings )
	);
}

function clinic_availability_days_html( array $settings, ?DateTimeImmutable $now = null ): string {
	/**
	 * Bookings per start time, for example array( '2027-01-05 09:30' => 1 ).
	 * Return counts only. Names and reasons for a visit never belong in this block.
	 */
	$booked = (array) apply_filters( 'clinic_availability_booked', array(), $settings );
	$days   = ( new Clinic_Schedule( $settings, wp_timezone(), $booked ) )->days( $now ?? current_datetime() );
	$next   = Clinic_Schedule::next_open( $days );

	$html = '<p class="clinic-availability__next" role="status">';
	if ( $next ) {
		/* translators: 1: day, 2: time. */
		$html .= sprintf( esc_html__( 'Next opening: %1$s at %2$s', 'clinic-availability-block' ), esc_html( clinic_availability_date( $next, 'l, F j' ) ), esc_html( clinic_availability_date( $next, 'g:i A T' ) ) );
	} else {
		$html .= esc_html__( 'No openings in the days ahead. Please call the office.', 'clinic-availability-block' );
	}
	$html .= '</p><ol class="clinic-availability__days">';

	foreach ( $days as $day ) {
		$date  = new DateTimeImmutable( $day['date'], wp_timezone() );
		$html .= sprintf( '<li class="clinic-availability__day"><h3><span>%s</span> <time datetime="%s">%s</time></h3>', esc_html( clinic_availability_date( $date, 'l' ) ), esc_attr( $day['date'] ), esc_html( clinic_availability_date( $date, 'M j' ) ) );

		if ( $day['closed'] ) {
			$html .= '<p class="clinic-availability__note">' . esc_html__( 'Closed', 'clinic-availability-block' ) . '</p>';
		} elseif ( ! $day['slots'] ) {
			$html .= '<p class="clinic-availability__note">' . esc_html__( 'No more times today', 'clinic-availability-block' ) . '</p>';
		} else {
			$html .= '<ul class="clinic-availability__slots">';
			foreach ( $day['slots'] as $slot ) {
				$html .= '<li>' . clinic_availability_slot_html( $slot, $settings['bookingUrl'], $next == $slot['start'] ) . '</li>';
			}
			$html .= '</ul>';
		}
		$html .= '</li>';
	}
	return $html . '</ol>';
}

function clinic_availability_slot_html( array $slot, string $booking_url, bool $is_next ): string {
	$time = esc_html( clinic_availability_date( $slot['start'], 'g:i A' ) );
	$half = (int) $slot['start']->format( 'G' ) < 12 ? 'morning' : 'afternoon';

	if ( $slot['left'] < 1 ) {
		return sprintf( '<span class="clinic-availability__slot is-full" data-half="%s"><s>%s</s><span class="screen-reader-text"> %s</span></span>', $half, $time, esc_html__( 'full', 'clinic-availability-block' ) );
	}

	$class = 'clinic-availability__slot' . ( $is_next ? ' is-next' : '' );
	if ( '' === $booking_url ) {
		return sprintf( '<span class="%s" data-half="%s">%s</span>', $class, $half, $time );
	}
	return sprintf(
		'<a class="%s" data-half="%s" href="%s">%s<span class="screen-reader-text"> %s</span></a>',
		$class,
		$half,
		esc_url( add_query_arg( 'start', rawurlencode( $slot['start']->format( DATE_ATOM ) ), $booking_url ) ),
		$time,
		esc_html( clinic_availability_date( $slot['start'], 'l, F j' ) )
	);
}

function clinic_availability_date( DateTimeImmutable $date, string $format ): string {
	return (string) wp_date( $format, $date->getTimestamp(), $date->getTimezone() );
}
