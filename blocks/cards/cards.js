import { createOptimizedPicture, toClassName } from '../../scripts/aem.js';
import { moveInstrumentation } from '../../scripts/scripts.js';

// cells after image and text, one per field (UE maps them by position); "NA" or empty = not set
const FIELDS = ['ctastyle', 'link', 'alignment', 'custom-class'];
const CTA = {
  'cta-link': '',
  'cta-button': 'button primary',
  'cta-button-secondary': 'button secondary',
};

function readFields(row) {
  const config = {};
  FIELDS.forEach((name, i) => {
    const value = row.children[i + 2]?.textContent.trim() || '';
    if (value && !/^na$/i.test(value)) config[name] = value;
  });
  return config;
}

function applyCtaStyle(li, style) {
  if (!(style in CTA)) return;
  li.querySelectorAll('.cards-card-body p a[href]').forEach((a) => {
    const p = a.closest('p');
    if (p.textContent.trim() !== a.textContent.trim()) return; // inline link, not a CTA
    p.className = CTA[style] ? 'button-wrapper' : '';
    a.className = CTA[style];
  });
}

export default function decorate(block) {
  const ul = document.createElement('ul');
  [...block.children].forEach((row) => {
    const li = document.createElement('li');
    const config = readFields(row);
    moveInstrumentation(row, li);
    while (row.firstElementChild) li.append(row.firstElementChild);

    [...li.children].forEach((div, i) => {
      if (i === 0) div.className = 'cards-card-image';
      else if (i === 1) div.className = 'cards-card-body';
      else {
        div.className = 'cards-config';
        div.hidden = true;
      }
    });

    applyCtaStyle(li, config.ctastyle);
    if (config.alignment) li.classList.add(`cards-card-align-${toClassName(config.alignment)}`);
    (config['custom-class'] || '').split(/[\s,]+/).map(toClassName).filter(Boolean)
      .forEach((cls) => li.classList.add(cls));
    if (config.link) {
      li.classList.add('cards-card-linked');
      li.addEventListener('click', (e) => {
        if (!e.target.closest('a')) window.location.href = config.link;
      });
    }

    ul.append(li);
  });
  ul.querySelectorAll('picture > img').forEach((img) => {
    const optimizedPic = createOptimizedPicture(img.src, img.alt, false, [{ width: '750' }]);
    moveInstrumentation(img, optimizedPic.querySelector('img'));
    img.closest('picture').replaceWith(optimizedPic);
  });

  block.textContent = '';
  block.append(ul);
}
