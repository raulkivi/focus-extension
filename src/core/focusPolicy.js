import { ChannelRules } from './channelRules.js';
import { KeywordMatcher } from './matcher.js';

const NO_FALLBACK = { topicFor: () => null };
const NO_LABELS = { isLabelled: () => null };

/**
 * Decides whether a video stays: blocked channel, then allowed channel, then topics, then the fallback.
 * Without an active topic only blocked channels go, so the feed is never emptied by accident.
 * `fallback.topicFor(video)` returns a topic id or null, and is asked only when no topic matches a title.
 * `labels.isLabelled(video)` returns true, false or null (not known), and is asked only for a topic in `humanOnlyIds`.
 * Only the first matching topic counts: a later, unrestricted match does not keep a labelled video.
 */
export class FocusPolicy {
  constructor({ channelRules, matcher, fallback = NO_FALLBACK, labels = NO_LABELS, humanOnlyIds = new Set() }) {
    this.channelRules = channelRules;
    this.matcher = matcher;
    this.fallback = fallback;
    this.labels = labels;
    this.humanOnlyIds = humanOnlyIds;
  }

  /** False when no video can be hidden, so a scan may skip them all. */
  get active() {
    return this.channelRules.hasBlocks || this.matcher.hasActiveTopics;
  }

  /** @returns {{keep: boolean, reason: 'blocked'|'allowed'|'topic'|'ai'|'ai-made'|'no-topics'|'no-match', topicId?: string, keyword?: string}} */
  decide(video) {
    const rule = this.channelRules.ruleFor(video);
    if (rule === 'block') return { keep: false, reason: 'blocked' };
    if (rule === 'allow') return { keep: true, reason: 'allowed' };
    if (!this.matcher.hasActiveTopics) return { keep: true, reason: 'no-topics' };
    const { matched, topicId, keyword } = this.matcher.match(video);
    if (matched) return this.#checkLabel(video, { keep: true, reason: 'topic', topicId, keyword });
    const aiTopicId = video.title ? this.fallback.topicFor(video) : null;
    if (!aiTopicId) return { keep: false, reason: 'no-match' };
    return this.#checkLabel(video, { keep: true, reason: 'ai', topicId: aiTopicId });
  }

  // An unknown label keeps the video: the rescan that follows the answer hides it if need be.
  #checkLabel(video, kept) {
    const { topicId } = kept;
    if (!this.humanOnlyIds.has(topicId) || this.labels.isLabelled(video) !== true) return kept;
    return { keep: false, reason: 'ai-made', topicId };
  }
}

export const createFocusPolicy = ({ topics, channels }, fallback, labels) => new FocusPolicy({
  channelRules: new ChannelRules(channels),
  matcher: new KeywordMatcher(topics),
  fallback,
  labels,
  humanOnlyIds: new Set(topics.filter((t) => t.humanOnly).map((t) => t.id)),
});
