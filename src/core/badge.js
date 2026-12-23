const MAX_SHOWN = 999;

/** Toolbar badge text for a hidden-item count; anything but a positive integer clears the badge. */
export function badgeText(count) {
  if (!Number.isInteger(count) || count <= 0) return '';
  // The badge fits about four characters.
  return count > MAX_SHOWN ? `${MAX_SHOWN}+` : String(count);
}
