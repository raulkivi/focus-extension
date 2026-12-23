import { describe, it, expect } from 'vitest';
import { classifyOverPort, serveClassifyPort } from '../../src/core/classifyPort.js';
import { settle } from '../fixtures/languageModel.js';

/** Two connected ports with chrome.runtime.Port semantics: disconnect fires on the other end only. */
function portPair() {
  const make = () => {
    const on = { message: [], disconnect: [] };
    return { on, onMessage: { addListener: (f) => on.message.push(f) }, onDisconnect: { addListener: (f) => on.disconnect.push(f) } };
  };
  const [a, b] = [make(), make()];
  let open = true;
  for (const [self, other] of [[a, b], [b, a]]) {
    self.postMessage = (m) => { if (!open) throw new Error('disconnected port'); queueMicrotask(() => other.on.message.forEach((f) => f(m))); };
    self.disconnect = () => { if (open) { open = false; other.on.disconnect.forEach((f) => f()); } };
  }
  return { client: a, server: b, isOpen: () => open };
}

function connectTo(classify) {
  const pairs = [];
  const ask = classifyOverPort(() => {
    const pair = portPair();
    pairs.push(pair);
    serveClassifyPort(pair.server, classify);
    return pair.client;
  });
  return { ask, pairs };
}
const signal = () => new AbortController().signal;

describe('classify over a port', () => {
  it.each([0, null])('returns the answer %s and closes the port', async (answer) => {
    const { ask, pairs } = connectTo(async (request) => { expect(request).toEqual({ q: 1 }); return answer; });
    expect(await ask({ q: 1 }, signal())).toBe(answer);
    expect(pairs[0].isOpen()).toBe(false);
  });

  it.each([[true, true], [undefined, false]])('carries a failure (unavailable: %s)', async (unavailable, expected) => {
    const { ask } = connectTo(async () => { throw Object.assign(new Error('x'), { unavailable }); });
    expect((await ask({}, signal()).catch((e) => e)).unavailable).toBe(expected);
  });

  it('cancels the work when the caller aborts', async () => {
    let served;
    const { ask } = connectTo((_request, s) => { served = s; return new Promise(() => {}); });
    const abort = new AbortController();
    const result = ask({}, abort.signal).catch((e) => e.message);
    await settle();
    abort.abort();
    expect(await result).toBe('Cancelled');
    expect(served.aborted).toBe(true);
  });

  it('does not reply on a port that was closed meanwhile', async () => {
    let finish;
    const { ask } = connectTo(() => new Promise((r) => { finish = r; }));
    const abort = new AbortController();
    const result = ask({}, abort.signal).catch(() => {});
    await settle();
    abort.abort();
    finish(0);
    await result;
    await settle(); // an unhandled rejection would fail the run
  });

  it('rejects when the other side goes away or cannot be reached', async () => {
    const { ask, pairs } = connectTo(() => new Promise(() => {}));
    const result = ask({}, signal()).catch((e) => e);
    pairs[0].server.disconnect();
    expect(await result).toBeInstanceOf(Error);
    await expect(classifyOverPort(() => { throw new Error('context invalidated'); })({}, signal())).rejects.toThrow('context invalidated');
  });
});
