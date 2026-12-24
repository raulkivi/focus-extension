/**
 * Deletes the list of checked videos once no topic is "human-made only", because nothing uses it any more.
 * A human-only topic that is merely switched off keeps the list. `cache` is `{ clear() }`.
 */
export async function clearUnusedLabels({ topics }, cache) {
  if (!topics.some((t) => t.humanOnly)) await cache.clear();
}
