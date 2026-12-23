import { describe, it, expect, beforeEach } from 'vitest';
import { AttributeHider, HIDDEN_ATTR, MODE_ATTR } from '../../src/content/hider.js';

describe('AttributeHider modes', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.documentElement.removeAttribute('data-youtube-focus-mode');
    document.body.innerHTML = '<div id="a"></div>';
  });

  it('exports the mode attribute name', () => {
    expect(MODE_ATTR).toBe('data-youtube-focus-mode');
  });

  it('starts in hide mode', () => {
    new AttributeHider(document);
    expect(document.documentElement.getAttribute(MODE_ATTR)).toBe('hide');
  });

  it('switches between dim and hide', () => {
    const hider = new AttributeHider(document);
    hider.setMode('dim');
    expect(document.documentElement.getAttribute(MODE_ATTR)).toBe('dim');
    hider.setMode('hide');
    expect(document.documentElement.getAttribute(MODE_ATTR)).toBe('hide');
  });

  it('rejects unknown modes', () => {
    const hider = new AttributeHider(document);
    expect(() => hider.setMode('blur')).toThrow('Unknown hide mode: blur');
  });

  it('scopes hide and dim rules to the mode', () => {
    new AttributeHider(document);
    new AttributeHider(document);
    const styles = document.querySelectorAll('style[data-youtube-focus]');
    expect(styles).toHaveLength(1);
    const css = styles[0].textContent;
    expect(css).toContain(`html[${MODE_ATTR}="hide"] [${HIDDEN_ATTR}]`);
    expect(css).toMatch(/display:\s*none\s*!important/);
    expect(css).toContain(`html[${MODE_ATTR}="dim"] [${HIDDEN_ATTR}]`);
    expect(css).toMatch(/opacity:\s*0\.45\s*!important/);
  });

  it('keeps hide and show working', () => {
    const hider = new AttributeHider(document);
    const a = document.getElementById('a');
    hider.hide(a);
    expect(hider.hiddenElements(document)).toEqual([a]);
    hider.show(a);
    expect(hider.hiddenElements(document)).toEqual([]);
  });
});
