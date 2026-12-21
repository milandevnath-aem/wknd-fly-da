import { readBlockConfig } from '../../scripts/aem.js';
import {
  button, div, form, input, label, option, select,
} from '../../scripts/dom-helpers.js';
import { fetchAirports } from '../../scripts/flights.js';

function field(name, text, control) {
  control.id = `flight-search-${name}`;
  control.name = name;
  return div({ class: `flight-search-field flight-search-${name}` }, label({ for: control.id }, text), control);
}

function airportSelect(airports, placeholder, selected) {
  const el = select(
    { required: '' },
    option({ value: '' }, placeholder),
    ...airports.map((x) => option({ value: x.code }, `${x.city} (${x.code})`)),
  );
  el.value = selected || '';
  return el;
}

function checkbox(name, text) {
  const box = input({ type: 'checkbox', id: `flight-search-${name}`, name });
  return div({ class: 'flight-search-option' }, box, label({ for: box.id }, text));
}

/**
 * Flight search: a GET form to the results page (default /en/flights), which the
 * flights block reads as ?from=&to=. Optional author row: `results | /path`.
 * @param {Element} block
 */
export default async function decorate(block) {
  const config = readBlockConfig(block);
  const params = new URLSearchParams(window.location.search);
  const airports = (await fetchAirports()).toSorted((x, y) => x.city.localeCompare(y.city));
  const results = config.results || '/en/flights';

  block.replaceChildren(form(
    { action: results, method: 'get' },
    div(
      { class: 'flight-search-fields' },
      field('from', 'From', airportSelect(airports, 'From', params.get('from'))),
      field('to', 'To', airportSelect(airports, 'To', params.get('to'))),
      field('date', 'Date', input({ type: 'date', value: params.get('date') || '' })),
      button({ type: 'submit', class: 'button primary' }, 'Search'),
    ),
    div(
      { class: 'flight-search-options' },
      checkbox('businessTrip', 'Business Trip'),
      checkbox('businessClass', 'Business Class'),
      checkbox('children', 'Travelling with children'),
    ),
  ));
}
