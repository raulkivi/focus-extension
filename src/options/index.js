import { SettingsStore } from '../core/settings.js';
import { chromeSyncStorage } from '../core/chromeStorage.js';
import { addTopic, removeTopic, toggleTopic, toggleHumanOnly, toggleSurface, setKeywords } from '../core/topicOps.js';
import { parseKeywords } from '../core/topics.js';
import { addChannel, moveChannel, removeChannel } from '../core/channels.js';
import { exportBackup, importBackup } from '../core/backup.js';
import { h } from '../ui/dom.js';
import { switchButton, chip, undoRow } from '../ui/components.js';
import { TopicUndo } from '../ui/topicUndo.js';
import { reportingErrors } from '../ui/errors.js';
import { titleVerdict } from '../ui/titleVerdict.js';
import { importReport } from '../ui/importReport.js';
import { ModelSetup } from '../ui/modelSetup.js';
import { downloadModel, modelState } from '../core/aiModel.js';
import {
  topicSwitchTip, deleteTopicTip, removeKeywordTip, humanOnlyTip, moveChannelTip, removeChannelTip, surfaceTip,
  NAME_CHIP_TIP,
} from './tips.js';

const store = new SettingsStore(chromeSyncStorage());
const $ = (id) => document.getElementById(id);
const safely = reportingErrors((message) => { $('save-error').textContent = message; });

const SURFACES = [
  ['home', 'Home feed', 'Recommendations on the YouTube start page'],
  ['search', 'Search results', 'Results for what you searched'],
  ['watch', 'Up next', 'Suggestions beside the video you are watching'],
  ['shorts', 'Hide Shorts', 'Shorts shelves and Shorts videos everywhere'],
];

const CHECKBOXES = ['focusBar', 'dimHidden', 'videoLabels', 'aiFallback'];

let current = null;
// Outlives re-renders, so the Undo offer stays for as long as the page is open.
const undo = new TopicUndo();

const modelSetup = new ModelSetup({
  model: {
    state: () => modelState(globalThis.LanguageModel),
    download: (onProgress) => downloadModel(globalThis.LanguageModel, onProgress),
  },
  onChange: ({ state, text, canDownload }) => {
    $('ai-status').dataset.state = state;
    $('ai-status').textContent = text;
    $('ai-download').hidden = !canDownload;
  },
  setTimer: (fn, ms) => setTimeout(fn, ms),
  clearTimer: (handle) => clearTimeout(handle),
});
$('ai-download').addEventListener('click', () => modelSetup.download());

const keyed = (el, key) => { el.dataset.key = key; return el; };
// Read keywords from the settings being updated, not the render-time snapshot, so concurrent edits are kept.
const keywordsOf = (settings, id) => settings.topics.find((t) => t.id === id)?.keywords ?? [];

const HUMAN_ONLY_HINT = 'Hides videos that YouTube labels as made with AI. To check, Focus requests each matching '
  + 'video\'s page from youtube.com.';

function humanOnlyRow(topic) {
  return h('div', { className: 'topic-human' },
    h('div', { className: 'opt-row-text' },
      h('strong', {}, 'Human-made only'),
      h('span', { className: 'opt-muted' }, HUMAN_ONLY_HINT)),
    keyed(switchButton({
      checked: topic.humanOnly, label: `${topic.name} human-made only`, title: humanOnlyTip(topic),
      onToggle: safely(() => store.update((s) => toggleHumanOnly(s, topic.id))),
    }), `human-${topic.id}`));
}

