import { loadCSS, toClassName } from '../../scripts/aem.js';

/*
 * Hero V2: same look as `hero`, authored as a two-column key/value table.
 * Left cell = property (model field name or label), right cell = value.
 * Keys mirror the source model: migration-parent-repo/blocks/hero/_hero.json
 */

// normalized author key -> model field name (field names and labels both accepted)
const KEYS = {
  image: 'image',
  imagealt: 'imageAlt',
  alt: 'imageAlt',
  text: 'text',
  enableunderline: 'enableunderline',
  enableunderlineintitle: 'enableunderline',
  herolayout: 'herolayout',
  herolayoutstyle: 'herolayout',
  layout: 'herolayout',
  ctastyle: 'ctastyle',
  backgroundstyle: 'backgroundstyle',
  backgroundcolor: 'backgroundcolor',
  alignment: 'alignment',
  verticalalignment: 'verticalalignment',
  isfullwidth: 'isfullwidth',
  fullwidth: 'isfullwidth',
  height: 'height',
  color: 'color',
  textcolor: 'color',
  link: 'link',
  sectionlink: 'link',
  buttoneventtype: 'buttoneventtype',
  customclass: 'custom-class',
  textoverlay: 'textoverlay',
  mobilecardstyle: 'mobilecardstyle',
  cardtype: 'mobilecardstyle',
  mobileopacity: 'mobileopacity',
  overlayopacity: 'mobileopacity',
  mobilehorizontalalignment: 'mobilehorizontalalignment',
  texthorizontalalignment: 'mobilehorizontalalignment',
};

const LAYOUTS = ['overlay', 'image-left', 'image-right', 'image-top', 'image-bottom',
  'image-background-text-left', 'image-background-text-right'];
const CTA_STYLES = ['button', 'button-secondary', 'link'];
const BG_STYLES = ['default', 'theme-dark', 'theme-light'];
const H_ALIGN = ['left', 'center', 'right'];
const V_ALIGN = ['top', 'middle', 'bottom'];
const CARD_STYLES = ['image-text-one-line', 'overlay', 'stacked', 'partial-overlay'];

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;
const toHex = (v) => (HEX.test(v) ? `#${v.replace('#', '')}` : '');
// option names that don't reduce to their value
const OPTION_NAMES = {
  'image-and-text-in-one-line': 'image-text-one-line',
  'image-and-text-overlay': 'overlay',
  'image-and-text-below': 'stacked',
  'image-partially-overlayed': 'partial-overlay',
};
// select values: accept the option value ("image-left") or its name ("Image Left")
const pick = (v, allowed) => {
  const value = OPTION_NAMES[toClassName(v)] || toClassName(v);
  return allowed.includes(value) ? value : '';
};

/**
 * Reads the key/value rows. Each value keeps its cell so image/rich text survive.
 * @param {Element} block
 * @returns {Object<string, {text: string, cell: Element}>}
 */
function readRows(block) {
  const props = {};
  [...block.children].forEach((row) => {
    const [keyCell, valueCell] = row.children;
    if (!keyCell || !valueCell) return;
    const name = KEYS[keyCell.textContent.trim().toLowerCase().replace(/[^a-z0-9]/g, '')];
    if (name) props[name] = { text: valueCell.textContent.trim(), cell: valueCell };
  });
  return props;
}

export default async function decorate(block) {
  // reuse the hero block styles (and theme/section rules keyed on .hero)
  const css = loadCSS(`${window.hlx.codeBasePath}/blocks/hero/hero.css`);

  const props = readRows(block);
  // "NA" marks a row that is present but not set (every row exists so UE can map it by position)
  const val = (name) => (/^na$/i.test(props[name]?.text || '') ? '' : props[name]?.text || '');

  // rebuild into hero's DOM contract: row 1 = picture, row 2 = text
  const rows = [];
  const picture = props.image?.cell.querySelector('picture');
  if (picture) {
    const img = picture.querySelector('img');
    if (img && val('imageAlt')) img.alt = val('imageAlt');
    const row = document.createElement('div');
    row.append(document.createElement('div'));
    row.firstElementChild.append(picture);
    rows.push(row);
  }
  if (props.text) {
    const row = document.createElement('div');
    const cell = document.createElement('div');
    cell.append(...props.text.cell.childNodes);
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

  block.classList.add(pick(val('herolayout'), LAYOUTS) || 'overlay');
  block.classList.add(pick(val('backgroundstyle'), BG_STYLES) || 'default');
  if (val('enableunderline').toLowerCase() === 'false') block.classList.add('removeunderline');
  if (val('textoverlay').toLowerCase() === 'false') block.classList.add('hero-text-overlay-off');
  if (val('isfullwidth').toLowerCase() === 'true') block.classList.add('hero-fullwidth');

  const align = pick(val('alignment'), H_ALIGN);
  if (align) block.classList.add(`hero-alignment-${align}`);
  const vAlign = pick(val('verticalalignment'), V_ALIGN);
  if (vAlign) block.classList.add(`hero-verticalalignment-${vAlign}`);

  const bgColor = toHex(val('backgroundcolor'));
  if (bgColor) block.style.backgroundColor = bgColor;

  const color = toHex(val('color'));
  if (color) {
    block.style.setProperty('--hero-text-color', color);
    block.classList.add('hero-custom-text-color');
  }

  let height = val('height');
  if (/^\d+$/.test(height)) height = `${height}px`;
  if (height && CSS.supports('min-height', height)) block.style.minHeight = height;

  val('custom-class').split(/\s+/).map(toClassName).filter(Boolean)
    .forEach((c) => block.classList.add(c));

  // mobile specific
  const mobileCard = pick(val('mobilecardstyle'), CARD_STYLES);
  if (mobileCard) block.classList.add(`hero-mobile-${mobileCard}`);
  const mobileAlign = pick(val('mobilehorizontalalignment'), H_ALIGN);
  if (mobileAlign) block.classList.add(`hero-mobile-alignment-${mobileAlign}`);
  const opacity = parseFloat(val('mobileopacity'));
  if (opacity >= 0 && opacity <= 1) block.style.setProperty('--hero-mobile-opacity', opacity);

  // CTA
  // decorateButtons here emits p.button-wrapper; hero.css styles p.button-container
  const buttonContainer = block.querySelector('p.button-wrapper, p.button-container');
  if (buttonContainer) {
    buttonContainer.classList.add('button-container', `cta-${pick(val('ctastyle'), CTA_STYLES) || 'default'}`);
    const eventType = val('buttoneventtype');
    if (eventType) buttonContainer.querySelector('a').dataset.buttonEventType = eventType;
  }

  // whole-hero link; clicks on real links inside keep their own target
  const rawLink = props.link?.cell.querySelector('a')?.href || val('link');
  const link = rawLink && !HEX.test(rawLink) ? new URL(rawLink, window.location.href) : null;
  if (link && /^https?:$/.test(link.protocol)) {
    block.dataset.sectionLink = link.href;
    block.addEventListener('click', (e) => {
      if (!e.target.closest('a')) window.location.href = link.href;
    });
  }

  await css;
}
