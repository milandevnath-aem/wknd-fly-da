import { createOptimizedPicture, readBlockConfig, toClassName } from '../../scripts/aem.js';
import {
  a, div, h2, li, p, span, ul,
} from '../../scripts/dom-helpers.js';
import {
  fetchAirports, fetchFlights, filterFlights, destinationCodes,
} from '../../scripts/flights.js';
import { cartFromTrip, flightVars } from '../../scripts/form-data-layer.js';
import { dispatchCustomEvent } from '../../scripts/custom-events.js';

// same key as the source site, so a checkout form reading the trip keeps working
const TRIP_KEY = 'project_selected_flights';
const CHECKOUT = '/en/checkout';

/**
 * Which flights to show:
 * 1. a `destination` row (country, city or airport codes),
 * 2. else a destination page path (/en/destinations/<country-or-city>),
 * 3. else ?from=&to= search params.
 */
function criteria(config, airports) {
  const page = window.location.pathname.match(/\/destinations\/([^/.]+)/)?.[1];
  const destination = config.destination || page;
  if (destination) {
    const names = destination.split(',').map((s) => s.trim());
    const place = airports.find((x) => names.includes(x.code))?.country || names[0];
    return { codes: destinationCodes(airports, destination), title: place.replace(/-/g, ' ') };
  }
  const params = new URLSearchParams(window.location.search);
  return { from: params.get('from') || '', to: params.get('to') || '' };
}

function selectFlight(flight) {
  let trip = [];
  try { trip = JSON.parse(localStorage.getItem(TRIP_KEY)) || []; } catch { /* reset */ }
  trip.push(flight);
  localStorage.setItem(TRIP_KEY, JSON.stringify(trip));
  // the cart and flight variables Launch reads at checkout, as on the source site
  window.updateDataLayer?.({ cart: cartFromTrip(trip), ...flightVars(flight) });
}

function card(flight, event, checkout) {
  const price = Number(flight.price) || 0;
  const image = flight.image ? new URL(flight.image).pathname : '';
  const select = a({ class: 'button primary', href: `${checkout}?flight=${encodeURIComponent(flight.id)}` }, 'Select');
  select.addEventListener('click', (e) => {
    selectFlight(flight);
    // Ctrl/Cmd/Shift-click opens a new tab and keeps this page, and without Launch the event
    // is queued for the next page: either way the link may go at once.
    const sent = dispatchCustomEvent(event);
    if (!sent || e.ctrlKey || e.metaKey || e.shiftKey) return;
    // With Launch, leaving the page would cancel the Web SDK call: wait 2 s, as the source does.
    e.preventDefault();
    setTimeout(() => { window.location.href = select.href; }, 2000);
  });
  return li(
    { class: 'flights-card' },
    div({ class: 'flights-card-image' }, image ? createOptimizedPicture(image, `${flight.to}`, false, [{ width: '400' }]) : ''),
    div(
      { class: 'flights-card-route' },
      p({ class: 'flights-card-cities' }, `${flight.from} (${flight.fromCode}) to ${flight.to} (${flight.toCode})`),
      p(
        { class: 'flights-card-codes' },
        span(flight.fromCode),
        span({ class: 'flights-card-line', 'aria-hidden': 'true' }),
        span(flight.toCode),
      ),
      p({ class: 'flights-card-times' }, `${flight.departureTime} — ${flight.arrivalTime}`),
    ),
    div(
      { class: 'flights-card-price' },
      p({ class: 'flights-card-class' }, flight.flightClass),
      p({ class: 'flights-card-amount' }, `$${price.toFixed(2)}`),
      p({ class: 'button-container' }, select),
    ),
  );
}

/**
 * Flight list from /data/flights (DA structured content, see scripts/flights.js).
 * Optional author rows: `destination | <country, city or airport codes>` and
 * `event | <Launch event>` fired on Select (default flight.selected, as on the source site),
 * `checkoutpath | <page>` Select goes to (default /en/checkout), `custom-class | <classes>`.
 * @param {Element} block
 */
export default async function decorate(block) {
  const config = readBlockConfig(block);
  // every row is always present for UE; "NA" means not set
  Object.keys(config).forEach((k) => { if (/^na$/i.test(config[k])) delete config[k]; });
  (config['custom-class'] || '').split(/[\s,]+/).map(toClassName).filter(Boolean)
    .forEach((cls) => block.classList.add(cls));
  block.textContent = '';
  const [flights, airports] = await Promise.all([fetchFlights(), fetchAirports()]);
  const city = (code) => airports.find((x) => x.code === code.toUpperCase())?.city || code;
  const c = criteria(config, airports);

  let list;
  let title;
  if (c.codes) {
    list = flights.filter((f) => c.codes.includes(f.toCode));
    title = `Flights to ${c.title.replace(/\b\w/g, (ch) => ch.toUpperCase())}`;
  } else {
    list = (c.from || c.to) ? filterFlights(flights, c) : [];
    title = c.from
      ? `One-way connections from ${city(c.from)} to ${city(c.to)}`
      : `Flights to ${city(c.to)}`;
  }

  if (!list.length) {
    block.append(div(
      { class: 'flights-empty' },
      p(c.codes || c.to ? `No ${title.charAt(0).toLowerCase()}${title.slice(1)} right now.` : 'Choose where you fly from and to.'),
      p({ class: 'button-container' }, a({ class: 'button secondary', href: '/' }, 'Back to search')),
    ));
    return;
  }

  block.append(
    h2({ class: 'flights-title' }, title),
    p({ class: 'flights-disclaimer' }, 'Presented fares are per passenger, including fees and taxes. Additional services and amenities may vary per flight or change over time.'),
    ul({ class: 'flights-list' }, ...list.map((f) => card(f, config.event || 'flight.selected', config.checkoutpath || CHECKOUT))),
  );
}
