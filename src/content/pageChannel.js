import { handleFromLink } from './handle.js';
import { surfaceForUrl } from './page.js';
import { WATCH_CHANNEL_LINK } from './selectors.js';

/** Channel of the video on a watch page, or null while YouTube has not rendered it. */
export function readWatchChannel(root) {
  const link = [...root.querySelectorAll(WATCH_CHANNEL_LINK)].find((a) => a.textContent.trim());
  return link ? { name: link.textContent.trim(), handle: handleFromLink(link) } : null;
}

/** As above, but only while the tab is on a watch page: YouTube keeps the old one in the DOM after navigating. */
export const currentChannel = (root, url) => (surfaceForUrl(url) === 'watch' ? readWatchChannel(root) : null);
