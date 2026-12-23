/**
 * Wraps async UI actions so a rejection (e.g. a chrome.storage.sync quota error)
 * is shown through `report(message)` instead of failing silently.
 * A successful action clears the previous report with `report('')`.
 */
export function reportingErrors(report) {
  return (action) => async (...args) => {
    try {
      const result = await action(...args);
      report('');
      return result;
    } catch (e) {
      report(e instanceof Error ? e.message : String(e));
    }
  };
}
