import { describe, it, expect } from 'vitest';
import { LABEL_CACHE_KEY, LabelCache } from '../../src/core/labelCache.js';

const DAY_MS = 86400000;
const atDay = (day) => day * DAY_MS;

// A tiny stand-in for chrome.storage.local: get resolves to { key: value } or {}, set merges an object in.
const makeStorage = (initial = {}) => {
  const state = { data: { ...initial }, getCalls: 0, setCalls: 0, failGet: false, failSet: false };
  return {
    state,
    async get(key) {
      state.getCalls += 1;
      if (state.failGet) throw new Error('storage.get failed');
      return key in state.data ? { [key]: state.data[key] } : {};
    },
    async set(object) {
      state.setCalls += 1;
      if (state.failSet) throw new Error('storage.set failed');
      Object.assign(state.data, object);
    },
    async remove(key) {
      if (state.failRemove) throw new Error('storage.remove failed');
      delete state.data[key];
    },
  };
};

describe('LABEL_CACHE_KEY', () => {
  it('is the storage key the tabs share', () => {
    expect(LABEL_CACHE_KEY).toBe('aiLabels');
  });
});

describe('LabelCache get and set', () => {
  it('answers undefined for an unknown video before load', () => {
    const cache = new LabelCache({ storage: makeStorage(), now: () => atDay(1000) });
    expect(cache.get('kEH068xLGMU')).toBeUndefined();
  });

  it('answers what set recorded', () => {
    const cache = new LabelCache({ storage: makeStorage(), now: () => atDay(1000) });
    cache.set('kEH068xLGMU', true);
    cache.set('abcdefghijk', false);
    expect(cache.get('kEH068xLGMU')).toBe(true);
    expect(cache.get('abcdefghijk')).toBe(false);
  });

  it('keeps the latest answer for an id', () => {
    const cache = new LabelCache({ storage: makeStorage(), now: () => atDay(1000) });
    cache.set('kEH068xLGMU', true);
    cache.set('kEH068xLGMU', false);
    expect(cache.get('kEH068xLGMU')).toBe(false);
  });

  it.each(['', 'short', 'abcdefghijkl', 'abcde fghij', 'abcde%fghij', null, undefined, 42])(
    'ignores the invalid id %p',
    (id) => {
      const storage = makeStorage();
      const cache = new LabelCache({ storage, now: () => atDay(1000) });
      cache.set(id, true);
      cache.set(id, false);
      expect(cache.get(id)).toBeUndefined();
      // Nothing reached memory, so save finds no change and never touches storage.
      return cache.save().then(() => {
        expect(storage.state.getCalls).toBe(0);
        expect(storage.state.setCalls).toBe(0);
      });
    },
  );

  it.each([1, 0, 'true', null, undefined, {}])('ignores the non-boolean value %p', (labelled) => {
    const storage = makeStorage();
    const cache = new LabelCache({ storage, now: () => atDay(1000) });
    cache.set('kEH068xLGMU', labelled);
    expect(cache.get('kEH068xLGMU')).toBeUndefined();
    return cache.save().then(() => {
      expect(storage.state.getCalls).toBe(0);
      expect(storage.state.setCalls).toBe(0);
    });
  });
});

