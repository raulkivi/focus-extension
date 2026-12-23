import { describe, it, expect } from 'vitest';
import { pickTip, skipTip } from '../../src/welcome/tips.js';

describe('pickTip', () => {
  it.each([
    ['a pack not picked', 'Chess', false, 'Add the topic Chess with its starter keywords'],
    ['a picked pack', 'Chess', true, 'Remove Chess from your picks'],
    ['a picked topic of the user', 'Woodworking', true, 'Remove Woodworking from your picks'],
    ['an unpicked topic of the user, which has no starter keywords', 'Woodworking', false, 'Add the topic Woodworking'],
  ])('%s', (_case, name, picked, expected) => {
    expect(pickTip(name, picked)).toBe(expected);
  });
});

describe('skipTip', () => {
  const settings = (shorts, ...rules) => ({ surfaces: { shorts }, channels: rules.map((rule) => ({ rule })) });

  it.each([
    ['a fresh install', settings(true), 'only Shorts are hidden'],
    ['an allowed channel only', settings(true, 'allow'), 'only Shorts are hidden'],
    ['a blocked channel', settings(true, 'block'), 'only Shorts and channels you always hide are hidden'],
    ['Shorts shown, a blocked channel', settings(false, 'block'), 'only channels you always hide are hidden'],
    ['Shorts shown', settings(false), 'nothing is hidden'],
  ])('says what stays hidden with %s', (_case, given, expected) => {
    expect(skipTip(given)).toBe(`Close this page. Until you add a topic, ${expected}`);
  });
});
