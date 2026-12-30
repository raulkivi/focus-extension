const HUMAN_ONLY = {
  one: 'imported topic is Human-made only: while it is on',
  many: 'imported topics are Human-made only: while they are on',
};
const HIDDEN = { one: 'imported channel is always hidden.', many: 'imported channels are always hidden.' };

const counted = (n, { one, many }) => `${n} ${n === 1 ? one : many}`;

/** Result line after a backup import. It names what the user might not expect: requests to YouTube and hidden channels. */
export function importReport({ added, skipped, humanOnlyTopics, hiddenChannels }) {
  const effects = [];
  if (humanOnlyTopics > 0) {
    effects.push(`${counted(humanOnlyTopics, HUMAN_ONLY)}, Focus requests the pages of matching videos from youtube.com.`);
  }
  if (hiddenChannels > 0) effects.push(counted(hiddenChannels, HIDDEN));
  const counts = `Imported ${added}, skipped ${skipped}`;
  return effects.length ? `${counts}. ${effects.join(' ')}` : counts;
}
