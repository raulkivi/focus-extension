import { describe, it, expect, beforeEach } from 'vitest';
import { AttributeHider, HIDDEN_ATTR } from '../../src/content/hider.js';

describe('AttributeHider', () => {
  let hider;
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '<div id="a"></div>';
    hider = new AttributeHider(document);
  });

  it('injects its stylesheet once', () => {
    new AttributeHider(document);
    expect(document.querySelectorAll('style[data-youtube-focus]')).toHaveLength(1);
    expect(document.head.textContent).toContain(`[${HIDDEN_ATTR}]`);
  });

  it('hides and shows elements', () => {
    const a = document.getElementById('a');
    hider.hide(a);
    expect(a.hasAttribute(HIDDEN_ATTR)).toBe(true);
    expect(hider.hiddenElements(document)).toEqual([a]);
    hider.show(a);
    expect(a.hasAttribute(HIDDEN_ATTR)).toBe(false);
    expect(hider.hiddenElements(document)).toEqual([]);
  });
});