describe('LabelCache load', () => {
  const today = 1000;
  const stored = {
    kEH068xLGMU: [1, 995], // labelled, five days old: fresh
    abcdefghijk: [0, 998], // not labelled, two days old: fresh
    '': [1, 999],
    short: [1, 999],
    abcdefghijkl: [1, 999], // twelve characters
    'abcde fghij': [1, 999], // a space in the id
    'abcde%fghij': [1, 999], // a percent sign in the id
    validid1234: [1], // one element
    validid1235: [1, 999, 0], // three elements
    validid1236: [2, 999], // a flag other than 0 or 1
    validid1237: [-1, 999],
    validid1238: [1, 1000.5], // a fractional day
    validid1239: [1, -1], // a negative day
    validid1240: [1, 1001], // a future day
    validid1241: [1, 1e20], // a huge day
    validid1242: 5, // not an array
    validid1243: null,
    validid1244: 'x',
  };

  it('takes the valid entries and drops every kind of junk', async () => {
    const storage = makeStorage({ [LABEL_CACHE_KEY]: stored });
    const cache = new LabelCache({ storage, now: () => atDay(today) });
    await cache.load();
    expect(cache.get('kEH068xLGMU')).toBe(true);
    expect(cache.get('abcdefghijk')).toBe(false);
    for (const id of Object.keys(stored).slice(2)) {
      expect(cache.get(id)).toBeUndefined();
    }
    // Loading fills memory but is not a change: save makes no storage call.
    await cache.save();
    expect(storage.state.getCalls).toBe(1);
    expect(storage.state.setCalls).toBe(0);
  });

  it('keeps a memory entry the stored one cannot beat', async () => {
    const storage = makeStorage({ [LABEL_CACHE_KEY]: { kEH068xLGMU: [1, today] } });
    const cache = new LabelCache({ storage, now: () => atDay(today) });
    cache.set('kEH068xLGMU', false);
    await cache.load();
    expect(cache.get('kEH068xLGMU')).toBe(false);
  });

  it('loads nothing when storage holds no cache', async () => {
    const storage = makeStorage();
    const cache = new LabelCache({ storage, now: () => atDay(today) });
    await cache.load();
    expect(storage.state.getCalls).toBe(1);
    expect(cache.get('kEH068xLGMU')).toBeUndefined();
  });

  it.each([
    ['an array', ['kEH068xLGMU']],
    ['a string', 'aiLabels'],
    ['a number', 5],
    ['null', null],
  ])('keeps memory as it was when the stored value is %s', async (_name, value) => {
    const storage = makeStorage({ [LABEL_CACHE_KEY]: value });
    const cache = new LabelCache({ storage, now: () => atDay(today) });
    cache.set('abcdefghijk', true);
    await cache.load();
    expect(cache.get('abcdefghijk')).toBe(true);
  });

  it('keeps memory as it was when storage.get rejects', async () => {
    const storage = makeStorage();
    storage.state.failGet = true;
    const cache = new LabelCache({ storage, now: () => atDay(today) });
    cache.set('abcdefghijk', true);
    await cache.load();
    expect(cache.get('abcdefghijk')).toBe(true);
  });
});

describe('LabelCache expiry', () => {
  it('keeps a labelled entry exactly 90 days old and expires it at 91', () => {
    let day = 1000;
    const cache = new LabelCache({ storage: makeStorage(), now: () => atDay(day) });
    cache.set('kEH068xLGMU', true);
    day = 1090;
    expect(cache.get('kEH068xLGMU')).toBe(true);
    day = 1091;
    expect(cache.get('kEH068xLGMU')).toBeUndefined();
  });

  it('keeps an unlabelled entry exactly 7 days old and expires it at 8', () => {
    let day = 1000;
    const cache = new LabelCache({ storage: makeStorage(), now: () => atDay(day) });
    cache.set('kEH068xLGMU', false);
    day = 1007;
    expect(cache.get('kEH068xLGMU')).toBe(false);
    day = 1008;
    expect(cache.get('kEH068xLGMU')).toBeUndefined();
  });

  it('expires an entry when the clock moves on and drops it on save', async () => {
    let day = 1000;
    const storage = makeStorage();
    const cache = new LabelCache({ storage, now: () => atDay(day) });
    cache.set('kEH068xLGMU', true);
    day = 1091;
    expect(cache.get('kEH068xLGMU')).toBeUndefined();
    await cache.save();
    expect(storage.state.data[LABEL_CACHE_KEY]).toEqual({});
  });

  it('honours custom expiry limits', () => {
    let day = 500;
    const cache = new LabelCache({
      storage: makeStorage(),
      now: () => atDay(day),
      labelledDays: 1,
      unlabelledDays: 3000,
    });
    cache.set('abcdefghijk', true);
    cache.set('abc-defghij', false);
    day = 501;
    expect(cache.get('abcdefghijk')).toBe(true); // exactly one day old
    expect(cache.get('abc-defghij')).toBe(false);
    day = 502;
    expect(cache.get('abcdefghijk')).toBeUndefined(); // two days old beats the limit of one
    expect(cache.get('abc-defghij')).toBe(false);
    day = 3500;
    expect(cache.get('abc-defghij')).toBe(false); // exactly 3000 days old
    day = 3501;
    expect(cache.get('abc-defghij')).toBeUndefined();
  });
});

