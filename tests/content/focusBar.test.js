import { describe, it, expect, beforeEach, vi } from 'vitest';
import { FocusBar } from '../../src/content/focusBar.js';
import { pauseButtonLabel } from '../../src/core/pause.js';

const on = {
  mode: 'on', title: 'Focus is on', count: 12, countLabel: 'items hidden: 12 videos',
  resumeLabel: null, focusBar: true, pauseLength: '15m', revealed: false,
};
const paused = { ...on, mode: 'paused', title: 'Focus paused', resumeLabel: 'Back on in 9 min' };

// jsdom's clicks are never trusted, so by default the tests count every click as the user's.
function setup(options = { isUserEvent: () => true }) {
  document.body.replaceChildren();
  const cb = { onReveal: vi.fn(), onPause: vi.fn(), onResume: vi.fn(), onDismiss: vi.fn() };
  const bar = new FocusBar(document, cb, options);
  const host = () => document.querySelector('[data-youtube-focus-bar]');
  const root = () => host()?.shadowRoot ?? null;
  const shown = () => Boolean(host()) && !host().hidden;
  const button = (text) => [...root().querySelectorAll('button')].find((b) => b.textContent === text);
  return { bar, cb, host, root, shown, button };
}

describe('FocusBar', () => {
  let c;
  beforeEach(() => { c = setup(); });

  it('renders the on-mode copy inside the shadow root', () => {
    c.bar.render(on);
    expect(c.shown()).toBe(true);
    expect(c.host().style.zIndex).toBe('2147483000');
    expect(c.root().querySelector('strong').textContent).toBe('Focus is on.');
    expect(c.root().textContent).toContain('12 items hidden: 12 videos.');
    expect(c.host().textContent).toBe('');
  });

  it('reveal button toggles and exposes aria-pressed', () => {
    c.bar.render(on);
    const btn = c.button('Show them');
    expect(btn.getAttribute('aria-pressed')).toBe('false');
    btn.click();
    expect(c.cb.onReveal).toHaveBeenCalledWith(true);
    c.bar.render({ ...on, revealed: true });
    const hide = c.button('Hide them');
    expect(hide.getAttribute('aria-pressed')).toBe('true');
    hide.click();
    expect(c.cb.onReveal).toHaveBeenCalledWith(false);
  });

  it('pause button uses the pause length label', () => {
    c.bar.render({ ...on, pauseLength: '1h' });
    c.button('Pause 1 hour').click();
    expect(c.cb.onPause).toHaveBeenCalledTimes(1);
  });

  it('paused mode shows the resume label and resumes', () => {
    c.bar.render({ ...paused, count: 0 });
    expect(c.root().querySelector('strong').textContent).toBe('Focus paused.');
    expect(c.root().textContent).toContain('Every video is visible. Back on in 9 min.');
    c.button('Resume focus').click();
    expect(c.cb.onResume).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['off', { ...on, mode: 'off' }],
    ['firstrun', { ...on, mode: 'firstrun' }],
    ['focusBar false', { ...on, focusBar: false }],
    ['zero count while on', { ...on, count: 0 }],
  ])('renders nothing for %s', (_n, view) => {
    c.bar.render(view);
    expect(c.shown()).toBe(false);
  });

  it('hides when the view stops qualifying and returns when it does again', () => {
    c.bar.render(on);
    c.bar.render({ ...on, mode: 'off' });
    expect(c.shown()).toBe(false);
    c.bar.render(on);
    expect(c.shown()).toBe(true);
  });

  it('dismiss hides, calls back, and sticks until remove()', () => {
    c.bar.render(on);
    c.root().querySelector('button[aria-label="Hide focus bar for this page"]').click();
    expect(c.cb.onDismiss).toHaveBeenCalledTimes(1);
    expect(c.shown()).toBe(false);
    c.bar.render({ ...on, count: 5 });
    expect(c.shown()).toBe(false);
    c.bar.remove();
    expect(c.host()).toBeNull();
    c.bar.render(on);
    expect(c.shown()).toBe(true);
  });

  it('gives each on-mode button its tooltip', () => {
    c.bar.render(on);
    expect(c.button('Show them').getAttribute('title')).toBe('Show the hidden videos dimmed on this tab');
    expect(c.button(pauseButtonLabel('15m')).getAttribute('title'))
      .toBe('Turn focus off for a while. It comes back by itself; set the length in the settings');
    expect(c.root().querySelector('button[aria-label="Hide focus bar for this page"]').getAttribute('title'))
      .toBe('Hide this bar until the page reloads');
  });

  it('the reveal button tooltip switches with revealed', () => {
    c.bar.render(on);
    expect(c.button('Show them').getAttribute('title')).toBe('Show the hidden videos dimmed on this tab');
    c.bar.render({ ...on, revealed: true });
    expect(c.button('Hide them').getAttribute('title')).toBe('Hide them again');
  });

  it('gives the resume button its tooltip when paused', () => {
    c.bar.render(paused);
    expect(c.button('Resume focus').getAttribute('title')).toBe('Turn focus back on now');
  });

  it('keeps the dismiss aria-label and its tooltip', () => {
    c.bar.render(on);
    const dismiss = c.root().querySelector('button[aria-label="Hide focus bar for this page"]');
    expect(dismiss.getAttribute('aria-label')).toBe('Hide focus bar for this page');
    expect(dismiss.getAttribute('title')).toBe('Hide this bar until the page reloads');
  });

  it('makes no DOM changes when rendering the same view again', () => {
    c.bar.render(on);
    const opts = { subtree: true, childList: true, attributes: true, characterData: true };
    const light = new MutationObserver(() => {});
    const shadow = new MutationObserver(() => {});
    light.observe(document, opts);
    shadow.observe(c.root(), opts);
    c.bar.render({ ...on });
    expect(light.takeRecords()).toHaveLength(0);
    expect(shadow.takeRecords()).toHaveLength(0);
  });

  it('does not add or remove light-DOM nodes after the first mount', () => {
    c.bar.render(on);
    const light = new MutationObserver(() => {});
    light.observe(document, { subtree: true, childList: true });
    c.bar.render({ ...on, count: 3, revealed: true });
    c.bar.render(paused);
    expect(light.takeRecords()).toHaveLength(0);
  });

  // YouTube's scripts can reach the buttons; without this they could pause focus on every synced device.
  describe('clicks made by a script', () => {
    beforeEach(() => { c = setup({}); });

    it.each([
      ['reveal', on, 'Show them'],
      ['pause', on, 'Pause 15 min'],
      ['resume', paused, 'Resume focus'],
      ['dismiss', on, '×'],
    ])('are ignored by the %s button', (_name, view, label) => {
      c.bar.render(view);
      c.button(label).click();
      c.button(label).dispatchEvent(new MouseEvent('click', { bubbles: true }));
      for (const callback of Object.values(c.cb)) expect(callback).not.toHaveBeenCalled();
      expect(c.shown()).toBe(true);
    });
  });

  it('asks isUserEvent about the click itself', () => {
    const isUserEvent = vi.fn(() => false);
    c = setup({ isUserEvent });
    c.bar.render(on);
    c.button('Pause 15 min').click();
    expect(isUserEvent).toHaveBeenCalledWith(expect.objectContaining({ type: 'click' }));
    expect(c.cb.onPause).not.toHaveBeenCalled();
  });
});
