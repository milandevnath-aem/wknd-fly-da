# WKND Fly → AEM DA Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Record every decision and change in `/log.md` (newest entry on top) as you go.

**Goal:** Rebuild https://wknd-fly.adobedemosystem.com/ as a Document Authoring (da.live) site on `milandevnath-aem/wknd-fly-da`, with the same URLs and look, AEM Forms for every form, and DA structured data in place of AEM content fragments.

**Architecture:** Code = this repo (RefDemo-DA fork, already has most common blocks). Content = DA (`https://da.live/#/milandevnath-aem/wknd-fly-da`). Look = one theme file `styles/wknd-fly-theme.css`, scoped to `body.wknd-fly-theme`, switched on by page metadata `theme = wknd-fly-theme`. Forms = Adaptive Forms authored in AEM (`/content/forms/af/wknd-fly-forms/*`), published to Edge Delivery, embedded in DA pages by the AEM Forms `form` block (Luma pattern). Data that came from content fragments = DA structured content documents + query index, read in the browser (Luma `products.js` pattern, existing `structured-teaser` block).

**Tech Stack:** Edge Delivery Services, DA (da.live, da-sc structured content), AEM Forms (Edge Delivery Services forms, Universal Editor), vanilla JS/CSS, AEM CLI.

**Spec:** user request of 2026-12-21 (in conversation) + `/log.md` "Inventory" entry.

## Reference sources

| What | Where |
|---|---|
| Source site (visual + content truth) | https://wknd-fly.adobedemosystem.com/ (EDS xwalk; `.plain.html` works) |
| Source block code (xwalk) | https://github.com/harshal759/wknd-fly (`blocks/flights`, `flight-search`, `content-fragment`, `join-us`, `sign-in`, `checkout`, `confirmation`, `create-account`, `map`; theme `styles/industry-specific/fly-theme/fly-theme.css`) |
| Source content in target AEM | `https://author-p35437-e2207568.adobeaemcloud.com` → `/content/wknd-fly/language-masters/en` (EDS config owner/repo `harshal759/wknd-fly`) |
| AEM Forms (already exist) | `/content/forms/af/wknd-fly-forms/{join-us,sign-in,create-account,checkout,flight-search}` (assets in `/content/dam/formsanddocuments/wknd-fly-forms`) |
| Content fragments | `/content/dam/wknd-fly/en/fragments/{flight-details,promotions,brand-themes,…}` |
| DA reference migration | https://github.com/harshal759/luma-aem-forms, https://da.live/#/harshal759/luma-aem-forms, `docs/aem-forms-luma-handoff.md` in that repo |
| Target preview / live | `https://main--wknd-fly-da--milandevnath-aem.aem.page/` / `.aem.live/` |

## Global Constraints

- Theme class name: `wknd-fly-theme` (the request wrote `wknd-fly-thme`; treated as a typo, see log D1). File: `styles/wknd-fly-theme.css`, every selector starts with `body.wknd-fly-theme`.
- Every DA page has a `Metadata` block with row `theme | wknd-fly-theme`.
- URLs identical to source: home `/` (DA doc `/index`), all other pages under `/en/...`. Only English (source publishes only `en`).
- Forms only via AEM Forms; no sheet-driven forms, no hard-coded form JSON in blocks.
- No runtime call to AEM author/publish or the I/O Runtime proxies for content: all CF data lives in DA.
- Never edit `scripts/aem.js`. Mobile-first CSS, breakpoints 600/900/1200px. `npm run lint` clean before each commit.
- Fonts: Adobe Clean Regular/Bold/Light/Black (woff, from source `/fonts/`), fallbacks per `fonts.css` pattern.
- Accent `#1979c3`, text `#131313`, light `#f6f6f6`, link hover `#9a3412`, button radius `25px`, padding `10px 24px`, header/footer white with `#000` text (from source fly-theme).

## Review Focus

1. Flight search with no match (e.g. WAW→JFK has no CF) → `flights` block shows an empty-state message, not a blank section or JS error. (Task 4)
2. Structured-data fetch fails (da-sc / index 404 on localhost) → blocks degrade to empty state, page still renders; theme still applies. (Tasks 3, 4)
3. AEM form fetch blocked by CORS or unpublished form → `form` block shows a link fallback instead of throwing. (Task 5)
4. Author leaves out optional block rows (hero without image, card without CTA) → no broken layout. (Task 4)
5. Mobile width (375px) nav, flight-search and forms usable; no horizontal scroll. (Tasks 2, 4, 5)

