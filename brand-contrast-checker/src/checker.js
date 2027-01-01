/** Checks pairs of brand colors and finds the closest shade that passes. */
import { atLightness, contrast, difference, lightnessOf, toHex } from './color.js';

/** WCAG 2.2 minimums. Large text is 24px and up, or 18.66px and up in bold. */
export const TARGETS = {
	body: { ratio: 4.5, label: 'Body text', level: 'AA' },
	large: { ratio: 3, label: 'Large text and icons', level: 'AA' },
	enhanced: { ratio: 7, label: 'Body text', level: 'AAA' },
};

export const passes = ( ratio, use ) => ratio >= TARGETS[ use ].ratio;

/** The strongest use a ratio allows. */
export const grade = ( ratio ) => [ 'enhanced', 'body', 'large' ].find( ( use ) => passes( ratio, use ) ) ?? 'none';

/**
 * The closest shade of `color` that passes against `other`, or null if no shade can.
 * It tries lighter and darker shades of the same hue. Each one is checked as the final
 * hex value, because rounding to a hex can push a borderline color back under the line.
 */
export function closestShade( color, other, use ) {
	if ( passes( contrast( color, other ), use ) ) return { rgb: color, hex: toHex( color ), ratio: contrast( color, other ), distance: 0 };

	const start = lightnessOf( color );
	let best = null;
	for ( const direction of [ -1, 1 ] ) {
		for ( let step = 1; step <= 1000; step++ ) {
			const lightness = start + direction * step / 1000;
			if ( lightness < 0 || lightness > 1 ) break;
			const rgb = atLightness( color, lightness );
			const ratio = contrast( rgb, other );
			if ( ! passes( ratio, use ) ) continue;
			const distance = difference( color, rgb );
			if ( ! best || distance < best.distance ) best = { rgb, hex: toHex( rgb ), ratio, distance };
			break;
		}
	}
	return best;
}

/** Every pair once. Contrast is the same whichever color is the text. */
export const allPairs = ( colors ) => colors.flatMap( ( first, at ) => colors.slice( at + 1 ).map( ( second ) => ( { first, second, ratio: contrast( first.rgb, second.rgb ) } ) ) );

/** What changing one color does to its other pairs: which ones start passing and which ones stop. */
export function impact( colors, changed, rgb, use ) {
	const result = { gained: [], lost: [] };
	for ( const other of colors ) {
		if ( other === changed ) continue;
		const before = passes( contrast( changed.rgb, other.rgb ), use );
		const after = passes( contrast( rgb, other.rgb ), use );
		if ( before !== after ) result[ after ? 'gained' : 'lost' ].push( other.name );
	}
	return result;
}
