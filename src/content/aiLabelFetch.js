import { AI_LABEL_MARKERS, WATCH_PAGE_LANGUAGE } from './selectors.js';

const VIDEO_ID = /^[\w-]{11}$/;
/** Statuses that mean "slow down", not "this video is gone": the caller stops asking for a while. */
const UNAVAILABLE_STATUSES = new Set([429, 403]);

/**
 * Returns `fetchLabel(videoId, signal) → Promise<boolean>`: true when YouTube labels the video as made with AI.
 */
export function createLabelFetcher({ fetch, markers = AI_LABEL_MARKERS, language = WATCH_PAGE_LANGUAGE }) {
  return async function fetchLabel(videoId, signal) {
    if (typeof videoId !== 'string' || !VIDEO_ID.test(videoId)) {
      throw new TypeError(`Not a video id: ${String(videoId)}`);
    }
    // Cookies are omitted so the request is not tied to the signed-in account, and the referrer so YouTube does not
    // learn which page listed the video. A redirect fails, because it could lead to another site.
    const response = await fetch(`/watch?v=${videoId}`, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      headers: { 'Accept-Language': language },
      signal,
    });
    if (!response.ok) {
      const error = new Error(`YouTube answered ${response.status}`);
      error.unavailable = UNAVAILABLE_STATUSES.has(response.status);
      throw error;
    }
    const text = await response.text();
    return markers.some((marker) => text.includes(marker));
  };
}
