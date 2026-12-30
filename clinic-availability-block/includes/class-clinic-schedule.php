<?php
/**
 * Works out which appointment times are open.
 *
 * Plain PHP with no WordPress calls, so it can be tested on its own.
 */
final class Clinic_Schedule {

	private array $settings;
	private DateTimeZone $zone;
	/** @var array<string,int> Bookings per start time, keyed "Y-m-d H:i". */
	private array $booked;

	public function __construct( array $settings, DateTimeZone $zone, array $booked = array() ) {
		$this->settings = self::clean_settings( $settings );
		$this->zone     = $zone;
		$this->booked   = $booked;
	}

	/** Fill in defaults and force every value into a safe range. */
	public static function clean_settings( array $raw ): array {
		$time = static function ( $value, string $fallback ): string {
			return is_string( $value ) && preg_match( '/^([01]\d|2[0-3]):[0-5]\d$/', $value ) ? $value : $fallback;
		};
		$int  = static function ( $value, int $fallback, int $min, int $max ): int {
			return is_numeric( $value ) ? max( $min, min( $max, (int) $value ) ) : $fallback;
		};

		$weekdays = isset( $raw['openWeekdays'] ) && is_array( $raw['openWeekdays'] ) ? $raw['openWeekdays'] : array( 1, 2, 3, 4, 5 );
		$weekdays = array_values( array_unique( array_filter(
			array_map( 'intval', array_filter( $weekdays, 'is_numeric' ) ),
			static fn( int $day ): bool => $day >= 1 && $day <= 7
		) ) );

		$closed = $raw['closedDates'] ?? '';
		preg_match_all( '/\b\d{4}-\d{2}-\d{2}\b/', is_array( $closed ) ? implode( ' ', array_filter( $closed, 'is_string' ) ) : (string) $closed, $dates );

		return array(
			'heading'      => isset( $raw['heading'] ) && is_string( $raw['heading'] ) ? $raw['heading'] : 'Available appointments',
			'bookingUrl'   => isset( $raw['bookingUrl'] ) && is_string( $raw['bookingUrl'] ) ? $raw['bookingUrl'] : '',
			'opens'        => $time( $raw['opens'] ?? null, '09:00' ),
			'closes'       => $time( $raw['closes'] ?? null, '17:00' ),
			'breakStart'   => $time( $raw['breakStart'] ?? null, '' ),
			'breakEnd'     => $time( $raw['breakEnd'] ?? null, '' ),
			'slotMinutes'  => $int( $raw['slotMinutes'] ?? null, 30, 10, 240 ),
			'capacity'     => $int( $raw['capacity'] ?? null, 1, 1, 50 ),
			'noticeHours'  => $int( $raw['noticeHours'] ?? null, 2, 0, 168 ),
			'daysAhead'    => $int( $raw['daysAhead'] ?? null, 7, 1, 31 ),
			'openWeekdays' => $weekdays,
			'closedDates'  => implode( ', ', array_slice( array_unique( $dates[0] ), 0, 100 ) ),
		);
	}

	/**
	 * Build the days ahead, starting today.
	 *
	 * @return array<int,array{date:string,closed:bool,slots:array<int,array{start:DateTimeImmutable,left:int}>}>
	 */
	public function days( DateTimeImmutable $now ): array {
		$now      = $now->setTimezone( $this->zone );
		$earliest = $now->modify( '+' . $this->settings['noticeHours'] . ' hours' );
		$closed   = array_filter( explode( ', ', $this->settings['closedDates'] ) );
		$days     = array();

		for ( $i = 0; $i < $this->settings['daysAhead']; $i++ ) {
			$date      = $now->setTime( 0, 0 )->modify( "+{$i} days" );
			$key       = $date->format( 'Y-m-d' );
			$is_closed = ! in_array( (int) $date->format( 'N' ), $this->settings['openWeekdays'], true ) || in_array( $key, $closed, true );

			$days[] = array(
				'date'   => $key,
				'closed' => $is_closed,
				'slots'  => $is_closed ? array() : $this->slots( $key, $earliest ),
			);
		}
		return $days;
	}

	/** The first open time in a list of days, or null when everything is full. */
	public static function next_open( array $days ): ?DateTimeImmutable {
		foreach ( $days as $day ) {
			foreach ( $day['slots'] as $slot ) {
				if ( $slot['left'] > 0 ) {
					return $slot['start'];
				}
			}
		}
		return null;
	}

	private function slots( string $date, DateTimeImmutable $earliest ): array {
		$at     = fn( string $time ): DateTimeImmutable => new DateTimeImmutable( "$date $time", $this->zone );
		$length = '+' . $this->settings['slotMinutes'] . ' minutes';
		$closes = $at( $this->settings['closes'] );
		$break  = $this->settings['breakStart'] && $this->settings['breakEnd'] && $this->settings['breakStart'] < $this->settings['breakEnd']
			? array( $at( $this->settings['breakStart'] ), $at( $this->settings['breakEnd'] ) )
			: null;

		$slots = array();
		$start = $at( $this->settings['opens'] );

		while ( ( $end = $start->modify( $length ) ) <= $closes ) {
			// A visit that would run into the break moves to the end of it.
			if ( $break && $start < $break[1] && $end > $break[0] ) {
				$start = $break[1];
				continue;
			}
			if ( $start >= $earliest ) {
				$taken   = (int) ( $this->booked[ $start->format( 'Y-m-d H:i' ) ] ?? 0 );
				$slots[] = array( 'start' => $start, 'left' => max( 0, $this->settings['capacity'] - $taken ) );
			}
			$start = $end;
		}
		return $slots;
	}
}
