import { parseHandle } from '../core/channels.js';

/** Handle from a `/@handle` link, or null for any other link (such as `/channel/UC…`). */
export function handleFromLink(link) {
  const segment = link?.getAttribute('href')?.split(/[/?#]/)[1] ?? '';
  if (!segment.startsWith('@')) return null;
  try {
    return parseHandle(decodeURIComponent(segment));
  } catch {
    return null; // malformed percent-encoding
  }
}
