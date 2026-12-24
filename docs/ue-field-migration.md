# UE field migration: field inventory and decisions

Every field of the parent repo's UE models, checked against what the source WKND Fly site actually authors and what our DA blocks do today. The field tables are the Phase 0 inventory; their **Proposed** column was a first pass. The decisions and the final rows per block are in **Phase 1 decisions** at the end.

## Sources

- **Parent:** `svfranklindemo/migration-parent-repo` on GitHub at `acb7218` (Dec 11 2026), `blocks/<name>/_<name>.json`. The local clone (`80036d5`) is older.
- **Source model:** the source site's own `component-models.json` / `component-definition.json` from `wknd-fly.adobedemosystem.com`. Source content follows these, not the parent's latest.
- **Set on source:** the 31 migrated pages (`/index` and the 30 pages under `/en`) read as `.plain.html` from the source site. Cells are matched to fields in source-model order, using xwalk's rules: `*Alt`, `*Type`, `*Text`, `*Title` and `*MimeType` fold into their base field, `classes` becomes the block class, and `x_y` fields share one cell. `flights`, `flight-search` and `teaser` are key/value blocks on the source, read by key. `n/m` = cells with a value / cells found.
- **DA today:** `blocks/*/*.js`, `styles/wknd-fly-theme.css` and the DA pages on `wknd-fly-migration`.

## What the inventory shows

1. **The parent and the source differ.** The source site has fields the parent's latest has dropped (`buttonwebhookurl`, `buttonformid`, `buttondata`, `customstyles`), and the parent adds fields the source never had (`custom-class`, every `mobile*`, `checkoutpath`, `showBorder`, `overlaybackground`, `textcolor`). Existing content can only carry source-model fields.
2. **Few fields carry real values.** On the source: hero uses layout, underline, full width, height, colour, alignment and text overlay; cards use `style`, `imagestyle`, `ctastyle`, `link`, `customstyles`; flights and flight-search use content fragment paths and `buttoneventtype`. Most other fields are empty everywhere.
3. **Some values are already in DA as block variants:** `cards compact` = `style image-top` + `imagestyle compact-style`; `cards icons` = `icon-cards` + `contain`; `hero left short` / `hero right` = `herolayout` + `height 500px`. Migrating means moving these into rows without breaking the variants.
4. **Columns carry no field values in content.** `itemAlignment` and the block-level fields are not cells in the source markup; the columns cells are content (images, text).
5. **Content fragments are AEM-only.** `flightdropdowncontentfragment` / `flightlistcontentfragment` point at `/content/dam/...`; our blocks read the `/data` sheets instead.
6. **Missing content:** three source destination pages have a flights block that our DA pages lack: `/en/destinations/adrenaline-rush`, `/en/destinations/culinary-passport`, `/en/destinations/europian-destination`.
7. **`mobile*` fields are for the mobile app, not small web screens.** In the parent they sit on a "Mobile Specific" tab and their descriptions say so ("How the app shows the hero…", "laid out in the mobile app"). The source site has none of them. hero-v2 (D44, D55) currently applies `mobilecardstyle`, `mobileopacity` and `mobilehorizontalalignment` below 600px on the web: our reading, not the parent's.
8. **Blocks on the source without a DA block:** `checkout`, `confirmation`, `user-registration`, `sign-in`, `join-us` (all forms in DA, D57) and `content-fragment` (home page). Out of scope here.

## Field tables

### hero

On the source: 2 pages (`/en/wknd-club`, `/index`).