describe('LabelCache save', () => {
  it('makes no storage call when nothing changed', async () => {
    const storage = makeStorage();
    const cache = new LabelCache({ storage, now: () => atDay(1000) });
    await cache.load();
    await cache.save();
    expect(storage.state.getCalls).toBe(1);
    expect(storage.state.setCalls).toBe(0);
  });

  it('writes the kept entries under the cache key', async () => {
    const storage = makeStorage();
    const cache = new LabelCache({ storage, now: () => atDay(1000) });
    cache.set('kEH068xLGMU', true);
    cache.set('abcdefghijk', false);
    await cache.save();
    expect(storage.state.setCalls).toBe(1);
    expect(storage.state.data[LABEL_CACHE_KEY]).toEqual({
      kEH068xLGMU: [1, 1000],
      abcdefghijk: [0, 1000],
    });
  });

  it('writes nothing on a second save without new changes', async () => {
    const storage = makeStorage();
    const cache = new LabelCache({ storage, now: () => atDay(1000) });
    cache.set('kEH068xLGMU', true);
    await cache.save();
    const getCalls = storage.state.getCalls;
    const setCalls = storage.state.setCalls;
    await cache.save();
    expect(storage.state.getCalls).toBe(getCalls);
    expect(storage.state.setCalls).toBe(setCalls);
  });

  it('merges another tab’s entries, dropping junk and expired ones', async () => {
    let day = 800;
    const storage = makeStorage();
    const cache = new LabelCache({ storage, now: () => atDay(day) });
    cache.set('oldMem12345', true); // will be 202 days old at save: expired memory
    day = 1000;
    cache.set('newerId1234', true);
    day = 1002;
    cache.set('sameDayId11', true);
    // Another tab saved meanwhile.
    storage.state.data[LABEL_CACHE_KEY] = {
      sameDayId11: [0, 1002], // same day: memory wins
      newerId1234: [0, 1001], // a newer stored day wins over memory's 1000
      storedOnly1: [1, 1000], // known only to the other tab: taken
      short: [1, 1000], // an invalid id
      badflag1234: [2, 1000], // a flag other than 0 or 1
      fracday1234: [1, 1000.5], // a fractional day
      future12345: [1, 1003], // a future day
      expLabel1234: [1, 900], // 102 days old: expired
      expUnlb1234: [0, 990], // 12 days old: expired
    };
    await cache.save();
    expect(storage.state.setCalls).toBe(1);
    expect(storage.state.data[LABEL_CACHE_KEY]).toEqual({
      sameDayId11: [1, 1002],
      newerId1234: [0, 1001],
      storedOnly1: [1, 1000],
    });
  });

  it('keeps only the newest maxEntries entries', async () => {
    let day = 1000;
    const storage = makeStorage();
    const cache = new LabelCache({ storage, now: () => atDay(day), maxEntries: 2 });
    cache.set('kEH068xLGMU', true);
    day = 1001;
    cache.set('abcdefghijk', false);
    day = 1002;
    cache.set('abc-defghij', true);
    await cache.save();
    expect(storage.state.data[LABEL_CACHE_KEY]).toEqual({
      abcdefghijk: [0, 1001],
      'abc-defghij': [1, 1002],
    });
  });

  it('keeps the later-inserted entries when days are equal', async () => {
    const storage = makeStorage();
    const cache = new LabelCache({ storage, now: () => atDay(1000), maxEntries: 2 });
    cache.set('kEH068xLGMU', true);
    cache.set('abcdefghijk', false);
    cache.set('abc-defghij', true);
    await cache.save();
    expect(storage.state.data[LABEL_CACHE_KEY]).toEqual({
      abcdefghijk: [0, 1000],
      'abc-defghij': [1, 1000],
    });
  });

  it('does not reject when storage.get fails, and tries again later', async () => {
    const storage = makeStorage();
    const cache = new LabelCache({ storage, now: () => atDay(1000) });
    cache.set('kEH068xLGMU', true);
    storage.state.failGet = true;
    await expect(cache.save()).resolves.toBeUndefined();
    expect(storage.state.setCalls).toBe(0);
    storage.state.failGet = false;
    await cache.save();
    expect(storage.state.data[LABEL_CACHE_KEY]).toEqual({ kEH068xLGMU: [1, 1000] });
    const setCalls = storage.state.setCalls;
    await cache.save(); // the changed mark was cleared: no further call
    expect(storage.state.setCalls).toBe(setCalls);
  });

  it('does not reject when storage.set fails, and tries again later', async () => {
    const storage = makeStorage();
    const cache = new LabelCache({ storage, now: () => atDay(1000) });
    cache.set('kEH068xLGMU', true);
    storage.state.failSet = true;
    await expect(cache.save()).resolves.toBeUndefined();
    expect(storage.state.data[LABEL_CACHE_KEY]).toBeUndefined();
    storage.state.failSet = false;
    await cache.save();
    expect(storage.state.data[LABEL_CACHE_KEY]).toEqual({ kEH068xLGMU: [1, 1000] });
  });
});

