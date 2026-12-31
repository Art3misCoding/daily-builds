<?php
/**
 * Decides how to respond to a question. It never writes an answer: it returns the ID of an approved one, or says there isn't one.
 *
 * No WordPress functions here, so the rules can be tested on their own.
 */
class Clinic_FAQ_Engine {

	/** @param array $answers Approved answers, each with id, question and phrases. */
	public function __construct( private array $rules, private array $answers ) {}

	/** Answers with a review date inside the allowed window. The rest are held back. */
	public static function in_review( array $answers, string $today, int $max_days = 365 ): array {
		$oldest = ( new DateTimeImmutable( $today ) )->modify( "-$max_days days" )->format( 'Y-m-d' );
		return array_values( array_filter( $answers, fn( $answer ) => ( $answer['reviewed'] ?? '' ) >= $oldest && $answer['reviewed'] <= $today ) );
	}

	/**
	 * @param callable|null $choose Optional model. Gets the question and the ranked answers, returns an answer ID,
	 *                              '' when none fits, or null when it failed and word matching should be used.
	 * @return array{kind: string, id: ?string, score: float, via: string, suggestions: string[]}
	 */
	public function respond( string $question, ?callable $choose = null ): array {
		$kind = $this->screen( $question );
		if ( $kind ) {
			return array( 'kind' => $kind, 'id' => null, 'score' => 0.0, 'via' => 'screen', 'suggestions' => array() );
		}

		$ranked = $this->rank( $question );
		$chosen = $choose && $ranked ? $choose( $question, array_column( $ranked, 'id' ) ) : null;
		$scores = array_column( $ranked, 'score', 'id' );
		$via    = null === $chosen ? 'words' : 'model';
		if ( null === $chosen ) {
			$chosen = $ranked && $ranked[0]['score'] >= $this->rules['threshold'] ? $ranked[0]['id'] : '';
		}

		if ( isset( $scores[ $chosen ] ) ) {
			return array( 'kind' => 'answer', 'id' => (string) $chosen, 'score' => $scores[ $chosen ], 'via' => $via, 'suggestions' => array() );
		}
		$near = array_filter( $ranked, fn( $row ) => $row['score'] >= $this->rules['suggestAt'] );
		return array( 'kind' => 'unknown', 'id' => null, 'score' => $ranked[0]['score'] ?? 0.0, 'via' => $via, 'suggestions' => array_column( array_slice( $near, 0, 2 ), 'id' ) );
	}

	/** Questions that must not reach the matcher or a model: a crisis, an emergency, patient details or a request for medical advice. */
	public function screen( string $question ): ?string {
		$question = str_replace( '’', "'", $question );
		foreach ( $this->rules['screens'] as $screen ) {
			foreach ( $screen['patterns'] as $pattern ) {
				if ( preg_match( '~' . $pattern . '~iu', $question ) ) {
					return $screen['kind'];
				}
			}
		}
		return null;
	}

	/** Every answer with a score from 0 to 1, best first. Rare words count for more than common ones. */
	public function rank( string $question ): array {
		$asked = $this->words( $question );
		$sets  = array();
		$used  = array();
		foreach ( $this->answers as $answer ) {
			$sets[ $answer['id'] ] = array_map( array( $this, 'words' ), array( $answer['question'], ...$answer['phrases'] ) );
			foreach ( array_unique( array_merge( ...$sets[ $answer['id'] ] ) ) as $word ) {
				$used[ $word ] = ( $used[ $word ] ?? 0 ) + 1;
			}
		}
		$count  = count( $this->answers );
		$weight = fn( array $words ) => array_sum( array_map( fn( $word ) => log( 1 + $count / ( $used[ $word ] ?? 0.5 ) ), $words ) );

		$ranked = array();
		foreach ( $sets as $id => $phrases ) {
			$best = 0.0;
			foreach ( $phrases as $words ) {
				$total = $weight( $asked ) + $weight( $words );
				$best  = max( $best, $total ? 2 * $weight( array_intersect( $asked, $words ) ) / $total : 0 );
			}
			$ranked[] = array( 'id' => (string) $id, 'score' => round( $best, 3 ) );
		}
		usort( $ranked, fn( $a, $b ) => $b['score'] <=> $a['score'] );
		return $ranked;
	}

	/** Lowercase words without filler, endings or synonyms, so "Kids' appointments" and "child visit" match. */
	private function words( string $text ): array {
		$text  = str_replace( array( '’', "'" ), '', mb_strtolower( $text ) );
		$words = array();
		foreach ( preg_split( '/[^\p{L}\p{N}]+/u', $text, -1, PREG_SPLIT_NO_EMPTY ) as $word ) {
			if ( in_array( $word, $this->rules['stopWords'], true ) ) {
				continue;
			}
			$word = strlen( $word ) > 4 ? preg_replace( '/(ing|ed)$/', '', preg_replace( '/ies$/', 'y', $word ) ) : $word;
			$word = strlen( $word ) > 3 ? preg_replace( '/(?<!s)s$/', '', $word ) : $word;
			foreach ( $this->rules['synonyms'] as $main => $others ) {
				$word = in_array( $word, $others, true ) ? $main : $word;
			}
			$words[] = $word;
		}
		return array_values( array_unique( $words ) );
	}
}