| Field | Parent | Source model | Set on source | Values seen | DA today | Proposed |
| --- | --- | --- | --- | --- | --- | --- |
| `image` | yes | yes | 2/2 | content | yes | Have |
| `imageAlt` | yes | yes | no cell |  | yes | Have |
| `text` | yes | yes | 2/2 | content | yes | Have |
| `enableunderline` | yes | yes | 2/2 | `false` x2 | `removeunderline` class; hero-v2 row | Have (as variant) -> row |
| `herolayout` | yes | yes | 2/2 | `image-background-text-right`, `image-background-text-left` | variants `left` / `right` (theme); hero-v2 row | Have (as variant) -> row |
| `ctastyle` | yes | yes | 1/2 | `button` | - | Migrate |
| `backgroundstyle` | yes | yes | 0/2 |  | - | Migrate (optional, unused on source) |
| `backgroundcolor` | yes | yes | 0/2 |  | - | Migrate (optional, unused on source) |
| `alignment` | yes | yes | 1/2 | `left` | - | Migrate |
| `verticalalignment` | yes | yes | 1/2 | `middle` | - | Migrate |
| `isfullwidth` | yes | yes | 2/2 | `true`, `false` | - | Migrate |
| `height` | yes | yes | 1/2 | `500px` | variant `short` (500px); hero-v2 row | Have (as variant) -> row |
| `color` | yes | yes | 1/2 | `#000000` | - | Migrate |
| `link` | yes | yes | 0/2 |  | - | Migrate (optional, unused on source) |
| `buttoneventtype` | yes | yes | 1/2 | `sample-event` | - | Migrate |
| `custom-class` | yes | - | no cell |  | - | Migrate (optional, unused on source) |
| `textoverlay` | yes | yes | 2/2 | `false` x2 | - | Migrate |
| `mobilecardstyle` | yes | - | no cell |  | - | Skip (mobile app channel) |
| `mobileopacity` | yes | - | no cell |  | - | Skip (mobile app channel) |
| `mobilehorizontalalignment` | yes | - | no cell |  | - | Skip (mobile app channel) |
| `buttonwebhookurl` | - | yes | 1/2 | `sample-webhook` | - | Decide (webhook button, D47) |
| `buttonformid` | - | yes | 1/2 | `sample button form id` | - | Decide (webhook button, D47) |
| `buttondata` | - | yes | 1/2 | `button-data` | - | Decide (webhook button, D47) |
| `customstyles` | - | yes | 0/2 |  | - | Migrate (optional, unused on source) |

### cards - per card

On the source: 5 pages (`/en/destinations`, `/en/special-offers`, `/en/travel-info`, `/en/wknd-club`, `/index`).

| Field | Parent | Source model | Set on source | Values seen | DA today | Proposed |
| --- | --- | --- | --- | --- | --- | --- |
| `image` | yes | yes | 22/30 | content | yes | Have |
| `text` | yes | yes | 26/30 | content | yes | Have |
| `style` | yes | yes | 22/30 | `image-top` x19, `icon-cards` x3 | variants `compact` (image-top) / `icons` (icon-cards) | Have (as variant) -> row |
| `imagestyle` | yes | yes | 21/30 | `compact-style` x18, `contain` x3 | variants `compact` / `icons` | Have (as variant) -> row |
| `ctastyle` | yes | yes | 9/30 | `cta-button` x6, `cta-link` x3 | - | Migrate |
| `link` | yes | yes | 17/30 | `/content/wknd-fly/language-masters` x14, `/content/wknd-fly/language-masters`, `/content/wknd-fly/language-masters` | link in the text cell | Have (as variant) -> row |
| `selectable` | yes | yes | 29/30 | `false` x29 | - | Migrate |
| `alignment` | yes | yes | 1/30 | `left` | - | Migrate |
| `backgroundcolor` | yes | yes | 0/30 |  | - | Migrate (optional, unused on source) |
| `buttoneventtype` | yes | yes | 0/30 |  | - | Migrate (optional, unused on source) |
| `customstyles` | yes | yes | 3/24 | `hide-div` x2, `custom-style-for-card-block-2` | - | Migrate |
| `overlaybackground` | yes | - | no cell |  | - | Migrate (optional, unused on source) |
| `textcolor` | yes | - | no cell |  | - | Migrate (optional, unused on source) |
| `mobilecardstyle` | yes | - | no cell |  | - | Skip (mobile app channel) |
| `mobileimagestyle` | yes | - | no cell |  | - | Skip (mobile app channel) |
| `mobileshowbutton` | yes | - | no cell |  | - | Skip (mobile app channel) |
| `mobilebuttonvariant` | yes | - | no cell |  | - | Skip (mobile app channel) |
| `mobilebuttoneventtype` | yes | - | no cell |  | - | Skip (mobile app channel) |
| `custommobilestyle` | yes | - | no cell |  | - | Skip (mobile app channel) |
| `buttonwebhookurl` | - | yes | 0/30 |  | - | Decide (webhook button; unused) |
| `buttonformid` | - | yes | 0/30 |  | - | Decide (webhook button; unused) |
| `buttondata` | - | yes | 0/30 |  | - | Decide (webhook button; unused) |

