/* global globalThis */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// aem.js (imported by the block) runs its setup on import: give it just enough of a page
globalThis.window = { location: new URL('https://example.com/'), origin: 'https://example.com' };
globalThis.document = { querySelector: () => null };
const { SCHEMA, readConfig } = await import('../../blocks/hero-v2/hero-v2.js');

// minimal stand-ins for the block DOM: readConfig only reads children and textContent
const cell = (text) => ({ textContent: text });
const block = (rows) => ({ children: rows.map(([k, v]) => ({ children: [cell(k), cell(v)] })) });

test('SCHEMA row order matches the UE model', () => {
  const model = JSON.parse(readFileSync(new URL('../../ue/models/blocks/hero-v2.json', import.meta.url)));
  const keys = [...model.definitions[0].plugins.da.unsafeHTML.matchAll(/<div><div><p>([\w-]+)<\/p><\/div>/g)]
    .map((m) => m[1]);
  assert.deepEqual(keys, SCHEMA.map((f) => f.key));
});

test('NA and empty rows fall back to the parent defaults', () => {
  const { config } = readConfig(block(SCHEMA.map((f) => [f.key, 'NA'])));
  assert.equal(config.herolayout, 'overlay');
  assert.equal(config.enableunderline, 'true');
  assert.equal(config.mobilecardstyle, 'overlay');
  assert.equal(config.link, '');
  assert.equal(config.ctastyle, '');
});

test('labels win over position, option names map to values', () => {
  const { config } = readConfig(block([['Hero Layout Style', 'Image Left'], ['Card Type', 'Image and text below']]));
  assert.equal(config.herolayout, 'image-left');
  assert.equal(config.mobilecardstyle, 'stacked');
});

test('empty labels are read by row position', () => {
  const rows = SCHEMA.map(() => ['', 'NA']);
  rows[2][1] = 'image-right';
  rows[9][1] = '500px';
  const { config } = readConfig(block(rows));
  assert.equal(config.herolayout, 'image-right');
  assert.equal(config.height, '500px');
});

test('invalid select values fall back to the default', () => {
  const { config } = readConfig(block([['herolayout', 'diagonal']]));
  assert.equal(config.herolayout, 'overlay');
});
