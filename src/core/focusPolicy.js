import { ChannelRules } from './channelRules.js';
import { KeywordMatcher } from './matcher.js';

const NO_FALLBACK = { topicFor: () => null };

/**
 * Decides whether a video stays: blocked channel, then allowed channel, then topics, then the fallback.
 * Without an active topic only blocked channels go, so the feed is never emptied by accident.
 * `fallback.topicFor(video)` returns a topic id or null, and is asked only when no topic matches.
 */
export class FocusPolicy {
  constructor({ channelRules, matcher, fallback = NO_FALLBACK }) {
    this.channelRules = channelRules;
    this.matcher = matcher;
    this.fallback = fallback;
  }

  /** False when no video can be hidden, so a scan may skip them all. */
  get active() {
    return this.channelRules.hasBlocks || this.matcher.hasActiveTopics;
  }

  /** @returns {{keep: boolean, reason: 'blocked'|'allowed'|'topic'|'ai'|'no-topics'|'no-match', topicId?: string, keyword?: string}} */
  decide(video) {
    const rule = this.channelRules.ruleFor(video);
    if (rule === 'block') return { keep: false, reason: 'blocked' };
    if (rule === 'allow') return { keep: true, reason: 'allowed' };
    if (!this.matcher.hasActiveTopics) return { keep: true, reason: 'no-topics' };
    const { matched, topicId, keyword } = this.matcher.match(video);
    if (matched) return { keep: true, reason: 'topic', topicId, keyword };
    const aiTopicId = this.fallback.topicFor(video);
    return aiTopicId ? { keep: true, reason: 'ai', topicId: aiTopicId } : { keep: false, reason: 'no-match' };
  }

  shouldHide(video) {
    return !this.decide(video).keep;
  }
}

export const createFocusPolicy = ({ topics, channels }, fallback) =>
  new FocusPolicy({ channelRules: new ChannelRules(channels), matcher: new KeywordMatcher(topics), fallback });
