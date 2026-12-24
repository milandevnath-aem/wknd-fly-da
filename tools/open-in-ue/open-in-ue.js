// eslint-disable-next-line import/no-unresolved
import DA_SDK from 'https://da.live/nx/utils/sdk.js';

// IMS org the Universal Editor runs in
const UE = 'https://experience.adobe.com/#/@adobeliveex3/aem/editor/canvas';
// ponytail: fixed list, add a branch here when it needs UE
const BRANCHES = ['main', 'wknd-fly-migration'];

/**
 * DA library plugin: links that open the current document in the Universal Editor.
 * Links, not window.open, so the browser does not block the new tab.
 */
(async function init() {
  const { context } = await DA_SDK;
  const { org, repo, path } = context;
  const page = path.replace(/\.html$/, '');

  const intro = document.createElement('p');
  intro.textContent = `Open ${page} in the Universal Editor:`;
  const links = BRANCHES.map((branch, i) => {
    const a = document.createElement('a');
    a.href = `${UE}/${branch}--${repo}--${org}.ue.da.live${page}`;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = branch;
    if (i) a.className = 'secondary';
    return a;
  });
  document.body.append(intro, ...links);
}());