---

### Task 0: Project setup and access

**Files:** Modify: `README.md` (site URLs), `/log.md`

- [x] **Step 1:** Confirm AEM Code Sync app installed on `milandevnath-aem/wknd-fly-da`: `curl -s -o /dev/null -w "%{http_code}" https://main--wknd-fly-da--milandevnath-aem.aem.page/` → `200` or `404` (not `401/500`).
- [x] **Step 2:** In DA, open `https://da.live/#/milandevnath-aem/wknd-fly-da`. Confirm org/site exists and content source is DA (Admin API `GET https://admin.hlx.page/config/milandevnath-aem/sites/wknd-fly-da.json` shows `content.source.type = markup` pointing at `content.da.live`). Use `aem-edge-delivery-services:da-auth` for the token.
- [x] **Step 3:** Remove RefDemo leftovers not used by WKND Fly from `README.md`/`package.json` name only (`@aemxsc/refdemo-da` → `wknd-fly-da`). Keep all blocks (block library needs them).
- [x] **Step 4:** `npm install`, start `aem up --no-open --forward-browser-logs` in background; `curl http://localhost:3000/` responds.
- [x] **Step 5:** Commit `chore: set up wknd-fly-da project`.

### Task 1: WKND Fly theme

**Files:**
- Create: `styles/wknd-fly-theme.css`
- Modify: `styles/styles.css` (top: `@import url('wknd-fly-theme.css');` — `@import` must stay first), `styles/fonts.css` (Adobe Clean `@font-face`), `fonts/AdobeClean{Regular,Bold,Light,Black}.woff`, `head.html` (preload regular font only if LCP needs it)
- Draft: `drafts/theme-test.plain.html` (hero, cards, columns, buttons, headings h1–h5)

**Interfaces:** Produces body class `wknd-fly-theme` contract and CSS custom properties `--main-accent-color`, `--text-color`, `--light-color`, `--link-hover-color`, `--button-radius` used by all later block CSS.

- [x] **Step 1:** Fetch source `fly-theme.css` (259 lines) from `harshal759/wknd-fly` and source `styles.css`; list which rules target blocks that exist here (hero, cards, columns, header, footer, form, search) vs. blocks to be added (flights, flight-search).
- [x] **Step 2:** Write `wknd-fly-theme.css`: section 1 tokens on `body.wknd-fly-theme` (values from Global Constraints + type scale p 15px, h1 28px, hero h1 45px, h2 23px, h3 20px, h4 18px, h5 16px); section 2 default content (buttons, links, headings); section 3 per-block overrides (`body.wknd-fly-theme .hero`, `.cards`, …). Block-specific rules for new blocks go in the block's own CSS, not here.
- [x] **Step 3:** Copy Adobe Clean woff files from source `/fonts/`, check total size < 200 KB each, add `@font-face` with `font-display: swap`.
- [x] **Step 4:** Verify: `aem up --html-folder drafts`, open `/theme-test` with metadata theme set; compare computed styles to source home (`getComputedStyle` of `h1`, `.button`, `body`) — values match within 1px. Use skill `eds-theme-style-adaptation`.
- [x] **Step 5:** `npm run lint` passes; commit `feat(theme): add wknd-fly-theme`.

### Task 2: Header, nav, footer

**Files:** Modify: `blocks/header/header.{js,css}`, `blocks/footer/footer.css`, theme section 3. DA content: `/nav`, `/footer`.

- [x] **Step 1:** Create DA `/nav` from source `/en/nav.plain.html`: brand (logo image linking `/`), sections (Destinations, Travel Info, Special Offers, WKND Club), tools (Sign in → `/en/sign-in`, search). Language switcher: **skip** (only `en` exists, log D6).
- [x] **Step 2:** Create DA `/footer` from `/en/footer.plain.html`: section 1 logo + links (Section Metadata `sec-item-widths | 50,50` if supported by `scripts.js`; else add `decorateSectionWidths` from Luma `scripts.js` — it is 13 lines), section 2 disclaimer.
- [x] **Step 3:** Style: header white, `#000` text, nav height 64px, logo height 36.5px, outlined Sign-in button (1px `rgba(0,0,0,.4)`, radius 4px); footer white. Mobile hamburger at < 900px.
- [x] **Step 4:** Verify desktop 1440px + mobile 375px against source screenshots; nav keyboard-accessible (Tab/Escape).
- [x] **Step 5:** Commit `feat(header,footer): wknd fly header and footer`.

