import { readBlockConfig, toClassName } from '../../scripts/aem.js';
import {
  button, div, form, input, label, option, select,
} from '../../scripts/dom-helpers.js';
import { fetchAirports } from '../../scripts/flights.js';
import { dispatchCustomEvent } from '../../scripts/custom-events.js';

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

/** The search as the source site puts it in the data layer: codes, ISO date, y/n options. */
function pushSearch(el) {
  const date = el.date.value || new Date().toISOString().slice(0, 10);
  window.updateDataLayer?.({
    from: el.from.value,
    to: el.to.value,
    date: window.getDataLayerDate(date),
    options: {
      businessTrip: window.getDataLayerYesNo(el.businessTrip.checked),
      businessClass: window.getDataLayerYesNo(el.businessClass.checked),
      familyTrip: window.getDataLayerYesNo(el.children.checked),
    },
  });
}

/**
 * Flight search: a GET form to the results page (default /en/flights), which the
 * flights block reads as ?from=&to=. Optional author rows: `results | /path` and
 * `event | <Launch event>` (default flight.search, as on the source site).
 * @param {Element} block
 */
export default function decorate(block) {
  const config = readBlockConfig(block);
  // every row is always present for UE; "NA" means not set
  Object.keys(config).forEach((k) => { if (/^na$/i.test(config[k])) delete config[k]; });
  (config['custom-class'] || '').split(/[\s,]+/).map(toClassName).filter(Boolean)
    .forEach((cls) => block.classList.add(cls));
  const params = new URLSearchParams(window.location.search);
  const results = config.results || '/en/flights';
  const from = select({ required: '' }, option({ value: '' }, 'From'));
  const to = select({ required: '' }, option({ value: '' }, 'To'));

  // Not awaited: the form shows at once and the page's next sections (often the LCP
  // hero) don't wait for airports.json; the options arrive a moment later.
  const searchForm = form(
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
  );
  block.replaceChildren(searchForm);

  fetchAirports().then((list) => {
    const airports = list.toSorted((x, y) => x.city.localeCompare(y.city));
    // the source's defaults: Warsaw to Tulum until the visitor picks other airports
    fillAirports(from, airports, params.get('from') || 'WAW');
    fillAirports(to, airports, params.get('to') || 'TQO');
    pushSearch(searchForm.elements);
  });
  searchForm.addEventListener('change', () => pushSearch(searchForm.elements));
  searchForm.addEventListener('submit', (e) => {
    pushSearch(searchForm.elements);
    // Without Launch the event is queued and sent on the results page: submit at once.
    if (!dispatchCustomEvent(config.event || 'flight.search')) return;
    // With Launch, leaving the page would cancel the Web SDK call: wait 2 s, as the source does.
    e.preventDefault();
    setTimeout(() => searchForm.submit(), 2000);
  });
}
