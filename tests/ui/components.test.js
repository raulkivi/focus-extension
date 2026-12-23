import { describe, it, expect, vi } from 'vitest';
import { switchButton, chip, card, sectionTitle, icon, helpLink, undoRow } from '../../src/ui/components.js';
import { HELP_URL } from '../../src/ui/help.js';

describe('switchButton', () => {
  it('renders a switch with aria state and label', () => {
    const el = switchButton({ checked: true, label: 'Hide distractions', onToggle: () => {} });
    expect(el.tagName).toBe('BUTTON');
    expect(el.type).toBe('button');
    expect(el.getAttribute('role')).toBe('switch');
    expect(el.getAttribute('aria-checked')).toBe('true');
    expect(el.getAttribute('aria-label')).toBe('Hide distractions');
    expect(el.querySelector('span')).not.toBeNull();
  });

  it('reports unchecked', () => {
    expect(switchButton({ checked: false, label: 'x', onToggle: () => {} }).getAttribute('aria-checked')).toBe('false');
  });

  it('calls onToggle once per click', () => {
    const onToggle = vi.fn();
    switchButton({ checked: false, label: 'x', onToggle }).click();
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('sets the tooltip only when given one', () => {
    const props = { checked: true, label: 'x', onToggle: () => {} };
    expect(switchButton({ ...props, title: 'Tip' }).getAttribute('title')).toBe('Tip');
    expect(switchButton(props).hasAttribute('title')).toBe(false);
  });
});

describe('chip', () => {
  it('sets tooltips on the toggle and remove buttons only when given', () => {
    const props = { label: 'Rust', pressed: true, onToggle: () => {}, onRemove: () => {} };
    const titles = (el) => [...el.querySelectorAll('button')].map((b) => b.getAttribute('title'));
    expect(titles(chip({ ...props, toggleTitle: 'T', removeTitle: 'R' }))).toEqual(['T', 'R']);
    expect(titles(chip(props))).toEqual([null, null]);
  });

  it('renders a pressed toggle button with the label', () => {
    const el = chip({ label: 'Rust', pressed: true, onToggle: () => {} });
    const [toggle] = el.querySelectorAll('button');
    expect(toggle.type).toBe('button');
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(toggle.textContent).toBe('Rust');
  });

  it('reports unpressed', () => {
    const el = chip({ label: 'Rust', pressed: false, onToggle: () => {} });
    expect(el.querySelector('button').getAttribute('aria-pressed')).toBe('false');
  });

  it('has no remove button without onRemove', () => {
    const el = chip({ label: 'Rust', pressed: true, onToggle: () => {} });
    expect(el.querySelectorAll('button')).toHaveLength(1);
    expect(el.textContent).toBe('Rust');
  });

  it('adds a labelled remove button and routes clicks', () => {
    const onToggle = vi.fn();
    const onRemove = vi.fn();
    const el = chip({ label: 'Rust', pressed: true, onToggle, onRemove });
    const [toggle, remove] = el.querySelectorAll('button');
    expect(remove.type).toBe('button');
    expect(remove.getAttribute('aria-label')).toBe('Remove Rust');
    toggle.click();
    expect([onToggle.mock.calls.length, onRemove.mock.calls.length]).toEqual([1, 0]);
    remove.click();
    expect([onToggle.mock.calls.length, onRemove.mock.calls.length]).toEqual([1, 1]);
  });

  it('renders a static label without onToggle, keeping the remove button', () => {
    const onRemove = vi.fn();
    const el = chip({ label: 'tokio', onRemove });
    const buttons = el.querySelectorAll('button');
    expect(buttons).toHaveLength(1);
    expect(buttons[0].getAttribute('aria-label')).toBe('Remove tokio');
    expect(el.querySelector('.chip-label').textContent).toBe('tokio');
    expect(el.querySelector('[aria-pressed]')).toBeNull();
    buttons[0].click();
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it('renders labels as text, not HTML', () => {
    const el = chip({ label: '<b>x</b>', pressed: false, onToggle: () => {}, onRemove: () => {} });
    expect(el.querySelector('b')).toBeNull();
    expect(el.querySelector('button').textContent).toBe('<b>x</b>');
    expect(el.querySelectorAll('button')[1].getAttribute('aria-label')).toBe('Remove <b>x</b>');
  });
});

describe('card', () => {
  it('wraps children in a card section', () => {
    const a = document.createElement('p');
    const el = card(a, 'text');
    expect(el.tagName).toBe('SECTION');
    expect(el.classList.contains('card')).toBe(true);
    expect(el.firstChild).toBe(a);
    expect(el.textContent).toBe('text');
  });
});

describe('sectionTitle', () => {
  it('sets text without parsing HTML', () => {
    const el = sectionTitle('<i>Topics</i>');
    expect(el.classList.contains('section-title')).toBe(true);
    expect(el.querySelector('i')).toBeNull();
    expect(el.textContent).toBe('<i>Topics</i>');
  });
});

describe('icon', () => {
  const SVG_NS = 'http://www.w3.org/2000/svg';

  it('returns an SVG element with the outline attributes', () => {
    const el = icon('settings');
    expect(el.namespaceURI).toBe(SVG_NS);
    expect(el.tagName).toBe('svg');
    expect(el.getAttribute('width')).toBe('20');
    expect(el.getAttribute('height')).toBe('20');
    expect(el.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(el.getAttribute('fill')).toBe('none');
    expect(el.getAttribute('stroke')).toBe('currentColor');
    expect(el.getAttribute('aria-hidden')).toBe('true');
  });

  it('draws with a circle and a path', () => {
    const el = icon('settings');
    expect(el.querySelector('circle')).not.toBeNull();
    expect(el.querySelector('path')).not.toBeNull();
  });

  it('throws for an unknown name', () => {
    expect(() => icon('nope')).toThrow('Unknown icon: nope');
    expect(() => icon('constructor')).toThrow('Unknown icon: constructor');
  });
});

describe('helpLink', () => {
  it('opens the user guide in a new tab without leaking the opener', () => {
    const el = helpLink();
    expect(el.tagName).toBe('A');
    expect(el.className).toBe('help-link');
    expect(el.getAttribute('href')).toBe(HELP_URL);
    expect(el.getAttribute('target')).toBe('_blank');
    expect(el.getAttribute('rel')).toBe('noopener noreferrer');
    expect(el.getAttribute('title')).toBe('Open the user guide in a new tab');
    expect(el.textContent).toBe('Help');
  });

  it('takes its label as text', () => {
    const el = helpLink('<b>How</b>');
    expect(el.querySelector('b')).toBeNull();
    expect(el.textContent).toBe('<b>How</b>');
  });
});

describe('undoRow', () => {
  it('announces the deleted topic and offers Undo', () => {
    const onUndo = vi.fn();
    const el = undoRow({ name: 'Rust', onUndo });
    expect(el.tagName).toBe('P');
    expect(el.className).toBe('undo-row');
    expect(el.getAttribute('role')).toBe('status');
    expect(el.textContent).toBe('Deleted “Rust”. Undo');
    const button = el.querySelector('button');
    expect(button.type).toBe('button');
    expect(button.className).toBe('link-button');
    expect(button.getAttribute('title')).toBe('Put the topic back with its keywords');
    button.click();
    expect(onUndo).toHaveBeenCalledTimes(1);
  });

  it('renders the name as text, not HTML', () => {
    const el = undoRow({ name: '<i>x</i>', onUndo: () => {} });
    expect(el.querySelector('i')).toBeNull();
  });
});
