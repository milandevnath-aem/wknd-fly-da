import { loadCSS } from '../../scripts/aem.js';
import decorateHero from '../hero/hero.js';

// Hero V2 was folded into hero (D69): same rows, same code. Kept so existing hero-v2
// blocks render until they are renamed; the mobile rows are ignored.
export default async function decorate(block) {
  block.classList.add('hero');
  block.closest('.hero-v2-wrapper')?.classList.add('hero-wrapper');
  block.closest('.hero-v2-container')?.classList.add('hero-container');
  const css = loadCSS(`${window.hlx.codeBasePath}/blocks/hero/hero.css`);
  decorateHero(block);
  await css;
}