### cards - block level

On the source: 5 pages (`/en/destinations`, `/en/special-offers`, `/en/travel-info`, `/en/wknd-club`, `/index`).

| Field | Parent | Source model | Set on source | Values seen | DA today | Proposed |
| --- | --- | --- | --- | --- | --- | --- |
| `classes` | yes | - | no cell |  | - | Migrate (optional, unused on source) |
| `mobilerenderaslist` | yes | - | no cell |  | - | Skip (mobile app channel) |
| `mobilelayout` | yes | - | no cell |  | - | Skip (mobile app channel) |
| `mobilesort` | yes | - | no cell |  | - | Skip (mobile app channel) |
| `custommobilestyle` | yes | - | no cell |  | - | Skip (mobile app channel) |
| `mobileItemRenderer` | yes | - | no cell |  | - | Skip (mobile app channel) |
| `mobileItemsInRow` | yes | - | no cell |  | - | Skip (mobile app channel) |
| `mobileImageResize` | yes | - | no cell |  | - | Skip (mobile app channel) |
| `limit` | yes | - | no cell |  | - | Migrate (optional, unused on source) |
| `mobileimagewidth` | yes | - | no cell |  | - | Skip (mobile app channel) |
| `mobileitemheight` | yes | - | no cell |  | - | Skip (mobile app channel) |
| `mobiletitlesize` | yes | - | no cell |  | - | Skip (mobile app channel) |
| `mobiletitlefontweight` | yes | - | no cell |  | - | Skip (mobile app channel) |
| `mobilehidesubtitle` | yes | - | no cell |  | - | Skip (mobile app channel) |
| `mobilesubtitlesize` | yes | - | no cell |  | - | Skip (mobile app channel) |
| `mobilesubtitlefontweight` | yes | - | no cell |  | - | Skip (mobile app channel) |

### columns - block level

On the source: 14 pages (`/en/destinations/chicago`, `/en/destinations/france`, `/en/destinations/india`, `/en/destinations/jamaica`, `/en/destinations/japan`, `/en/destinations/las-vegas`, ...).

| Field | Parent | Source model | Set on source | Values seen | DA today | Proposed |
| --- | --- | --- | --- | --- | --- | --- |
| `columns` | yes | yes | no cell |  | - | Migrate (optional, unused on source) |
| `rows` | yes | yes | no cell |  | - | Migrate (optional, unused on source) |
| `columnWidths` | yes | yes | no cell |  | - | Migrate (optional, unused on source) |
| `custom-class` | yes | - | no cell |  | - | Migrate (optional, unused on source) |
| `mobilelayout` | yes | - | no cell |  | - | Skip (mobile app channel) |
| `custommobilestyle` | yes | - | no cell |  | - | Skip (mobile app channel) |

### columns - per column

On the source: 14 pages (`/en/destinations/chicago`, `/en/destinations/france`, `/en/destinations/india`, `/en/destinations/jamaica`, `/en/destinations/japan`, `/en/destinations/las-vegas`, ...).

