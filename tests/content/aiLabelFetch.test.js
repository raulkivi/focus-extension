import { describe, it, expect, vi } from 'vitest';
import { createLabelFetcher } from '../../src/content/aiLabelFetch.js';
import { AI_LABEL_MARKERS, WATCH_PAGE_LANGUAGE } from '../../src/content/selectors.js';
import * as yt from '../fixtures/youtube.js';

const ID = 'kEH068xLGMU';

/** A fake fetch that answers with the given status and body text; no network. */
function fakeFetch({ status = 200, body = '' } = {}) {
  return vi.fn(async () => ({
    ok: status >= 200 && status < 300,
    status,
    text: async () => body,
  }));
}

describe('createLabelFetcher', () => {
  it('requests the watch page once, without cookies, in the watch-page language', async () => {
    const fetch = fakeFetch({ body: yt.watchPageText() });
    const signal = new AbortController().signal;
    await createLabelFetcher({ fetch })(ID, signal);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith(`/watch?v=${ID}`, {
      // Cookies are omitted so the request is not tied to the signed-in account.
      credentials: 'omit',
      // No referrer, so YouTube does not learn which page (for example which search) listed the video.
      referrerPolicy: 'no-referrer',
      // A redirect could lead to another site, and only youtube.com may be asked.
      redirect: 'error',
      headers: { 'Accept-Language': 'en' },
      signal,
    });
  });

  it('resolves true when the page carries the AI label', async () => {
    const fetchLabel = createLabelFetcher({ fetch: fakeFetch({ body: yt.watchPageText({ labelled: true }) }) });
    await expect(fetchLabel(ID)).resolves.toBe(true);
  });

  it('resolves false when the page has no label', async () => {
    const fetchLabel = createLabelFetcher({ fetch: fakeFetch({ body: yt.watchPageText({ labelled: false }) }) });
    await expect(fetchLabel(ID)).resolves.toBe(false);
  });

  it('resolves false for the French label: only the English request is supported', async () => {
    const fetchLabel = createLabelFetcher({ fetch: fakeFetch({ body: yt.frenchWatchPageText() }) });
    await expect(fetchLabel(ID)).resolves.toBe(false);
  });

  it('resolves false when a title copies a marker with unescaped quotes', async () => {
    const fetchLabel = createLabelFetcher({ fetch: fakeFetch({ body: yt.hostileWatchPageText() }) });
    await expect(fetchLabel(ID)).resolves.toBe(false);
  });

  it.each([
    ['typographic', '\u2019'],
    ['plain', "'"],
  ])('rejects with unavailable === true on a bot check with a %s apostrophe', async (_name, apostrophe) => {
    const fetchLabel = createLabelFetcher({ fetch: fakeFetch({ body: yt.botCheckPageText({ apostrophe }) }) });
    const error = await fetchLabel(ID).catch((e) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error.message).toBe('YouTube answered with a bot check');
    expect(error.unavailable).toBe(true);
  });

  it('resolves false for an age-restricted page without a label', async () => {
    const fetchLabel = createLabelFetcher({ fetch: fakeFetch({ body: yt.ageRestrictedPageText() }) });
    await expect(fetchLabel(ID)).resolves.toBe(false);
  });

  it('resolves true for a labelled page that also has the bot check', async () => {
    const body = `${yt.botCheckPageText()}, ${yt.watchPageText({ labelled: true })}`;
    await expect(createLabelFetcher({ fetch: fakeFetch({ body }) })(ID)).resolves.toBe(true);
  });

  it('resolves false when a title copies the bot check with escaped quotes', async () => {
    const fetchLabel = createLabelFetcher({ fetch: fakeFetch({ body: yt.hostileBotCheckPageText() }) });
    await expect(fetchLabel(ID)).resolves.toBe(false);
  });

  it('resolves false when a suggested video is titled exactly like the label', async () => {
    const fetchLabel = createLabelFetcher({ fetch: fakeFetch({ body: yt.suggestingWatchPageText('Made with AI') }) });
    await expect(fetchLabel(ID)).resolves.toBe(false);
  });

  it('resolves false when the description is exactly the label', async () => {
    const fetchLabel = createLabelFetcher({ fetch: fakeFetch({ body: yt.describedWatchPageText('Made with AI') }) });
    await expect(fetchLabel(ID)).resolves.toBe(false);
  });

  it('resolves true when only the description panel row carries the label', async () => {
    const fetchLabel = createLabelFetcher({ fetch: fakeFetch({ body: yt.rowOnlyWatchPageText() }) });
    await expect(fetchLabel(ID)).resolves.toBe(true);
  });

  it('resolves true when only the badge carries the label', async () => {
    const fetchLabel = createLabelFetcher({ fetch: fakeFetch({ body: yt.badgeOnlyWatchPageText() }) });
    await expect(fetchLabel(ID)).resolves.toBe(true);
  });

  it.each([404, 500])('rejects with unavailable === false on HTTP %i', async (status) => {
    const fetchLabel = createLabelFetcher({ fetch: fakeFetch({ status, body: yt.watchPageText() }) });
    const error = await fetchLabel(ID).catch((e) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error.message).toBe(`YouTube answered ${status}`);
    expect(error.unavailable).toBe(false);
  });

  it.each([429, 403])('rejects with unavailable === true on HTTP %i', async (status) => {
    const fetchLabel = createLabelFetcher({ fetch: fakeFetch({ status }) });
    const error = await fetchLabel(ID).catch((e) => e);
    expect(error.message).toBe(`YouTube answered ${status}`);
    expect(error.unavailable).toBe(true);
  });

  it('does not read the body of a failed response', async () => {
    const text = vi.fn(async () => yt.watchPageText());
    const fetch = vi.fn(async () => ({ ok: false, status: 500, text }));
    await expect(createLabelFetcher({ fetch })(ID)).rejects.toThrow('YouTube answered 500');
    expect(text).not.toHaveBeenCalled();
  });

  it.each([
    ['an empty string', ''],
    ['a 10-character id', 'kEH068xLGM'],
    ['a 12-character id', 'kEH068xLGMUX'],
    ['an id with spaces', 'abc def ghij'],
    ['null', null],
    ['a number', 42],
  ])('rejects %s with a TypeError and makes no request', async (_name, videoId) => {
    const fetch = fakeFetch({ body: yt.watchPageText() });
    await expect(createLabelFetcher({ fetch })(videoId)).rejects.toBeInstanceOf(TypeError);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('propagates a rejection of fetch itself unchanged', async () => {
    const abort = new DOMException('The operation was aborted.', 'AbortError');
    const fetch = vi.fn(async () => { throw abort; });
    await expect(createLabelFetcher({ fetch })(ID)).rejects.toBe(abort);
  });

  it('uses the markers and language it is given', async () => {
    const fetch = fakeFetch({ body: 'custom "marker" text' });
    const fetchLabel = createLabelFetcher({ fetch, markers: ['custom "marker"'], language: 'fr' });
    await expect(fetchLabel(ID)).resolves.toBe(true);
    expect(fetch.mock.calls[0][1].headers).toEqual({ 'Accept-Language': 'fr' });
  });

  it('uses the bot-check markers it is given', async () => {
    const fetchLabel = createLabelFetcher({ fetch: fakeFetch({ body: 'custom check' }), botCheckMarkers: ['custom check'] });
    await expect(fetchLabel(ID)).rejects.toMatchObject({ unavailable: true });
  });

  it('defaults to the shipped markers and language', () => {
    expect(AI_LABEL_MARKERS.length).toBeGreaterThan(0);
    expect(WATCH_PAGE_LANGUAGE).toBe('en');
  });
});
