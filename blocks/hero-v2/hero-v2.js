import { loadCSS, toClassName } from '../../scripts/aem.js';

/*
 * Hero V2: same look as `hero`, authored as a two-column key/value table.
 * Every block has the same 19 rows in SCHEMA order (the UE model maps fields by row
 * position); a row that is not set holds "NA". Rows are read by their label when it
 * has one, else by their position, so DA- and UE-authored blocks read the same.
 * Defaults mirror the source model: migration-parent-repo/blocks/hero/_hero.json
 */

const LAYOUTS = ['overlay', 'image-left', 'image-right', 'image-top', 'image-bottom',
  'image-background-text-left', 'image-background-text-right'];
const CTA_STYLES = ['button', 'button-secondary', 'link'];
const BG_STYLES = ['default', 'theme-dark', 'theme-light'];
const H_ALIGN = ['left', 'center', 'right'];
const V_ALIGN = ['top', 'middle', 'bottom'];
const CARD_STYLES = ['image-text-one-line', 'overlay', 'stacked', 'partial-overlay'];
const BOOL = ['true', 'false'];

// row order = ue/models/blocks/hero-v2.json; aliases = labels authors may type instead
export const SCHEMA = [
  { key: 'image', aliases: [] },
  { key: 'text', aliases: [] },
  {
    key: 'herolayout', options: LAYOUTS, default: 'overlay', aliases: ['herolayoutstyle', 'layout'],
  },
  { key: 'ctastyle', options: CTA_STYLES, aliases: [] },
  {
    key: 'backgroundstyle', options: BG_STYLES, default: 'default', aliases: [],
  },
  { key: 'backgroundcolor', aliases: [] },
  { key: 'alignment', options: H_ALIGN, aliases: [] },
  { key: 'verticalalignment', options: V_ALIGN, aliases: [] },
  {
    key: 'isfullwidth', options: BOOL, default: 'false', aliases: ['fullwidth'],
  },
  { key: 'height', aliases: [] },
  { key: 'color', aliases: ['textcolor'] },
  { key: 'link', aliases: ['sectionlink'] },
  { key: 'buttoneventtype', aliases: [] },
  { key: 'custom-class', aliases: ['customclass'] },
  {
    key: 'enableunderline', options: BOOL, default: 'true', aliases: ['enableunderlineintitle'],
  },
  {
    key: 'textoverlay', options: BOOL, default: 'true', aliases: [],
  },
  {
    key: 'mobilecardstyle', options: CARD_STYLES, default: 'overlay', aliases: ['cardtype'],
  },
  { key: 'mobileopacity', aliases: ['overlayopacity'] },
  { key: 'mobilehorizontalalignment', options: H_ALIGN, aliases: ['texthorizontalalignment'] },
];

const normKey = (k) => k.toLowerCase().replace(/[^a-z0-9]/g, '');
const BY_LABEL = Object.fromEntries(SCHEMA.flatMap((f) => [f.key, ...f.aliases]
  .map((label) => [normKey(label), f])));
// older blocks may carry the alt text in its own row
BY_LABEL.imagealt = { key: 'imageAlt' };
BY_LABEL.alt = BY_LABEL.imagealt;

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;
const toHex = (v) => (HEX.test(v) ? `#${v.replace('#', '')}` : '');
// option names that don't reduce to their value
const OPTION_NAMES = {
  'image-and-text-in-one-line': 'image-text-one-line',
  'image-and-text-overlay': 'overlay',
  'image-and-text-below': 'stacked',
  'image-partially-overlayed': 'partial-overlay',
};
const UNSET = /^(na|n\/a|null|-|)$/i;

/**
 * Reads the rows into one config object: label first, row position when the label is
 * empty. Unset ("NA") and invalid values fall back to the SCHEMA default.
 * @param {Element} block
 * @returns {{config: Object<string, string>, cells: Object<string, Element>}}
 */
export function readConfig(block) {
  const config = {};
  const cells = {};
  [...block.children].forEach((row, i) => {
    const [keyCell, valueCell] = row.children;
    if (!valueCell) return;
    const label = keyCell.textContent.trim();
    const field = label ? BY_LABEL[normKey(label)] : SCHEMA[i];
    if (!field) return;
    cells[field.key] = valueCell;
    const text = valueCell.textContent.trim();
    if (UNSET.test(text)) return;
    if (!field.options) {
      config[field.key] = text;
      return;
    }
    // select values: accept the option value ("image-left") or its name ("Image Left")
    const value = OPTION_NAMES[toClassName(text)] || toClassName(text);
    if (field.options.includes(value)) config[field.key] = value;
  });
  SCHEMA.forEach((f) => {
    config[f.key] ??= f.default ?? '';
  });
  config.imageAlt ??= '';
  return { config, cells };
}

