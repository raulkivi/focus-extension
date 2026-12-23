import { describe, it, expect, beforeEach } from 'vitest';
import { AttributeLabeler, LABEL_ATTR } from '../../src/content/labeler.js';

const STYLE = 'style[data-youtube-focus-labels]';

describe('AttributeLabeler', () => {
  let labeler, a, b;
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '<div id="a"></div><div id="b"></div>';
    a = document.getElementById('a');
    b = document.getElementById('b');
    labeler = new AttributeLabeler(document);
  });

  it('leaves the page untouched until there is a label', () => {
    const before = document.documentElement.outerHTML;
    labeler.apply(document, new Map());
    expect(document.documentElement.outerHTML).toBe(before);
  });

  it('labels, updates and removes to match the given map', () => {
    labeler.apply(document, new Map([[a, 'Rust'], [b, 'Chess']]));
    expect([a, b].map((e) => e.getAttribute(LABEL_ATTR))).toEqual(['Rust', 'Chess']);
    labeler.apply(document, new Map([[a, 'No topic matches']]));
    expect(a.getAttribute(LABEL_ATTR)).toBe('No topic matches');
    expect(b.hasAttribute(LABEL_ATTR)).toBe(false);
  });

  it('restores the page exactly when the labels go', () => {
    const before = document.documentElement.outerHTML;
    labeler.apply(document, new Map([[a, 'Rust']]));
    expect(document.querySelectorAll(STYLE)).toHaveLength(1);
    labeler.apply(document, new Map());
    expect(document.documentElement.outerHTML).toBe(before);
  });

  it('keeps user text in the attribute, never in HTML or CSS', () => {
    const name = '"; } <img src=x onerror=alert(1)> </style>';
    labeler.apply(document, new Map([[a, name]]));
    expect(a.getAttribute(LABEL_ATTR)).toBe(name);
    expect(a.childNodes).toHaveLength(0);
    expect(document.querySelector('img')).toBe(null);
    expect(document.querySelector(STYLE).textContent).not.toContain('onerror');
    expect(document.querySelector(STYLE).textContent).toContain(`content: attr(${LABEL_ATTR})`);
  });

  it('writes nothing when the labels are unchanged', () => {
    labeler.apply(document, new Map([[a, 'Rust']]));
    const observer = new MutationObserver(() => {});
    observer.observe(document.documentElement, { attributes: true, childList: true, subtree: true });
    labeler.apply(document, new Map([[a, 'Rust']]));
    expect(observer.takeRecords()).toEqual([]);
  });
});
