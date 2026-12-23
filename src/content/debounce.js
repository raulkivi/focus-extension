/**
 * Run `fn` once calls have paused for `ms`. With `maxWait`, it also runs at
 * least every `maxWait` ms while calls keep coming (YouTube's DOM rarely rests).
 */
export function debounce(fn, ms, { maxWait = Infinity } = {}) {
  let timer = null;
  let firstCallAt = null;
  const flush = () => {
    clearTimeout(timer);
    timer = null;
    firstCallAt = null;
    fn();
  };
  return () => {
    const now = Date.now();
    firstCallAt ??= now;
    clearTimeout(timer);
    const wait = Math.min(ms, Math.max(0, firstCallAt + maxWait - now));
    timer = setTimeout(flush, wait);
  };
}
