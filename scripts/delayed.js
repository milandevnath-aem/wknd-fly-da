// add delayed functionality here
import { getMetadata, loadScript } from './aem.js';

// Adobe Target is not loaded site-wide: scripts/at-lsig.js is the RefDemo account
// (clientCode adobedemoapac73), not WKND Fly's (D8, D35). The promotion block still
// loads it itself on pages that use that block.

/**
 * Finds and embeds custom JS listed in the "js-files" page metadata (comma separated)
 */
function embedCustomLibraries() {
  getMetadata('js-files')
    .split(',')
    .map((url) => url.trim())
    .filter(Boolean)
    .forEach((url) => loadScript(url));
}

if (!window.location.hostname.includes('localhost')) {
  embedCustomLibraries();
}
