export const HIDDEN_ATTR = 'data-youtube-focus-hidden';
export const MODE_ATTR = 'data-youtube-focus-mode';

const MODES = ['hide', 'dim'];

/**
 * Hides elements by marking them with an attribute a stylesheet acts on:
 * removed from layout in hide mode, faded in dim mode.
 */
export class AttributeHider {
  constructor(doc = document) {
    this.doc = doc;
    if (!doc.querySelector('style[data-youtube-focus]')) {
      const style = doc.createElement('style');
      style.setAttribute('data-youtube-focus', '');
      style.textContent = [
        `html[${MODE_ATTR}="hide"] [${HIDDEN_ATTR}] { display: none !important; }`,
        `html[${MODE_ATTR}="dim"] [${HIDDEN_ATTR}] { opacity: 0.45 !important; }`
      ].join('\n');
      (doc.head ?? doc.documentElement).appendChild(style);
    }
    this.setMode('hide');
  }

  setMode(mode) {
    if (!MODES.includes(mode)) {
      throw new Error(`Unknown hide mode: ${mode}`);
    }
    this.doc.documentElement.setAttribute(MODE_ATTR, mode);
  }

  hide(element) {
    element.setAttribute(HIDDEN_ATTR, '');
  }

  show(element) {
    element.removeAttribute(HIDDEN_ATTR);
  }

  hiddenElements(root) {
    return [...root.querySelectorAll(`[${HIDDEN_ATTR}]`)];
  }
}
