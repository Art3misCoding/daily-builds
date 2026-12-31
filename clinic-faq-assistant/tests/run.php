<?php
/** Run with: php tests/run.php */
require __DIR__ . '/../includes/class-clinic-faq-engine.php';
require __DIR__ . '/../includes/class-clinic-faq-model.php';

$read   = fn( $file ) => json_decode( file_get_contents( __DIR__ . "/../$file" ), true );
$failed = 0;
$test   = function ( string $name, $expected, $actual ) use ( &$failed ) {
	$ok      = $expected === $actual;
	$failed += $ok ? 0 : 1;
	echo ( $ok ? 'PASS ' : 'FAIL ' ) . $name . PHP_EOL . ( $ok ? '' : '  expected ' . json_encode( $expected ) . PHP_EOL . '  got      ' . json_encode( $actual ) . PHP_EOL );
};

$sample  = $read( 'sample-answers.json' );
$answers = Clinic_FAQ_Engine::in_review( $sample['answers'], $sample['today'] );
$engine  = new Clinic_FAQ_Engine( $read( 'rules.json' ), $answers );

foreach ( $read( 'tests/cases.json' ) as $case ) {
	$result = $engine->respond( $case['ask'] );
	$test( $case['ask'], array( $case['kind'], $case['id'] ?? null ), array( $result['kind'], $result['id'] ) );
}

$test( 'holds back an overdue answer', 12, count( $answers ) );
$test( 'holds back an answer with no review date', array(), Clinic_FAQ_Engine::in_review( array( array( 'id' => '1', 'reviewed' => '' ) ), '2026-12-31' ) );
$test( 'suggests close questions', array( '3' ), $engine->respond( 'Does insurance cover dry needling?' )['suggestions'] );
$test( 'works with no answers yet', 'unknown', ( new Clinic_FAQ_Engine( $read( 'rules.json' ), array() ) )->respond( 'What are your hours?' )['kind'] );

$asked = 0;
$model = function ( $reply ) use ( &$asked ) {
	return function () use ( $reply, &$asked ) {
		$asked++;
		return $reply;
	};
};
$test( 'uses the answer a model picks', array( 'answer', '8', 'model' ), array_values( array_intersect_key( $engine->respond( 'Somewhere to leave the car?', $model( '8' ) ), array_flip( array( 'kind', 'id', 'via' ) ) ) ) );
$test( 'says it does not know when a model finds nothing', 'unknown', $engine->respond( 'What are your hours?', $model( '' ) )['kind'] );
$test( 'falls back to word matching when a model fails', array( 'answer', 'words' ), array( $engine->respond( 'What are your hours?', $model( null ) )['kind'], $engine->respond( 'What are your hours?', $model( null ) )['via'] ) );
$asked = 0;
foreach ( array( 'I have chest pain', 'DOB 04/12/1980', 'I want to hurt myself', 'How much ibuprofen can I take?' ) as $question ) {
	$engine->respond( $question, $model( '1' ) );
}
$test( 'never sends a screened question to a model', 0, $asked );

$ids = array( '1', '2' );
$test( 'reads a choice', '2', Clinic_FAQ_Model::read_choice( "```json\n{\"id\": \"2\"}\n```", $ids ) );
$test( 'reads a number as an ID', '1', Clinic_FAQ_Model::read_choice( '{"id":1}', $ids ) );
$test( 'reads "none"', '', Clinic_FAQ_Model::read_choice( '{"id":null}', $ids ) );
$test( 'rejects an ID it was not offered', null, Clinic_FAQ_Model::read_choice( '{"id":"99"}', $ids ) );
$test( 'rejects free text', null, Clinic_FAQ_Model::read_choice( 'We open at 9.', $ids ) );

echo PHP_EOL . ( $failed ? "$failed failed" : 'All tests passed' ) . PHP_EOL;
exit( $failed ? 1 : 0 );
