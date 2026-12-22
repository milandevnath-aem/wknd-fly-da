# Hero V2 — key/value hero block for DA

Maps the AEM EDS (Universal Editor) hero model, field by field, to a DA block
authored as a **two-column key/value table**. The existing `hero` block is not
changed.

- Source model: [`migration-parent-repo/blocks/hero/_hero.json`](https://github.com/svfranklindemo/migration-parent-repo/blob/main/blocks/hero/_hero.json)
- Block code: `blocks/hero-v2/hero-v2.js`, `blocks/hero-v2/hero-v2.css`
- Test page: `drafts/hero-v2-local.html` → `http://localhost:3000/drafts/hero-v2-local.html`

## 1. Why a new block

| | `hero` (existing) | `hero-v2` |
|---|---|---|
| DA table | 1 column, rows by position: image, text (+ optional rows 3–6: underline, layout, CTA style, background) | 2 columns: **left = property, right = value**, one row per property |
| Row order | matters | free |
| Optional fields | leave trailing rows empty | leave the row out |
| Fields | image, text, 4 positional settings | all 22 fields of the source model |

## 2. Authoring in DA

First row = block name. Every next row = one property.

| Hero V2 | |
|---|---|
| image | *(drop image)* |
| imageAlt | Plane wing above the clouds |
| text | *(rich text: heading, paragraph, **bold link** = button)* |
| herolayout | Image-Background Text-Left |
| ctastyle | button |
| … | … |

Rules:

- **Key** (left): the model field `name` *or* its `label`, any case, spaces and
  punctuation ignored. `imageAlt`, `Image Alt`, `Alt` all work.
- **Select values**: the option `value` (`image-left`) or its `name`
  (`Image Left`) both work. Unknown values are ignored (default used).
- **Booleans**: `true` / `false`.
- Unknown keys are ignored; missing rows get the default.
- Variants in the block name still work: `Hero V2 (left)`, `Hero V2 (right)`.
- CTA becomes a button only when the link is **bold** (`decorateButtons` in
  `scripts.js`); bold + italic = accent button.

## 3. Field mapping

| Model field (`name`) | Label(s) accepted | UE component | DA value cell | Result on page |
|---|---|---|---|---|
| `image` | Image | reference | image | `picture` (row 1 of hero DOM) |
| `imageAlt` | Alt, Image Alt | text | text | `img alt` |
| `text` | Text | richtext | rich text | text cell (row 2 of hero DOM) |
| `enableunderline` | Enable Underline in Title | boolean | `true`/`false` (default `true`) | `false` → `.removeunderline` |
| `herolayout` | Hero Layout Style, Layout | select | `overlay` (Default), `image-left`, `image-right`, `image-top`, `image-bottom`, `image-background-text-left`, `image-background-text-right` | class of same name (default `overlay`) |
| `ctastyle` | CTA Style | select | `button`, `button-secondary`, `link`, empty = default | button paragraph gets `.cta-<value>` |
| `backgroundstyle` | Background Style | select | `default`, `theme-dark`, `theme-light` | class of same name |
| `backgroundcolor` | Background Color | text | hex, `#fff` or `f5f5f5` | inline `background-color` |
| `alignment` | Alignment | select | `left`, `center`, `right` | `.hero-alignment-<value>` |
| `verticalalignment` | Vertical Alignment | select | `top`, `middle`, `bottom` | `.hero-verticalalignment-<value>` |
| `isfullwidth` | Full Width | boolean | `true`/`false` | `true` → `.hero-fullwidth` |
| `height` | Height | text | `500px`, `500`, `auto`, `60vh` | inline `min-height` (bare number = px) |
| `color` | Text Color | text | hex | `--hero-text-color` + `.hero-custom-text-color` |
| `link` | Section Link | aem-content | link or path | whole hero clickable (`data-section-link`); http(s)/paths only |
| `buttoneventtype` | Button Event Type | text | text | `data-button-event-type` on the CTA link |
| `custom-class` | Custom class | text | space-separated names | added as classes |
| `textoverlay` | Text Overlay | boolean | `true`/`false` (default `true`) | `false` → `.hero-text-overlay-off` (no text box, darker image) |
| `mobilecardstyle` | Card Type | select | `image-text-one-line`, `overlay`, `stacked`, `partial-overlay` | `.hero-mobile-<value>`; only with `image-left`/`image-right`, below 600px |
| `mobileopacity` | Overlay Opacity | number | 0–1, e.g. `0.5` | `--hero-mobile-opacity`, text box background below 600px |
| `mobilehorizontalalignment` | Text Horizontal Alignment | select | `left`, `center`, `right` | `.hero-mobile-alignment-<value>`, below 600px |

The UE `tab` fields (`basic`, `mobileSpecific`) are editor grouping only: no row.

## 4. Implementation, step by step

### Step 1 — Fix the content contract

One row per property, 2 cells. EDS delivers a DA table as:

```html
<div class="hero-v2">
  <div><div>image</div><div><picture>…</picture></div></div>
  <div><div>text</div><div><h1>…</h1><p>…</p></div></div>
  <div><div>herolayout</div><div>Image Left</div></div>
</div>
```

`readBlockConfig()` from `aem.js` is **not** used: it turns every value into a
string (image → URL, rich text → text), and the hero needs the `picture` and the
rich-text DOM. `readRows()` in `hero-v2.js` keeps each value cell instead.

### Step 2 — Map keys (`KEYS` in `hero-v2.js`)

Key text → lowercase → strip non-alphanumerics → look up in `KEYS`, which holds
every model field name and label. Adding a field = one line in `KEYS` plus its
handling in `decorate()`.

### Step 3 — Rebuild into hero's DOM

`decorate()` replaces the rows with hero's 2-row structure:

```
div.hero-v2.hero
  div > div > picture      (image, alt applied)
  div > div > h1, p, p.button-container
```

Then it adds `.hero` to the block, `.hero-wrapper` / `.hero-container` to the
wrapper and section, and loads `blocks/hero/hero.css`. So all of hero's layouts,
CTA styles, the WKND Fly theme rules (`body.wknd-fly-theme .hero…`) and the
section rules in `styles.css` apply with no copied CSS.

### Step 4 — Apply the settings

Each value is validated against its allowed options (`pick()`), then turned into a
class, an inline style or a data attribute as in the mapping table. Hex colours are
checked with a regex; height with `CSS.supports`; the section link only accepts
http(s) URLs.

### Step 5 — CSS for the new fields only

`hero-v2.css` holds just what `hero.css` lacks: text colour, overlay off,
alignment, vertical alignment, full width, and the mobile fields (`width < 600px`).
All selectors start with `.hero-v2`. The mobile opacity rule is more specific than
the theme rule that removes the text box, so an explicit author value wins.

### Step 6 — Test locally

1. Dev server: `aem up` (already serves `drafts/`).
2. Open `http://localhost:3000/drafts/hero-v2-local.html`: hero 1 sets nearly every
   field, hero 2 uses labels as keys (`Hero Layout Style`, `Section Link`).
3. Check desktop and mobile (375px).
4. `npm run lint`.

### Step 7 — Author in DA

1. In a DA document insert a table, first row `Hero V2` (merged across 2 columns).
2. Add one row per property from section 3.
3. Preview, check the page.

### Step 8 — Add to the DA block library

1. Create `/docs/library/blocks/hero-v2` in DA with one example per layout
   (the tables from `drafts/hero-v2-local.html`).
2. Add a row to the DA sheet `/docs/library/blocks`: `name` = `Hero V2`,
   `path` = `/docs/library/blocks/hero-v2`.
3. Preview the sheet. The Library panel in the DA editor then lists Hero V2.

### Step 9 — Ship

Push the branch, check `https://wknd-fly-migration--{repo}--{owner}.aem.page/drafts/hero-v2-test`
(or the DA page from step 7), run PageSpeed Insights, open the PR with that link.

## 5. Known limits

- The `mobilecardstyle` layouts are a first pass: they have not been compared with
  the mobile app.
- `hero.css` loads as an extra request when the page has `hero-v2` but no `hero`.
- `hero.js` reads `p.button-container`, but `decorateButtons` here writes
  `p.button-wrapper`, so the existing hero's CTA Style setting has no effect.
  `hero-v2` handles both; `hero` is left as is.