function topicCard(topic) {
  const nameChip = h('li', { className: 'kw-name', title: NAME_CHIP_TIP }, topic.name.toLowerCase());
  const keywordChips = topic.keywords.map((k) => h('li', {},
    chip({
      label: k, removeTitle: removeKeywordTip(k),
      onRemove: safely(() => store.update((s) => setKeywords(s, topic.id, keywordsOf(s, topic.id).filter((x) => x !== k)))),
    })));
  const input = keyed(h('input', {
    type: 'text', name: 'keyword', placeholder: 'Add a keyword',
    'aria-label': `Add a keyword to ${topic.name}`, autocomplete: 'off',
  }), `kw-${topic.id}`);
  const add = safely(() => store.update((s) => setKeywords(s, topic.id, [...keywordsOf(s, topic.id), ...parseKeywords(input.value)])));
  return h('li', { className: `topic card${topic.enabled ? '' : ' is-off'}` },
    h('div', { className: 'topic-head' },
      h('div', { className: 'topic-title' },
        h('h3', {}, topic.name),
        h('span', { className: 'opt-muted' }, `${topic.enabled ? 'Active' : 'Paused'} · ${topic.keywords.length + 1} keywords`)),
      keyed(switchButton({
        checked: topic.enabled, label: `${topic.name} active`, title: topicSwitchTip(topic),
        onToggle: safely(() => store.update((s) => toggleTopic(s, topic.id))),
      }), `sw-${topic.id}`),
      keyed(h('button', {
        type: 'button', className: 'icon-btn danger', 'aria-label': `Delete topic ${topic.name}`,
        title: deleteTopicTip(topic.name),
        onClick: safely(() => store.update((s) => {
          undo.remember(s, topic.id);
          return removeTopic(s, topic.id);
        })),
      }, 'Delete'), `del-${topic.id}`)),
    h('ul', { className: 'kw-list', 'aria-label': `${topic.name} keywords` }, nameChip, ...keywordChips),
    h('form', { className: 'kw-form', onSubmit: (e) => { e.preventDefault(); if (input.value.trim()) add(); } },
      input, h('button', { type: 'submit', className: 'accent-soft' }, 'Add')),
    humanOnlyRow(topic));
}

const MOVE_LABELS = { allow: 'Show instead', block: 'Hide instead' };

function channelRow(channel) {
  const other = channel.rule === 'allow' ? 'block' : 'allow';
  return h('li', {},
    h('span', { className: 'opt-channel-name' },
      h('strong', {}, channel.name), channel.handle ? h('span', { className: 'opt-muted' }, channel.handle) : null),
    keyed(h('button', {
      type: 'button', className: 'icon-btn', 'aria-label': `${MOVE_LABELS[other]}: ${channel.name}`,
      title: moveChannelTip(channel.name, other),
      onClick: safely(() => store.update((s) => moveChannel(s, channel.id, other))),
    }, MOVE_LABELS[other]), `ch-move-${channel.id}`),
    keyed(h('button', {
      type: 'button', className: 'icon-btn danger', 'aria-label': `Remove ${channel.name}`,
      title: removeChannelTip(channel.name),
      onClick: safely(() => store.update((s) => removeChannel(s, channel.id))),
    }, 'Remove'), `ch-del-${channel.id}`));
}

function renderChannels(channels) {
  for (const rule of ['allow', 'block']) {
    const rows = channels.filter((c) => c.rule === rule).map(channelRow);
    $(`channels-${rule}`).replaceChildren(...(rows.length ? rows : [h('li', { className: 'empty' }, 'No channels yet.')]));
  }
}

function renderUndo(settings) {
  const deleted = undo.pending(settings);
  if (!deleted) return $('topic-undo').replaceChildren();
  const row = undoRow({ name: deleted.topic.name, onUndo: safely(async () => {
    await store.update((s) => undo.restore(s));
    undo.clear(); // only after the write: a failed Undo can be tried again
  }) });
  // Keyed, so that a re-render caused elsewhere does not take the focus off Undo.
  keyed(row.querySelector('button'), 'undo');
  $('topic-undo').replaceChildren(row);
}

/** Snapshot of what the user is typing and where, so a re-render can put it back. */
function captureUi() {
  const drafts = {};
  document.querySelectorAll('input[data-key]').forEach((el) => { if (el.value) drafts[el.dataset.key] = el.value; });
  const a = document.activeElement;
  const focus = a?.dataset?.key
    ? { key: a.dataset.key, start: a.selectionStart ?? null, end: a.selectionEnd ?? null }
    : null;
  return { drafts, focus };
}

