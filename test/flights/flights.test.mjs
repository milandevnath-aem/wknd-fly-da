import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterFlights, destinationCodes } from '../../scripts/flights.js';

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

const airports = [
  { code: 'WAW', city: 'Warsaw', country: 'Poland' },
  { code: 'JFK', city: 'New York', country: 'United States' },
  { code: 'ORD', city: 'Chicago', country: 'United States' },
  { code: 'CUN', city: 'Cancún', country: 'Mexico' },
  { code: 'TQO', city: 'Tulum', country: 'Mexico' },
];

test('destinationCodes matches a country slug to all its airports', () => {
  assert.deepEqual(destinationCodes(airports, 'mexico'), ['CUN', 'TQO']);
  assert.deepEqual(destinationCodes(airports, 'united-states'), ['JFK', 'ORD']);
});

test('destinationCodes matches a city slug, codes, and a list', () => {
  assert.deepEqual(destinationCodes(airports, 'chicago'), ['ORD']);
  assert.deepEqual(destinationCodes(airports, 'cun, waw'), ['CUN', 'WAW']);
});

test('destinationCodes returns empty for unknown places', () => {
  assert.deepEqual(destinationCodes(airports, 'adrenaline-rush'), []);
  assert.deepEqual(destinationCodes(airports, ''), []);
});
