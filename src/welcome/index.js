import { SettingsStore } from '../core/settings.js';
import { chromeSyncStorage } from '../core/chromeStorage.js';
import { TOPIC_PACKS } from '../core/packs.js';
import { WELCOME_SURFACES, addCustomPick, applyWelcome } from '../core/welcome.js';
import { h } from '../ui/dom.js';
import { reportingErrors } from '../ui/errors.js';
import { pickTip, skipTip } from './tips.js';

const store = new SettingsStore(chromeSyncStorage());
const $ = (id) => document.getElementById(id);
const safely = reportingErrors((message) => { $('save-error').textContent = message; });

const state = { custom: [], picked: [] };
const surfaces = Object.fromEntries(WELCOME_SURFACES.map((s) => [s.surface, s.on]));

const keywordsOf = (name) => TOPIC_PACKS.find((p) => p.name === name)?.keywords.join(', ') ?? 'your own topic, add keywords later';

function toggle(name) {
  state.picked = state.picked.includes(name) ? state.picked.filter((n) => n !== name) : [...state.picked, name];
  render();
}

function render() {
  const names = [...TOPIC_PACKS.map((p) => p.name), ...state.custom];
  // Rebuilding the cards drops focus; put it back so keyboard users can keep toggling.
  const focused = document.activeElement?.dataset?.pack;
  $('packs').replaceChildren(...names.map((name) => h('button', {
    type: 'button', className: 'pack-card', 'aria-pressed': String(state.picked.includes(name)),
    title: pickTip(name, state.picked.includes(name)), onClick: () => toggle(name),
  }, h('strong', {}, name), h('span', { className: 'pack-keywords' }, keywordsOf(name)))));
  [...$('packs').children].forEach((card, i) => { card.dataset.pack = names[i]; });
  if (focused) [...$('packs').children].find((card) => card.dataset.pack === focused)?.focus();
  $('picks').replaceChildren(...state.picked.map((name) => h('li', {}, name)));
  $('no-picks').hidden = state.picked.length > 0;
  $('start').disabled = state.picked.length === 0;
}

$('surfaces').append(...WELCOME_SURFACES.map(({ surface, label, on }) => h('label', {},
  h('input', { type: 'checkbox', checked: on, onChange: (e) => { surfaces[surface] = e.target.checked; } }), label)));

$('custom-form').addEventListener('submit', (event) => {
  event.preventDefault();
  Object.assign(state, addCustomPick(state, $('custom').value));
  $('custom').value = '';
  render();
});

$('start').addEventListener('click', safely(async () => {
  await store.update((s) => applyWelcome(s, { picked: state.picked, surfaces }));
  window.location.href = 'https://www.youtube.com/';
}));

$('skip').addEventListener('click', () => window.close());
// The markup's tooltip holds for a fresh install; settings synced or set earlier can change it.
safely(async () => { $('skip').title = skipTip(await store.load()); })();

render();
