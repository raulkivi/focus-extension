import { compilePhrase, normalizeText } from './text.js';

/**
 * Decides whether a video belongs to one of the enabled focus topics by
 * whole-word keyword matching on its title, channel and description.
 *
 * Any object with `match(video)` and `hasActiveTopics` can stand in for this
 * class, so the filter depends only on that shape.
 */
export class KeywordMatcher {
  constructor(topics) {
    this.rules = [];
    for (const topic of topics.filter((t) => t.enabled)) {
      for (const term of [topic.name, ...topic.keywords]) {
        const re = compilePhrase(term);
        if (re) this.rules.push({ topicId: topic.id, keyword: normalizeText(term.replace(/\*$/, '')), re });
      }
    }
  }

  get hasActiveTopics() {
    return this.rules.length > 0;
  }

  /** @param {{title?: string, channel?: string, description?: string}} video */
  match(video) {
    const fields = [video.title, video.channel, video.description].map(normalizeText).filter(Boolean);
    for (const rule of this.rules) {
      if (fields.some((f) => rule.re.test(f))) {
        return { matched: true, topicId: rule.topicId, keyword: rule.keyword };
      }
    }
    return { matched: false };
  }
}
