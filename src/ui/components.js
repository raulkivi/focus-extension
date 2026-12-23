import { h } from './dom.js';

/** Accessible on/off toggle; the caller re-renders with the new `checked`. */
export function switchButton({ checked, label, onToggle }) {
  return h('button', {
    type: 'button', className: 'switch', role: 'switch',
    'aria-checked': String(!!checked), 'aria-label': label, onClick: () => onToggle(),
  }, h('span', { className: 'switch-track' }, h('span', { className: 'switch-knob' })));
}

/** Toggle button (or a plain label without `onToggle`), optionally paired with a remove button in one pill. */
export function chip({ label, pressed, onToggle, onRemove }) {
  return h('span', { className: 'chip' },
    onToggle ? h('button', {
      type: 'button', className: 'chip-toggle', 'aria-pressed': String(!!pressed), onClick: () => onToggle(),
    }, label) : h('span', { className: 'chip-label' }, label),
    onRemove ? h('button', {
      type: 'button', className: 'chip-remove', 'aria-label': `Remove ${label}`, onClick: () => onRemove(),
    }, '×') : null);
}

export function card(...children) {
  return h('section', { className: 'card' }, ...children);
}

export function sectionTitle(text) {
  return h('h2', { className: 'section-title' }, text);
}

const SVG_NS = 'http://www.w3.org/2000/svg';

const ICONS = {
  settings: [
    ['circle', { cx: '12', cy: '12', r: '3' }],
    ['path', { d: 'M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z' }],
  ],
};

/** Inline SVG icon by name; SVG needs createElementNS, so `h()` cannot build it. */
export function icon(name) {
  if (!Object.hasOwn(ICONS, name)) throw new Error(`Unknown icon: ${name}`);
  const shapes = ICONS[name];
  const svg = document.createElementNS(SVG_NS, 'svg');
  const attrs = {
    width: '20', height: '20', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
    'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true',
  };
  for (const [key, value] of Object.entries(attrs)) svg.setAttribute(key, value);
  for (const [tag, shapeAttrs] of shapes) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(shapeAttrs)) el.setAttribute(key, value);
    svg.append(el);
  }
  return svg;
}