### Task 3: Structured data (replaces content fragments)

**Decision (D3):** CF model → DA store mapping:

| CF model (count) | DA store | Path | Read by |
|---|---|---|---|
| `flight-details` (19) | structured-content docs, one per flight | `/data/flights/<id>` (e.g. `waw-ams-1`) + index `/data/flights/query-index.json` | `flights` block |
| `flight-destination-dropdown` → `destination_mapping` | DA sheet | `/data/airports.json` columns `code, city, country` | `flight-search` form/block, `flights` |
| `cta` promotions (3) | structured-content docs | `/data/promotions/fragment-{one,two,three}` | existing `structured-teaser` block |
| `brand-theme`, `mobile-app-theme`, `mobile-configurations`, `dynamic-media-template-model` | **not migrated** (D4) | — | — |

**Files:**
- Create: `helix-query.yaml` (index `flights`: include `/data/flights/**`, target `/data/flights/query-index.json`, properties `id, from, fromCode, to, toCode, departureTime, arrivalTime, flightClass, price, image` using `div:has(#<field>) > div:last-child` selectors, as Luma `product` index)
- Create: `scripts/flights.js` — `fetchFlights(): Promise<object[]>` (cached index fetch, `?limit=1000`), `fetchAirports(): Promise<{code,city,country}[]>`, `filterFlights(flights, {from, to}): object[]` (case-insensitive code match; `to` only when `from` empty)
- Create: `tools/importer/cf-to-da.mjs` (one-off Node script, not served — add `tools/importer/` to `.hlxignore`)
- Test: `test/flights/flights.test.mjs` (node:test)

- [x] **Step 1:** Define DA structured-content schemas (da.live form schema) for `flight` (fields: `id, flightFromShortName, flightFromFullName, flightToShortName, flightToFullName, departureTime, arrivalTime, flightClass, flightPrice, bannerimage`) and `promotion` (`title, subtitle, description, bannerimage, ctalabel, ctaurl`) — field names identical to CF names so the importer is a straight copy.
- [x] **Step 2:** Write failing test `filterFlights` — `filterFlights([{fromCode:'WAW',toCode:'AMS'},{fromCode:'WAW',toCode:'CDG'}], {from:'waw', to:'AMS'})` returns 1 row; `{to:'CDG'}` returns 1; no match returns `[]`. Run `node --test test/flights` → FAIL.
- [x] **Step 3:** Implement `scripts/flights.js`; rerun → PASS.
- [x] **Step 4:** Write `cf-to-da.mjs`: reads CF JSON from AEM author (`/content/dam/wknd-fly/en/fragments/<folder>/<name>/jcr:content/data/master.json`, cookie/token passed via env var, never committed), downloads `bannerimage` binaries, PUTs images to DA `/media/` and documents to DA source API (`https://admin.da.live/source/milandevnath-aem/wknd-fly-da/data/...`), writes `/data/airports` sheet from `destination_mapping` (parse `{ code: 'WAW', city: 'Warsaw', country: 'Poland' }` strings). Run it; check 19 flights + 3 promotions + airports in DA.
- [x] **Step 5:** Preview + publish `/data/**` (bulk preview via admin API); `curl https://main--wknd-fly-da--milandevnath-aem.aem.page/data/flights/query-index.json` → `total: 19`; `/data/airports.json` has the airport rows.
- [x] **Step 6:** Commit `feat(data): structured flights, airports, promotions`.

### Task 4: Site-specific blocks and variants

Port from `harshal759/wknd-fly`, replacing GraphQL/I/O Runtime calls with `scripts/flights.js`. Drop UE instrumentation (`moveInstrumentation`, `isAuthorEnvironment`, `_*.json` models) — DA doesn't need it.

