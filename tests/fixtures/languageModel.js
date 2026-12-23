/**
 * Fake of Chrome's `LanguageModel`. `answer(promptText, {signal})` returns (a promise of) the raw model output.
 * `log` records every call, `open` counts sessions that were not destroyed.
 */
export function fakeLanguageModel({ availability = 'available', answer = () => '{"topic":-1}', create } = {}) {
  const fake = { log: [], open: 0, availabilityState: availability };
  const session = (kind) => {
    fake.open += 1;
    let alive = true;
    return {
      kind,
      clone: async () => { fake.log.push(['clone']); return session('clone'); },
      prompt: async (text, options) => { fake.log.push(['prompt', kind, text, options]); return answer(text, options); },
      destroy: () => { if (alive) fake.open -= 1; alive = false; },
    };
  };
  fake.api = {
    availability: async (options) => { fake.log.push(['availability', options]); return fake.availabilityState; },
    create: async (options) => {
      fake.log.push(['create', options]);
      if (create) await create(options);
      return session('base');
    },
  };
  fake.calls = (name) => fake.log.filter(([n]) => n === name);
  return fake;
}

/** Manual clock: `fire()` runs every pending timer. */
export function fakeTimers() {
  const pending = new Map();
  let next = 1;
  return {
    setTimer: (fn, ms) => { pending.set(next, { fn, ms }); return next++; },
    clearTimer: (id) => pending.delete(id),
    delays: () => [...pending.values()].map((t) => t.ms),
    fire(ms) {
      for (const [id, t] of [...pending]) if (ms === undefined || t.ms === ms) { pending.delete(id); t.fn(); }
    },
  };
}

export const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
