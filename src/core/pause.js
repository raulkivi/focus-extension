/** Epoch ms when a pause starting at `now` ends for `length` ('15m', '1h', 'tomorrow'). */
export function pauseEnd(now, length) {
  if (length === '15m') return now + 15 * 60000;
  if (length === '1h') return now + 60 * 60000;
  if (length === 'tomorrow') {
    const d = new Date(now);
    d.setHours(7, 0, 0, 0);
    // A pause starting at exactly 07:00 must not end at that same instant: the target has to be strictly after `now`.
    if (d.getTime() <= now) {
      d.setDate(d.getDate() + 1);
      d.setHours(7, 0, 0, 0);
    }
    return d.getTime();
  }
  throw new Error(`Unknown pause length: ${length}`);
}

/** True only while `pausedUntil` is a real number still ahead of `now`. */
export function isPaused(settings, now) {
  return typeof settings.pausedUntil === 'number' && now < settings.pausedUntil;
}

/** Whether the filter should act on the page right now. */
export function isFiltering(settings, now) {
  return Boolean(settings.enabled) && !isPaused(settings, now);
}

/** Whole minutes left in the current pause, rounded up; 0 when not paused. */
export function remainingMinutes(settings, now) {
  if (!isPaused(settings, now)) return 0;
  return Math.ceil((settings.pausedUntil - now) / 60000);
}

const BUTTON_LABELS = { '15m': 'Pause 15 min', '1h': 'Pause 1 hour', tomorrow: 'Pause until tomorrow' };

/** Shared by the popup and the focus bar so both offer the same pause wording. */
export function pauseButtonLabel(length) {
  if (!Object.hasOwn(BUTTON_LABELS, length)) throw new Error(`Unknown pause length: ${length}`);
  return BUTTON_LABELS[length];
}