| Source block | Target | Author contract (DA table) |
|---|---|---|
| `flights` | new `blocks/flights` | `Flights` with optional rows `destination | <code>` (destination page) ; no row = read `?from=&to=` from URL (search results on `/en/flights`) |
| `flight-search` | new `blocks/flight-search` (D5 closed: custom block, native GET form) | `Flight Search` with row `results | /en/flights` |
| `content-fragment` (home promo) | existing `structured-teaser` (variant `image-left`) | `Structured Teaser (image-left)` → `/data/promotions/fragment-one` |
| `cards` variants image-top, icon-cards, cta-link, cta-button, offer | existing `cards` + variant CSS in theme | `Cards (icon)`, `Cards (offer)` |
| `hero` text-left/right, 500px | existing `hero` + variants `(left)`, `(right)` | |
| `map` | **skip** — `/en/map` not linked from nav/footer (D7) | |
| `decisioning-container`, `content-card` (Target) | **skip** — martech out of scope (D8) | |
| `search` | existing `search` | needs `/en/query-index.json` (Task 7) |

**Files:** Create `blocks/flights/flights.{js,css}`, (maybe) `blocks/flight-search/flight-search.{js,css}`; Modify `blocks/cards/cards.css`, `blocks/hero/hero.css`, `blocks/structured-teaser/structured-teaser.css`; drafts `drafts/en/flights.plain.html`, `drafts/en/destinations/mexico.plain.html`, `drafts/index.plain.html`.

**Interfaces:** Consumes `fetchFlights`, `fetchAirports`, `filterFlights` (Task 3). `flights` dispatches the same custom event names as source (`flight.search` / `flight.select`) via `scripts/custom-events.js` copied from Luma — only if analytics is wired later; otherwise skip the dispatch (YAGNI).

- [x] **Step 1:** Draft HTML for each block contract above; run `aem up --html-folder drafts`.
- [x] **Step 2:** Implement `flights` (list rows: from/to, times, class, price, Book button → `/en/checkout?id=<id>`); empty-state text from placeholders key `no-flights` (Review Focus 1, 2).
- [x] **Step 3:** Card/hero/teaser variants CSS; verify optional rows missing (Review Focus 4).
- [x] **Step 4:** Visual check vs source at 375/768/1440px (Review Focus 5); `npm run lint`.
- [x] **Step 5:** Commit per block: `feat(flights): …`, `feat(cards): wknd variants`, …

### Task 5: AEM Forms integration

**Decision D2 (revised 2026-12-21):** reuse the forms Harshal already published to Edge Delivery through `harshal759/luma-site`: `https://main--luma-site--harshal759.aem.page/forms/wknd-fly-forms/<name>` (preview 200, CORS `*`; `.aem.live` still 404 → ask Harshal / publish from UE to live before go-live). No new forms repo. Do **not** change `/conf/wknd-fly`.

**Files:** Replace `blocks/form/*` with the AEM Forms block from `harshal759/luma-aem-forms` (`form.js` reads form URL from link `title` — keep that change), `styles/aem-form-overrides.css` (import in `styles.css`), WKND form look in `wknd-fly-theme.css` section "forms" (sets `--form-*` vars on `body.wknd-fly-theme .form`), `blocks/form/functions.js` (custom functions: `wkndSearchRedirect`, `loadAirports` if D5 picks the AEM form).

| AEM form | DA page | Block | Fields (source) |
|---|---|---|---|
| `join-us` | `/en/wknd-club` | `Form` link → `/forms/join-us` | First/Last name, Email, Phone, consent, JOIN US |
| `sign-in` | `/en/sign-in` | `Form` | Email, Password, SIGN IN |
| `create-account` | `/en/registration` | `Form` | per AEM form |
| `checkout` | `/en/checkout` | `Form` | per AEM form; reads `?id=` flight via `fetchFlights` for the summary |
| `flight-search` | `/` (home), `/en/my-trips` | `Flight Search` (D5) | From, To, Date, 3 checkboxes, Search |

- [x] **Step 1:** Open each form in UE; check field names, submit action, custom functions path. Record in log.
- [x] **Step 2:** Forms already on preview via `harshal759/luma-site` (D2). Remaining: publish to live before go-live; `curl <live form url>` → 200.
- [x] **Step 3:** Port form block; draft `drafts/en/wknd-club.plain.html` with form link; form renders locally (CORS header must allow `localhost:3000` and `*.aem.page`).
- [x] **Step 4:** Fallback when fetch fails: block keeps an `<a>` to the form URL and logs once (Review Focus 3).
- [x] **Step 5:** Style to match source (heading, 2-column name row via `colspan`, 25px radius button). Measure computed sizes vs source; differences ≤ 1px.
- [ ] **Step 6 (open: submit to Publish untested, CORS; confirmation page not wired):** Submit action: keep the forms' existing submit (do not submit real data during tests); success → `/en/confirmation`.
- [x] **Step 7:** Commit `feat(form): aem forms block with wknd styling`.