describe('LabelCache with an unusable clock', () => {
  it.each([NaN, Infinity, -1, 1e20, 'x', null])('does nothing with the clock %p', async (clockValue) => {
    const storage = makeStorage({
      [LABEL_CACHE_KEY]: { kEH068xLGMU: [1, 999], abcdefghijk: [0, 999] },
    });
    const cache = new LabelCache({ storage, now: () => clockValue });
    await cache.load();
    expect(cache.get('kEH068xLGMU')).toBeUndefined();
    expect(cache.get('abcdefghijk')).toBeUndefined();
    cache.set('kEH068xLGMU', true);
    expect(cache.get('kEH068xLGMU')).toBeUndefined();
    await cache.save();
    expect(storage.state.getCalls).toBe(0);
    expect(storage.state.setCalls).toBe(0);
  });
});

describe('LabelCache constructor', () => {
  const storageFor = () => makeStorage();
  const expectRangeError = (name, value) => {
    expect(() => new LabelCache({ storage: storageFor(), now: () => atDay(0), [name]: value })).toThrow(RangeError);
  };

  it('rejects values outside the allowed range', () => {
    for (const value of [0, -5, 1e20, 1.5, '5', null, NaN]) {
      expectRangeError('maxEntries', value);
      expectRangeError('labelledDays', value);
      expectRangeError('unlabelledDays', value);
    }
    expectRangeError('maxEntries', 100001);
    expectRangeError('labelledDays', 3651);
    expectRangeError('unlabelledDays', 3651);
  });

  it('accepts the exact minimum and maximum of every limit', () => {
    expect(() => new LabelCache({
      storage: storageFor(),
      now: () => atDay(0),
      maxEntries: 1,
      labelledDays: 1,
      unlabelledDays: 1,
    })).not.toThrow();
    expect(() => new LabelCache({
      storage: storageFor(),
      now: () => atDay(0),
      maxEntries: 100000,
      labelledDays: 3650,
      unlabelledDays: 3650,
    })).not.toThrow();
  });

  it('takes the defaults when the limits are undefined', () => {
    expect(() => new LabelCache({
      storage: storageFor(),
      now: () => atDay(0),
      maxEntries: undefined,
      labelledDays: undefined,
      unlabelledDays: undefined,
    })).not.toThrow();
  });

  it('makes no storage call', () => {
    const storage = storageFor();
    new LabelCache({ storage, now: () => atDay(0) });
    expect(storage.state.getCalls).toBe(0);
    expect(storage.state.setCalls).toBe(0);
  });
});
describe('LabelCache save while answers keep arriving', () => {
  it('keeps an answer recorded while the save was writing, and saves it next time', async () => {
    const storage = makeStorage();
    const write = storage.set;
    let arrived;
    // The answer lands after the save has merged its entries and before the write settles.
    storage.set = async (object) => { arrived(); await write(object); };
    const cache = new LabelCache({ storage, now: () => atDay(1000) });
    cache.set('aaaaaaaaaaa', true);
    arrived = () => cache.set('bbbbbbbbbbb', false);
    await cache.save();
    expect(cache.get('bbbbbbbbbbb')).toBe(false);
    arrived = () => {};
    await cache.save();
    expect(storage.state.data[LABEL_CACHE_KEY]).toEqual({ aaaaaaaaaaa: [1, 1000], bbbbbbbbbbb: [0, 1000] });
  });
});

