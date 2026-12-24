// eslint-disable-next-line import/no-unresolved
import DA_SDK from 'https://da.live/nx/utils/sdk.js';

// IMS org the Universal Editor runs in
const UE = 'https://experience.adobe.com/#/@adobeliveex3/aem/editor/canvas';
// ponytail: fixed list, add a branch here when it needs UE
const BRANCHES = ['main', 'wknd-fly-migration'];
// draft copies for a branch's content changes (/drafts/<branch>/...) open on that branch only:
// other branches lack the matching UE models
const DRAFT_BRANCHES = ['ue-field-migration'];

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
  const draftBranch = DRAFT_BRANCHES.find((b) => page.startsWith(`/drafts/${b}/`));
  const links = (draftBranch ? [draftBranch] : BRANCHES).map((branch, i) => {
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
