<?php
/** Run with: php tests/run.php */
require __DIR__ . '/../includes/class-clinic-schedule.php';

$zone   = new DateTimeZone( 'America/New_York' );
$failed = 0;
$test   = function ( string $name, $expected, $actual ) use ( &$failed ) {
	$ok      = $expected === $actual;
	$failed += $ok ? 0 : 1;
	echo ( $ok ? 'PASS ' : 'FAIL ' ) . $name . PHP_EOL;
	if ( ! $ok ) {
		echo '  expected ' . json_encode( $expected ) . PHP_EOL . '  got      ' . json_encode( $actual ) . PHP_EOL;
	}
};
$at    = fn( string $time ) => new DateTimeImmutable( $time, $zone );
$days  = fn( array $settings, string $now, array $booked = array() ) => ( new Clinic_Schedule( $settings, $zone, $booked ) )->days( $at( $now ) );
$times = fn( array $day ) => array_map( fn( $slot ) => $slot['start']->format( 'H:i' ), $day['slots'] );

$base = array( 'opens' => '09:00', 'closes' => '15:00', 'breakStart' => '12:00', 'breakEnd' => '13:00', 'slotMinutes' => 60, 'noticeHours' => 0, 'daysAhead' => 7 );

$week = $days( $base, '2027-01-04 08:00' ); // A Monday.
$test( 'skips the break', array( '09:00', '10:00', '11:00', '13:00', '14:00' ), $times( $week[0] ) );
$test( 'closes on weekends', array( false, false, false, false, false, true, true ), array_column( $week, 'closed' ) );

$test( 'moves a visit that would run into the break', array( '09:00', '10:30', '13:00' ), $times( $days( array( 'slotMinutes' => 90 ) + $base, '2027-01-04 08:00' )[0] ) );
$test( 'never runs past closing', array( '09:00', '13:00' ), $times( $days( array( 'slotMinutes' => 120 ) + $base, '2027-01-04 08:00' )[0] ) );
$test( 'hides times inside the notice period', array( '13:00', '14:00' ), $times( $days( array( 'noticeHours' => 2 ) + $base, '2027-01-04 09:30' )[0] ) );
$test( 'honors closed dates', true, $days( array( 'closedDates' => 'Holiday: 2027-01-05' ) + $base, '2027-01-04 08:00' )[1]['closed'] );

$booked = array( '2027-01-04 09:00' => 2, '2027-01-04 10:00' => 1 );
$busy   = $days( array( 'capacity' => 2 ) + $base, '2027-01-04 08:00', $booked );
$test( 'counts bookings against capacity', array( 0, 1, 2, 2, 2 ), array_column( $busy[0]['slots'], 'left' ) );
$test( 'finds the next opening', '2027-01-04 10:00', Clinic_Schedule::next_open( $busy )->format( 'Y-m-d H:i' ) );
$test( 'returns null when nothing is open', null, Clinic_Schedule::next_open( $days( array( 'openWeekdays' => array() ) + $base, '2027-01-04 08:00' ) ) );

// Clocks go forward on March 14, 2027.
$spring = $days( array( 'openWeekdays' => array( 1, 2, 3, 4, 5, 6, 7 ), 'daysAhead' => 2 ) + $base, '2027-03-13 08:00' );
$test( 'keeps 9 AM at 9 AM across a clock change', array( '2027-03-13T09:00:00-05:00', '2027-03-14T09:00:00-04:00' ), array( $spring[0]['slots'][0]['start']->format( DATE_ATOM ), $spring[1]['slots'][0]['start']->format( DATE_ATOM ) ) );

$dirty = Clinic_Schedule::clean_settings( array( 'opens' => '99:99', 'slotMinutes' => 0, 'daysAhead' => 9999, 'openWeekdays' => array( 1, 1, 8, 'x' ), 'closedDates' => '<b>2027-01-01</b>' ) );
$test( 'cleans bad settings', array( '09:00', 10, 31, array( 1 ), '2027-01-01' ), array( $dirty['opens'], $dirty['slotMinutes'], $dirty['daysAhead'], $dirty['openWeekdays'], $dirty['closedDates'] ) );

echo PHP_EOL . ( $failed ? "$failed failed" : 'All tests passed' ) . PHP_EOL;
exit( $failed ? 1 : 0 );
