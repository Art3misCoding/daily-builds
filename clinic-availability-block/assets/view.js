/**
 * Two small upgrades to the server-rendered list:
 * 1. Fetch fresh times, because the page itself may come from a full-page cache.
 * 2. Filter by morning or afternoon.
 * Without JavaScript the block still works.
 */
( function () {
	'use strict';

	const FILTERS = [ [ 'all', 'All times' ], [ 'morning', 'Morning' ], [ 'afternoon', 'Afternoon' ] ];

	function applyFilter( block, value ) {
		block.querySelectorAll( '[data-half]' ).forEach( ( slot ) => {
			slot.parentElement.hidden = value !== 'all' && slot.dataset.half !== value;
		} );
		block.querySelectorAll( '.clinic-availability__slots' ).forEach( ( list ) => {
			const empty = ! list.querySelector( 'li:not([hidden])' );
			let note = list.nextElementSibling;
			if ( empty && ! note ) {
				note = document.createElement( 'p' );
				note.className = 'clinic-availability__note';
				note.textContent = `No ${ value } times`;
				list.after( note );
			} else if ( note ) {
				note.hidden = ! empty;
				note.textContent = `No ${ value } times`;
			}
		} );
	}

	function addFilters( block ) {
		const group = document.createElement( 'fieldset' );
		const name = block.querySelector( '.clinic-availability__title' ).id + '-filter';
		group.className = 'clinic-availability__filters';
		group.innerHTML = '<legend class="screen-reader-text">Show times</legend>';
		FILTERS.forEach( ( [ value, label ] ) => {
			const item = document.createElement( 'label' );
			const input = document.createElement( 'input' );
			input.type = 'radio';
			input.name = name;
			input.value = value;
			input.checked = value === 'all';
			item.append( input, document.createElement( 'span' ) );
			item.lastChild.textContent = label;
			group.append( item );
		} );
		group.addEventListener( 'change', ( event ) => applyFilter( block, event.target.value ) );
		block.querySelector( '[data-days]' ).before( group );
	}

	async function refresh( block ) {
		const { endpoint, settings } = block.dataset;
		if ( ! endpoint ) {
			return;
		}
		const url = new URL( endpoint );
		url.searchParams.set( 'settings', settings );
		try {
			const response = await fetch( url );
			if ( ! response.ok ) {
				return;
			}
			const days = block.querySelector( '[data-days]' );
			// Leave the list alone while someone is tabbing through it.
			if ( days.contains( document.activeElement ) ) {
				return;
			}
			days.innerHTML = ( await response.json() ).html;
			applyFilter( block, block.querySelector( 'input:checked' ).value );
		} catch {
			// Offline or blocked: the server-rendered times stay on screen.
		}
	}

	document.querySelectorAll( '.clinic-availability' ).forEach( ( block ) => {
		addFilters( block );
		refresh( block );
	} );
} )();
