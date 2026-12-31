( () => {
	const __ = window.wp?.i18n?.__ ?? ( ( text ) => text );
	const make = ( tag, props = {}, ...children ) => {
		const node = Object.assign( document.createElement( tag ), props );
		node.append( ...children );
		return node;
	};

	const post = async ( endpoint, question ) => {
		const response = await fetch( endpoint, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify( { question } ),
		} );
		if ( ! response.ok ) throw new Error( `Request failed: ${ response.status }` );
		return response.json();
	};

	document.querySelectorAll( '.clinic-faq' ).forEach( ( root ) => {
		const form = root.querySelector( 'form' );
		const reply = root.querySelector( '.clinic-faq__reply' );
		const { contact, endpoint } = root.dataset;
		let latest = 0;

		const show = ( { kind, heading, text, note, link, suggestions = [] } ) => {
			const card = make( 'div', { className: `clinic-faq__card is-${ kind }` }, make( 'h3', { textContent: heading } ), make( 'p', { className: 'clinic-faq__text', textContent: text } ) );
			if ( note ) card.append( make( 'p', { className: 'clinic-faq__note', textContent: note } ) );
			if ( link ) card.append( make( 'p', {}, make( 'a', { href: link, textContent: __( 'More details', 'clinic-faq-assistant' ) } ) ) );
			if ( contact && [ 'unknown', 'private', 'advice', 'error' ].includes( kind ) ) {
				card.append( make( 'p', {}, make( 'a', { href: contact, textContent: __( 'Contact the front desk', 'clinic-faq-assistant' ) } ) ) );
			}
			if ( suggestions.length ) {
				card.append(
					make( 'p', { className: 'clinic-faq__near', textContent: __( 'Were you asking one of these?', 'clinic-faq-assistant' ) } ),
					make( 'div', { className: 'clinic-faq__suggestions' }, ...suggestions.map( ( question ) => make( 'button', { type: 'button', textContent: question, onclick: () => {
						form.elements.question.focus(); // This button is about to be replaced.
						ask( question );
					} } ) ) )
				);
			}
			reply.replaceChildren( card );
		};

		const ask = async ( question ) => {
			const turn = ++latest;
			form.elements.question.value = question;
			reply.setAttribute( 'aria-busy', 'true' );
			let result;
			try {
				result = await ( window.clinicFaqDemo ?? ( ( text ) => post( endpoint, text ) ) )( question );
			} catch {
				result = { kind: 'error', heading: __( 'The assistant isn\'t available right now', 'clinic-faq-assistant' ), text: __( 'Try again in a moment, or look through the full list of answers below.', 'clinic-faq-assistant' ) };
			}
			if ( turn !== latest ) return; // A newer question is on its way.
			show( result );
			reply.removeAttribute( 'aria-busy' );
		};

		form.hidden = false;
		form.addEventListener( 'submit', ( event ) => {
			event.preventDefault();
			const question = form.elements.question.value.trim();
			if ( question.length > 1 ) ask( question );
		} );
		root.addEventListener( 'clinic-faq-ask', ( event ) => ask( event.detail ) );
	} );
} )();
