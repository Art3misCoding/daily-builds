/** Run with: node --test tests/run.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { atLightness, contrast, formatRatio, lightnessOf, parseColor, toHex } from '../src/color.js';
import { LIMIT, readPalette, replaceColor } from '../src/palette.js';
import { allPairs, closestShade, grade, impact, passes, TARGETS } from '../src/checker.js';

const WHITE = [ 255, 255, 255 ];
const BLACK = [ 0, 0, 0 ];
const rgb = ( hex ) => parseColor( hex );

/** Repeatable "random" colors, so a failure can be run again. */
const randomColors = ( count, seed = 7 ) => Array.from( { length: count }, () => [ 0, 0, 0 ].map( () => ( seed = seed * 48271 % 2147483647 ) % 256 ) );

test( 'reads every supported color format', () => {
	const cases = { '#fff': WHITE, '#1F2A44': [ 31, 42, 68 ], '#1f2a44ff': [ 31, 42, 68 ], 'rgb(31, 42, 68)': [ 31, 42, 68 ], 'rgb(31 42 68 / 100%)': [ 31, 42, 68 ], 'rgba(100%, 0%, 0%, 1)': [ 255, 0, 0 ], 'hsl(0, 100%, 50%)': [ 255, 0, 0 ], 'hsl(120deg 100% 25%)': [ 0, 128, 0 ], 'hsl(-120 100% 50%)': [ 0, 0, 255 ] };
	for ( const [ text, expected ] of Object.entries( cases ) ) assert.deepEqual( parseColor( text ), expected, text );
} );

test( 'refuses see-through and broken colors', () => {
	for ( const text of [ '#12', '#12345', '#1f2a4480', '#abcd', 'rgba(0, 0, 0, .5)', 'hsl(0 0% 0% / 50%)', 'rgb(1, 2)', 'rgb(a, b, c)', 'oklch(50% 0.1 20)', 'var(--ink)', '' ] ) assert.equal( parseColor( text ), null, text );
} );

test( 'matches known WCAG ratios', () => {
	assert.equal( contrast( BLACK, WHITE ), 21 );
	assert.equal( contrast( WHITE, WHITE ), 1 );
	assert.equal( formatRatio( contrast( rgb( '#767676' ), WHITE ) ), '4.54' );
	assert.equal( contrast( rgb( '#16918c' ), WHITE ), contrast( WHITE, rgb( '#16918c' ) ) );
} );

test( 'never rounds a fail up to a pass', () => {
	assert.equal( formatRatio( 4.499 ), '4.49' );
	assert.equal( passes( 4.499, 'body' ), false );
	assert.equal( passes( 4.5, 'body' ), true );
	assert.deepEqual( [ 7, 4.5, 3, 2.99 ].map( grade ), [ 'enhanced', 'body', 'large', 'none' ] );
} );

test( 'a color survives the trip through OKLCH', () => {
	for ( const color of randomColors( 200 ) ) assert.deepEqual( atLightness( color, lightnessOf( color ) ), color );
} );

test( 'suggested shades always pass as the final hex', () => {
	const colors = randomColors( 120 );
	for ( let at = 0; at < colors.length; at += 2 ) {
		for ( const use of Object.keys( TARGETS ) ) {
			const shade = closestShade( colors[ at ], colors[ at + 1 ], use );
			if ( shade ) assert.ok( passes( contrast( rgb( shade.hex ), colors[ at + 1 ] ), use ) );
		}
	}
} );

test( 'every color has a shade that works for body text', () => {
	for ( const color of randomColors( 100 ) ) assert.ok( closestShade( color, color, 'body' ) );
} );

test( 'says so when no shade can pass', () => assert.equal( closestShade( rgb( '#16918c' ), rgb( '#777777' ), 'enhanced' ), null ) );

test( 'keeps a color that already passes', () => {
	const shade = closestShade( BLACK, WHITE, 'enhanced' );
	assert.deepEqual( [ shade.hex, shade.distance ], [ '#000000', 0 ] );
} );

test( 'picks the nearer of lighter and darker', () => {
	const back = rgb( '#808080' );
	const color = rgb( '#a0a0a0' );
	const shade = closestShade( color, back, 'large' );
	assert.ok( lightnessOf( shade.rgb ) > lightnessOf( color ) );
	assert.ok( lightnessOf( closestShade( rgb( '#606060' ), back, 'large' ).rgb ) < lightnessOf( rgb( '#606060' ) ) );
} );

