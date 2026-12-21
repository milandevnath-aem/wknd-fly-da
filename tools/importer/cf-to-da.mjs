#!/usr/bin/env node
/*
 * One-off import of the WKND Fly content fragments (exported to cf-export.json)
 * into DA structured content, then preview. Not served: tools/importer/ is in .hlxignore.
 *
 * Usage: DA_TOKEN=<ims token> node tools/importer/cf-to-da.mjs [--dry-run]
 * The token is read from the env (or ~/.aem/da-token.json) and is never written anywhere.
 */
/* eslint-disable no-await-in-loop, no-restricted-syntax, no-console */
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const ORG = 'milandevnath-aem';
const REPO = 'wknd-fly-da';
const PUBLISH = 'https://publish-p35437-e2207568.adobeaemcloud.com';
const DRY = process.argv.includes('--dry-run');

const data = JSON.parse(readFileSync(new URL('./cf-export.json', import.meta.url), 'utf8'));
const token = process.env.DA_TOKEN
  || JSON.parse(readFileSync(join(homedir(), '.aem/da-token.json'), 'utf8')).access_token;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');
const row = (key, value) => `<div><div><h3>${key}</h3></div><div>${value}</div></div>`;
const doc = (inner) => `<body><header></header><main><div>${inner}</div></main><footer></footer></body>`;

/** Old AEM page paths in CTA links → new site paths. */
const mapUrl = (url) => url
  .replace(/^\/content\/wknd-(sky|fly)\/language-masters\/en/, '/en')
  .replace(/\.html$/, '') || '/en';

/** A structured-content doc in the da.live form format (as Luma's product docs). */
function scDoc(title, schema, fields, image) {
  const rows = Object.entries(fields).map(([k, v]) => row(k, `<p>${esc(v)}</p>`));
  rows.push(row('bannerimage', '<p>self://#bannerimage-1</p>'));
  return doc(
    `<div class="da-form">${row('title', `<p>${esc(title)}</p>`)}${row('x-schema-name', `<p>${schema}</p>`)}</div>`
    + `<div class="${schema}">${rows.join('')}</div>`
    + `<div class="bannerimage bannerimage-1">${row('src', `<p><img src="${PUBLISH}${image.src}" alt="${esc(image.alt)}"></p>`)}${row('alt', `<p>${esc(image.alt)}</p>`)}</div>`,
  );
}

const IMAGE = { $ref: 'https://headless.adobe.net/schemas/shared/image/versions/1.1.0', title: 'Banner image' };
const str = (title) => ({ type: 'string', title });
const schemas = {
  flight: {
    title: 'Flight',
    required: ['id', 'flightFromShortName', 'flightToShortName'],
    properties: {
      id: str('Id'),
      flightFromShortName: str('From (airport code)'),
      flightFromFullName: str('From (city)'),
      flightToShortName: str('To (airport code)'),
      flightToFullName: str('To (city)'),
      departureTime: str('Departure time'),
      arrivalTime: str('Arrival time'),
      flightClass: { type: 'string', title: 'Class', enum: ['Standard', 'Business'] },
      flightPrice: { type: 'number', title: 'Price', minimum: 0 },
      bannerimage: IMAGE,
    },
  },
  promotion: {
    title: 'Promotion',
    required: ['title'],
    properties: {
      title: str('Title'),
      subtitle: str('Subtitle'),
      description: str('Description'),
      ctalabel: str('CTA label'),
      ctaurl: str('CTA URL'),
      bannerimage: IMAGE,
    },
  },
};

async function put(path, body, type) {
  if (DRY) return console.log('dry', path, body.length);
  const form = new FormData();
  form.append('data', new Blob([body], { type }));
  const resp = await fetch(`https://admin.da.live/source/${ORG}/${REPO}${path}`, {
    method: 'PUT', headers: { Authorization: `Bearer ${token}` }, body: form,
  });
  if (!resp.ok) throw new Error(`PUT ${path}: ${resp.status}`);
  return console.log('put', resp.status, path);
}

async function preview(path) {
  if (DRY) return;
  const resp = await fetch(`https://admin.hlx.page/preview/${ORG}/${REPO}/main${path}`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}` },
  });
  console.log('preview', resp.status, path, resp.ok ? '' : resp.headers.get('x-error'));
}

const pages = [];

for (const [name, schema] of Object.entries(schemas)) {
  const json = JSON.stringify({ $schema: 'https://json-schema.org/draft/2020-12/schema', type: 'object', ...schema }, null, 2);
  await put(`/.da/forms/schemas/${name}.html`, doc(`<pre><code>${esc(json)}</code></pre>`), 'text/html');
}

for (const values of data.flights) {
  const [name, ...rest] = values;
  const f = Object.fromEntries(data.flightFields.map((k, i) => [k, rest[i]]));
  const { bannerimage, ...fields } = f;
  const alt = `${f.flightFromFullName} to ${f.flightToFullName}`;
  await put(`/data/flights/${name}.html`, scDoc(name, 'flight', fields, { src: bannerimage, alt }), 'text/html');
  pages.push(`/data/flights/${name}`);
}

for (const [name, p] of Object.entries(data.promotions)) {
  const { bannerimage, ...fields } = p;
  fields.ctaurl = mapUrl(fields.ctaurl);
  await put(`/data/promotions/${name}.html`, scDoc(name, 'promotion', fields, { src: bannerimage, alt: p.title }), 'text/html');
  pages.push(`/data/promotions/${name}`);
}

const rows = data.airports.map(([code, city, country]) => ({ code, city, country }));
const sheet = {
  ':type': 'sheet', total: rows.length, limit: rows.length, offset: 0, data: rows,
};
await put('/data/airports.json', JSON.stringify(sheet), 'application/json');
pages.push('/data/airports.json');

for (const path of pages) await preview(path);
