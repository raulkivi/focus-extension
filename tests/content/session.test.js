import { describe, it, expect, beforeEach } from 'vitest';
import { FocusSession } from '../../src/content/session.js';

const URL = 'https://www.youtube.com/';

/** Fake collaborators: the filter hides 3 videos + 1 shelf only while `enabled`. */
function setup() {
  const clock = { t: 1000 };
  const timers = new Map();
  let nextHandle = 1;
  const calls = { settings: [], modes: [], scans: [] };
  let current;
  const filter = {
    setSettings: (s) => { current = s; calls.settings.push(s); },
    scan: (url) => {
      calls.scans.push(url);
      return current.enabled ? { videos: 3, shelves: 1 } : { videos: 0, shelves: 0 };
    },
  };
  const hider = { setMode: (m) => calls.modes.push(m) };
  const applied = [];
  const session = new FocusSession({
    filter,
    hider,
    now: () => clock.t,
    setTimer: (fn, ms) => { const h = nextHandle++; timers.set(h, { fn, ms }); return h; },
    clearTimer: (h) => timers.delete(h),
    onApplied: (s) => applied.push(s),
  });
  return { session, clock, timers, calls, applied };
}

const base = { enabled: true, dimHidden: false, pausedUntil: null };

describe('FocusSession', () => {
  let ctx;
  beforeEach(() => { ctx = setup(); });

  it('reports zeros before the first apply', () => {
    expect(ctx.session.state()).toEqual({ videos: 0, shelves: 0, revealed: false });
  });

  it('filters when enabled and not paused', () => {
    expect(ctx.session.apply(base, URL)).toEqual({ videos: 3, shelves: 1, revealed: false });
    expect(ctx.calls.settings[0].enabled).toBe(true);
    expect(ctx.timers.size).toBe(0);
  });

  it('hides nothing while paused and schedules one timer', () => {
    const state = ctx.session.apply({ ...base, pausedUntil: 5000 }, URL);
    expect(state).toEqual({ videos: 0, shelves: 0, revealed: false });
    expect(ctx.timers.size).toBe(1);
    expect([...ctx.timers.values()][0].ms).toBe(4000);
  });

  it('caps the timer delay at the setTimeout maximum so a far-off pause cannot fire at once', () => {
    ctx.session.apply({ ...base, pausedUntil: 1000 + 2 ** 40 }, URL);
    expect([...ctx.timers.values()][0].ms).toBe(2 ** 31 - 1);
  });

  it('re-applies and hides again when the timer fires', () => {
    ctx.session.apply({ ...base, pausedUntil: 5000 }, URL);
    const [{ fn }] = [...ctx.timers.values()];
    ctx.clock.t = 5000;
    fn();
    expect(ctx.session.state()).toEqual({ videos: 3, shelves: 1, revealed: false });
    expect(ctx.applied.at(-1)).toEqual({ videos: 3, shelves: 1, revealed: false });
    expect(ctx.calls.scans.at(-1)).toBe(URL);
  });

  it('keeps one pending timer across repeated applies and clears it when unpaused', () => {
    const paused = { ...base, pausedUntil: 5000 };
    ctx.session.apply(paused, URL);
    ctx.session.apply(paused, URL);
    ctx.session.apply(paused, URL);
    expect(ctx.timers.size).toBe(1);
    ctx.session.apply(base, URL);
    expect(ctx.timers.size).toBe(0);
  });

  it('dims on reveal and hides again afterwards', () => {
    ctx.session.apply(base, URL);
    expect(ctx.calls.modes.at(-1)).toBe('hide');
    expect(ctx.session.setRevealed(true)).toEqual({ videos: 3, shelves: 1, revealed: true });
    expect(ctx.calls.modes.at(-1)).toBe('dim');
    ctx.session.setRevealed(false);
    expect(ctx.calls.modes.at(-1)).toBe('hide');
  });

  it('dims when dimHidden is set even if not revealed', () => {
    ctx.session.apply({ ...base, dimHidden: true }, URL);
    expect(ctx.calls.modes.at(-1)).toBe('dim');
  });

  it('stores the reveal flag without scanning before the first apply', () => {
    ctx.session.setRevealed(true);
    expect(ctx.calls.scans).toEqual([]);
    expect(ctx.session.state().revealed).toBe(true);
    ctx.session.apply(base, URL);
    expect(ctx.calls.modes.at(-1)).toBe('dim');
  });

  describe('a pause clears the reveal', () => {
    it('drops the reveal flag on a paused apply', () => {
      ctx.session.apply(base, URL);
      ctx.session.setRevealed(true);
      const state = ctx.session.apply({ ...base, pausedUntil: 5000 }, URL);
      expect(state).toEqual({ videos: 0, shelves: 0, revealed: false });
      expect(ctx.session.state().revealed).toBe(false);
    });

    it('hides again when the pause ends instead of returning to dim', () => {
      ctx.session.apply(base, URL);
      ctx.session.setRevealed(true);
      ctx.session.apply({ ...base, pausedUntil: 5000 }, URL);
      const [{ fn }] = [...ctx.timers.values()];
      ctx.clock.t = 5000;
      fn();
      expect(ctx.calls.modes.at(-1)).toBe('hide');
      expect(ctx.session.state()).toEqual({ videos: 3, shelves: 1, revealed: false });
    });

    it('dimHidden still forces dim while paused', () => {
      ctx.session.apply({ ...base, dimHidden: true, pausedUntil: 5000 }, URL);
      expect(ctx.calls.modes.at(-1)).toBe('dim');
    });

    it('leaves the reveal alone when pausedUntil is already past', () => {
      ctx.session.apply(base, URL);
      ctx.session.setRevealed(true);
      ctx.session.apply({ ...base, pausedUntil: 500 }, URL);
      expect(ctx.session.state().revealed).toBe(true);
      expect(ctx.calls.modes.at(-1)).toBe('dim');
    });
  });

  it('passes the state to onApplied; badge total counts shelves once', () => {
    ctx.session.apply(base, URL);
    const { videos, shelves } = ctx.applied.at(-1);
    expect(videos + shelves).toBe(4);
  });
});
