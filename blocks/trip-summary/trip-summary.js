import {
  div, h3, li, p, span, ul,
} from '../../scripts/dom-helpers.js';
import { fetchFlights } from '../../scripts/flights.js';

const TRIP_KEY = 'project_selected_flights';

/** The trip the flights block saved, plus `?flight=<id>` when it came by link only. */
async function tripFlights() {
  let trip = [];
  try { trip = JSON.parse(localStorage.getItem(TRIP_KEY)) || []; } catch { /* empty trip */ }
  const id = new URLSearchParams(window.location.search).get('flight');
  if (id && !trip.some((f) => f.id === id)) {
    const flight = (await fetchFlights()).find((f) => f.id === id);
    if (flight) trip.push(flight);
  }
  return trip;
}

const money = (n) => `$${n.toFixed(2)}`;
const row = (label, value, cls = '') => div({ class: `trip-summary-row ${cls}` }, span(label), span(value));

/**
 * Trip summary for the checkout page: the selected flights and the trip total.
 * Sits next to "Form (checkout)" in the same section. No author rows.
 * @param {Element} block
 */
export default async function decorate(block) {
  const trip = await tripFlights();
  const total = trip.reduce((sum, f) => sum + (Number(f.price) || 0), 0);

  const flights = trip.length
    ? ul(...trip.map((f) => li(
      p({ class: 'trip-summary-route' }, `${f.from} (${f.fromCode}) to ${f.to} (${f.toCode})`),
      p(`${f.departureTime} – ${f.arrivalTime} · ${f.flightClass}`),
      p({ class: 'trip-summary-price' }, money(Number(f.price) || 0)),
    )))
    : p({ class: 'trip-summary-empty' }, 'No flights in your trip yet. Choose a flight first.');

  block.replaceChildren(
    div({ class: 'trip-summary-flights' }, h3('Your flights'), flights),
    div(
      { class: 'trip-summary-total' },
      h3('Trip Total'),
      row('Passengers', '1'),
      row('Flights', money(total)),
      row('Taxes', 'included'),
      row('Total', money(total), 'trip-summary-grand'),
    ),
  );
}
