import { handleFromLink } from './handle.js';
import { TITLE, CHANNEL, CHANNEL_LINK, DESCRIPTION, SHORTS_LINK } from './selectors.js';

function firstText(root, selectors) {
  for (const selector of selectors) {
    const node = root.querySelector(selector);
    const text = (node?.textContent || node?.getAttribute('title') || '').trim();
    if (text) return text;
  }
  return '';
}

/**
 * Read the matchable facts of one video item.
 * Returns null while YouTube has not rendered the title yet (lazy loading),
 * so the item is left visible and re-checked on the next scan.
 */
export function extractVideo(element) {
  const title = firstText(element, TITLE);
  if (!title) return null;
  return {
    title,
    channel: firstText(element, CHANNEL),
    handle: handleFromLink(element.querySelector(CHANNEL_LINK)),
    description: firstText(element, DESCRIPTION),
    isShort: element.querySelector(SHORTS_LINK) !== null,
  };
}