export default async function decorate(block) {
  // reuse the hero block styles (and theme/section rules keyed on .hero)
  const css = loadCSS(`${window.hlx.codeBasePath}/blocks/hero/hero.css`);

  const { config: cfg, cells } = readConfig(block);

  // rebuild into hero's DOM contract: row 1 = picture, row 2 = text
  const rows = [];
  const picture = cells.image?.querySelector('picture');
  if (picture) {
    const img = picture.querySelector('img');
    if (img && cfg.imageAlt) img.alt = cfg.imageAlt;
    const row = document.createElement('div');
    row.append(document.createElement('div'));
    row.firstElementChild.append(picture);
    rows.push(row);
  }
  if (cells.text) {
    const row = document.createElement('div');
    const cell = document.createElement('div');
    cell.append(...cells.text.childNodes);
    row.append(cell);
    rows.push(row);
  }
  block.replaceChildren(...rows);

  block.classList.add('hero');
  block.closest('.hero-v2-wrapper')?.classList.add('hero-wrapper');
  block.closest('.hero-v2-container')?.classList.add('hero-container');

  // DA variants "Hero V2 (left)" / "(right)" behave like hero's
  ['left', 'right'].forEach((side) => {
    if (block.classList.contains(side)) block.classList.add(`image-background-text-${side}`);
  });

  block.classList.add(cfg.herolayout);
  block.classList.add(cfg.backgroundstyle);
  if (cfg.enableunderline === 'false') block.classList.add('removeunderline');
  if (cfg.textoverlay === 'false') block.classList.add('hero-text-overlay-off');
  if (cfg.isfullwidth === 'true') block.classList.add('hero-fullwidth');

  if (cfg.alignment) block.classList.add(`hero-alignment-${cfg.alignment}`);
  if (cfg.verticalalignment) block.classList.add(`hero-verticalalignment-${cfg.verticalalignment}`);

  const bgColor = toHex(cfg.backgroundcolor);
  if (bgColor) block.style.backgroundColor = bgColor;

  const color = toHex(cfg.color);
  if (color) {
    block.style.setProperty('--hero-text-color', color);
    block.classList.add('hero-custom-text-color');
  }

  let { height } = cfg;
  if (/^\d+$/.test(height)) height = `${height}px`;
  if (height && CSS.supports('min-height', height)) block.style.minHeight = height;

  cfg['custom-class'].split(/\s+/).map(toClassName).filter(Boolean)
    .forEach((c) => block.classList.add(c));

  // mobile specific
  if (cfg.mobilecardstyle) block.classList.add(`hero-mobile-${cfg.mobilecardstyle}`);
  if (cfg.mobilehorizontalalignment) block.classList.add(`hero-mobile-alignment-${cfg.mobilehorizontalalignment}`);
  const opacity = parseFloat(cfg.mobileopacity);
  if (opacity >= 0 && opacity <= 1) block.style.setProperty('--hero-mobile-opacity', opacity);

  // CTA
  // decorateButtons here emits p.button-wrapper; hero.css styles p.button-container
  const buttonContainer = block.querySelector('p.button-wrapper, p.button-container');
  if (buttonContainer) {
    buttonContainer.classList.add('button-container', `cta-${cfg.ctastyle || 'default'}`);
    const eventType = cfg.buttoneventtype;
    if (eventType) buttonContainer.querySelector('a').dataset.buttonEventType = eventType;
  }

  // whole-hero link; clicks on real links inside keep their own target
  const rawLink = cells.link?.querySelector('a')?.href || cfg.link;
  const link = rawLink && !HEX.test(rawLink) ? new URL(rawLink, window.location.href) : null;
  if (link && /^https?:$/.test(link.protocol)) {
    block.dataset.sectionLink = link.href;
    block.addEventListener('click', (e) => {
      if (!e.target.closest('a')) window.location.href = link.href;
    });
  }

  await css;
}