| Field | Parent | Source model | Set on source | Values seen | DA today | Proposed |
| --- | --- | --- | --- | --- | --- | --- |
| `itemAlignment` | yes | yes | no cell (the crawl matched content cells; the source stores it as a hidden AEM property) |  | - | Skip (D66) |
| `custom-class` | yes | - | no cell |  | - | Migrate (optional, unused on source) |
| `mobilelayout` | yes | - | no cell |  | - | Skip (mobile app channel) |
| `showBorder` | yes | - | no cell |  | - | Migrate (optional, unused on source) |
| `custommobilestyle` | yes | - | no cell |  | - | Skip (mobile app channel) |

### flights

On the source: 17 pages (`/en/destinations/adrenaline-rush`, `/en/destinations/chicago`, `/en/destinations/culinary-passport`, `/en/destinations/europian-destination`, `/en/destinations/france`, `/en/destinations/india`, ...).

| Field | Parent | Source model | Set on source | Values seen | DA today | Proposed |
| --- | --- | --- | --- | --- | --- | --- |
| `flightdropdowncontentfragment` | yes | yes | 16/16 | `/content/dam/wknd-fly/en/fragments` x16 | `/data/airports` sheet | Map (data sheets) |
| `flightlistcontentfragment` | yes | yes | 15/15 | `/content/dam/wknd-sky/en/fragments` x15 | `/data/flights/*` sheets; `destination` row | Map (data sheets) |
| `buttoneventtype` | yes | yes | 16/16 | `flight.selected` x16 | `event` row | Have (as variant) -> row |
| `checkoutpath` | yes | - | no cell |  | - | Migrate (optional, unused on source) |
| `custom-class` | yes | - | no cell |  | - | Migrate (optional, unused on source) |
| `mobilebuttoneventtype` | yes | - | no cell |  | - | Skip (mobile app channel) |
| `buttonwebhookurl` | - | yes | no cell |  | - | Decide (webhook button; unused) |
| `buttonformid` | - | yes | no cell |  | - | Decide (webhook button; unused) |
| `buttondata` | - | yes | no cell |  | - | Decide (webhook button; unused) |

### flight-search

On the source: 1 pages (`/index`).

| Field | Parent | Source model | Set on source | Values seen | DA today | Proposed |
| --- | --- | --- | --- | --- | --- | --- |
| `flightdropdowncontentfragment` | yes | yes | 1/1 | `/content/dam/wknd-fly/en/fragments` | `/data/airports` sheet | Map (data sheets) |
| `buttoneventtype` | yes | yes | 1/1 | `flight.search` | `event` row | Have (as variant) -> row |
| `custom-class` | yes | - | no cell |  | - | Migrate (optional, unused on source) |
| `mobileFormID` | yes | - | no cell |  | - | Skip (mobile app channel) |
| `mobilebuttoneventtype` | yes | - | no cell |  | - | Skip (mobile app channel) |
| `buttonwebhookurl` | - | yes | no cell |  | - | Decide (webhook button; unused) |
| `buttonformid` | - | yes | no cell |  | - | Decide (webhook button; unused) |
| `buttondata` | - | yes | no cell |  | - | Decide (webhook button; unused) |
| `customstyles` | - | yes | 1/1 | `custom-css-for-flight-search-block` | - | Migrate |

### search

On the source: 1 pages (`/en/search`).

| Field | Parent | Source model | Set on source | Values seen | DA today | Proposed |
| --- | --- | --- | --- | --- | --- | --- |
| `searchPath` | yes | yes | 0/1 |  | query index | Have (as variant) -> row |
| `searchstyle` | yes | yes | 1/1 | `search-bar` | - | Migrate |
| `custom-class` | yes | - | no cell |  | - | Migrate (optional, unused on source) |

### form

On the source: 0 pages ().

