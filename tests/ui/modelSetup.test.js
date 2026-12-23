import { describe, it, expect } from 'vitest';
import { ModelSetup } from '../../src/ui/modelSetup.js';
import { fakeTimers, settle } from '../fixtures/languageModel.js';

function setup(state = 'ready') {
  const ctx = { state, checks: 0, downloads: [], views: [], timers: fakeTimers() };
  ctx.setup = new ModelSetup({
    model: {
      state: async () => { ctx.checks += 1; return ctx.state; },
      download: (onProgress) => new Promise((resolve, reject) => ctx.downloads.push({ onProgress, resolve, reject })),
    },
    onChange: (view) => ctx.views.push(view),
    ...ctx.timers,
  });
  ctx.last = () => ctx.views.at(-1);
  return ctx;
}

describe('ModelSetup', () => {
  it('does not touch the model while the switch is off', async () => {
    const ctx = setup();
    ctx.setup.setEnabled(false);
    await settle();
    expect(ctx.checks).toBe(0);
    expect(ctx.last()).toEqual({ state: 'off', text: 'Off. Turn it on to check whether this computer can run it.', canDownload: false });
  });

  it.each([
    ['unsupported', false, 'Not available in this browser or on this computer'],
    ['downloadable', true, 'Not ready'],
    ['downloading', false, 'Chrome is downloading the model'],
    ['ready', false, 'Ready'],
  ])('shows %s and never downloads by itself', async (state, canDownload, text) => {
    const ctx = setup(state);
    ctx.setup.setEnabled(true);
    await settle();
    expect(ctx.last()).toMatchObject({ state, canDownload });
    expect(ctx.last().text).toContain(text);
    expect(ctx.downloads).toEqual([]);
  });

  it('checks once, not on every render', async () => {
    const ctx = setup();
    ctx.setup.setEnabled(true);
    ctx.setup.setEnabled(true);
    await settle();
    expect(ctx.checks).toBe(1);
  });

  it('downloads on request with progress, then shows the new state', async () => {
    const ctx = setup('downloadable');
    ctx.setup.setEnabled(true);
    await settle();
    ctx.setup.download();
    expect(ctx.last()).toMatchObject({ state: 'downloading', canDownload: false });
    ctx.downloads[0].onProgress(0.426);
    expect(ctx.last().text).toContain('42%');
    ctx.state = 'ready';
    ctx.downloads[0].resolve();
    await settle();
    expect(ctx.last()).toMatchObject({ state: 'ready' });
    expect(ctx.last().text).toContain('Reload open YouTube tabs');
  });

  it('offers another try after a failed download, without retrying', async () => {
    const ctx = setup('downloadable');
    ctx.setup.setEnabled(true);
    await settle();
    ctx.setup.download();
    ctx.downloads[0].reject(new Error('NetworkError'));
    await settle();
    expect(ctx.last()).toEqual({ state: 'failed', text: 'The download did not finish: NetworkError', canDownload: true });
    expect(ctx.downloads).toHaveLength(1);
  });

  it('follows a download started elsewhere until it ends or the switch goes off', async () => {
    const ctx = setup('downloading');
    ctx.setup.setEnabled(true);
    await settle();
    ctx.timers.fire();
    await settle();
    expect(ctx.checks).toBe(2);
    ctx.state = 'ready';
    ctx.timers.fire();
    await settle();
    expect(ctx.last().state).toBe('ready');
    expect(ctx.timers.delays()).toEqual([]);
  });

  it('ignores a check that ends after the switch went off', async () => {
    const ctx = setup('downloading');
    ctx.setup.setEnabled(true);
    ctx.setup.setEnabled(false);
    await settle();
    expect(ctx.last().state).toBe('off');
    expect(ctx.timers.delays()).toEqual([]);
  });
});
