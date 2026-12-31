/** The browser copy of includes/class-clinic-faq-engine.php. Both run the same rules.json and pass the same tests/cases.json. */

export function inReview( answers, today, maxDays = 365 ) {
	const oldest = new Date( Date.parse( today ) - maxDays * 864e5 ).toISOString().slice( 0, 10 );
	return answers.filter( ( { reviewed = '' } ) => reviewed >= oldest && reviewed <= today );
}

export class Engine {
	constructor( rules, answers ) {
		this.rules = rules;
		this.answers = answers;
	}

	respond( question ) {
		const kind = this.screen( question );
		if ( kind ) return { kind, id: null, score: 0, via: 'screen', suggestions: [] };

		const ranked = this.rank( question );
		const [ best ] = ranked;
		if ( best?.score >= this.rules.threshold ) return { kind: 'answer', id: best.id, score: best.score, via: 'words', suggestions: [] };

		const suggestions = ranked.filter( ( { score } ) => score >= this.rules.suggestAt ).slice( 0, 2 ).map( ( { id } ) => id );
		return { kind: 'unknown', id: null, score: best?.score ?? 0, via: 'words', suggestions };
	}

	screen( question ) {
		const text = question.replaceAll( '’', "'" );
		return this.rules.screens.find( ( { patterns } ) => patterns.some( ( pattern ) => new RegExp( pattern, 'i' ).test( text ) ) )?.kind ?? null;
	}

	rank( question ) {
		const asked = this.words( question );
		const sets = this.answers.map( ( { id, question: title, phrases } ) => ( { id, phrases: [ title, ...phrases ].map( ( text ) => this.words( text ) ) } ) );
		const used = new Map();
		for ( const { phrases } of sets ) {
			for ( const word of new Set( phrases.flat() ) ) used.set( word, ( used.get( word ) ?? 0 ) + 1 );
		}
		const weight = ( words ) => words.reduce( ( sum, word ) => sum + Math.log( 1 + sets.length / ( used.get( word ) ?? 0.5 ) ), 0 );

		return sets.map( ( { id, phrases } ) => {
			const scores = phrases.map( ( words ) => {
				const total = weight( asked ) + weight( words );
				return total ? 2 * weight( asked.filter( ( word ) => words.includes( word ) ) ) / total : 0;
			} );
			return { id, score: Math.round( Math.max( ...scores ) * 1000 ) / 1000 };
		} ).sort( ( a, b ) => b.score - a.score );
	}

	words( text ) {
		const words = text.toLowerCase().replace( /[’']/g, '' ).split( /[^\p{L}\p{N}]+/u )
			.filter( ( word ) => word && ! this.rules.stopWords.includes( word ) )
			.map( ( word ) => {
				if ( word.length > 4 ) word = word.replace( /ies$/, 'y' ).replace( /(ing|ed)$/, '' );
				if ( word.length > 3 ) word = word.replace( /(?<!s)s$/, '' );
				return Object.entries( this.rules.synonyms ).find( ( [ , others ] ) => others.includes( word ) )?.[ 0 ] ?? word;
			} );
		return [ ...new Set( words ) ];
	}
}
