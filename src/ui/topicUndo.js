import { restoreTopic } from '../core/topicOps.js';

/** Remembers the last deleted topic for as long as the page is open, so that one click can put it back. */
export class TopicUndo {
  #deleted = null;

  /** Call with the settings that still hold the topic, before removing it. */
  remember(settings, id) {
    const index = settings.topics.findIndex((t) => t.id === id);
    this.#deleted = index < 0 ? null : { topic: settings.topics[index], index };
  }

  /** `{ topic, index }` of what can be restored, or null; a re-created topic counts as restored. */
  pending(settings) {
    if (!this.#deleted) return null;
    const { id, name } = this.#deleted.topic;
    const key = (text) => text.trim().toLowerCase();
    return settings.topics.some((t) => t.id === id || key(t.name) === key(name)) ? null : this.#deleted;
  }

  /** The settings with the topic back at its place; the same object when nothing is pending. */
  restore(settings) {
    const deleted = this.pending(settings);
    if (!deleted) return settings;
    // Not forgotten here: the write may fail, and Undo has to work a second time.
    return restoreTopic(settings, deleted.topic, deleted.index);
  }

  /** Drops what was remembered. */
  clear() {
    this.#deleted = null;
  }
}
