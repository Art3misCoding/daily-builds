/** Checks that the demo's engine gives the same results as the PHP one. Run with: node --test tests/run.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Engine, inReview } from '../demo/engine.js';

const read = ( file ) => JSON.parse( readFileSync( new URL( `../${ file }`, import.meta.url ) ) );
const sample = read( 'sample-answers.json' );
const engine = new Engine( read( 'rules.json' ), inReview( sample.answers, sample.today ) );

for ( const { ask, kind, id = null } of read( 'tests/cases.json' ) ) {
	test( ask, () => {
		const result = engine.respond( ask );
		assert.deepEqual( [ result.kind, result.id ], [ kind, id ] );
	} );
}

test( 'suggests close questions', () => assert.deepEqual( engine.respond( 'Does insurance cover dry needling?' ).suggestions, [ '3' ] ) );
