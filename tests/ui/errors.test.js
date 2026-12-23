import { describe, it, expect, vi } from 'vitest';
import { reportingErrors } from '../../src/ui/errors.js';

describe('reportingErrors', () => {
  it('reports a rejected action instead of leaving it unhandled', async () => {
    const report = vi.fn();
    const safely = reportingErrors(report);
    const action = safely(async () => { throw new Error('QUOTA_BYTES_PER_ITEM quota exceeded'); });

    await expect(action()).resolves.toBeUndefined();
    expect(report).toHaveBeenLastCalledWith('QUOTA_BYTES_PER_ITEM quota exceeded');
  });

  it('reports non-Error rejections as text', async () => {
    const report = vi.fn();
    await reportingErrors(report)(() => Promise.reject('offline'))();
    expect(report).toHaveBeenLastCalledWith('offline');
  });

  it('passes arguments through and clears the report on success', async () => {
    const report = vi.fn();
    const action = reportingErrors(report)(async (a, b) => a + b);

    await expect(action(2, 3)).resolves.toBe(5);
    expect(report).toHaveBeenLastCalledWith('');
  });
});