test( 'names colors from CSS, Sass, Elementor and plain lists', () => {
	const names = ( text ) => readPalette( text ).colors.map( ( color ) => color.name );
	assert.deepEqual( names( ':root{--brand-pink:#f09;--ink:#123}' ), [ 'Brand pink', 'Ink' ] );
	assert.deepEqual( names( '$deep-sea: #036;\n--e-global-color-primary: #6EC1E4;' ), [ 'Deep sea', 'Primary' ] );
	assert.deepEqual( names( 'Sky Blue #8cf\n#fff Paper\n#000' ), [ 'Sky Blue', 'Paper', '#000000' ] );
	assert.deepEqual( names( 'Red #f00\nred #e00' ), [ 'Red', 'Red 2' ] );
} );

test( 'ignores comments and reports what it could not read', () => {
	const { colors, skipped } = readPalette( '/* old: #111; */\n--a: #222;\n--b: rgba(0,0,0,.5);\n--c: color-mix(in srgb, red, blue);\nmargin: 0;' );
	assert.deepEqual( colors.map( ( color ) => color.hex ), [ '#222222' ] );
	assert.deepEqual( skipped.map( ( item ) => item.text ), [ '--b: rgba(0,0,0,.5)', '--c: color-mix(in srgb, red, blue)' ] );
} );

test( 'skips selectors, Sass comments and settings that are not colors', () => {
	const { colors, skipped } = readPalette( '#fade { --a: #222; }\n// old #111\n#header { margin: calc(1px + 2px); }' );
	assert.deepEqual( [ colors.map( ( color ) => color.name ), skipped ], [ [ 'A' ], [] ] );
} );

test( 'reports colors past the limit', () => {
	const { colors, skipped } = readPalette( Array.from( { length: LIMIT + 2 }, ( _, at ) => `c${ at } #00000${ at % 10 }` ).join( '\n' ) );
	assert.deepEqual( [ colors.length, skipped.length, skipped[ 0 ].reason ], [ LIMIT, 2, 'limit' ] );
} );

test( 'changes one color and leaves the rest of the file alone', () => {
	const css = '/* #111 */ :root { --a: #222; --b: rgb(3, 3, 3); }';
	const { colors } = readPalette( css );
	assert.equal( replaceColor( css, colors[ 1 ], '#444444' ), '/* #111 */ :root { --a: #222; --b: #444444; }' );
} );

test( 'counts each pair once', () => assert.equal( allPairs( readPalette( '#000\n#fff\n#f00\n#0f0' ).colors ).length, 6 ) );

test( 'warns when a fix breaks another pair', () => {
	const { colors } = readPalette( 'Black #000\nWhite #fff\nGray #808080' );
	const darker = closestShade( colors[ 2 ].rgb, WHITE, 'body' );
	assert.deepEqual( impact( colors, colors[ 2 ], darker.rgb, 'body' ), { gained: [ 'White' ], lost: [] } );
	assert.deepEqual( impact( colors, colors[ 2 ], rgb( '#333' ), 'body' ), { gained: [ 'White' ], lost: [ 'Black' ] } );
} );

test( 'the command fails, passes and explains bad input', () => {
	const folder = mkdtempSync( join( tmpdir(), 'contrast-' ) );
	const run = ( css, pairs ) => {
		writeFileSync( join( folder, 'brand.css' ), css );
		writeFileSync( join( folder, 'pairs.json' ), JSON.stringify( pairs ) );
		return spawnSync( process.execPath, [ fileURLToPath( new URL( '../check.mjs', import.meta.url ) ), join( folder, 'brand.css' ), join( folder, 'pairs.json' ) ], { encoding: 'utf8' } );
	};
	const css = '--ink: #222; --paper: #fff; --mist: #bbb;';
	assert.equal( run( css, [ { text: 'Ink', background: 'Paper' } ] ).status, 0 );
	const fail = run( css, [ { text: 'Mist', background: 'Paper' } ] );
	assert.equal( fail.status, 1 );
	assert.match( fail.stdout, /Closest Mist that passes: #[0-9a-f]{6}/ );
	assert.equal( run( css, [ { text: 'Nope', background: 'Paper' } ] ).status, 2 );
	assert.equal( run( css, [ { text: 'Ink', background: 'Paper', use: 'toString' } ] ).status, 2 );
	assert.equal( run( css, [] ).status, 2 );
	rmSync( folder, { recursive: true } );
} );
