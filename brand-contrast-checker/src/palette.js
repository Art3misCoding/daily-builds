/** Reads a brand palette from CSS, Sass or a plain list, and writes changes back without touching the rest. */
import { parseColor, toHex } from './color.js';

export const LIMIT = 12;

const COLOR = /#[0-9a-z]+\b|\b(?:rgb|hsl|hwb|lab|lch|oklab|oklch|color|color-mix|[a-z-]+-gradient)a?\((?:[^()]|\([^()]*\))*\)/i;

const readable = ( text ) => {
	const name = text
		.replace( /^[\s\-$@*•"']+|[\s:="',-]+$/g, '' )
		.replace( /^(e-global-color|wp--preset--color|color|clr)-+/i, '' )
		.replace( /[-_\s]+/g, ' ' )
		.trim();
	return name.charAt( 0 ).toUpperCase() + name.slice( 1 );
};

/**
 * Returns { colors, skipped }. Each color has a name, its rgb value and where it sits in the text.
 * A line whose color can't be checked goes in `skipped`, so it's never dropped silently.
 */
export function readPalette( source ) {
	const text = source.replace( /\/\*[\s\S]*?\*\/|(?<!:)\/\/[^\n]*/g, ( comment ) => ' '.repeat( comment.length ) );
	const colors = [];
	const skipped = [];

	for ( const line of text.matchAll( /[^;{}\n]+/g ) ) {
		const found = line[ 0 ].match( COLOR )?.[ 0 ];
		const isSelector = text[ line.index + line[ 0 ].length ] === '{';
		if ( ! found || isSelector ) continue;
		const at = line[ 0 ].indexOf( found );
		const rgb = parseColor( found );
		const name = readable( line[ 0 ].slice( 0, at ) ) || readable( line[ 0 ].slice( at + found.length ) );

		if ( ! rgb ) {
			skipped.push( { text: line[ 0 ].trim(), reason: 'unreadable' } );
		} else if ( colors.length === LIMIT ) {
			skipped.push( { text: line[ 0 ].trim(), reason: 'limit' } );
		} else {
			const start = line.index + at;
			colors.push( { name: name || toHex( rgb ), rgb, hex: toHex( rgb ), start, end: start + found.length } );
		}
	}

	const used = new Set();
	for ( const color of colors ) {
		const base = color.name;
		for ( let copy = 2; used.has( color.name.toLowerCase() ); copy++ ) color.name = `${ base } ${ copy }`;
		used.add( color.name.toLowerCase() );
	}
	return { colors, skipped };
}

/** Swaps one color's value in the original text and leaves everything else alone. */
export const replaceColor = ( source, color, hex ) => source.slice( 0, color.start ) + hex + source.slice( color.end );
