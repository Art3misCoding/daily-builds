/** Color math: reading CSS colors, WCAG contrast and the OKLCH color space. */

const clamp = ( value, min, max ) => Math.min( max, Math.max( min, value ) );
const number = ( text, whole ) => text.endsWith( '%' ) ? parseFloat( text ) / 100 * whole : parseFloat( text );

const hslToRgb = ( hue, saturation, lightness ) => [ 0, 8, 4 ].map( ( n ) => {
	const k = ( n + hue / 30 ) % 12;
	const a = saturation * Math.min( lightness, 1 - lightness );
	return Math.round( 255 * ( lightness - a * clamp( Math.min( k - 3, 9 - k ), -1, 1 ) ) );
} );

/** Turns #rgb, #rrggbb, rgb() or hsl() into [ r, g, b ]. Returns null for anything else, including see-through colors. */
export function parseColor( text ) {
	const value = text.trim().toLowerCase();
	const hex = value.match( /^#([0-9a-f]{3,8})$/ )?.[ 1 ];
	if ( hex ) {
		if ( ! [ 3, 4, 6, 8 ].includes( hex.length ) ) return null;
		const full = hex.length < 6 ? [ ...hex ].map( ( digit ) => digit + digit ).join( '' ) : hex;
		if ( full.length === 8 && ! full.endsWith( 'ff' ) ) return null;
		return [ 0, 2, 4 ].map( ( at ) => parseInt( full.slice( at, at + 2 ), 16 ) );
	}

	const [ , kind, body ] = value.match( /^(rgb|hsl)a?\(([^()]*)\)$/ ) ?? [];
	const parts = body?.split( /[\s,/]+/ ).filter( Boolean ) ?? [];
	if ( parts.length < 3 || parts.length > 4 ) return null;
	if ( ! parts.every( ( part, at ) => /^-?(\d+\.?\d*|\.\d+)%?$/.test( kind === 'hsl' && at === 0 ? part.replace( 'deg', '' ) : part ) ) ) return null;
	if ( parts[ 3 ] && number( parts[ 3 ], 1 ) < 1 ) return null;
	if ( kind === 'rgb' ) return parts.slice( 0, 3 ).map( ( part ) => Math.round( clamp( number( part, 255 ), 0, 255 ) ) );

	const hue = ( parseFloat( parts[ 0 ] ) % 360 + 360 ) % 360;
	return hslToRgb( hue, ...parts.slice( 1, 3 ).map( ( part ) => clamp( parseFloat( part ) / 100, 0, 1 ) ) );
}

export const toHex = ( rgb ) => '#' + rgb.map( ( channel ) => channel.toString( 16 ).padStart( 2, '0' ) ).join( '' );

const toLinear = ( channel ) => {
	const value = channel / 255;
	return value <= 0.04045 ? value / 12.92 : ( ( value + 0.055 ) / 1.055 ) ** 2.4;
};
const fromLinear = ( value ) => Math.round( 255 * clamp( value <= 0.0031308 ? value * 12.92 : 1.055 * value ** ( 1 / 2.4 ) - 0.055, 0, 1 ) );

const luminance = ( rgb ) => {
	const [ r, g, b ] = rgb.map( toLinear );
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG 2 contrast ratio, from 1 to 21. Never rounded here, because 4.499 is a fail. */
export function contrast( first, second ) {
	const [ dark, light ] = [ luminance( first ), luminance( second ) ].sort( ( a, b ) => a - b );
	return ( light + 0.05 ) / ( dark + 0.05 );
}

/** Cuts the ratio to two decimals instead of rounding, so a fail can't be shown as a pass. */
export const formatRatio = ( ratio ) => ( Math.floor( ratio * 100 + 1e-9 ) / 100 ).toFixed( 2 );

const toOklab = ( rgb ) => {
	const [ r, g, b ] = rgb.map( toLinear );
	const l = Math.cbrt( 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b );
	const m = Math.cbrt( 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b );
	const s = Math.cbrt( 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b );
	return [
		0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
		1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
		0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
	];
};

const oklabToLinear = ( [ lightness, a, b ] ) => {
	const l = ( lightness + 0.3963377774 * a + 0.2158037573 * b ) ** 3;
	const m = ( lightness - 0.1055613458 * a - 0.0638541728 * b ) ** 3;
	const s = ( lightness - 0.0894841775 * a - 1.291485548 * b ) ** 3;
	return [
		4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
		-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
		-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
	];
};

/** How different two colors look. 0 is identical and about 0.02 is just noticeable. */
export function difference( first, second ) {
	const [ a, b ] = [ toOklab( first ), toOklab( second ) ];
	return Math.hypot( a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] );
}

/** The same hue at another lightness. Color strength drops only when a screen can't show it. */
export function atLightness( rgb, lightness ) {
	const [ , a, b ] = toOklab( rgb );
	const at = ( strength ) => oklabToLinear( [ lightness, a * strength, b * strength ] );
	const fits = ( strength ) => at( strength ).every( ( value ) => value >= -0.0001 && value <= 1.0001 );

	let strength = 1;
	if ( ! fits( 1 ) ) {
		let high = 1;
		strength = 0;
		for ( let step = 0; step < 16; step++ ) {
			const middle = ( strength + high ) / 2;
			if ( fits( middle ) ) strength = middle;
			else high = middle;
		}
	}
	return at( strength ).map( fromLinear );
}

export const lightnessOf = ( rgb ) => toOklab( rgb )[ 0 ];
