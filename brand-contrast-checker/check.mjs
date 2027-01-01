#!/usr/bin/env node
/**
 * Checks the color pairs a site really uses, and fails the build when one is too hard to read.
 * Usage: node check.mjs brand.css pairs.json
 */
import { readFileSync } from 'node:fs';
import { closestShade, passes, TARGETS } from './src/checker.js';
import { contrast, formatRatio } from './src/color.js';
import { readPalette } from './src/palette.js';

const [ paletteFile, pairsFile ] = process.argv.slice( 2 );

const stop = ( message ) => {
	console.error( message );
	process.exit( 2 );
};

if ( ! pairsFile ) stop( 'Usage: node check.mjs brand.css pairs.json' );

let colors, skipped, pairs;
try {
	( { colors, skipped } = readPalette( readFileSync( paletteFile, 'utf8' ) ) );
	pairs = JSON.parse( readFileSync( pairsFile, 'utf8' ) );
} catch ( error ) {
	stop( `Could not read the files. ${ error.message }` );
}
if ( ! Array.isArray( pairs ) || ! pairs.length ) stop( 'The pairs file needs a list with at least one pair.' );

const find = ( name ) => colors.find( ( color ) => color.name.toLowerCase() === String( name ).toLowerCase() )
	?? stop( `"${ name }" isn't in ${ paletteFile }. Colors found: ${ colors.map( ( color ) => color.name ).join( ', ' ) || 'none' }.` );

for ( const { text } of skipped ) console.warn( `Skipped: ${ text }` );

let failed = 0;
for ( const { text, background, use = 'body' } of pairs ) {
	if ( ! Object.hasOwn( TARGETS, use ) ) stop( `"${ use }" isn't a use. Choose from ${ Object.keys( TARGETS ).join( ', ' ) }.` );
	const [ front, back ] = [ find( text ), find( background ) ];
	const ratio = contrast( front.rgb, back.rgb );
	const pass = passes( ratio, use );
	console.log( `${ pass ? 'Pass' : 'FAIL' }  ${ formatRatio( ratio ) }  ${ front.name } on ${ back.name } (${ use }, needs ${ TARGETS[ use ].ratio })` );
	if ( pass ) continue;
	failed++;
	const shade = closestShade( front.rgb, back.rgb, use );
	console.log( shade ? `      Closest ${ front.name } that passes: ${ shade.hex }` : `      No shade of ${ front.name } passes. Change ${ back.name } instead.` );
}

console.log( failed ? `\n${ failed } of ${ pairs.length } pairs need a fix.` : `\nAll ${ pairs.length } pairs pass.` );
process.exit( failed ? 1 : 0 );
