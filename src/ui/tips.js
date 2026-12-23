// Tooltips of controls that more than one extension page has.

/** Tooltip of the control that pauses or resumes a topic. */
export const topicStateTip = ({ name, enabled }) => (enabled
  ? `${name} is active. Click to pause this topic`
  : `${name} is paused. Click to make it active`);

/** Tooltip of a topic's delete control. */
export const deleteTopicTip = (name) => `Delete the topic ${name} and its keywords`;

/** Tooltips of a popup topic chip's two buttons; the chip has nothing else to show "Human-made only" with. */
export function topicTips(topic) {
  const state = topicStateTip(topic);
  return {
    toggle: topic.humanOnly ? `${state}. Human-made only: videos labelled AI are hidden.` : state,
    remove: deleteTopicTip(topic.name),
  };
}

/** Tooltip of a "Filter on" control; the Shorts one hides rather than filters, so it has its own wording. */
export function surfaceTip(name, label, on) {
  if (name === 'shorts') {
    return on ? 'Shorts are hidden. Click to show them' : 'Shorts are shown. Click to hide them';
  }
  return on ? `${label} is filtered. Click to stop filtering it` : `${label} is not filtered. Click to filter it`;
}

/** Tooltip of a topic pack button. */
export const packTip = (name) => `Add the topic ${name} with its starter keywords`;
