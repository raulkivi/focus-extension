import { SettingsStore } from '../core/settings.js';
import { chromeSyncStorage } from '../core/chromeStorage.js';
import { addTopic, removeTopic, toggleTopic, toggleSurface } from '../core/topicOps.js';
import { addChannel, clearChannel } from '../core/channels.js';
import { pauseEnd, pauseButtonLabel } from '../core/pause.js';
import { TOPIC_PACKS, applyPacks } from '../core/packs.js';
import { h } from '../ui/dom.js';
import { reportingErrors } from '../ui/errors.js';
import { switchButton, chip, card, sectionTitle, icon, helpLink, undoRow } from '../ui/components.js';
import { TopicUndo } from '../ui/topicUndo.js';
import { topicTips, surfaceTip, packTip } from '../ui/tips.js';
import { popupModel, channelModel } from './model.js';

const SURFACES = [
  ['home', 'Home feed'],
  ['search', 'Search'],
  ['watch', 'Up next'],
  ['shorts', 'Hide Shorts'],
];
const store = new SettingsStore(chromeSyncStorage());
const safely = reportingErrors((message) => { document.getElementById('save-error').textContent = message; });
const update = (fn) => safely(() => store.update(fn));
// Outlives re-renders, so the Undo offer stays for as long as the popup is open.
const undo = new TopicUndo();

async function activeTab() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    return tab ?? null;
  } catch {
    return null;
  }
}

/** Reply of the active tab's content script; null when the tab is not YouTube or does not answer. */
async function askTab(type) {
  try {
    const tab = await activeTab();
    return (await chrome.tabs.sendMessage(tab.id, { type })) ?? null;
  } catch {
    return null;
  }
}

const header = (tips) => h('header', { className: 'popup-header' },
  h('h1', {}, 'Focus'),
  h('button', {
    type: 'button', className: 'icon-button', 'aria-label': 'Open settings', title: tips.settings,
    onClick: () => chrome.runtime.openOptionsPage(),
  }, icon('settings')));

function focusCard(settings, model, tab) {
  const reveal = safely(async () => {
    const active = await activeTab();
    await chrome.tabs.sendMessage(active.id, { type: 'set-reveal', revealed: !tab.revealed });
    await refresh();
  });
  return card(
    h('div', { className: 'card-head' },
      h('div', {}, h('h2', { className: 'card-title' }, model.title), h('p', { className: 'card-sub' }, model.subtitle)),
      switchButton({
        checked: settings.enabled, label: 'Focus mode', title: model.tips.focusSwitch,
        onToggle: update((s) => ({ ...s, enabled: !s.enabled })),
      })),
    // No YouTube tab, no number: a placeholder dash reads as a stray rule.
    model.count == null ? null : h('p', { className: 'big-count' }, String(model.count)),
    h('p', { className: 'count-label' }, model.countLabel),
    h('div', { className: 'actions' },
      tab ? h('button', { type: 'button', className: 'reveal', title: model.tips.reveal, onClick: reveal }, model.revealLabel) : null,
      h('button', {
        type: 'button', className: 'pause', title: model.tips.pause,
        onClick: update((s) => ({ ...s, pausedUntil: pauseEnd(Date.now(), s.pauseLength) })),
      }, pauseButtonLabel(settings.pauseLength))));
}

function pausedCard(model) {
  return h('section', { className: 'card paused' },
    h('h2', { className: 'card-title' }, model.title),
    h('p', { className: 'card-sub' }, `${model.resumeLabel}. ${model.subtitle}`),
    h('button', {
      type: 'button', className: 'resume', title: model.tips.resume, onClick: update((s) => ({ ...s, pausedUntil: null })),
    }, 'Resume focus now'));
}

function undoOffer(settings) {
  const deleted = undo.pending(settings);
  return deleted && undoRow({ name: deleted.topic.name, onUndo: safely(async () => {
    await store.update((s) => undo.restore(s));
    undo.clear(); // only after the write: a failed Undo can be tried again
  }) });
}

function topicsSection(settings) {
  const input = h('input', { type: 'text', name: 'topic', placeholder: 'Add a topic', 'aria-label': 'New topic' });
  const add = update((s) => addTopic(s, { name: input.value }));
  return h('section', {},
    sectionTitle('Topics'),
    h('div', { className: 'chips' }, settings.topics.map((t) => {
      const tips = topicTips(t);
      return chip({
        label: t.name, pressed: t.enabled, toggleTitle: tips.toggle, removeTitle: tips.remove,
        onToggle: update((s) => toggleTopic(s, t.id)),
        onRemove: update((s) => {
          undo.remember(s, t.id);
          return removeTopic(s, t.id);
        }),
      });
    })),
    undoOffer(settings),
    h('form', { className: 'quick-add', onSubmit: (e) => { e.preventDefault(); add(); } }, input, h('button', { type: 'submit' }, 'Add')));
}

function channelSection(settings, channel) {
  const model = channelModel(settings, channel);
  return model && h('section', { className: 'this-channel' },
    sectionTitle('This channel'),
    h('p', { className: 'channel-name' }, model.name),
    h('div', { className: 'surface-grid' }, model.options.map(({ rule, label, pressed, tip }) =>
      h('button', {
        type: 'button', className: 'surface', 'aria-pressed': String(pressed), title: tip,
        onClick: update((s) => (pressed ? clearChannel(s, channel) : addChannel(s, { ...channel, rule }))),
      }, label))));
}

function surfacesSection(settings) {
  return h('section', {},
    sectionTitle('Filter on'),
    h('div', { className: 'surface-grid' }, SURFACES.map(([name, label]) => {
      const on = !!settings.surfaces[name];
      return h('button', {
        type: 'button', className: 'surface', 'aria-pressed': String(on), title: surfaceTip(name, label, on),
        onClick: update((s) => toggleSurface(s, name)),
      }, label);
    })));
}

function firstRunCard(model) {
  return h('section', { id: 'first-run' },
    card(
      h('h2', { className: 'card-title' }, model.title),
      h('p', { className: 'card-sub' }, model.subtitle),
      h('div', { className: 'chips' }, TOPIC_PACKS.slice(0, 6).map((p) => h('button', {
        type: 'button', className: 'pack', title: packTip(p.name), onClick: update((s) => applyPacks(s, [p.name])),
      }, '+ ', p.name))),
      h('button', {
        type: 'button', className: 'link-button', title: model.tips.browse,
        onClick: safely(() => chrome.tabs.create({ url: chrome.runtime.getURL('welcome.html') })),
      }, 'Browse topic packs')));
}

function render(settings, tab, channel) {
  const model = popupModel(settings, tab, Date.now());
  const body = [header(model.tips)];
  if (model.mode === 'firstrun') {
    // Deleting the last topic lands here, so the way back has to as well.
    body.push(undoOffer(settings), firstRunCard(model));
  } else {
    body.push(model.mode === 'paused' ? pausedCard(model) : focusCard(settings, model, tab), topicsSection(settings));
  }
  body.push(channelSection(settings, channel), surfacesSection(settings),
    h('footer', { className: 'popup-footer' }, helpLink('Help: how Focus works')));
  document.getElementById('app').replaceChildren(...body.filter(Boolean));
}

async function refresh() {
  render(...await Promise.all([store.load(), askTab('get-tab-state'), askTab('get-channel')]));
}

store.subscribe(refresh);
refresh();
