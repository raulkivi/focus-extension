import { describe, it, expect } from 'vitest';
import { downloadModel, modelState } from '../../src/core/aiModel.js';
import { fakeLanguageModel } from '../fixtures/languageModel.js';

describe('modelState', () => {
  it('is unsupported without the API', async () => {
    expect(await modelState(undefined)).toBe('unsupported');
  });

  it.each([
    ['unavailable', 'unsupported'], ['downloadable', 'downloadable'], ['downloading', 'downloading'],
    ['available', 'ready'], ['something-new', 'unsupported'],
  ])('maps %s to %s without creating a session', async (availability, expected) => {
    const fake = fakeLanguageModel({ availability });
    expect(await modelState(fake.api)).toBe(expected);
    expect(fake.calls('create')).toEqual([]);
  });

  it('is unsupported when the check fails', async () => {
    expect(await modelState({ availability: async () => { throw new Error('no'); } })).toBe('unsupported');
  });

  it('declares the same languages for the check and the download', async () => {
    const fake = fakeLanguageModel();
    await modelState(fake.api);
    await downloadModel(fake.api);
    const { monitor, ...created } = fake.calls('create')[0][1];
    expect(created).toEqual(fake.calls('availability')[0][1]);
  });
});

describe('downloadModel', () => {
  it('reports progress as a fraction and destroys the session', async () => {
    const seen = [];
    const fake = fakeLanguageModel({
      create: ({ monitor }) => monitor({
        addEventListener: (type, fn) => { expect(type).toBe('downloadprogress'); fn({ loaded: 0.5, total: 1 }); fn({ loaded: 3, total: 4 }); },
      }),
    });
    await downloadModel(fake.api, (p) => seen.push(p));
    expect(seen).toEqual([0.5, 0.75]);
    expect(fake.open).toBe(0);
  });

  it('passes a failure on', async () => {
    const fake = fakeLanguageModel({ create: () => { throw new Error('NetworkError'); } });
    await expect(downloadModel(fake.api)).rejects.toThrow('NetworkError');
  });
});
