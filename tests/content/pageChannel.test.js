import { describe, it, expect } from 'vitest';
import { readWatchChannel, currentChannel } from '../../src/content/pageChannel.js';
import * as yt from '../fixtures/youtube.js';

const WATCH = 'https://www.youtube.com/watch?v=1';
const show = (html) => { document.body.innerHTML = html; };

describe('readWatchChannel', () => {
  it('reads the name and handle of the video being watched, not of a sidebar item', () => {
    show(yt.watchPage(yt.compactItem('Other'), { name: 'Fireship', href: '/@Fireship' }));
    expect(readWatchChannel(document)).toEqual({ name: 'Fireship', handle: '@fireship' });
  });

  it('has no handle when the link uses the channel id', () => {
    show(yt.watchPage('', { name: 'Fireship', href: '/channel/UC1' }));
    expect(readWatchChannel(document)).toEqual({ name: 'Fireship', handle: null });
  });

  it('skips empty links before the named one', () => {
    show('<ytd-watch-metadata><ytd-channel-name><a href="/@a"> </a><a href="/@b">B</a></ytd-channel-name></ytd-watch-metadata>');
    expect(readWatchChannel(document)).toEqual({ name: 'B', handle: '@b' });
  });

  it('returns null until the channel is rendered', () => {
    show(yt.watchPage(yt.compactItem('Other')));
    expect(readWatchChannel(document)).toBeNull();
  });
});

describe('currentChannel', () => {
  it('answers only on watch pages, because YouTube keeps the old watch page in the DOM', () => {
    show(yt.watchPage('', { name: 'Fireship', href: '/@Fireship' }));
    expect(currentChannel(document, WATCH)).toMatchObject({ name: 'Fireship' });
    expect(currentChannel(document, 'https://www.youtube.com/')).toBeNull();
    expect(currentChannel(document, 'https://www.youtube.com/@Fireship')).toBeNull();
  });
});
