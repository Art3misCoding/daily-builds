/** The page around the checker. All the color work happens in ../src. */
import { contrast, formatRatio } from '../src/color.js';
import { LIMIT, readPalette, replaceColor } from '../src/palette.js';
import { allPairs, closestShade, impact, passes, TARGETS } from '../src/checker.js';

/** Past this OKLab distance, a shade no longer reads as the same brand color. */
const BIG_CHANGE = 0.25;

const SAMPLE = `:root {
  --ink: #1f2a44;
  --plum: #8e3b6f;
  --poppy: #ee5a36;
  --marigold: #f6b73c;
  --lagoon: #16918c;
  --cream: #fff6e6;
}`;

const get = ( id ) => document.getElementById( id );
const make = ( tag, props = {}, ...children ) => {
	const { style, ...rest } = props;
	const node = Object.assign( document.createElement( tag ), rest );
	Object.assign( node.style, style );
	node.append( ...children );
	return node;
};
const list = ( names ) => new Intl.ListFormat( 'en-US' ).format( names );

const source = get( 'source' );
const grid = get( 'grid' );
const detail = get( 'detail' );
const history = [];

let colors = [];
let use = 'body';
let picked = { text: '', back: '' };

const find = ( name ) => colors.find( ( color ) => color.name === name );

/** Starts on the pair that is nearest to passing, since that's the easiest one to fix. */
function firstPick() {
	const pairs = allPairs( colors ).sort( ( a, b ) => b.ratio - a.ratio );
	const pair = pairs.find( ( { ratio } ) => ! passes( ratio, use ) ) ?? pairs[ 0 ];
	return pair ? { text: pair.first.name, back: pair.second.name } : { text: '', back: '' };
}

function showSummary() {
	const pairs = allPairs( colors );
	const good = pairs.filter( ( { ratio } ) => passes( ratio, use ) ).length;
	const purpose = { body: 'body text', large: 'large text and icons', enhanced: 'strict body text' }[ use ];
	get( 'summary' ).textContent = pairs.length ? `${ good } of ${ pairs.length } ${ pairs.length === 1 ? 'pair' : 'pairs' } work${ pairs.length === 1 ? 's' : '' } for ${ purpose }` : 'Add at least two colors to compare them';
}

function showGrid() {
	const cell = ( text, back ) => {
		if ( text === back ) return make( 'td' );
		const ratio = contrast( text.rgb, back.rgb );
		const pass = passes( ratio, use );
		const button = make( 'button', { type: 'button', className: `pair ${ pass ? 'is-pass' : 'is-fail' }`, ariaLabel: `${ text.name } on ${ back.name }, ${ formatRatio( ratio ) }, ${ pass ? 'passes' : 'fails' }` },
			make( 'b', { style: { color: text.hex, background: back.hex } }, 'Aa' ),
			make( 'span', {}, `${ pass ? '✓' : '✕' } ${ formatRatio( ratio ) }` ) );
		button.dataset.text = text.name;
		button.dataset.back = back.name;
		return make( 'td', {}, button );
	};

	const many = colors.length > 1;
	grid.hidden = get( 'grid-hint' ).hidden = get( 'actions' ).hidden = ! many;
	grid.style.minWidth = `${ 5.75 + colors.length * 4.5 }rem`;
	grid.replaceChildren( ...( many ? [
		make( 'colgroup', {}, make( 'col', { className: 'names' } ), make( 'col', { span: colors.length } ) ),
		make( 'thead', {}, make( 'tr', {}, make( 'td' ), ...colors.map( ( color ) => make( 'th', { scope: 'col' }, color.name ) ) ) ),
		make( 'tbody', {}, ...colors.map( ( text ) => make( 'tr', {}, make( 'th', { scope: 'row' }, text.name ), ...colors.map( ( back ) => cell( text, back ) ) ) ) ),
	] : [] ) );
	markPicked();
}

function markPicked() {
	for ( const button of grid.querySelectorAll( '.pair' ) ) {
		const on = button.dataset.text === picked.text && button.dataset.back === picked.back;
		button.ariaPressed = String( on );
		button.tabIndex = on ? 0 : -1;
	}
}

