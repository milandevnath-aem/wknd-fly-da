# WKND Fly DA migration log

Track of changes and decisions. Newest entry on top. Each entry: date, what changed / was decided, why, links.
Plan: [docs/superpowers/plans/2026-12-21-wknd-fly-da-migration.md](docs/superpowers/plans/2026-12-21-wknd-fly-da-migration.md)

## Open decisions

| ID | Question | Recommendation | Status |
|---|---|---|---|
| — | none open | | |

## 2026-12-23 — Form post-submit, email and date fixes (D47)

- Ported Secur Financial DA's `scripts/form-post-submit.js` (WKND keys `project_registered_user` / `project_user_logged_in`, identity storage inlined). `blocks/form/form.js` reads the Form block rows `form-type`, `success-message`, `redirect` (and `webhook`, `webhook-form-id`, `button-data`, `redirect-delay`); `blocks/form/submit.js` runs the module after a submit and shows the message as a popup (styles in `wknd-fly-theme.css`).
- DA content: `/en/registration` has `form-type | registration`, `success-message | Account created successfully! Redirecting to sign-in...`, `redirect | /en/sign-in`; `/en/sign-in` has `form-type | sign-in`, `success-message | Sign-in successful! Redirecting...`, `redirect | /`. Previewed, not published.
- Email: the field's old `pattern` (`emailPattern`, now removed) rejected `+` (`praffuls+…@adobetest.com` → "Specify the value in allowed format : email."). Secur Financial dropped it too; `type=email` and the form model still validate.
- Date of birth: no display format in the form, so the runtime showed `M/d/YY` (5/15/90) under a "YYYY-MM-DD" label. Date fields without a display format now get `yyyy-MM-dd` and placeholder `YYYY-MM-DD`; the value sent is unchanged (ISO).
- Sign-in keeps the WKND source behaviour (any email and password; no AEP profile lookup, unlike Secur Financial). The password is never stored or sent.
- Checked on localhost with the approved test address: `+` email accepted; date shows 1990-05-15; registration → popup → `/en/sign-in` after 2 s; sign-in → popup → `/`, logged-in flag and identity set; no AEM Publish call.

## 2026-12-23 — Form submit without AEM Publish (D46)

- Compared with `https://main--secur-financial-da--harshal759.aem.live/en/create-account`: same form block and same form setup on `harshal759/aem-forms` (submit action REST endpoint, Submit click rule `trackSubmit`). Secur Financial's `blocks/form/constant.js` has `SUBMIT_TO_AEM = false`, so its `trackSubmit` never calls `submitForm`; ours always did, and that POST to `publish-p35437-e2207568.adobeaemcloud.com/adobe/forms/af/submit/…` failed.
- Ported the same switch: `blocks/form/constant.js` (`SUBMIT_TO_AEM`), `blocks/form/functions.js` (`trackSubmit`), `blocks/form/submit.js` (`keepValues`).
- Checked on localhost with the approved test address: registration, join, sign-in and checkout make no Publish call; they fire `registration` / `join.wkndclub` / `signin` / `flight.booking` → `account.registration` / `loyaltyClub.join` / `web.login` / `flight.booking` + `commerce.checkouts` + `loyaltyClub.join`; the thank-you message shows and the values stay.

## 2026-12-23 — Analytics events and emails vs the reference site