describe('LabelCache clear', () => {
  const ID = 'aaaaaaaaaaa';
  const stored = () => ({ [LABEL_CACHE_KEY]: { [ID]: [1, 1000] }, other: 'kept' });
  const cacheOver = (storage) => new LabelCache({ storage, now: () => atDay(1000) });

  /** Makes the next call of `method` finish only when the returned function is called. */
  const hold = (storage, method) => {
    const original = storage[method].bind(storage);
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    storage[method] = async (argument) => { const result = await original(argument); await gate; return result; };
    return release;
  };

  it('empties memory and storage, and leaves other keys alone', async () => {
    const storage = makeStorage(stored());
    const cache = cacheOver(storage);
    await cache.load();
    await cache.clear();
    expect(cache.get(ID)).toBeUndefined();
    expect(storage.state.data).toEqual({ other: 'kept' });
  });

  it('leaves nothing for a later save to write', async () => {
    const storage = makeStorage();
    const cache = cacheOver(storage);
    cache.set(ID, true);
    await cache.clear();
    await cache.save();
    expect(storage.state.setCalls).toBe(0);
  });

  // An open tab may be saving at the moment the list is cleared.
  it.each(['get', 'set'])('is not undone by a save that is waiting for storage.%s', async (method) => {
    const storage = makeStorage();
    const cache = cacheOver(storage);
    cache.set(ID, true);
    const release = hold(storage, method);
    const saving = cache.save();
    await new Promise((resolve) => setTimeout(resolve, 0));
    const clearing = cache.clear();
    release();
    await Promise.all([saving, clearing]);
    expect(cache.get(ID)).toBeUndefined();
    expect(storage.state.data).toEqual({});
  });

  it('is not undone by a load under way', async () => {
    const storage = makeStorage(stored());
    const cache = cacheOver(storage);
    const release = hold(storage, 'get');
    const loading = cache.load();
    await cache.clear();
    release();
    await loading;
    expect(cache.get(ID)).toBeUndefined();
  });

  it('records and saves new answers afterwards', async () => {
    const storage = makeStorage();
    const cache = cacheOver(storage);
    cache.set(ID, true);
    await cache.clear();
    cache.set('bbbbbbbbbbb', false);
    await cache.save();
    expect(storage.state.data[LABEL_CACHE_KEY]).toEqual({ bbbbbbbbbbb: [0, 1000] });
  });

  it('does not reject when storage.remove fails, and still empties memory', async () => {
    const storage = makeStorage();
    storage.state.failRemove = true;
    const cache = cacheOver(storage);
    cache.set(ID, true);
    await expect(cache.clear()).resolves.toBeUndefined();
    expect(cache.get(ID)).toBeUndefined();
  });
});
