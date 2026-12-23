// Shows the number of hidden videos on the toolbar badge, per tab, and runs the optional on-device AI for all tabs.
import { badgeText } from '../core/badge.js';
import { CLASSIFY_PORT, serveClassifyPort } from '../core/classifyPort.js';
import { TopicClassifier } from '../core/topicClassifier.js';

const classifier = new TopicClassifier({
  getModel: () => globalThis.LanguageModel,
  setTimer: (fn, ms) => setTimeout(fn, ms),
  clearTimer: (handle) => clearTimeout(handle),
});

// Content scripts connect only while the AI switch is on.
chrome.runtime.onConnect.addListener((port) => {
  if (port.name === CLASSIFY_PORT) serveClassifyPort(port, (request, signal) => classifier.classify(request, signal));
});

chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type !== 'hidden-count' || sender.tab?.id == null) return;
  chrome.action.setBadgeBackgroundColor({ tabId: sender.tab.id, color: '#5f6368' });
  chrome.action.setBadgeText({ tabId: sender.tab.id, text: badgeText(message.count) });
});

// Offer topic setup right after a fresh install (not on updates or reloads).
chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') chrome.tabs.create({ url: chrome.runtime.getURL('welcome.html') });
});