function fix( { changed, other, shade } ) {
	if ( ! shade ) return make( 'div', { className: 'fix' }, make( 'p', {}, `No shade of ${ changed.name } passes here.` ) );

	const { gained, lost } = impact( colors, changed, shade.rgb, use );
	const more = gained.filter( ( name ) => name !== other.name );
	const effects = [ shade.distance > BIG_CHANGE && 'This looks like a different color.', more.length && `Also fixes it with ${ list( more ) }.`, lost.length && `Stops passing with ${ list( lost ) }.` ].filter( Boolean ).join( ' ' ) || 'No other pair changes.';
	const button = make( 'button', { type: 'button', ariaLabel: `Use ${ shade.hex } for ${ changed.name }` }, 'Use this shade' );
	button.addEventListener( 'click', () => {
		history.push( source.value );
		source.value = replaceColor( source.value, changed, shade.hex );
		update();
		get( 'pair' ).focus();
	} );

	return make( 'div', { className: 'fix' },
		make( 'p', {}, make( 'strong', {}, `Change ${ changed.name }` ), ` to reach ${ formatRatio( shade.ratio ) }` ),
		make( 'p', { className: 'shades' },
			make( 'i', { style: { background: changed.hex } } ), make( 'em', {}, changed.hex ), '→',
			make( 'i', { style: { background: shade.hex } } ), make( 'em', {}, shade.hex ) ),
		make( 'p', {}, effects ),
		button );
}

function showDetail() {
	const [ text, back ] = [ find( picked.text ), find( picked.back ) ];
	detail.hidden = ! text || ! back;
	if ( detail.hidden ) return;

	const ratio = contrast( text.rgb, back.rgb );
	const checks = Object.entries( TARGETS ).sort( ( a, b ) => a[ 1 ].ratio - b[ 1 ].ratio );
	detail.replaceChildren(
		make( 'h2', { id: 'pair', tabIndex: -1 }, `${ text.name } on ${ back.name }` ),
		make( 'div', { className: 'sample', style: { color: text.hex, background: back.hex } },
			make( 'strong', {}, 'Large heading' ),
			make( 'p', {}, 'Body text needs more contrast than a heading, because its letters are smaller and thinner.' ) ),
		make( 'p', { className: 'ratio' }, `${ formatRatio( ratio ) } : 1` ),
		make( 'dl', { className: 'checks' }, ...checks.map( ( [ key, { label, level, ratio: needed } ] ) =>
			make( 'div', {}, make( 'dt', {}, `${ label }, ${ level } (${ needed })` ), make( 'dd', {}, passes( ratio, key ) ? '✓ Pass' : '✕ Fail' ) ) ) ) );

	if ( ! passes( ratio, use ) ) {
		const fixes = [ [ text, back ], [ back, text ] ]
			.map( ( [ changed, other ] ) => ( { changed, other, shade: closestShade( changed.rgb, other.rgb, use ) } ) )
			.sort( ( a, b ) => ( a.shade?.distance ?? Infinity ) - ( b.shade?.distance ?? Infinity ) );
		detail.append( make( 'h3', {}, `Closest shades for ${ TARGETS[ use ].label.toLowerCase() }, ${ TARGETS[ use ].level }` ), make( 'div', { className: 'fixes' }, ...fixes.map( fix ) ) );
	}
}

function showSkipped( skipped ) {
	const box = get( 'skipped' );
	box.hidden = ! skipped.length;
	box.replaceChildren( ...skipped.map( ( { text, reason } ) => make( 'li', {}, reason === 'limit' ? `${ text }: only the first ${ LIMIT } colors are checked.` : `${ text }: use a solid hex, rgb or hsl color.` ) ) );
}

function update() {
	const palette = readPalette( source.value );
	colors = palette.colors;
	if ( ! find( picked.text ) || ! find( picked.back ) ) picked = firstPick();
	get( 'undo' ).hidden = ! history.length;
	showSkipped( palette.skipped );
	showSummary();
	showGrid();
	showDetail();
}

