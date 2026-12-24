import { describe, it, expect } from 'vitest';
import { importReport } from '../../src/ui/importReport.js';

const result = (partial) => ({ added: 3, skipped: 1, humanOnlyTopics: 0, hiddenChannels: 0, ...partial });

describe('importReport', () => {
  it('gives only the counts when the import has no side effects', () => {
    expect(importReport(result())).toBe('Imported 3, skipped 1');
  });

  it('says that a human-only topic sends requests', () => {
    expect(importReport(result({ humanOnlyTopics: 1 }))).toBe('Imported 3, skipped 1. '
      + '1 imported topic is Human-made only: while it is on, Focus requests the pages of matching videos from youtube.com.');
    expect(importReport(result({ humanOnlyTopics: 2 }))).toBe('Imported 3, skipped 1. '
      + '2 imported topics are Human-made only: while they are on, Focus requests the pages of matching videos from youtube.com.');
  });

  it('says that channels are now hidden', () => {
    expect(importReport(result({ hiddenChannels: 1 }))).toBe('Imported 3, skipped 1. 1 imported channel is always hidden.');
    expect(importReport(result({ hiddenChannels: 2 }))).toBe('Imported 3, skipped 1. 2 imported channels are always hidden.');
  });

  it('reports both', () => {
    expect(importReport(result({ humanOnlyTopics: 1, hiddenChannels: 1 })))
      .toMatch(/^Imported 3, skipped 1\. 1 imported topic is .+youtube\.com\. 1 imported channel is always hidden\.$/);
  });
});