### How
- Same actions on both sites in the built-in browser: page load, flight search, flight select, join WKND Club, registration, checkout, sign-in. Custom events captured by wrapping `document.dispatchEvent`; Web SDK payloads with `window.__alloyMonitors` (`onBeforeNetworkRequest`); other calls from resource timing (the pane's network log misses cross-origin calls). Forms submitted on localhost:3000 with the test address `praffuls+558651@adobetest.com` (approved by the user); card fields left empty.
- Launch on our site: property "WKND Fly EDS site (web) (DO NOT DELETE)", development library, datastream `1b30db50-…`, edge `ind1`, sandbox `public-wknd-fly`.

### Result
| Action | Reference | Ours | Match |
|---|---|---|---|
| Page load | `page-view` queued in sessionStorage, never sent (no Launch) | `page-view` → `web.webpagedetails.pageViews` + `commerce.productViews`; partner data `partnerData.update`; Target 403 (D43) | gap on the reference side |
| Flight search | `flight.search` queued; data layer from/to/ISO date/y-n options; leaves after 2 s | same data; `flight.search` sent | yes, after the fix below |
| Flight select | destination pages fire `flight.selected`, `/en/flights` none; leaves after 2 s (its flight list fails today: App Builder CORS) | fired nothing | fixed: `flight.selected` → `flight.selection` |
| Join WKND Club | `join.wkndclub` queued, no call | profile streamed to `dcs.adobedc.net` (email consent y), then `loyaltyClub.join`, identity Email/Phone/loyaltyId/ECID | event same; ours reaches AEP |
| Registration | no event (D42) | `registration` → profile stream + `account.registration` | kept different (D42) |
| Checkout | `flight.booking` queued | `flight.booking` + `commerce.checkouts` + `loyaltyClub.join`, 2 profile streams; booking = first trip flight, as the source; no card data | event same; ours reaches AEP |
| Sign-in | `signin` queued | `web.login`, identity Email/Phone/loyaltyId/ECID, no profile stream; password (test value from the user) not in the data layer; AEM Publish submit blocked in the page for this test | event same; ours reaches AEP |
| Emails | none (nothing leaves the page) | AEM Publish submit answers 400 (no longer a CORS block); AJO emails can only come from the AEP events and profile streams above | to confirm in the inbox |

### Changes
- `blocks/flights/flights.js`: Select fires `config.event || 'flight.selected'`. If `dispatchCustomEvent` sent it (Launch on) and no Ctrl/Cmd/Shift key is held, the link waits 2 s; otherwise it opens at once (event queued, or a new tab keeps this page alive).
- `blocks/flight-search/flight-search.js`: same for submit: with Launch the native GET is held 2 s, then `form.submit()` (same `?from=&to=&date=…` URL); without Launch it submits at once.
- `scripts/custom-events.js` unchanged: same as migration-parent-repo, whose blocks also wait inline (`setTimeout(…, 2000)`). Better later: tick "Document will unload" on the Send event actions of the Launch rules Flight Search and Flight Selection (sendBeacon/keepalive), then drop the 2 s wait.
- Checked on localhost: `flight.search` and `flight.selection` get their response before the page changes; Ctrl-click fires the event without holding the link.

### Found, not changed
- Launch data element "Search - Traveling with children" returns `familyTrip ? "y" : "n"`, so the "n" string counts as "y". Bug in the Launch property, and both sites push the same y/n values; fix it in the property.
- The data layer is cached 30 days in localStorage (`project_dataLayer`, as on the source): a visitor cached before the `datalayer` seed gained `project` sends an empty `brandName` until the cache expires or is cleared.
- Join WKND Club, Registration and Sign In XDM carry only `identityMap` and `brandName`: that is how the property defines them.

## 2026-12-21 — Task 5 (AEM Forms)

### Changes
- `blocks/form/*` replaced by the AEM Forms (Adaptive Forms) block from `harshal759/luma-site-da` branch `aem-forms`: the POC block plus the change that reads the form URL from the link `title`. `form.css` is the clean POC file (the Luma branch adds Luma-only sections; the source WKND site uses the same POC file unchanged).
- `blocks/form/functions.js`: the Luma custom functions (all five WKND forms call `trackSubmit(event, email)` on Submit). WKND has no Launch yet, so `fireLaunchEvent` sends a DOM `CustomEvent` on `document` instead of importing Luma's `custom-events.js` (Luma-specific; it calls an undefined product helper). `scripts/form-data-layer.js` copied as is (generic; keeps password/card fields out of the data layer; only used when `window.updateDataLayer` exists).
- Vendored code excluded from lint: `blocks/form/rules/` in `.eslintignore`, `blocks/form/form.css` and `blocks/form/components/**/*.css` in `.stylelintignore`.
- Theme section 7 "forms": WKND look via the block's own `--form-*` variables, plus block variants matching the source pages:
  - `Form (join-us)`: grey 480px panel, 20px uppercase title, 37px fields, consent as a toggle, pill button.
  - `Form (sign-in)`: 480px card, 32/400 centred title, 55px fields, full-width `#2874f0` button.
  - `Form (registration)`: 900px, 36/600 title, the form's own 6+6 name columns.
  - `Form (checkout)`: each panel a white bordered card, black title band, black button.
  - Phones (<600px): one field per row whatever the field's Column Span.
- New block `trip-summary` (checkout sidebar): reads the trip the flights block saved (`project_selected_flights`) plus `?flight=<id>`, lists flights and the total. In the same section as `Form (checkout)` it becomes a sticky 344px right column at ≥900px.
- Drafts: `drafts/en/wknd-club`, `sign-in`, `registration`, `checkout` (form links to `https://main--luma-site--harshal759.aem.page/forms/wknd-fly-forms/<name>`).

### Forms (fields as published, all submit via REST endpoint + `trackSubmit`)
| Form | Fields |
|---|---|
| join-us | first/last name, email, phone, loyaltyConsent, submit |
| sign-in | email, password, alt link "Create an account" → `/en/registration` |
| create-account | first/last (6+6), email, phone, member (select), birth date, 4 consent checkboxes |
| checkout | panels upgrade / preferences (3 selects) / passenger (8 fields) / payment (4 fields) |
| flight-search | not used (D5: `flight-search` block) |

### Decisions
- **D26** Per-page form looks are block variants (`Form (join-us)` etc.), as the source uses one block per form. One shared base in the theme.
- **D27** The POC CSS colours submit buttons with `--main-accent-color !important`; the theme sets that variable on the button itself instead of fighting `!important`.

### Checks
- 1440: join-us block 480 wide, fields 37px, toggle 44×24, button 101×43 (source 104×41); sign-in fields 55 (source 54), button `#2874f0`; registration block x=262 w=900, names 402+402 at x=302/720 (source identical); checkout panels as cards, summary shows WAW→AMS $550.00 from `?flight=WAW-AMS-1`.
- 375/768: no horizontal scroll; phone = one field per row.
- Fallback (Review Focus 3): a dead or unreachable form URL leaves the author's link in the block, no form, one error from the block loader.
- Not tested: submitting (no real data sent). Submit goes to AEM Publish `p35437` like the Luma POC; from `*.aem.page` it likely fails on CORS (same known gap as Luma). Success → `/en/confirmation` not wired.
- Repo-wide `npm run lint:css` still fails on inherited RefDemo CSS (carousel, footer, header, hero, fonts, slider, styles) — pre-existing, not touched here.

## 2026-12-22 — /en/checkout-revamp excluded from DA

- Site comparison (ours vs `main--wknd-fly--harshal759.aem.live`) found `/en/checkout-revamp` on the source (200) and not on ours (404).
- **D40** `/en/checkout-revamp` is not migrated: excluded from DA by decision of the site owner. `/en/checkout` stays the only checkout page. `pages-to-da.py` notes the exclusion next to `PAGES` so a re-run never adds it.
- **D41** UI matched to the reference site by measurement (1440px and 375px). Theme-only CSS plus three content variants, no generic block CSS changed: `Cards (compact)` (150px images, 22px titles) on travel-info, destinations, special-offers; section style `subtitle` (18px heading, the source's h4, kept as h2 for heading order) on the home inspiration section and the special-offers subtitles; an `EN` language link in `/nav` (label only, only English exists, D6). Also: primary buttons show the chevron, cards keep one-third width on short rows, icon cards 211px, sign-in card with shadow, OR divider and outlined Create-account button, registration toggles and a Sign-in line, join form hides its own heading field, phone header is a 64px bar with a centred logo, search and a person icon (`icons/user.svg`), From/To default to WAW/TQO as on the source.
- **D42** Form data layer matched to the source, form by form, by submitting the same input on both sites. Flight search pushes `from`/`to`/ISO `date`/y-n `options` on load and change and fires `flight.search`; Select on a flight writes `cart` and the flight variables; on submit `trackSubmit` adds what the source's custom blocks add, in their formats (registration: `person.isMember`, `_demosystem4.identification.core`; join: `loyaltyConsent` "true"/"false"; booking: y/n consents, seat/meal/gender defaults, order, booking reference, ticket, itinerary, cart, flight variables). Buttons and `prefWhatsapp` no longer reach the data layer. Kept different on purpose: card number, expiry and CVV never go in the data layer (the source sends them); `createAccountConsent` and the `registration` event stay (the source's registration fires none). Launch: the source's head loader ported as is (URL from the `launch` row of `/placeholders.json`); neither site has that row, so neither loads Launch today.
- **D43** Launch on, as on Secur Financial DA: `/placeholders.json` row `launch` = the WKND Fly property `https://assets.adobedtm.com/59610d662d36/098ec00422ec/launch-009e1b337da5-development.min.js` (hard-coded in the head of wknd-fly.adobedemosystem.com, the UE site; Secur Financial's property has no WKND Fly rules). Row `datalayer` = `{"page":{},"product":{},"personalEmail":{}}`, because the property's "Profile - Email" element reads `dataLayer.personalEmail.address` unguarded. Gives Web SDK events to AEP, the property's profile viewer and consent banner. Target answers 403 "Unauthorized mbox host" for our hosts: the Target account (demosystem4) must allow them.
- **D44** New block `hero-v2`: the source hero model (`migration-parent-repo/blocks/hero/_hero.json`) authored in DA as a two-column key/value table (left = field name or label, right = value), so every model field has a row and rows can come in any order. `hero` is unchanged. `hero-v2` rebuilds hero's image/text DOM, adds `.hero` and loads `hero.css`, so hero's look, the theme and the section rules apply; `hero-v2.css` holds only the fields hero lacks. Steps and mapping: `docs/hero-v2-key-value-block.md`.
- **D45** Analytics events checked against the reference site, action by action. The reference loads no Launch (no `launch` row, no `js-files`) and has no webhooks authored, so its events only wait in sessionStorage and it sends no AEP call and no email. Ours sends them through the WKND Fly Launch property (D43). Fixed: Flights `Select` fired no event; it now fires `flight.selected` (`event` row overrides it), as the source's destination pages do. Flight search and Select left the page at once, which cancels the Web SDK fetch; with Launch on they now wait 2 s, as the source does, written inline in the two blocks like the source and migration-parent-repo, so the shared `scripts/custom-events.js` is unchanged. Ctrl/Cmd/Shift-click on Select still opens a new tab. Kept different: Select also fires on `/en/flights` (the source authors no event there; the UE site wknd-fly.adobedemosystem.com also defaults to `flight.selected`); without Launch neither block waits (the source always waits 2 s); the forms send their AEP events and so can trigger AJO emails (the source sends none). Details: entry 2026-12-23.
- **D46** AEM forms no longer POST to AEM Publish (`SUBMIT_TO_AEM = false` in `blocks/form/constant.js`), as on Secur Financial DA (`main--secur-financial-da--harshal759`): the Publish submit endpoint rejected our hosts (400 on localhost, 403 on aem.page). `trackSubmit` still pushes the data layer, sets the identity and fires the Launch event, then finishes locally with `submitSuccess` (thank-you message or redirect; values kept, since a reset rebuilds the form without its rules). Set `SUBMIT_TO_AEM = true` to post again once Publish accepts our hosts. Not ported: Secur Financial's `scripts/form-post-submit.js` (toast, webhooks, saved visitor) and its `redirect` / `success-message` block rows.
- **D47** Forms run a post-submit step (`scripts/form-post-submit.js`, ported from Secur Financial DA) driven by Form block rows (`form-type`, `success-message`, `redirect`, …): registration goes to `/en/sign-in`, sign-in to `/`, with a popup message. The email `pattern` that rejected `+` is removed; date fields without a display format show ISO (`yyyy-MM-dd`) as the labels say.
- **D48** Registration writes `mobilePhone.number` even when empty, as the source `user-registration` block does. Empty fields are not pushed to the data layer, so a phone left in the browser by an earlier visitor (here an earlier checkout test, `5550100100`) went to AEP as the new profile's Phone identity and linked the two profiles in the identity graph; the registration email of `milan.devnath+123123@deptagency.com` did not arrive. `loyaltyId` is a hash of the email made by Launch ("Person - Frequent Flyer ID"), so it is per person.
- **D49** Universal Editor enabled for DA (reverses the D13 note). Org config `https://da.live/config#/milandevnath-aem/` gets `editor.path` = `/milandevnath-aem/wknd-fly-da=https://experience.adobe.com/#/@adobeliveex3/aem/editor/canvas/main--wknd-fly-da--milandevnath-aem.ue.da.live`; the `/data` form row stays (longest path wins). `scripts/scripts.js` loads `ue/scripts/ue.js` on `*.ue.da.live`, as `da-block-collection` does. UE models exist for the boilerplate blocks only; the WKND blocks (flights, flight-search, form, trip-summary, structured-teaser, table, embed, modal) have none yet.
- **D50** UE models (`ue/models/blocks/*.json`, built with `npm run build:json`) for the WKND blocks: `flights` (destination, event) and `flight-search` (results, event) as key | value rows with the keys pre-filled so `readBlockConfig` still reads them; `form` (form URL plus `form-type`, `success-message`, `redirect` rows, D47); `structured-teaser` (structured content path); `trip-summary` (no fields); `table` and `embed` (block-collection models). All four new ids are in the section filter. Existing `flights` / `flight-search` blocks are a single empty cell: edit their rows in DA or re-add the block in UE. Not modelled: `modal` (opened from links, not authored), `hero-v2` (branch only), block variants such as `form (checkout)`.
- **D51** (branch only, like D44) UE model for `hero-v2`: a key | value template with all 19 keys pre-filled (`image`, `text`, `herolayout` … `mobilehorizontalalignment`), image alt from the `img[alt]`; select fields for the layouts and true/false options. Added to the section filter. Not on `main`, which has no `hero-v2` block.
- **D52** UE no longer opens by default: the `editor.path` UE row (D49) is removed from the DA org config, so DA documents open in the DA editor again. Instead, the DA library plugin "Open in UE" (`tools/open-in-ue/`) gives links to the current document in UE on `main` and `wknd-fly-migration`.
- **D53** UE canvas was blank: `ue/scripts/ue.js` (copied from the boilerplate) imports `showSlide` from `blocks/carousel/carousel.js`, which our slider carousel does not export, so the module failed to link, the top-level `await import()` in `scripts.js` threw and `loadPage()` never ran (body stayed hidden). Dropped the import (the carousel case scrolls the slide into view) and the UE import now catches errors so it can never block rendering.
- **D54** Structured teaser in UE: the model selector is now `div>div>p>a[href]` (DA source wraps the link in a `<p>`; the old `div>div>a[href]` left the path field empty), and `currentSite()` also accepts the `*.ue.da.live` host (as preview), so the block loads its structured content inside UE instead of showing "Structured content unavailable".
- **D55** Fixed rows for UE + DA. UE maps fields by row position and, on save, writes only mapped cells (unmapped label cells were emptied, empty rows collapsed, and a block then rendered with wrong values). Now a block always has all its rows: unset values are `NA`, value fields select the cell `<p>` and are `required`, and read-only `key_*` fields on a "Row keys" tab make UE write the label column back. `hero-v2` (branch only): `SCHEMA` + `readConfig()` read rows by label first, position when the label is empty, with defaults from the parent repo `blocks/hero/_hero.json` (`herolayout=overlay`, `backgroundstyle=default`, `isfullwidth=false`, `enableunderline=true`, `textoverlay=true`, `mobilecardstyle=overlay`); `test/hero-v2/hero-v2.test.mjs` checks the schema order against the UE model. `drafts/hero-v2-test` converted to the 19-row form (same config for all 3 blocks) and a "Hero V2 (branch only)" library entry added. `flights` / `flight-search`: same pattern (2 rows each, NA treated as not set), library docs updated. Verified DA → UE → DA → UE on `drafts/hero-v2-test`. The `flights` blocks on the 14 `/en/...` pages (13 destinations and `/en/flights`) got the 2 rows (`destination | NA`, `event | flight.selected`), so they edit in UE and render as before (NA falls back to the page path).
- Theme: `getThemeUrl()` also matches `*.preview.da.live` and `*.ue.da.live` hosts, so the theme loads in DA preview and UE.
- **D56** Next step: move the extra UE fields of the parent repo blocks (`svfranklindemo/migration-parent-repo`, GitHub `acb7218`; the local clone at `80036d5` is older) into the DA blocks, before more DA <-> UE work. Done on its own branch `ue-field-migration` (from `wknd-fly-migration`), merged to `main` only after approval. Plan: inventory every parent model field against the source pages and our blocks; decide migrate / map / skip per field (`mobile*` and AEM content fragment paths are candidates to skip or map); block-level fields as key | value rows with parent defaults or `NA`, as hero-v2; per-block UE models generated from the parent models; fill existing DA pages from the source pages' values; compare renders with the source. Blocks in scope, by use in DA: columns (16 pages), flights (14), cards (5), form (4), hero (2), flight-search (1), search (1); accordion, carousel, quote, tabs, teaser, video, fragment, dynamicmedia-template are library only.
- **D57** How forms render (unchanged, recorded for reference): AEM Forms, not sheet forms. Each `form` block holds a link to a form page on the AEM Forms EDS site `main--aem-forms--harshal759.aem.page/forms/wknd-fly-forms/<name>` (`create-account`, `sign-in`, `checkout`, `join-us`); the block fetches that page, reads the adaptive form JSON from its `<pre><code>` and renders it with the AEM Forms rule engine (`blocks/form/`, custom functions in `functions.js`). Sheet (document based) forms also work in the block code (`:type: sheet` -> `transform.js`) but no page uses one. Submits stay local (D46) plus the post-submit rows (D47). The forms belong to another site (harshal759), so a change there changes ours. Open: the DA library form entries point at `main--luma-site--harshal759`, the pages at `main--aem-forms--harshal759` (same form JSON today).
- **D58** How pages are managed (recorded for reference): content in DA `milandevnath-aem/wknd-fly-da`: home `/index`, pages under `/en/...`, `nav` and `footer` documents, `placeholders` and `redirects` sheets, data sheets under `/data` (`airports`, `flights/`, `promotions/`), test pages under `/drafts`, images under `/media`. Page settings in a `metadata` block (title, description, image, `theme`), section styles in `section-metadata`. Authors add blocks from the DA library (`/docs/library/blocks.json`, one doc per block with samples); the library also has the "Open in UE" plugin. DA's editor is the default; UE opens through that plugin (and by default under `/drafts/ue`). Publishing: DA Send -> Preview & Publish per page. `helix-query.yaml` builds `/query-index.json` from `/` and `/en/**` (minus sign-in, registration, checkout, confirmation, flights, search), and `helix-sitemap.yaml` builds `/sitemap.xml` from it.
- **D59** (branch `ue-field-migration`) Phase 0 done: `docs/ue-field-migration.md` lists every parent model field of the blocks in use (hero, cards, columns, flights, flight-search, search, form) against the source site's own models and the values on the 31 migrated source pages, with what DA does today and a proposed action. Findings: the source site follows its own, older models (webhook button fields, `customstyles`; no `custom-class` or `mobile*`); few fields carry values; several values already live in DA as block variants (`cards compact` / `icons`, `hero left short` / `right`); `mobile*` fields are for the mobile app per the parent's own descriptions, so hero-v2's small-screen use of three of them is our reading; three source destination pages (adrenaline-rush, culinary-passport, europian-destination) have a flights block our DA pages lack. Six decisions listed for Phase 1.
- **D60** (branch `ue-field-migration`) Phase 1 decisions (recommended answers): follow the source site's model plus parent-only fields with a web effect; unused fields become optional rows with the parent default or `NA`; `mobile*` fields skipped (mobile app), and hero-v2's web use of three of them is removed; webhook button fields left out (source has sample values only); content fragment fields stay mapped to the `/data` sheets; flights block added to the three destination pages that lack it. One `custom-class` row also reads `customstyles`; `cards.classes` is DA's block variant syntax. Final rows per block are in `docs/ue-field-migration.md` (hero 16, card 13, flights 4, flight-search 3, search 3, columns 2 + 2 per column, cards `limit`).
- **D61** (branch `ue-field-migration`) Cards layout C: shared style stays a block variant (`cards compact` / `icons`); each card gets image, text, then four cells: CTA style, link, alignment, custom class (`NA` = not set). Spike on `drafts/cards-layout-spike`: layout A (13 cells) unreadable in DA, B (`key: value` cell) not mappable in UE. C renders and round-trips in UE. A page still holding 2-cell cards makes UE fail on the whole page, so the cards code and the content update (four `NA` cells on every existing card) must ship together.
- **D62** Cards content for layout C: four `NA` cells added to all 28 cards in DA source (`/en/destinations` 10, `/index`, `/en/special-offers`, `/en/travel-info`, `/en/wknd-club` 3 each, library `docs/library/blocks/cards` 6); nothing else in the pages changed (checked byte for byte). UE on the branch shows the four fields on `/en/destinations`. **Not previewed or published:** main's cards.js shows the last two `NA` cells as visible text, so these six pages must not be previewed until the cards code reaches main. Source values from the old site (CTA styles, links, `hide-div`) are not filled in yet.
- **D63** Test copies instead of edited originals. The six cards pages are back to their pre-D62 content (byte for byte from backup; never previewed, so aem.page / aem.live were not affected). Copies with the four `NA` cells live under `/drafts/ue-field-migration/` (same paths: `en/destinations`, `en/special-offers`, `en/travel-info`, `en/wknd-club`, `index`, `docs/library/blocks/cards`); `/drafts` is outside the query index and sitemap. Branch testing (UE, PR link) uses the copies. At merge: run `tools/ue-field-migration/add-card-cells.py` on the real pages (fetch, transform, put), preview them right after the code reaches main, then delete the copies. The DA library still offers 2-cell cards until then, so cards inserted from the library on the branch need the four cells added. Rule for the rest of the field migration: change copies under `/drafts/ue-field-migration/`, not the real pages.
- **D64** (branch `ue-field-migration`) Flights rows 3 and 4: `checkoutpath` (where Select goes, default `/en/checkout`) and `custom-class` (classes on the block), commit 49a9a47. Draft copies under `/drafts/ue-field-migration/` (previewed, branch code): the 14 flights pages and the library doc with the two new rows, plus `adrenaline-rush`, `culinary-passport`, `europian-destination` with a new flights block (all defaults, before `metadata`, where the source has it). On those three the source site shows "No flights found to Adrenaline Rush" and our block shows "No flights to Adrenaline Rush right now." with Back to search: same behaviour. UE on the Jamaica copy shows all four fields; editing Checkout page and Custom class saved only those values and both took effect on render (copy reset afterwards). A UE save also rewrites the page markup (heading ids, empty `section-metadata` divs, `style` on metadata); the render is unaffected. Merge-time script: `tools/ue-field-migration/add-rows.py flights <in> <out> destination=NA event=flight.selected checkoutpath=/en/checkout custom-class=NA [--insert]` (Git Bash: set `MSYS_NO_PATHCONV=1` or `/en/checkout` becomes a Windows path).
- **D65** (branch `ue-field-migration`) Flight-search row 3: `custom-class` (classes on the block), commit 62cb3f2. The real home page's flight-search block is an empty placeholder (one empty cell, no rows: D55 only covered `/en` pages); `add-rows.py` now fills such a block with every row. Draft copies: `/drafts/ue-field-migration/index` (served at `/drafts/ue-field-migration/`, also carries the D63 card cells) and `docs/library/blocks/flight-search`, both with `results | /en/flights`, `event | flight.search`, `custom-class | NA`. The source's `custom-css-for-flight-search-block` class has no CSS on either site, so `NA`. Render: form submits to `/en/flights`, 15 airports. UE: three fields shown; setting Custom class saved only that cell (the 12 card `NA` cells kept) and the class appeared on render (copy reset afterwards). Merge-time: `add-rows.py flight-search <in> <out> results=/en/flights event=flight.search custom-class=NA`.
- **D66** Columns get no field rows. The source never had them as content: the parent stores `itemAlignment` as a hidden AEM property (`data-aue-prop`), and the Phase 0 "14/14" was the crawl matching content cells. In DA every value would be a cell, and the columns UE behaviour turns every row and cell into columns, so a settings row would appear as extra columns. Widths, alignment or custom classes become block variants when a page needs them (`columns (offer)` exists).
- **D67** (branch `ue-field-migration`) Search rows: `searchpath` (only pages under that path, `NA` = whole site) and `custom-class`, commit 883cd60. `searchstyle` left out: the source sets `search-bar`, which is the only style our block has; add it with an icon style. The old "search URL" link cell is dropped (both DA search blocks are empty placeholders; results always come from `/query-index.json`). Draft copies: `/drafts/ue-field-migration/en/search` and `docs/library/blocks/search`. Test: "travel" gives 8 results site-wide; with Search path `/en/destinations` set in UE, only destination pages (4), and UE wrote only that cell (copy reset afterwards). Merge-time: `add-rows.py search <in> <out> searchpath=NA custom-class=NA`.
- **D68** (branch `ue-field-migration`) Form block, fixed rows for UE: first row the form URL, then `form-type`, `success-message`, `redirect`, `custom-class`, always present, values in `<p>`, `NA` = not set (commits aabe86c, f92fb5f). This closes the D57 risk: a UE save on the sign-in copy kept every label. **Found and fixed:** UE wrote only the link `href` and emptied the link text; Edge Delivery then made the href relative (`/forms/wknd-fly-forms/sign-in`) with no title, so the form would load from this site and fail. The form URL is now plain text in the first cell (the code still accepts a link). Draft copies under `/drafts/ue-field-migration/`: `en/registration`, `en/sign-in`, `en/checkout`, `en/wknd-club` (with the D63 card cells), `docs/library/blocks/form`; existing values kept, missing rows `NA`. Render on the branch: sign-in 2 fields, registration 10, checkout 20, join-us 5, success message and redirect as before; UE: all five fields shown, a Success message edit saved only that cell and showed on render (copy reset). No form was submitted. The library form still points at `luma-site` (open, D57). Merge-time: `add-rows.py form <in> <out> form-type=NA success-message=NA redirect=NA custom-class=NA --skip=1 --url-text`. The live pages' form links have the same UE weakness until then (only if saved in UE).
- **D69** (branch `ue-field-migration`) Hero: hero-v2 folded into hero (commits 8c4da06 test move, e003e26, 0f7b806). hero now has the 16 fixed rows (`image`, `text`, then `herolayout` ... `textoverlay`; `NA` = not set) and hero-v2's reader, minus the three `mobile*` fields (mobile app only, D60). Older two-row heroes (picture row, text row) still render, and the DA variants `left` / `right` / `short` still apply; a set `height` row beats `short`, a `herolayout` other than `overlay` beats `left` / `right`. hero-v2 is now a thin alias of hero (its mobile rows are ignored) so the hero-v2 drafts keep rendering; its UE model stays until those are renamed. Draft copies: `/drafts/ue-field-migration/` home (`index`), `en/wknd-club`, `docs/library/blocks/hero`. Render on the branch matches main (classes, 500/700px height, text box position); UE on the home copy shows every hero field with image and text, a Height edit (650px) saved only that cell, kept the flight-search and card rows, and rendered 650px (copy reset). Merge-time: `add-rows.py hero <in> <out> image=NA text=NA herolayout=overlay ctastyle=NA backgroundstyle=default backgroundcolor=NA alignment=NA verticalalignment=NA isfullwidth=false height=NA color=NA link=NA buttoneventtype=NA custom-class=NA enableunderline=true textoverlay=true --label`. Note: the first push held only the test move because `git add` stopped on a missing path; the branch code sync also needed a manual trigger once.
- **D70** (branch `ue-field-migration`) Library-only blocks. **Video:** fixed rows after the video URL: `started-event-type`, `ended-event-type`, `custom-class` (`NA` = not set), as in the parent model (commits d59c04b, 37a924c). The events fire through `dispatchCustomEvent` when an `.mp4` starts and ends (YouTube / Vimeo embeds give no such events). UE emptied the link text on save, as with the form (D68), so the video URL is now plain text in the first cell (a link still works). Tested: draft `/drafts/ue-field-migration/video-events` (an .mp4, events `video.started` / `video.ended`, class `spike-test`): both events fired and the class applied; the library copy `docs/library/blocks/video` still plays the YouTube video; UE showed all four fields, an Ended event edit saved only that cell and kept the URL (page reset). Merge-time: `add-rows.py video <in> <out> started-event-type=NA ended-event-type=NA custom-class=NA --skip=1 --url-text`. **Skipped (no rows):** teaser `useSwoosh` (source default `true` is what teaser always does; teaser is positional, unused and has no library page); `custom-class` on accordion, carousel, quote, tabs, fragment and dynamicmedia-template (no page uses them, the source never set it, a DA variant such as `quote (my-class)` already adds classes, and a key row would be read as an item in accordion / carousel / tabs). Add them when a page needs them.
- **D71** Draft copies open in the DA editor again. The DA org config row `editor.path /milandevnath-aem/wknd-fly-da/drafts/ue=<UE on main>` matched by prefix, so `/drafts/ue-field-migration/...` opened in UE on `main` (whose models don't fit these copies). Its key now ends in `/drafts/ue/` (user-approved 2026-12-25); DA's list links for the copies go to `da.live/edit#/...` again. UE opens through the "Open in UE" plugin, which for `/drafts/ue-field-migration/` offers only that branch (commit b12a0c3, takes effect once the plugin is on `main`). Backup of the org config before the change: scratchpad `da-config/org-before.json`.

## 2026-12-22 — Form data layer working (all 4 forms)

### Problem
- The form custom functions (`trackSubmit` → `pushFormToDataLayer`, `setCreateAccountConsent`) call `window.updateDataLayer`, but this site never defined it, so every form push was dropped silently. `fireLaunchEvent` only sent a bare DOM event.

### Changes
- `scripts/datalayer.js` and `scripts/custom-events.js`: ported from the WKND Fly source site (`harshal759/wknd-fly`; same files as Luma). `datalayer.js` keeps `window.dataLayer`, defines `window.updateDataLayer` (deep merge), persists it in localStorage (`project_dataLayer`, 30 days) and fires `dataLayerUpdated`. Seed = `datalayer` placeholder (none set, as on the source) → `{}` plus `page.title/name`. Lint: file-level disables for Launch conventions (`_satellite`, `_dataLayer*`), console, func-names; one unused variable removed; one function moved above its first use.
- `scripts/scripts.js` imports `./datalayer.js` (starts itself). `scripts/delayed.js` starts the custom events (page-view, replay) when Launch is ready or after 1 s, as the source does.
- `blocks/form/functions.js`: `fireLaunchEvent` and the wizard events use `dispatchCustomEvent` from `custom-events.js` (queued in sessionStorage `project_launch_event_queue` until Launch `_satellite` exists, then replayed as DOM events with a data layer snapshot) instead of the local stub.
- `scripts/form-data-layer.js`: card expiry is also kept out of the data layer (`cardexpiration|expiry` added next to password, cvv, card number).

### Tested (localhost, clean storage, real Submit click; submit itself then fails on AEM Publish CORS, after the data layer step)
| Form | Event queued | Data layer after submit |
|---|---|---|
| join-us (`/en/wknd-club`) | `join.wkndclub` | person.name, personalEmail, mobilePhone, loyaltyConsent |
| sign-in | `signin` | personalEmail only (password excluded) |
| create-account (`/en/registration`) | `registration` | person (name, birthDate, wkndFlyMember), personalEmail, mobilePhone, consents.marketing.*, createAccountConsent |
| checkout | `flight.booking` | person, personalEmail, mobilePhone, travelPreferences, loyaltyId, consents, payment.nameOnCard; card number / cvv / expiry excluded |
- `page-view` queued on every page; identity stored (`com.adobe.reactor.dataElements.Profile - Email`).
- Known form quirk (form block, not data layer): an optional drop-down's placeholder option ("Select…", "Not Specified") renders with its label as value; picking it explicitly makes validation fail silently. Untouched drop-downs are null and valid.

### Decisions
- **D39** Data layer = the source site's own `datalayer.js` / `custom-events.js`, unchanged in behaviour, so the WKND Launch rules keep their data elements. Launch itself is not loaded (D8, D35): events wait in the session queue and replay once a Launch script is added (page metadata `js-files`).

## 2026-12-22 — WKND forms moved from luma-site to aem-forms

### Changes
- AEM author p35437 (user approved): `repo` changed `luma-site` → `aem-forms` (owner `harshal759`) in the 5 Edge Delivery configs `/conf/forms/wknd-fly-{join-us,sign-in,create-account,checkout,flight-search}/settings/cloudconfigs/edge-delivery-service-configuration`. Each form under `/content/forms/af/wknd-fly-forms/*` points to its config via `sling:configRef`. Same pattern as Harshal's `secur-*` forms, which already publish to `aem-forms`.
- Previewed the 5 forms on `harshal759/aem-forms` (admin API with the DA IMS token): `https://main--aem-forms--harshal759.aem.page/forms/wknd-fly-forms/<form>` → 200. Form definitions identical to the luma-site copies (join-us compared field by field).
- `harshal759/aem-forms` already had what the forms need (commit `4dab743`): `paths.json` `/content/forms/af/:/forms/`, `trackSubmit` and the other custom functions, `form-data-layer.js`. No code change there.
- DA: form links on `/en/wknd-club`, `/en/sign-in`, `/en/registration`, `/en/checkout` switched to aem-forms (only the URL replaced, in the current DA source), previewed and published. Live check: 5 / 2 / 10 / 20 fields render, loaded from `main--aem-forms--harshal759.aem.page`.
- Importer constant `FORMS` in `tools/importer/pages-to-da.py` now points to aem-forms.

### Decisions
- **D38** WKND forms publish through `harshal759/aem-forms` (the forms host for the demo forms) instead of `luma-site`. Links stay on `aem.page`, as before: the forms are not on `aem-forms` live yet. Revert = set `repo` back to `luma-site` in the 5 configs and swap the links back.

### Unchanged
- Form prefill/submit still blocked by CORS on AEM Publish (the forms run on our page's origin, so the fix is still the publish CORS config).
- The luma-site copies of the forms still exist on its preview; not deleted.

## 2026-12-21 — Task 8 pushed, pages republished, live re-measured

- `main` at `19aff9e`; republished `/index`, `/en/special-offers`, `/en/wknd-club`, `/en/checkout` (headings h2 on live).
- Lighthouse mobile, live, after: Accessibility 100 / 100 / 100 (home / France / WKND Club, was 98 / 100 / 98); Best Practices 100 / 100 / 96 (was 96 / 96 / 96; WKND Club keeps the AEM Publish prefill CORS error, Task 5); SEO 61 / 69 / 69 unchanged (noindex on `*.aem.live`).
- Trace home (mobile, Slow 4G, CPU ×4): LCP 3.29 s (was 3.46 s), CLS 0. Hero image requested at 0.92 s (was 2.79 s); the rest is render delay (2.36 s): the hero section is shown only after section 1 (flight search JS + CSS) and the hero's own JS + CSS load, one after the other. Next step if needed: put the hero in section 1 or inline its CSS; not done.

## 2026-12-21 — Task 8 (QA, performance, a11y, handover)

### Checks run
- Lighthouse (Chrome DevTools, mobile) on live home / France / WKND Club, before fixes: Accessibility 98 / 100 / 98, Best Practices 96 / 96 / 96, SEO 61 / 69 / 69. PageSpeed Insights API was over its daily keyless quota, so the local Lighthouse was used; it has no performance score.
  - SEO: `x-robots-tag: noindex` on every `*.aem.live` / `*.aem.page` host (Edge Delivery default for non-production hosts); goes away on the production domain. "Read more" link text is source content.
  - A11y: heading order h1 → h4 (home cards, WKND Club icon cards).
  - Best practices: console errors `/config/placeholders.json` 404 and an unhandled `Event` rejection.
- Performance trace (mobile, Slow 4G, CPU ×4) on live home: LCP 3.46 s, CLS 0. The hero image (LCP) was lazy, low priority and only requested at 2.8 s, because the hero is the 2nd section and the 1st (flight search) waited for `airports.json`.
- Overflow sweep, all 31 pages at 375 and 768 px: no horizontal scroll.
- Visual parity at 375 (home, source vs ours): same order and look; difference accepted below.
- Keyboard: focus order header → flight search → content → footer; collapsed mobile menu links are not tabbable.

### Fixes
- `scripts/delayed.js`: `js-files` metadata missing gave `loadScript('')`, which loaded the page itself as a script (the `Event` error). Empty entries are skipped now. Adobe Target (`at-lsig.js`, RefDemo client `adobedemoapac73`) is no longer loaded site-wide (D35).
- `/config/placeholders` sheet (DA, previewed + published): one row `theme` = empty. The inherited JSON-theme loader reads it on every page; the 404 is gone (live returns the sheet).
- `scripts/scripts.js` `loadEager`: the page's first image is set `loading=eager`, `fetchpriority=high` before section 1 loads (D36).
- `blocks/flight-search`: the form renders at once; airport options are filled when `airports.json` arrives, so later sections (the hero) no longer wait for it. URL `?from=&to=` still preselects (checked WAW/CDG).
- Theme: `body` scrolls as a normal page again (the base made it a 100vh scroll box for the parallax the theme had turned off); header still sticky (top 0 after scrolling 1500 px).
- Theme: keyboard focus ring `2px solid` accent (white on navy band / footer) for links, buttons and form fields; the base sets `outline: none` everywhere.
- Importer: heading levels normalised (no skipped levels; siblings keep one level). Re-imported and previewed `/index`, `/en/special-offers`, `/en/wknd-club`, `/en/checkout` after checking DA still held the importer's version (no author edits lost). Card titles keep their size (`cards.css` sets 20 px for any level).

### Decisions
- **D35** Adobe Target not loaded site-wide: the shipped `at-lsig.js` is the RefDemo account, so WKND visitors' data went to a foreign Target client. Add WKND's own Target/Launch later (D8). The `promotion` block (unused) still loads it when placed.
- **D36** Early fetch of the first image in `loadEager` instead of reordering content: the source puts the flight search above the hero.
- **D37** Accepted differences: at 375 px the home offer row stacks its two images full width (source: two narrow images beside the text); home section intro "Looking for inspiration?" is an h2 now (was h4), slightly larger.

### Not verified yet
- Done: pushed, republished and re-measured (see entry above).
- DA org security (plan step 6, D12) not done: needs the owner's decision on who gets access.

## Handover

- **Live:** https://main--wknd-fly-da--milandevnath-aem.aem.live/ (pages under `/en/...`; search `/en/search`; sitemap `/sitemap.xml`; index `/query-index.json`). **Preview:** same on `aem.page`. **Edit:** https://da.live/#/milandevnath-aem/wknd-fly-da
- **Authoring:** blocks and variants are in the DA Library (Panels → Blocks); theme is the page metadata `theme | wknd-fly-theme`. Flights and promotions are structured content under `/data/` (D3); airports in `/data/airports` sheet.
- **Re-import / rebuild:** `python tools/importer/pages-to-da.py [page …]` (source pages → DA, preview; `--dry-run --out DIR`), `python tools/importer/library-to-da.py` (library), `node tools/importer/cf-to-da.mjs` (data). They overwrite DA docs: check for author edits first.
- **Forms host:** `harshal759/aem-forms` since 2026-12-22 (D38).
- **Open items:** form submit and prefill blocked by CORS on AEM Publish (Task 5); confirmation page not wired to checkout (D30); Harshal's forms need publishing to live; images still sideloaded from the source host (D22, D29); `npm run lint:css` fails on inherited RefDemo CSS; DA org not secured (D12); production domain + noindex.

## 2026-12-21 — Task 7 pushed, pages published, index live

- `main` at `e1fdb3c`, then `866ba8c`: the `site` index include `/index` did not match the home page's web path, so `'/'` was added.
- Published to live at the user's request ("Push and publish"): the 31 migrated pages plus what they need to work on aem.live — `/nav`, `/footer`, `/placeholders.json`, `/redirects.json`, `/data/airports.json`, `/data/promotions/fragment-{one,two,three}` (39 paths, all 200). Not published: `/drafts/**`, `/docs/**`.
- `/query-index.json` on aem.page and aem.live: `total: 25` (home + 24 `/en` pages; the 6 flow pages excluded). `/sitemap.xml`: 24 URLs from the first build; it is regenerated from the index on the next publish.
- Live `/en/search?q=mexico` → `/en/destinations/mexico`, `/en/destinations`, `/en/special-offers`, `/`. Live home: all blocks loaded, teaser from published promotion, 30 airport options, 0 broken images, nav and footer present.
- Notes: index `header` joins every h1/h2 of a page (e.g. "Experience the Journey of a LifetimeMexico"); search still matches on it. Index `image` is the source's og:image URL (D29).

## 2026-12-21 — Task 7 (block library, index, sitemap)

### Changes
- Block library builder `tools/importer/library-to-da.py` (not served): one DA doc per block at `/docs/library/blocks/<block>` with every variant and a `library-metadata` name/description, the sheet `/docs/library/blocks` (`name, path`), and the DA **site** config sheet `library` (`Blocks` → `https://content.da.live/milandevnath-aem/wknd-fly-da/docs/library/blocks.json`). Site config did not exist before (404), so nothing was overwritten; org config untouched.
  - 14 blocks: Hero (left short, right), Cards (default, icons), Columns (default, offer), Structured Teaser, Flight Search, Flights, Form (join-us, sign-in, registration, checkout), Trip Summary, Search, Accordion, Table, Quote, Embed, Video.
- `helix-query.yaml`: index `site` → `/query-index.json` (what the `search` block reads by default): `/index` and `/en/**`, minus sign-in, registration, checkout, confirmation, flights, search. Properties title, description, image, header (first h1/h2), robots, lastModified.
- `helix-sitemap.yaml`: `/sitemap.xml` from `/query-index.json`, origin `main--wknd-fly-da--milandevnath-aem.aem.live`.
- `404.html`: `theme | wknd-fly-theme` meta, so the error page gets the WKND header, footer and fonts.

### Decisions
- **D33** Not in the library: `tabs`, `carousel`, `teaser`, `fragment`. The first three are inherited Universal Editor blocks that read fixed cell positions (5 or 4 cells per row), awkward to author in DA and unused on WKND Fly (D24); `fragment` has no fragment pages to point at yet.
- **D34** One site index at `/query-index.json` instead of the plan's `/en/query-index.json`: the `search` block reads `/query-index.json` when it has no link, so pages need no extra config.

### Checks
- All 14 library docs previewed; every block `loaded` on aem.page (Embed loads when scrolled into view).
- DA editor (Chrome, new canvas editor) → Panels → Blocks lists all 14; Hero expands to "Hero (left, short)" and "Hero (right)". Inserting was not tried, to leave pages unchanged.
- 404 on localhost: body `wknd-fly-theme`, navy footer.
- Open: `/query-index.json`, search for "Mexico" and `/sitemap.xml` need this on `main` **and** the pages published to live (the indexer reads published pages, see Task 3 note).

## 2026-12-21 — Task 6 pushed and merged to main

- `main` fast-forwarded to `dc95360` and pushed over HTTPS (D23). aem.page serves the theme with the split/center section styles; `/en/sign-in` shows image x0 w560 + form w840 at 1440. `tools/importer/` not served (404).

## 2026-12-21 — Task 6 (content migration)

### Changes
- New importer `tools/importer/pages-to-da.py` (Python + lxml, not served): reads the source page's `.plain.html` (the source is EDS too), maps each xwalk block to our DA block, writes DA HTML, PUTs it to DA and previews. `--dry-run --out DIR` writes the HTML only. Token from `~/.aem/da-token.json`, never written.
  - Mapping: `hero` → `Hero (left|right[, short])` from its `image-background-text-*` / `500px` props; `cards` → `Cards` / `Cards (icons)` (CTA style `cta-button` = bold link, empty rows dropped, an image-less text "card" → default content); offer rows (`fly-img`, 2 images + card) → `Columns (offer)`; `columns` kept; `content-fragment` → `Structured Teaser` `/data/promotions/<name>`; `flight-search` → `Flight Search` in a `dark` section; `flights` → `Flights` (slug picks the destination); `join-us` / `sign-in` / `user-registration` / `checkout` → `Form (<variant>)` with Harshal's form URL (checkout gets `Trip Summary` first); `search` → `Search`.
  - Section metadata: `bg-light` → `light`, `sec-alignment center` → `center`, `sec-item-widths 60,40 / 40,60` → `split-60-40` / `split-40-60`; other xwalk props dropped. Headings in blocks: h1 → h2.
  - Page metadata from the source head: `title`, `description`, `image` (og:image) + `theme | wknd-fly-theme`.
- Content in DA, all previewed (31 pages): batch A `/index`; B `/en/{destinations,special-offers,travel-info,wknd-club}`; C 13 destinations; D 3 articles; E `/en/{sign-in,registration,checkout,confirmation,flights}`; F `/en/{baggage-and-travel-fees,covid-19-requirements,terms-and-conditions}`, `/en/destinations/united-states/us-travel-req`; G `/en/search`, sheets `/placeholders` (site-name, hostname = our AEM author, search and breadcrumb labels) and `/redirects` (`/web/wknd-fly/wknd-club` → `/en/wknd-club`, 301 checked).
- Theme section 3: section styles `center`, `split-60-40` (content width, 3fr/2fr, gap 24) and `split-40-60` (full width, image fills its column), side by side from 900px.

### Decisions
- **D28** Articles (`europian-destination`, `adrenaline-rush`, `culinary-passport`) get no `Flights` block. Why: the source block there has no destination and shows "No flights found".
- **D29** Images are sideloaded on preview from the source's own media URLs (`wknd-fly.adobedemosystem.com/.../media_*.jpg`), like D22. Risk: if the source site goes away before a re-preview, images fail; Media Bus keeps the copies already taken.
- **D30** `/en/confirmation` = `Trip Summary` only. Why: the source confirmation block reads the booking made at checkout submit, which is not wired (Task 5 open item).
- **D31** Not migrated: `/en/my-trips`, `/en/flight-status`, `/en/airport-info` — they 404 on the source.
- **D32** Page text kept as on the source, including pages with no h1 (destinations, articles, legal) and two h1s on `/en/special-offers`. Left for Task 8 (SEO/a11y).

### Checks
- Home vs source at 1440: flight search band, hero, cards, teaser, offer row as built in Task 4.
- All 31 pages in the browser (aem.page): theme on, every block `loaded`, 0 broken images.
- WKND Club split: text x144 w667 + form w445 (source 682/454). Sign-in: image x0 w560 full height + form w840 (source 570/855).
- Link check: every href on all pages + nav/footer → 200, except the 4 form links, which the pipeline makes relative (`/forms/...`); the form block still loads them from `luma-site` (200, form rendered).
- Console: `/config/placeholders.json` 404 (optional RefDemo theme JSON, harmless); forms log a CORS error on AEM Publish prefill (`/adobe/forms/af/data/...`) — form renders; same gap as submit.
- `/en/search` has the block but no site index yet (Task 7).

## 2026-12-21 — Task 5 pushed and merged to main

- `main` fast-forwarded to `879657d` and pushed over HTTPS (D23). Code Sync serves `blocks/form/form.js`, `functions.js`, `blocks/trip-summary/*`, `scripts/form-data-layer.js` and theme section 7 on aem.page; old `blocks/form/form-fields.js` now 404.

## 2026-12-21 — Task 4 pushed and merged to main

- `main` fast-forwarded to the Task 4 commits and pushed over HTTPS (D23). Code Sync served `blocks/flights`, `blocks/flight-search` and theme section 6 on aem.page.
- Teaser checked on aem.page `/drafts/task3-test` with the real promotion: its text is longer than one 400px box, which hid the CTA. Fix: teaser is `min-height: 400px` and the image fills the row. Pushed in the same merge.

## 2026-12-21 — Task 4 (site blocks and variants)

### Changes
- New block `flights` (`blocks/flights/*`): flight cards from `/data/flights/query-index.json`. Contract: `Flights` with optional row `destination | <country, city or airport codes>`; without it, a page under `/destinations/<x>` uses the slug; otherwise `?from=&to=` (search results). Empty states: "No flights … right now." / "Choose where you fly from and to." + "Back to search". **Select** stores the flight in localStorage `project_selected_flights` and goes to `/en/checkout?flight=<id>`.
- `scripts/flights.js`: `destinationCodes(airports, destination)` (slug match on country/city, or a comma list of codes). 3 new tests (7 total, pass).
- New block `flight-search` (`blocks/flight-search/*`): From/To selects from `/data/airports.json`, date, 3 checkboxes, **Search** = native GET form to `/en/flights` (optional row `results | /path`). Put it in a section with `style | dark` for the navy band.
- `hero.js`: DA variants `Hero (left)` / `Hero (right)` map to the inherited `image-background-text-left/right` classes. `Hero (left, short)` = 500px home hero.
- `structured-teaser.js`: renders `subtitle` as its own line when the doc has a `description` too.
- `wknd-fly-theme.css` section 6 "blocks": hero (box inset `max(40px, (100% - 940px)/2)`, 600px box, h1 32px → 45px at ≥900, p 20/300), teaser (in content width, 50/50, 400px, grey text box, accent rule under title, text-link CTA), cards (soft shadow, 15/24 text), `Cards (icons)` (no tile, 120px contained icon, centred), `Columns (offer)` (20/20/60, 220px images, radius 20, h2 26px), image-only columns 3:2 crop.

### Decisions
- **D5 (closed)** Flight search is a small custom block, not the AEM form `flight-search`. The form submits to a REST endpoint (httpbin) and would need custom functions for airport options and the redirect; a native GET form does both in ~50 lines with no runtime dependency on the luma-site forms. The AEM form stays available for Task 5 if needed.
- **D24** Keep the inherited (UE-style) blocks; WKND looks live in theme section 6 as variants scoped to `body.wknd-fly-theme`.
- **D25** The theme turns off the inherited RefDemo hero parallax (`.hero-wrapper` scaled ×2 on a 1px-perspective body): it shifted the hero and overlapped the next section; the source site has a static hero.
- The source site's live `flights` block is broken (shows raw config), so its look comes from the source CSS in `harshal759/wknd-fly`.

### Checks
- `drafts/blocks-test` at 1440 vs source: hero box x=242 w=600 (source 242/600), cards 365 wide with shadow, offer images 218×220 (source 227×220), search form x=278 w=868 (source 278/868). Teaser checked with its rendered markup (structured content only loads on aem.page).
- 375 and 768: no horizontal scroll; search fields stack (1 col / 2 col).
- Search WAW → CDG lands on `/drafts/en/flights?from=WAW&to=CDG` with 1 flight; US destination page 5 flights; empty states OK.
- stylelint, eslint (LF), `node --test test/flights/flights.test.mjs` pass.

## 2026-12-21 — Flights published, index built

- Published `/data/flights/*` (18 docs) to live at the user's request (ahead of go-live, needed by the indexer).
- `/data/flights/query-index.json` on aem.page and aem.live: `total: 18`, all properties filled. `price` comes back as a string ("550") in the index; parse it in the flights block.
- Still preview-only: `/nav`, `/footer`, `/data/promotions/*`, `/data/airports.json`, `/drafts/task3-test`.

## 2026-12-21 — Pushed and merged to main

- `main` fast-forwarded to `da14de0` (5 commits from `wknd-fly-migration`), both pushed to GitHub. Code Sync served the new code on aem.page within ~40s.
- **D23** The SSH key on this machine belongs to GitHub account `MilanTeknopoint`, which cannot write to `milandevnath-aem/wknd-fly-da`. Pushed over HTTPS (`https://github.com/milandevnath-aem/wknd-fly-da.git`, Git Credential Manager). The `origin` remote is still SSH; pushing via `origin` fails until the remote or the SSH key changes.
- Test page in DA `/drafts/task3-test` (noindex), previewed: https://main--wknd-fly-da--milandevnath-aem.aem.page/drafts/task3-test
  - body has `wknd-fly-theme`; header and footer load from DA `/nav`, `/footer`; footer navy.
  - `structured-teaser` renders `/data/promotions/fragment-one`: title, image from `/data/promotions/media_1c7d….jpg` (loaded), CTA `/en/wknd-club`. Teaser change verified.
- Flights index: the admin index API recognises index `flights` but reports "requested path returned a 301 or 404" for the docs: the indexer reads the **published** page. `/data/flights/query-index.json` stays 404 until `/data/flights/*` is published to live (done, see above).
- Known: `/config/placeholders.json` 404 on every page (inherited RefDemo `scripts/placeholders.js`, no placeholders sheet yet).

## 2026-12-21 — Task 3 (structured data): content in DA, index waits for main

### Changes
- DA schemas `/.da/forms/schemas/flight.html` and `/promotion.html` (JSON Schema in a code block, Luma's format). Field names = CF field names. `bannerimage` uses the shared image `$ref`, so it is `{ src, alt }` in JSON.
- DA content (all previewed, 200):
  - `/data/flights/<cf-name>` ×18, schema `flight`.
  - `/data/promotions/fragment-{one,two,three}`, schema `promotion`. CTA links mapped from `/content/wknd-sky/language-masters/en/...html` to `/en/...`.
  - `/data/airports.json` sheet (`code, city, country`), 14 rows, from all 4 `flight-destination-dropdown` CFs, de-duplicated by code.
- Images: docs reference the AEM **publish** URL (`publish-p35437-e2207568.adobeaemcloud.com/content/dam/...`, public, 200); preview copied them into Media Bus. No `about:error`.
- JSON via da-sc: `https://da-sc.adobeaem.workers.dev/preview/milandevnath-aem/wknd-fly-da/data/flights/waw-ams-1` (price is a number).
- `helix-query.yaml`: index `flights` → `/data/flights/query-index.json` with `id, from, fromCode, to, toCode, departureTime, arrivalTime, flightClass, price, image`.
- `scripts/flights.js`: `fetchFlights()`, `fetchAirports()`, `filterFlights(flights, {from, to})`. Test `test/flights/flights.test.mjs` (4 pass; run `node --test test/flights/flights.test.mjs`, the folder form does not glob on this Node).
- `tools/importer/cf-export.json` + `cf-to-da.mjs` (re-runnable, `--dry-run`; token from `DA_TOKEN` or `~/.aem/da-token.json`). `tools/importer/*` added to `.hlxignore`.
- `blocks/structured-teaser`: reads image objects (`{ src }`, `./media_…` resolved against the doc folder) and `ctaurl`.

### Decisions
- **D20** CF export done in the user's signed-in AEM author session (browser `fetch` of `master.json`), saved as `cf-export.json`, instead of the importer calling AEM with a token. Why: no AEM token on disk; the data is small (6 KB) and now versioned. `@LastModifiedBy` metadata (editor emails) dropped.
- **D21** Not migrated: CF `waw-tqo-1-1` (broken test data: id " waw-tqo-1", from " waw"). So 18 flights, not 19. CF `waw-waw-1/2` kept under their CF names although they are WAW→TQO and TQO→WAW.
- **D22** Images via AEM publish URLs sideloaded on preview, not uploaded to DA `/media`. Why: fewer steps; Media Bus keeps its own copy. Risk: if the AEM env is removed, re-preview would fail; upload to `/media` then.

### Pending
- Index: `helix-query.yaml` is read from `main`, so `/data/flights/query-index.json` stays 404 until this branch is merged, then re-preview `/data/flights/*` and check `total: 18`.
- Teaser change can only be checked on aem.page (it resolves the site from the host).
- Publish `/data/**` to live with go-live (Task 8).

## 2026-12-21 — Task 2 (header, footer) done

### Changes
- `styles/wknd-fly-theme.css` sections 4 (footer) and 5 (header). `header.js`, `footer.js` and their CSS are unchanged.
  - Header: white bar 71px, logo 36.5px high, nav links black 18px with the accent underline on hover, tools = search icon + "Sign in" outlined (0.8px `rgb(0 0 0 / 40%)`, radius 4px, padding 10px, Adobe Clean Bold 16px), hamburger/close icon black, mobile menu white.
  - Footer: navy `#01153a` (the source footer is navy, not white as the first inventory said), row 1 = logo | links (50/50 from 900px), row 2 = copyright 15px Adobe Clean Light, 35% wide from 900px.

### DA content model (author contract)
- `/nav`: section 1 = linked logo image (link `/`); section 2 = bullet list of links (Destinations, Travel Info, Special Offers, WKND Club); section 3 = one paragraph with `:search:` icon linked to `/en/search` and a link "Sign in" → `/en/sign-in`.
- `/footer`: section 1 = white logo paragraph + paragraph of links (Home, Destinations, Travel Info, Special Offers, WKND Club); section 2 = copyright paragraph.

### Decisions
- **D17** Header search = icon link to `/en/search` (a page with the `search` block), not the source's overlay search. Why: the source overlay needs custom header JS; a link keeps `header.js` stock. Revisit if an inline search box is wanted.
- **D18** Language switcher not built (D6). Footer links stay visible on mobile (the source hides them); better for navigation.
- **D19** No generic `sec-item-widths` section metadata yet: the footer layout is in the theme. Add it in Task 4 if the home page (20/20/60) needs it.

### Verification (localhost, 1280px vs source at 1280px)
| | source | ours |
|---|---|---|
| nav bar | #fff, 71px | #fff, 71px |
| logo | 100×36.5 | 101×36.5 |
| nav links | #000, 18px Adobe Clean 500 | same |
| Sign in | 67×41, 0.8px rgba(0,0,0,.4), radius 4px | 67×41, same |
| footer | rgb(1,21,58), links start at x≈656 | rgb(1,21,58), x=644 |
| copyright | 15px Adobe Clean Light, lh 24px, 378px | same, 398px |
- 375px: hamburger and close icon black, menu opens white with black links, Escape closes it, no horizontal scroll, footer stacks.
- `npx stylelint styles/wknd-fly-theme.css` clean.

### DA content (done)
- DA token via `npx github:adobe-rnd/da-auth-helper token` (user approved; cached at `~/.aem/da-token.json`).
- Uploaded `/media/wknd-fly/wknd-fly-logo.png` (8,993 B) and `/media/wknd-fly/wknd-fly-logo-white.png` (6,330 B) to DA. `content.da.live` answers 401 without a token for this org; preview still ingests them.
- Created DA docs `/nav` and `/footer` (content model above), previewed: `https://main--wknd-fly-da--milandevnath-aem.aem.page/nav` and `/footer` → 200. Logos delivered from Media Bus (`./media_1a53….png`, `./media_1db9….png`), no `about:error`. This also proves the DA → aem.page content link works (Task 0 Step 2 closed).
- Not published to live yet (go-live in Task 8).
- `drafts/nav.plain.html`, `drafts/footer.plain.html`, `drafts/media/*` removed: DA is the source of truth. `drafts/theme-test.html` now loads the real `/nav` and `/footer`; localhost renders them (logo, 4 links, search icon, Sign in 67px, footer logo + 5 links, white bar, navy footer) with no header/footer errors.

## 2026-12-21 — Task 1 (theme) done

### Changes
- `styles/wknd-fly-theme.css` (new): (1) tokens on `body.wknd-fly-theme` — accent `#1979c3`, link hover `#9a3412`, light `#f6f6f6`, nav text `#000`, navy `#01153a`, type scale h1–h6 28/23/20/18/16/16px at every width, body 18px; (2) default content — `main p` 15px, primary button (bold link) = accent pill (radius 25px, padding 10px 24px, 16px/600, 1.6px border, no chevron), secondary (italic link) = outlined pill; plain link keeps the base chevron link (= source `cta-link`); (3) Section Metadata `style | dark` = navy band, white text, 32px vertical padding.
- `styles/styles.css`: `@import url('wknd-fly-theme.css')` at the top (after the license comment).
- `scripts/scripts.js`: import `getAdobeImsUserDetails` from `./utils/analytics.js`. Inherited RefDemo bug: `renderWBDataLayer` called it without the import, which logged `ReferenceError: getAdobeImsUserDetails is not defined` on every page (same one-line fix as Luma).
- `drafts/theme-test.html`: test page (served at `/drafts/theme-test` with `aem up --html-folder drafts`).

### Decisions
- **D14** Fonts: Adobe Clean Regular/Bold/Light/ExtraBold/Black woff and `styles/fonts.css` are already in the repo and identical to the source, so Task 1 Step 3 needed no work.
- **D15** Source button styles map to DA authoring: `cta-button` → bold link (`button primary`), `cta-link` → plain link (`button`), outlined → italic link (`button secondary`). The source's `!important` rules are not copied; scoping to `body.wknd-fly-theme` is enough.
- **D16** Header/footer colours and hero/cards sizes from the source `fly-theme.css` are left to Tasks 2 and 4, where those blocks are built.

### Verification (localhost, `getComputedStyle`, source measured at 1024px)
| | source | ours |
|---|---|---|
| h1 / h2 / h3 / h4 / h5 | 28 / 23 / 20 / 18 / 16px, Adobe Clean Bold 600, #131313 | same |
| p / body | 15px / 18px Adobe Clean | same |
| primary button | bg rgb(25,121,195), #fff, radius 25px, padding 10px 24px, 16px/600, border 1.6px, lh 19.2px | same |
- 375px: no horizontal scroll, dark band text aligned with page text (24px).
- `npx stylelint styles/wknd-fly-theme.css` clean; `eslint scripts/scripts.js` 0 errors (1 inherited `no-console` warning).
- Remaining console errors are header/footer `firstElementChild` of null: no `/nav` and `/footer` content yet (Task 2).

## 2026-12-21 — DA linked to AEM (LiveEX3, p35437)

- **D13** DA org `milandevnath-aem` is linked to AEM author `https://author-p35437-e2207568.adobeaemcloud.com` (Adobe IMS org LiveEX3, `@adobeliveex3`), the same way Harshal's `harshal759` org is for Luma. Org config sheet `https://da.live/config#/milandevnath-aem/` (`data` sheet), saved:

  | key | value |
  |---|---|
  | `aem.repositoryId` | `author-p35437-e2207568.adobeaemcloud.com` |
  | `editor.path` | `/milandevnath-aem/wknd-fly-da/data=https://da.live/form#` |

  - `aem.repositoryId` turns on the AEM Assets browser in the DA editor; site `wknd-fly-da` shows it as "Inherited from org" (Config → Integrations → AEM Assets). Other AEM Assets options left at default, as in Luma.
  - `editor.path` opens documents under `/data` (flights, promotions — D3) in the DA structured-content form editor.
  - Not set: `editor.path` to Universal Editor (`experience.adobe.com/#/@adobeliveex3/aem/editor/canvas/...`) — Harshal uses that only for xwalk sites; ours is DA-authored.
- **Access caveat**: the asset browser signs in with the author's own Adobe ID. The admin.hlx.page profile shows owner org `09FD31525E3D92E70A495F96@AdobeOrg` (DEPT), so the author needs a profile in the LiveEX3 org with AEM Assets access on p35437 (the account already reaches that author in Chrome). To check when the first page is authored (Task 6): open a doc, AEM Assets panel → pick LiveEX3 → browse `/content/dam/wknd-fly`.
- Preview/publish status for `/` (pasted from admin.hlx.page): preview and live 404 (no content yet); the signed-in user has read/write/delete on preview, live and code.

## 2026-12-21 — Task 0 (setup) done

### Checks
- **Code Sync** works: `https://main--wknd-fly-da--milandevnath-aem.aem.page/scripts/scripts.js` → 200. No content previewed yet (`/` and `/nav.plain.html` → 404).
- **DA**: signed in at da.live (Chrome). Site `milandevnath-aem/wknd-fly-da` exists, is empty, and its Config page opens (no blocks library yet → Task 7, "Set up blocks" creates `/docs/library/blocks.json`). Preview of `/` reports `failed to load /index.md from content-bus: 404` — consistent with no previewed content; the DA → preview link is proven when the first page previews (Task 2/6).
- **Security note**: DA warns "This organization is considered a public sandbox" — `milandevnath-aem` has no authorization set, so anyone can edit its content. Not changed. Securing is optional (no effect on preview/publish, forms or code). **D12**: deferred to handover (Task 8): then set `da.live/config/permissions#/milandevnath-aem/` rows CONFIG write + `/ + **` write for the owner plus every teammate who needs DA access (comma-separated emails or `{orgId}/{group}`).
- **Lint**: `npm run lint` fails on code inherited from RefDemo-DA, not on our changes: CRLF line endings from the Windows checkout (`core.autocrlf=true`, no `.gitattributes`), vendor bundles `scripts/at-lsig.js` and `deps/lit/dist/index.js` (not in `.eslintignore`), plus `tools/*` and `blocks/promotion`. Decision **D11**: leave the inherited debt alone; every file we add or change must lint clean (`npx eslint <files>`). Revisit with a `.gitattributes` (`* text=auto eol=lf`) and `.eslintignore` entries if the PR check needs a clean full lint.
- **Dev server**: `npx -y @adobe/aem-cli up --no-open --forward-browser-logs` → `http://localhost:3000`, proxying the `main` preview.

### Decisions
- **D2 (revised at user request: reuse the AEM forms Harshal published)** No new forms repo. All five WKND forms are already published to Edge Delivery preview through `harshal759/luma-site` (its `paths.json` maps `/content/forms/af/:/forms/`, `af-forms` index, CORS `Access-Control-Allow-Origin: *`):
  - `https://main--luma-site--harshal759.aem.page/forms/wknd-fly-forms/{join-us,sign-in,create-account,checkout,flight-search}` → 200 each
  - `.aem.live` → 404 for all (not published to live yet; needed before our site goes live)
  - join-us definition: fields heading, firstName, lastName, email, phone, consent, submitButton; `customFunctionsPath` `/blocks/form/functions.js`; REST submit `https://httpbin.org/post`.
  - Our `blocks/form` will be the AEM Forms block from `harshal759/luma-aem-forms` and must ship a `functions.js` at `/blocks/form/functions.js`.
  - The earlier choice of a new `milandevnath-aem/wknd-fly-forms` repo is dropped.
- **Task 3 note**: structured content in DA needs org config `editor.path | /milandevnath-aem/wknd-fly-da/data=https://da.live/form#` (pattern from README "Content Assistant structured content").

### Changes
- `package.json`: name `wknd-fly-da`, description, repo URLs → `milandevnath-aem/wknd-fly-da`.
- `README.md`: title, intro, environments (preview/live/DA/forms URLs).
- `npm install` (package-lock name updated).

## 2026-12-21 — Inventory and plan

### Inventory

- **Source site** `https://wknd-fly.adobedemosystem.com/` is itself EDS (xwalk, Universal Editor), content from AEM author `p189874-e1977911`. Body class `fly-theme`. Only `en` published; home is `/`, other pages `/en/...`. No sitemap/query-index.
- **Target AEM** `author-p35437-e2207568` has a copy at `/content/wknd-fly/language-masters/en` (41 pages incl. nav/footer/placeholders), EDS config → `harshal759/wknd-fly`.
- **Source block code**: `harshal759/wknd-fly` (`flights`, `flight-search`, `content-fragment`, `join-us`, `sign-in`, `checkout`, `confirmation`, `create-account`, `map`, `decisioning-container`, `content-card`; theme `styles/industry-specific/fly-theme/fly-theme.css`).
- **Blocks per page (AEM)**: home = flight-search, hero, cards, contentfragment, decisioning-container, content-card; destinations/* = flights, columns; wknd-club = hero, cards, join-us; sign-in, registration (create-account), checkout, confirmation, map, search.
- **AEM Forms** (exist): `/content/forms/af/wknd-fly-forms/{join-us,sign-in,create-account,checkout,flight-search}`; forms folder has no EDS config yet. Source site's join-us/sign-in use form JSON hard-coded in block JS, not these forms.
- **Content fragments** (`/content/dam/wknd-fly/en/fragments`): `flight-details` ×19 (fields id, flightFrom/ToShortName, flightFrom/ToFullName, departureTime, arrivalTime, flightClass, flightPrice, bannerimage), `flight-destination-dropdown` ×4 (`destination_mapping` list of `{code, city, country}`), `cta` promotions ×3 (title, subtitle, description, bannerimage, ctalabel, ctaurl), `brand-theme` ×2, `mobile-app-theme`, `mobile-configurations`, `dynamic-media-template-model`. Source fetched them via GraphQL persisted queries + I/O Runtime proxies.
- **Theme tokens**: accent `#1979c3`, text `#131313`, light `#f6f6f6`, link hover `#9a3412`, button radius 25px, Adobe Clean fonts, header/footer white.
- **This repo** (RefDemo-DA fork): has hero, cards, columns, tabs, accordion, carousel, teaser, structured-teaser (already reads DA structured content via `da-sc.adobeaem.workers.dev`), promotion, quote, table, embed, video, fragment, search, modal, form (sheet-based boilerplate). `scripts.js` already loads a theme-token JSON from config `theme` and sets body class from metadata `theme`.
- **Luma reference** (`harshal759/luma-aem-forms`): theme = `styles/luma-theme.css` `@import`ed in `styles.css`, scoped `body.luma-theme`; AEM Forms block reads form URL from link `title`; product data = DA structured content `/products-structured-content/**` + `helix-query.yaml` index + `scripts/products.js`.

### Decisions

- **D1** Theme name `wknd-fly-theme` (request said `wknd-fly-thme` in one place — typo). File `styles/wknd-fly-theme.css`, `@import`ed from `styles.css`, all selectors under `body.wknd-fly-theme`; each page's Metadata block carries `theme | wknd-fly-theme`. Why: same pattern as Luma, one file owns the brand.
- **D3** CF data → DA: flights and promotions as DA structured-content docs (`/data/flights/*`, `/data/promotions/*`), airports as DA sheet `/data/airports.json`; flights indexed via `helix-query.yaml`. Field names kept identical to the CF fields so the import is a straight copy. Why: no runtime dependency on AEM/I/O Runtime; follows Luma products pattern; promotions reuse existing `structured-teaser` block.
- **D4** Not migrated: `brand-theme` / `mobile-app-theme` / `mobile-configurations` / `dynamic-media-template` CFs. Why: brand look lives in `wknd-fly-theme.css`; mobile CFs serve the mobile app, not the site. Revisit if runtime theme switching is wanted (scripts.js already supports a theme JSON via config `theme`).
- **D6** Language switcher dropped; only `en`. Why: source fr/es/de/ja all 404.
- **D7** `/en/map` skipped. Why: not linked from nav/footer. Add later if needed.
- **D8** Target/martech blocks (`decisioning-container`, `content-card`) and Launch skipped. Why: out of scope of content migration; source loads a Launch dev build.
- **D9** URLs kept identical to source (home `/`, rest `/en/...`), nav/footer at `/nav`, `/footer`.
- **D10** UE instrumentation and `_*.json` component models not ported into new blocks. Why: DA authoring doesn't use them.

### Changes

- Added plan `docs/superpowers/plans/2026-12-21-wknd-fly-da-migration.md` and this log. No code changed yet.