| Field | Parent | Source model | Set on source | Values seen | DA today | Proposed |
| --- | --- | --- | --- | --- | --- | --- |
| `basic` | yes | - | no cell |  | form link cell | Have (as variant) -> row |
| `custom-class` | yes | - | no cell |  | - | Migrate (optional, unused on source) |
| `thankYouOption` | - | yes | no cell |  | - | Migrate (optional, unused on source) |
| `thankYouMessage` | - | yes | no cell |  | - | Migrate (optional, unused on source) |
| `actionType` | - | yes | no cell |  | - | Migrate (optional, unused on source) |
| `enableRestEndpointPost` | - | yes | no cell |  | - | Migrate (optional, unused on source) |
| `restEndpointPostUrl` | - | yes | no cell |  | - | Migrate (optional, unused on source) |
| `spreadsheetUrl` | - | yes | no cell |  | - | Migrate (optional, unused on source) |
| `from` | - | yes | no cell |  | - | Migrate (optional, unused on source) |
| `mailto` | - | yes | no cell |  | - | Migrate (optional, unused on source) |
| `cc` | - | yes | no cell |  | - | Migrate (optional, unused on source) |
| `bcc` | - | yes | no cell |  | - | Migrate (optional, unused on source) |
| `subject` | - | yes | no cell |  | - | Migrate (optional, unused on source) |
| `useExternalEmailTemplate` | - | yes | no cell |  | - | Migrate (optional, unused on source) |
| `useHtmlTemplate` | - | yes | no cell |  | - | Migrate (optional, unused on source) |
| `templatePath` | - | yes | no cell |  | - | Migrate (optional, unused on source) |
| `template` | - | yes | no cell |  | - | Migrate (optional, unused on source) |
| `includeAttachments` | - | yes | no cell |  | - | Migrate (optional, unused on source) |

### Library-only blocks

No migrated page uses these; their extra fields only matter for new content.

| Block | Parent-only fields | Source-only fields |
| --- | --- | --- |
| accordion (item) | `custom-class` | - |
| carousel | `custom-class` | - |
| quote | `custom-class` | - |
| tabs / tabs item | `custom-class` | - |
| teaser | `custom-class` | `useSwoosh` |
| video | `started-event-type`, `ended-event-type`, `custom-class` | - |
| fragment | `custom-class` | - |
| dynamicmedia-template | `custom-class` | - |

## Phase 1 decisions

Agreed on 2026-12-25 (the recommended answers):

1. **Model:** follow the source site's model, since existing content matches it. Add a parent-only field only where it changes the web page.
2. **Fields never set on the source:** keep them, as optional rows holding the parent default (or `NA`).
3. **`mobile*` fields:** skip. They are for the mobile app. hero-v2's web use of `mobilecardstyle`, `mobileopacity` and `mobilehorizontalalignment` is removed.
4. **Webhook button fields** (`buttonwebhookurl`, `buttonformid`, `buttondata`): left out. The source holds only sample values (`sample-webhook`); add them when a real webhook exists.
5. **Content fragment fields:** no rows. They stay mapped to the `/data` sheets (`destination` / `results` rows as today).
6. **Destination pages without flights:** add the flights block to `/en/destinations/adrenaline-rush`, `/en/destinations/culinary-passport` and `/en/destinations/europian-destination`.

Also settled:

- **One custom-class row.** The source's `customstyles` and the parent's `custom-class` do the same thing (extra CSS classes on the block or card): one `custom-class` row, also read under the label `customstyles`.
- **`cards.classes`** (free CSS classes on the block) is DA's own block variant syntax (`cards (compact)`): no row.
- **Left out as structural or app-only:** `columns.columns` / `columns.rows` (only size a new table in UE), `column.showBorder` (mobile app), `form.basic` (AEM Forms properties, set on the forms site).
- **Variants stay working.** `cards compact` / `icons` and `hero left short` / `right` keep rendering; a row, when set, wins over the variant.

### Final rows per block

Order = source model order, then parent-only additions. Defaults from the parent model; `NA` = not set.

