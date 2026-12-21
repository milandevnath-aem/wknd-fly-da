/*
 * Flight data, migrated from AEM content fragments to DA (see log.md, D3).
 * Flights: one structured-content doc per flight under /data/flights, read via the index.
 * Airports: the /data/airports sheet.
 */

const cache = {};

async function fetchJson(url) {
  if (!cache[url]) {
    cache[url] = fetch(url)
      .then((resp) => (resp.ok ? resp.json() : { data: [] }))
      .then((json) => json.data || [])
      .catch(() => []);
  }
  return cache[url];
}

/** @returns {Promise<object[]>} rows of /data/flights/query-index.json */
export function fetchFlights() {
  return fetchJson('/data/flights/query-index.json?limit=1000');
}

/** @returns {Promise<{code: string, city: string, country: string}[]>} */
export function fetchAirports() {
  return fetchJson('/data/airports.json?limit=1000');
}

/**
 * Filters flights by airport code; an empty criterion matches everything.
 * @param {object[]} flights rows with fromCode and toCode
 * @param {{from?: string, to?: string}} criteria airport codes, any case
 * @returns {object[]}
 */
export function filterFlights(flights, { from, to } = {}) {
  const same = (a, b) => !b || String(a).toUpperCase() === String(b).toUpperCase();
  return flights.filter((f) => same(f.fromCode, from) && same(f.toCode, to));
}

const slug = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '');

/**
 * Airport codes for a destination: a country or city (name or URL slug, e.g. "united-states"),
 * or a comma-separated list of airport codes.
 * @param {{code: string, city: string, country: string}[]} airports
 * @param {string} destination
 * @returns {string[]} codes in airports order; empty when nothing matches
 */
export function destinationCodes(airports, destination) {
  const wanted = String(destination || '').split(',').map(slug).filter(Boolean);
  if (!wanted.length) return [];
  const byCode = wanted.map((w) => airports.find((a) => slug(a.code) === w)?.code).filter(Boolean);
  if (byCode.length === wanted.length) return byCode;
  const codes = airports
    .filter((a) => wanted.includes(slug(a.country)) || wanted.includes(slug(a.city)))
    .map((a) => a.code);
  return [...new Set(codes)];
}