function restoreUi({ drafts, focus }) {
  for (const [key, value] of Object.entries(drafts)) {
    const el = document.querySelector(`input[data-key="${CSS.escape(key)}"]`);
    if (el) el.value = value;
  }
  if (!focus) return;
  const el = document.querySelector(`[data-key="${CSS.escape(focus.key)}"]`);
  if (!el) return;
  el.focus();
  if (focus.start != null && el.setSelectionRange) {
    try { el.setSelectionRange(focus.start, focus.end); } catch { /* not a text control */ }
  }
}

function renderVerdict() {
  if (!current) return;
  const v = titleVerdict(current, { title: $('probe').value, channel: $('probe-channel').value });
  $('verdict').dataset.state = v.state;
  $('verdict-title').textContent = v.title;
  $('verdict-detail').textContent = v.detail;
}

function render(settings) {
  current = settings;
  const ui = captureUi();
  $('topic-list').replaceChildren(
    ...(settings.topics.length ? settings.topics.map(topicCard) : [h('li', { className: 'empty' }, 'No topics yet. Add one below.')]),
  );
  renderUndo(settings);
  renderChannels(settings.channels);
  $('surfaces').replaceChildren(...SURFACES.map(([name, label, detail]) => h('div', { className: 'opt-row' },
    h('div', { className: 'opt-row-text' }, h('strong', {}, label), h('span', { className: 'opt-muted' }, detail)),
    keyed(switchButton({
      checked: settings.surfaces[name], label, title: surfaceTip(name, label, settings.surfaces[name]),
      onToggle: safely(() => store.update((s) => toggleSurface(s, name))),
    }), `surface-${name}`))));
  for (const radio of document.querySelectorAll('input[name=pauseLength]')) radio.checked = radio.value === settings.pauseLength;
  for (const name of CHECKBOXES) document.querySelector(`input[name=${name}]`).checked = settings[name];
  modelSetup.setEnabled(settings.aiFallback);
  restoreUi(ui);
  renderVerdict();
}

document.querySelectorAll('input[name=pauseLength]').forEach((radio) => radio.addEventListener('change', safely(() =>
  store.update((s) => ({ ...s, pauseLength: radio.value })))));
for (const name of CHECKBOXES) {
  const box = document.querySelector(`input[name=${name}]`);
  box.addEventListener('change', safely(() => store.update((s) => ({ ...s, [name]: box.checked }))));
}

for (const id of ['probe', 'probe-channel']) $(id).addEventListener('input', renderVerdict);

/** Submit handler that applies `add(settings, input)` and shows a rejected input beside the form. */
const addingWith = (add, readInput, errorId) => async (event) => {
  event.preventDefault();
  const form = event.target;
  const error = $(errorId);
  error.textContent = '';
  try {
    const input = readInput(form.elements);
    await store.update((s) => add(s, input)); // throws before writing when the input is invalid
    form.reset();
    form.elements.name.focus();
  } catch (e) {
    error.textContent = e.message;
  }
};

$('add-form').addEventListener('submit', addingWith(
  addTopic, (el) => ({ name: el.name.value, keywords: el.keywords.value }), 'add-error'));
$('channel-form').addEventListener('submit', addingWith(
  addChannel, (el) => ({ name: el.name.value, handle: el.handle.value, rule: el.rule.value }), 'channel-error'));

$('export-topics').addEventListener('click', safely(async () => {
  const url = URL.createObjectURL(new Blob([exportBackup(await store.load())], { type: 'application/json' }));
  const link = h('a', { href: url, download: 'youtube-focus-topics.json' });
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}));

const importFile = $('import-file');
$('import-topics').addEventListener('click', () => importFile.click());
// Not wrapped in safely(): its success path clears #save-error, which would hide the result message.
importFile.addEventListener('change', async () => {
  const file = importFile.files[0];
  if (!file) return;
  const report = $('save-error');
  try {
    const text = await file.text();
    let result;
    await store.update((s) => { result = importBackup(s, text); return result.settings; });
    report.textContent = importReport(result);
  } catch (e) {
    report.textContent = e instanceof Error ? e.message : String(e);
  } finally {
    importFile.value = '';
  }
});

store.subscribe(render);
store.load().then(render).catch((e) => { $('save-error').textContent = e.message; });
