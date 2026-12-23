import { nameKey } from './channels.js';

/** Index entries by `keyOf`; when several share a key, blocking wins. */
function rulesBy(channels, keyOf) {
  const rules = new Map();
  for (const channel of channels) {
    const key = keyOf(channel);
    if (key && rules.get(key) !== 'block') rules.set(key, channel.rule);
  }
  return rules;
}

/**
 * Looks up which list a video's channel is on. Same identity as `sameChannel`, but indexed,
 * because every scan asks this for every video on the page.
 */
export class ChannelRules {
  #byHandle;
  #byName;
  #byNameOnly;

  constructor(channels) {
    this.#byHandle = rulesBy(channels, (c) => c.handle);
    this.#byName = rulesBy(channels, (c) => nameKey(c.name));
    this.#byNameOnly = rulesBy(channels.filter((c) => !c.handle), (c) => nameKey(c.name));
    this.hasBlocks = channels.some((c) => c.rule === 'block');
  }

  /** @param {{channel?: string, handle?: string | null}} video @returns {'allow' | 'block' | null} */
  ruleFor({ channel, handle }) {
    const key = nameKey(channel);
    if (handle) return this.#byHandle.get(handle) ?? this.#byNameOnly.get(key) ?? null;
    return this.#byName.get(key) ?? null;
  }
}