### Task 6: Content migration (pages)

Use skill `aem-edge-delivery-services:page-import` per page, output DA HTML via `da-content`. Every page: Metadata block (`title`, `description`, `theme | wknd-fly-theme`, `image`). Images → DA media.

| Batch | Pages |
|---|---|
| A Home | `/` (`/index`) |
| B Listing/offers | `/en/destinations`, `/en/special-offers`, `/en/travel-info`, `/en/wknd-club` |
| C Destinations (13) | `/en/destinations/{mexico,france,india,jamaica,japan,netherlands,poland,united-arab-emirates,united-kingdom,united-states,chicago,las-vegas,los-angeles}` — `Flights` block with `destination | <code>` |
| D Articles (3) | `/en/destinations/{europian-destination,adrenaline-rush,culinary-passport}` |
| E Forms/flows | `/en/sign-in`, `/en/registration`, `/en/checkout`, `/en/confirmation`, `/en/flights`, `/en/my-trips`, `/en/flight-status` |
| F Text/legal | `/en/baggage-and-travel-fees`, `/en/covid-19-requirements`, `/en/destinations/united-states/us-travel-req`, `/en/terms-and-conditions`, `/en/airport-info` |
| G System | `/placeholders` sheet (site-name, `no-flights`, …), `/redirects` sheet (`/web/wknd-fly/wknd-club → /en/wknd-club`), `/en/search` |

- [x] **Step 1:** Do batch A end-to-end (import → DA → preview → compare); fix blocks before batching the rest.
- [x] **Step 2:** Batches B–G; after each batch bulk-preview and run a link check (`curl` every `href` on previewed pages → no 404).
- [x] **Step 3:** Log each batch (pages, issues) in `log.md`.

### Task 7: Block library, indexes, SEO

**Files:** `helix-query.yaml` (add `site` index `/en/**` → `/en/query-index.json`, excluding `/en/nav`, `/en/footer`, form/flow pages; plus `/data/flights` from Task 3), `helix-sitemap.yaml`, DA content `/docs/library/blocks` sheet + one doc per block.

- [x] **Step 1:** Block library: create DA sheet `/docs/library/blocks` (columns `name, path`) and one example doc per block at `/docs/library/blocks/<block>` with every variant: hero, cards (default/icon/offer), columns, tabs, accordion, carousel, teaser, structured-teaser, quote, table, embed, video, fragment, form, flights, (flight-search). Register in DA site config sheet `library`: `title Blocks | path https://content.da.live/milandevnath-aem/wknd-fly-da/docs/library/blocks.json`. Verify the Library panel in the DA editor lists them and inserts a block.
- [x] **Step 2:** Indexes: preview a page → `/en/query-index.json` lists it; `search` block returns results for "Mexico".
- [x] **Step 3:** Sitemap at `/sitemap.xml`; `404.html` styled by theme.
- [x] **Step 4:** Commit `feat: block library, indexes, sitemap`.

### Task 8: QA, performance, handover

- [x] **Step 1:** Visual parity per template at 375/768/1440 (screenshots side by side source vs `.aem.page`); log differences accepted.
- [x] **Step 2:** PageSpeed Insights on home, a destination page, wknd-club: target 100 mobile; fix LCP (hero image eager, fonts swap).
- [x] **Step 3:** a11y: heading order, alt text, form labels, focus states.
- [x] **Step 4 (replaced):** work was merged straight to `main` at each "push and merge" (user's call), so no PR. Feature branch → PR to `main` with preview link `https://<branch>--wknd-fly-da--milandevnath-aem.aem.page/`; `gh pr checks` green.
- [ ] **Step 5:** Publish all pages to live; final `log.md` entry with live URLs.
- [ ] **Step 6:** Secure the DA org (D12): permissions rows CONFIG write and `/ + **` write for the owner and all teammates; verify each can open da.live.

## Execution order

0 → 1 → (2, 3 in parallel) → 4 → 5 → 6 (batch A first) → 7 → 8.
