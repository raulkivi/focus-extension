import { explainVideo } from '../core/explain.js';

// The title test never asks for the label, so a human-only match can only be conditional.
const HUMAN_ONLY_NOTE = ' Hidden if YouTube labels the video as made with AI.';

const DETAILS = {
  topic: ({ topicName, keyword, humanOnly }) =>
    `Matches ${topicName} through the keyword “${keyword}”.${humanOnly ? HUMAN_ONLY_NOTE : ''}`,
  allowed: () => 'You always show this channel.',
  blocked: () => 'You always hide this channel.',
  'no-topics': () => 'No topic is active, so only channels you always hide are filtered.',
  'no-match': () => 'No active topic matches. Add a keyword if this should stay.',
};

/** User-facing verdict copy for the "Test a video title" aside. */
export function titleVerdict(settings, video) {
  const why = explainVideo(settings, video);
  if (!why) return { state: 'empty', title: 'Type a title', detail: 'The result appears here.' };
  // The feed asks the AI only after a keyword miss, and its answer is not known here.
  if (why.reason === 'no-match' && settings.aiFallback) {
    return {
      state: 'hidden', title: 'Hidden, unless the AI keeps it',
      detail: 'No active topic matches by keyword. If the on-device AI is ready, it checks the video and may keep it.',
    };
  }
  const detail = DETAILS[why.reason](why);
  return why.keep
    ? { state: 'kept', title: 'Stays in your feed', detail }
    : { state: 'hidden', title: 'Hidden', detail };
}