function pick( button ) {
	picked = { text: button.dataset.text, back: button.dataset.back };
	markPicked();
	showDetail();
}

const exports = {
	css: () => `:root {\n${ colors.map( ( { name, hex } ) => `  --${ name.toLowerCase().replace( /[^a-z0-9]+/g, '-' ).replace( /^-|-$/g, '' ) }: ${ hex };` ).join( '\n' ) }\n}`,
	report: () => [
		'| Pair | Ratio | Large text (3) | Body text (4.5) | Strict (7) |', '| --- | --- | --- | --- | --- |',
		...allPairs( colors ).sort( ( a, b ) => b.ratio - a.ratio ).map( ( { first, second, ratio } ) =>
			`| ${ [ first, second ].map( ( { name, hex } ) => `${ name.replaceAll( '|', '\\|' ) } ${ hex }` ).join( ' and ' ) } | ${ formatRatio( ratio ) } | ${ [ 'large', 'body', 'enhanced' ].map( ( key ) => passes( ratio, key ) ? 'Pass' : 'Fail' ).join( ' | ' ) } |` ),
	].join( '\n' ),
	link: () => {
		const url = new URL( location.href );
		url.hash = new URLSearchParams( { colors: colors.map( ( { name, hex } ) => `${ name } ${ hex }` ).join( '\n' ), use } );
		return url.href;
	},
};

source.addEventListener( 'input', () => {
	history.length = 0;
	update();
} );

get( 'undo' ).addEventListener( 'click', () => {
	source.value = history.pop();
	update();
	( history.length ? get( 'undo' ) : source ).focus();
} );

document.querySelectorAll( '[name=use]' ).forEach( ( input ) => input.addEventListener( 'change', () => {
	use = input.value;
	update();
} ) );

grid.addEventListener( 'click', ( event ) => {
	const button = event.target.closest( '.pair' );
	if ( ! button ) return;
	pick( button );
	// On narrow screens the details sit under the grid, so bring them into view after a tap.
	if ( event.detail && matchMedia( '(max-width: 69.99rem)' ).matches ) {
		detail.scrollIntoView( { block: 'nearest', behavior: matchMedia( '(prefers-reduced-motion: reduce)' ).matches ? 'auto' : 'smooth' } );
	}
} );

grid.addEventListener( 'keydown', ( event ) => {
	const move = { ArrowLeft: [ 0, -1 ], ArrowRight: [ 0, 1 ], ArrowUp: [ -1, 0 ], ArrowDown: [ 1, 0 ] }[ event.key ];
	const from = event.target.closest( '.pair' );
	if ( ! move || ! from ) return;
	event.preventDefault();
	let row = colors.findIndex( ( color ) => color.name === from.dataset.text );
	let column = colors.findIndex( ( color ) => color.name === from.dataset.back );
	let next;
	// Steps over the empty cell where a color would meet itself.
	do {
		row += move[ 0 ];
		column += move[ 1 ];
		next = grid.tBodies[ 0 ].rows[ row ]?.cells[ column + 1 ];
	} while ( next && ! next.firstChild );
	const button = column >= 0 && next?.querySelector( '.pair' );
	if ( ! button ) return;
	pick( button );
	button.focus();
} );

get( 'actions' ).addEventListener( 'click', async ( event ) => {
	const kind = event.target.dataset.copy;
	if ( ! kind ) return;
	const copied = get( 'copied' );
	try {
		await navigator.clipboard.writeText( exports[ kind ]() );
		copied.textContent = { css: 'CSS copied', report: 'Report copied', link: 'Link copied' }[ kind ];
	} catch {
		copied.textContent = 'This browser blocked copying';
	}
} );

const shared = new URLSearchParams( location.hash.slice( 1 ) );
source.value = shared.get( 'colors' )?.slice( 0, 2000 ) || SAMPLE;
if ( Object.hasOwn( TARGETS, shared.get( 'use' ) ?? '' ) ) {
	use = shared.get( 'use' );
	document.querySelector( `[name=use][value=${ use }]` ).checked = true;
}
get( 'tool' ).hidden = false;
update();
