import { HIDDEN_ATTR, MODE_ATTR } from './hider.js';
import { STACKED_THUMBNAIL, STACK_OFFSET_PX } from './selectors.js';

export const LABEL_ATTR = 'data-youtube-focus-label';
const STYLE_ATTR = 'data-youtube-focus-labels';
const TOP_PX = 4;

// Every item starts with its thumbnail, whose top corner YouTube leaves free; 160px fits the narrowest
// sidebar thumbnail seen live (200px, December 2026).
// A stacked thumbnail starts lower, so its label moves down with it.
// The dim rule moves the fading from the item to its children, because a label cannot be more opaque than its item.
const CSS = `
[${LABEL_ATTR}] { position: relative; }
[${LABEL_ATTR}]::after {
  content: attr(${LABEL_ATTR});
  position: absolute; top: ${TOP_PX}px; inset-inline-start: 4px; z-index: 1; pointer-events: none;
  box-sizing: border-box; max-width: min(160px, calc(100% - 8px)); padding: 2px 6px;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font: 500 12px/16px Roboto, Arial, sans-serif; color: #fff; background: #1C1B3A;
  border-radius: 4px; box-shadow: 0 0 0 1px rgba(255, 255, 255, .35);
}
[${LABEL_ATTR}]:has(> ${STACKED_THUMBNAIL})::after { top: ${TOP_PX + STACK_OFFSET_PX}px; }
html[${MODE_ATTR}="dim"] [${HIDDEN_ATTR}][${LABEL_ATTR}] { opacity: 1 !important; }
html[${MODE_ATTR}="dim"] [${HIDDEN_ATTR}][${LABEL_ATTR}] > * { opacity: 0.45 !important; }
`;

/**
 * Shows a small text on elements through an attribute that a stylesheet draws.
 * No child nodes are added, so YouTube's recycling and the page observer are not disturbed.
 */
export class AttributeLabeler {
  constructor(doc = document) {
    this.doc = doc;
    this.style = null;
  }

  /** Make the labels under `root` exactly those in `labels` (Map of element to text). */
  apply(root, labels) {
    for (const el of root.querySelectorAll(`[${LABEL_ATTR}]`)) {
      if (!labels.has(el)) el.removeAttribute(LABEL_ATTR);
    }
    for (const [el, text] of labels) {
      if (el.getAttribute(LABEL_ATTR) !== text) el.setAttribute(LABEL_ATTR, text);
    }
    this.#toggleStyle(labels.size > 0);
  }

  // The stylesheet exists only while there are labels, so without them the page is untouched.
  #toggleStyle(needed) {
    if (needed === Boolean(this.style)) return;
    if (needed) {
      this.style = this.doc.createElement('style');
      this.style.setAttribute(STYLE_ATTR, '');
      this.style.textContent = CSS;
      (this.doc.head ?? this.doc.documentElement).append(this.style);
    } else {
      this.style.remove();
      this.style = null;
    }
  }
}
