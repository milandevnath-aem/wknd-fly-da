import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterFlights } from '../../scripts/flights.js';

const flights = [
  { fromCode: 'WAW', toCode: 'AMS' },
  { fromCode: 'WAW', toCode: 'CDG' },
];

test('matches from and to, case-insensitive', () => {
  assert.equal(filterFlights(flights, { from: 'waw', to: 'AMS' }).length, 1);
});

test('matches on to alone', () => {
  assert.deepEqual(filterFlights(flights, { to: 'CDG' }), [flights[1]]);
});

test('no match returns empty array', () => {
  assert.deepEqual(filterFlights(flights, { from: 'LHR' }), []);
});

test('no criteria returns all flights', () => {
  assert.equal(filterFlights(flights, {}).length, 2);
});