| Block | Rows (in order) | Default when not authored |
| --- | --- | --- |
| hero | `image`, `text`, `herolayout`, `ctastyle`, `backgroundstyle`, `backgroundcolor`, `alignment`, `verticalalignment`, `isfullwidth`, `height`, `color`, `link`, `buttoneventtype`, `custom-class`, `enableunderline`, `textoverlay` (16; alt text stays on the image) | `herolayout` overlay, `backgroundstyle` default, `isfullwidth` false, `enableunderline` true, `textoverlay` true; others `NA` |
| cards, per card (columns) | `image`, `text`, `ctastyle`, `link`, `alignment`, `custom-class` (layout C, D61) | `NA`; `style` / `imagestyle` stay block variants (`compact`, `icons`); the other card fields are left out until needed |
| columns | none (D66): styling by block variants, e.g. `columns (offer)` | - |
| flights | `destination`, `event` (= `buttoneventtype`), `checkoutpath`, `custom-class` | `destination` NA, `event` flight.selected, `checkoutpath` /en/checkout |
| flight-search | `results`, `event` (= `buttoneventtype`), `custom-class` | `results` /en/flights, `event` flight.search |
| search | `searchPath`, `searchstyle`, `custom-class` | `searchstyle` NA |
| form | link, `form-type`, `success-message`, `redirect` (as today), `custom-class` | `NA` |
| video | URL (plain text), `started-event-type`, `ended-event-type`, `custom-class` (D70) | `NA` |
| other library-only blocks | none (D70): DA variants add classes; teaser always uses the swoosh | - |

Open for Phase 2: how block-level rows sit on top of item rows in cards and columns, and how per-item fields appear (extra columns per card or column).

## Phase 2 spike: cards layout

Test page: DA `drafts/cards-layout-spike` (three cards from `/en/destinations`, three layouts). UE model on branch `ue-field-migration` (commit 46b4b8d) maps layout A.

| Layout | DA editor | UE | Round trip |
| --- | --- | --- | --- |
| **A**: one cell per field (image, text, then 11 setting cells), `limit` row on top | Poor: 13 columns squeeze the card text to one word per line; setting cells have no labels | Good: all 13 fields show with the right values (selects for style, image style, CTA style, alignment, booleans) | Clean: editing Background Color in UE changed only that cell; every other cell and block unchanged |
| **B**: image, text, one settings cell with `key: value` lines | Good: readable, labelled | Not mappable: UE selectors are positional and would write bare values over the `key:` prefix | Not tested (no model) |
| **C**: block variant for shared style + 4 cells (ctastyle, link, alignment, custom-class) | Fair: 6 columns, text still narrow, no labels | Would map like A with fewer fields | Not tested (same mechanism as A) |

Not yet checked: how cards.js should treat the `limit` row (today it renders as a card) and whether UE's "add card" uses the 13-cell template.

**Reading:** UE needs positional cells (A or C); DA authors need labels (B). No layout serves both. Options: (1) A, with DA authors editing card settings in UE (Open in UE); (2) C, keeping shared settings as block variants and only per-card fields as cells; (3) B for DA and no UE editing of card settings.

**Decision (D61): layout C.** Built and tested on the branch (commit 654be62):

- Cells per card: image, text, then `ctastyle` (`cta-link` = plain link, `cta-button` = `button primary`, `cta-button-secondary` = `button secondary`, matching DA's bold / italic links), `link` (whole card clickable), `alignment` (left / center / right), `custom-class` (classes on the card, `hide-div` hides it). `NA` or empty = not set. No `limit` row.
- Rendered on aem.page: all four fields apply; setting cells are hidden; existing 2-cell cards render as before.
- UE: the four fields show with the right values; changing Text Alignment in UE wrote only that cell to DA.
- **Ship code and content together.** A page that still has 2-cell cards makes UE fail on the whole page ("Failed to fetch details"). Every existing card (28 cards on 5 pages plus the library) needs the four `NA` cells in the same release: `tools/ue-field-migration/add-card-cells.py`. Test copies: `/drafts/ue-field-migration/` (D63).
- Not yet checked: adding a new card in UE.
