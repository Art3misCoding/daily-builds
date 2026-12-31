/** Demo mode: answers in the browser instead of calling the WordPress route in includes/ask.php. */
import { Engine, inReview } from './engine.js';

const [ rules, sample ] = await Promise.all( [ '../rules.json', '../sample-answers.json' ].map( ( file ) => fetch( file ).then( ( response ) => response.json() ) ) );
const answers = inReview( sample.answers, sample.today );
const engine = new Engine( rules, answers );
const find = ( id ) => answers.find( ( answer ) => answer.id === id );
const day = new Intl.DateTimeFormat( 'en-US', { dateStyle: 'long', timeZone: 'UTC' } );

const messages = {
	crisis: [ 'Please reach someone now', 'You deserve support right now. In the US, call or text 988 any time to talk with someone. If you are in danger, call 911.' ],
	emergency: [ 'This may be an emergency', "Call 911 or go to the nearest emergency room now. This assistant can't help with urgent symptoms." ],
	private: [ 'Please leave out personal details', 'Your question seems to include a name, date of birth, contact detail or ID number. It was not saved or shared. Ask again without it, or contact the office.' ],
	advice: [ 'That is a question for your care team', "This assistant answers questions about the clinic and can't give medical advice. Please contact the office so a clinician can help you." ],
	unknown: [ "I don't have an approved answer for that", 'Rather than guess, I suggest asking the front desk.' ],
};

window.clinicFaqDemo = async ( question ) => {
	const result = engine.respond( question );
	explain( question, result );
	if ( result.kind === 'answer' ) {
		const { question: heading, answer: text, reviewed } = find( result.id );
		return { kind: 'answer', heading, text, note: `Approved answer, reviewed ${ day.format( new Date( reviewed ) ) }` };
	}
	const [ heading, text ] = messages[ result.kind ];
	return { kind: result.kind, heading, text, suggestions: result.suggestions.map( ( id ) => find( id ).question ) };
};

const node = ( tag, text, props = {} ) => Object.assign( document.createElement( tag ), { textContent: text, ...props } );

function explain( question, { kind } ) {
	const checks = [ [ 'crisis', 'Crisis' ], [ 'emergency', 'Emergency symptoms' ], [ 'private', 'Patient details' ], [ 'advice', 'Medical advice' ] ];
	const stop = checks.findIndex( ( [ name ] ) => name === kind );
	const steps = checks.map( ( [ , label ], index ) => {
		if ( stop < 0 || index < stop ) return [ label, 'None found' ];
		return index === stop ? [ label, 'Stopped here', 'The question goes no further.' ] : [ label, 'Skipped' ];
	} );
	const [ best ] = engine.rank( question );
	const percent = ( score ) => `${ Math.round( score * 100 ) }%`;
	if ( stop >= 0 ) steps.push( [ 'Closest approved answer', 'Skipped' ] );
	else steps.push( [ 'Closest approved answer', best.score ? `${ percent( best.score ) } match` : 'No match', `${ best.score ? `“${ find( best.id ).question }” ` : '' }It takes ${ percent( rules.threshold ) } to show an answer.` ] );

	document.getElementById( 'trace' ).replaceChildren( ...steps.map( ( [ label, outcome, detail ] ) => {
		const item = node( 'li', '', { className: outcome === 'Skipped' ? 'is-skipped' : '' } );
		item.append( node( 'span', label ), node( 'strong', outcome ) );
		if ( detail ) item.append( node( 'span', detail ) );
		return item;
	} ) );
}

document.getElementById( 'all' ).append( ...answers.flatMap( ( { question, answer } ) => [ node( 'dt', question ), node( 'dd', answer ) ] ) );
document.getElementById( 'examples' ).append( ...[ 'Are you open on Saturday?', 'Can I wear jeans?', 'Do you do dry needling?', 'Does insurance cover dry needling?', 'How much ibuprofen can I take?', 'My date of birth is 04/12/1980', 'I have chest pain' ].map( ( question ) => node( 'button', question, {
	type: 'button',
	onclick() {
		const assistant = document.querySelector( '.clinic-faq' );
		assistant.dispatchEvent( new CustomEvent( 'clinic-faq-ask', { detail: question } ) );
		if ( assistant.getBoundingClientRect().top < 0 ) {
			assistant.scrollIntoView( { behavior: matchMedia( '(prefers-reduced-motion: reduce)' ).matches ? 'auto' : 'smooth' } );
		}
	},
} ) ) );
