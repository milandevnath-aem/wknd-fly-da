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

/** Adds the airport options to a select and picks `selected` once they are there. */
function fillAirports(el, airports, selected) {
  el.append(...airports.map((x) => option({ value: x.code }, `${x.city} (${x.code})`)));
  el.value = selected || '';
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
export default function decorate(block) {
  const config = readBlockConfig(block);
  const params = new URLSearchParams(window.location.search);
  const results = config.results || '/en/flights';
  const from = select({ required: '' }, option({ value: '' }, 'From'));
  const to = select({ required: '' }, option({ value: '' }, 'To'));

  // Not awaited: the form shows at once and the page's next sections (often the LCP
  // hero) don't wait for airports.json; the options arrive a moment later.
  fetchAirports().then((list) => {
    const airports = list.toSorted((x, y) => x.city.localeCompare(y.city));
    // the source's defaults: Warsaw to Tulum until the visitor picks other airports
    fillAirports(from, airports, params.get('from') || 'WAW');
    fillAirports(to, airports, params.get('to') || 'TQO');
  });

  block.replaceChildren(form(
    { action: results, method: 'get' },
    div(
      { class: 'flight-search-fields' },
      field('from', 'From', from),
      field('to', 'To', to),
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
