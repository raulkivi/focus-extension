import { describe, it, expect, vi } from 'vitest';
import { clearUnusedLabels } from '../../src/core/labelRetention.js';

const topic = (over) => ({ id: 't', name: 'Rust', keywords: [], enabled: true, humanOnly: false, ...over });
const clears = (...topics) => {
  const cache = { clear: vi.fn(async () => {}) };
  clearUnusedLabels({ topics }, cache);
  return cache.clear.mock.calls.length === 1;
};

describe('clearUnusedLabels', () => {
  it('clears the list when no topic is human-only', () => {
    expect(clears()).toBe(true);
    expect(clears(topic(), topic())).toBe(true);
  });

  it('keeps the list while any topic is human-only', () => {
    expect(clears(topic(), topic({ humanOnly: true }))).toBe(false);
  });

  it('keeps the list while the human-only topic is only switched off, because it will be needed again', () => {
    expect(clears(topic({ humanOnly: true, enabled: false }))).toBe(false);
  });
});
