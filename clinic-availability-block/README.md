# Clinic Availability Block

A WordPress block that shows a clinic's open appointment times for the days ahead. The office sets its hours, breaks, closures and visit length in the editor. Patients see the next opening first and can filter by morning or afternoon.

![Clinic Availability Block showing a week of appointment times](https://brettwarnebold.com/wp-content/uploads/2026/12/Clinic-Availability-Block-Lab-Project-By-Brett-Warnebold.webp)

- [View the demo](https://art3miscoding.github.io/daily-builds/clinic-availability-block/demo/)
- Built with PHP, JavaScript and CSS, with no build step
- Needs WordPress 6.4 and PHP 8.0

## How It Works

1. **The schedule is worked out in PHP.** `Clinic_Schedule` walks each open day from opening to closing in visit-length steps. A visit that would run into the lunch break moves to the end of it, and nothing runs past closing.
2. **Bookings are counted against capacity.** The block asks for bookings through the `clinic_availability_booked` filter, so it can sit on top of any booking system. It only receives counts, never patient details.
3. **The server renders the list.** Times are in the page's HTML, so they show without JavaScript and work with a screen reader.
4. **A cached page still shows fresh times.** Most client sites use full-page caching, which would freeze the openings. A small script asks a REST route for the current list after the page loads. If that request fails, the original list stays.
5. **Times follow the clinic's clock.** Every slot is built in the site's time zone, so 9 AM stays 9 AM when the clocks change.

## Use It

1. Copy the `clinic-availability-block` folder into `wp-content/plugins` and activate it.
2. Add the **Clinic Availability** block to a page.
3. Set the hours and the booking page URL in the sidebar. The chosen time is added to that link as `?start=`.

Connect your bookings:

```php
add_filter( 'clinic_availability_booked', function ( $booked ) {
	$booked['2027-01-05 09:30'] = 1; // One booking at 9:30.
	return $booked;
} );
```

## Tests

```
php tests/run.php
```

The tests cover breaks, closing time, notice periods, holidays, capacity, bad settings and a daylight saving change.

## Credits

The starting idea was freeCodeCamp's [Build an Availability Table](https://www.freecodecamp.org/learn) lab. This version adds scheduling rules, bookings, an editor and caching support for a working WordPress site.

Licensed under GPL-2.0-or-later.
