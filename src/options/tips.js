// Tooltips of the options page's controls; the ones shared with other pages are in ui/tips.js.
export { topicStateTip as topicSwitchTip, deleteTopicTip, surfaceTip } from '../ui/tips.js';

export const NAME_CHIP_TIP = 'The topic name always counts as a keyword';

export const removeKeywordTip = (keyword) => `Remove the keyword ${keyword}`;

export const humanOnlyTip = ({ name, humanOnly }) => (humanOnly
  ? `On: videos of ${name} that YouTube labels as made with AI are hidden`
  : `Off: AI-labelled videos of ${name} are treated like any other`);

export const moveChannelTip = (name, rule) => `Move ${name} to ${rule === 'allow' ? 'Always show' : 'Always hide'}`;

export const removeChannelTip = (name) => `Take ${name} off the list; your topics decide again`;
