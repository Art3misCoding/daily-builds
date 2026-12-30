( function ( wp ) {
	'use strict';

	const { blocks, element, blockEditor, components, serverSideRender, i18n } = wp;
	const { createElement: el, Fragment } = element;
	const { InspectorControls, useBlockProps } = blockEditor;
	const { PanelBody, TextControl, RangeControl, CheckboxControl, Disabled } = components;
	const { __ } = i18n;
	const WEEKDAYS = [ 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday' ];

	blocks.registerBlockType( 'brettwarnebold/clinic-availability', {
		edit( { attributes, setAttributes } ) {
			const text = ( key, label, type = 'text', help ) =>
				el( TextControl, { key, label, type, help, value: attributes[ key ], onChange: ( value ) => setAttributes( { [ key ]: value } ) } );
			const range = ( key, label, min, max, step = 1 ) =>
				el( RangeControl, { key, label, min, max, step, value: attributes[ key ], onChange: ( value ) => setAttributes( { [ key ]: value } ) } );
			const toggleDay = ( day, open ) =>
				setAttributes( { openWeekdays: open ? [ ...attributes.openWeekdays, day ].sort() : attributes.openWeekdays.filter( ( d ) => d !== day ) } );

			return el( Fragment, null,
				el( InspectorControls, null,
					el( PanelBody, { title: __( 'Content', 'clinic-availability-block' ) },
						text( 'heading', __( 'Heading', 'clinic-availability-block' ) ),
						text( 'bookingUrl', __( 'Booking page URL', 'clinic-availability-block' ), 'url', __( 'The chosen time is added to this link.', 'clinic-availability-block' ) )
					),
					el( PanelBody, { title: __( 'Office hours', 'clinic-availability-block' ) },
						text( 'opens', __( 'Opens', 'clinic-availability-block' ), 'time' ),
						text( 'closes', __( 'Closes', 'clinic-availability-block' ), 'time' ),
						text( 'breakStart', __( 'Break starts', 'clinic-availability-block' ), 'time' ),
						text( 'breakEnd', __( 'Break ends', 'clinic-availability-block' ), 'time' ),
						WEEKDAYS.map( ( label, i ) => el( CheckboxControl, { key: label, label, checked: attributes.openWeekdays.includes( i + 1 ), onChange: ( open ) => toggleDay( i + 1, open ) } ) ),
						text( 'closedDates', __( 'Closed dates', 'clinic-availability-block' ), 'text', '2027-01-01, 2027-05-31' )
					),
					el( PanelBody, { title: __( 'Appointments', 'clinic-availability-block' ), initialOpen: false },
						range( 'slotMinutes', __( 'Minutes per visit', 'clinic-availability-block' ), 10, 120, 5 ),
						range( 'capacity', __( 'Patients per time', 'clinic-availability-block' ), 1, 10 ),
						range( 'noticeHours', __( 'Hours of notice', 'clinic-availability-block' ), 0, 72 ),
						range( 'daysAhead', __( 'Days to show', 'clinic-availability-block' ), 1, 31 )
					)
				),
				el( 'div', useBlockProps(), el( Disabled, null, el( serverSideRender, { block: 'brettwarnebold/clinic-availability', attributes } ) ) )
			);
		},
	} );
} )( window.wp );
