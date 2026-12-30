// Floating pill at the bottom left, in a shadow root so YouTube's CSS can't reach it.
import { pauseButtonLabel } from '../core/pause.js';

// Tooltips live in one place so the copy can be reviewed together. The dismiss tip
// says "reloads" because the bar stays hidden until the content script restarts;
// YouTube's in-app navigation does not bring it back.
const TIPS = Object.freeze({
  show: 'Show the hidden videos dimmed on this tab',
  hide: 'Hide them again',
  pause: 'Turn focus off for a while. It comes back by itself; set the length in the settings',
  resume: 'Turn focus back on now',
  dismiss: 'Hide this bar until the page reloads',
});

const CSS = `
.bar {
  --accent: #3F3CBB; --accent-soft: #ECEBFA; --accent-ink: #2E2B9E;
  --ink: #1C1B3A; --muted: #5B5A7A; --line: #E3E2EE; --surface: #fff;
  --pause-bg: #FFF4E0; --pause-ink: #5C3300; --pause-line: #F0C98C;
  display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px;
  max-width: min(760px, calc(100vw - 32px)); box-sizing: border-box; padding: 6px 6px 6px 16px;
  font: 14px/1.4 system-ui, sans-serif; color: var(--ink);
  background: var(--surface); border: 1px solid var(--line); border-radius: 24px;
  box-shadow: 0 4px 16px rgba(0,0,0,.18);
}
.bar.paused { background: var(--pause-bg); color: var(--pause-ink); border-color: var(--pause-line); }
.text { flex: 1 1 auto; }
button {
  min-height: 44px; min-width: 44px; padding: 0 14px; cursor: pointer;
  font: inherit; color: var(--accent-ink); background: transparent;
  border: 1px solid var(--line); border-radius: 999px;
}
.paused button { color: var(--pause-ink); border-color: var(--pause-line); }
button[aria-pressed="true"] { background: var(--accent-soft); font-weight: 600; }
button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.dismiss { padding: 0; border: 0; color: var(--muted); font-size: 18px; }
@media (prefers-color-scheme: dark) {
  .bar {
    --accent: #A5A3FF; --accent-soft: #2A2958; --accent-ink: #C4C2FF;
    --ink: #ECEBFA; --muted: #A9A8C8; --line: #3A3960; --surface: #1D1C3D;
    --pause-bg: #3A2A0E; --pause-ink: #FFE2B0; --pause-line: #7A5A1E;
  }
}
`;

function el(doc, tag, attrs = {}, text) {
  const node = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text !== undefined) node.textContent = text;
  return node;
}

// The browser sets `isTrusted` only for real input (mouse, touch, keyboard, assistive technology); a script cannot fake it.
const isTrustedEvent = (event) => event.isTrusted;

export class FocusBar {
  /** `isUserEvent(event)` tells the user's clicks from those made by YouTube's own scripts, which are ignored. */
  constructor(doc, { onReveal, onPause, onResume, onDismiss }, { isUserEvent = isTrustedEvent } = {}) {
    this.doc = doc;
    this.isUserEvent = isUserEvent;
    this.cb = { onReveal, onPause, onResume, onDismiss };
    this.host = null;
    this.content = null;
    this.dismissed = false;
    this.lastKey = null;
  }

  render(view) {
    const visible = !this.dismissed && this.#qualifies(view);
    const key = visible ? JSON.stringify(view) : 'hidden';
    if (key === this.lastKey) return;
    this.lastKey = key;
    if (!visible) {
      if (this.host) this.host.hidden = true;
      return;
    }
    this.#mount();
    this.host.hidden = false;
    this.content.replaceChildren(this.#build(view));
  }

  remove() {
    this.host?.remove();
    this.host = null;
    this.content = null;
    this.dismissed = false;
    this.lastKey = null;
  }

  #qualifies(view) {
    if (!view.focusBar) return false;
    if (view.mode === 'paused') return true;
    return view.mode === 'on' && view.count > 0;
  }

  // The only light-DOM write; later renders stay inside the shadow root.
  #mount() {
    if (this.host) return;
    this.host = el(this.doc, 'div', { 'data-youtube-focus-bar': '' });
    this.host.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:2147483000;';
    const root = this.host.attachShadow({ mode: 'open' });
    this.content = el(this.doc, 'div');
    root.append(el(this.doc, 'style', {}, CSS), this.content);
    this.doc.body.append(this.host);
  }

  #build(view) {
    const paused = view.mode === 'paused';
    const bar = el(this.doc, 'div', { class: paused ? 'bar paused' : 'bar', role: 'region', 'aria-label': 'Focus bar' });
    const text = el(this.doc, 'span', { class: 'text' });
    if (paused) {
      text.append(el(this.doc, 'strong', {}, 'Focus paused.'), ` Every video is visible. ${view.resumeLabel}.`);
      bar.append(text, this.#button('Resume focus', { title: TIPS.resume }, () => this.cb.onResume()));
    } else {
      text.append(el(this.doc, 'strong', {}, `${view.title}.`), ` ${view.count} ${view.countLabel}.`);
      bar.append(
        text,
        this.#button(
          view.revealed ? 'Hide them' : 'Show them',
          { 'aria-pressed': String(view.revealed), title: view.revealed ? TIPS.hide : TIPS.show },
          () => this.cb.onReveal(!view.revealed),
        ),
        this.#button(pauseButtonLabel(view.pauseLength), { title: TIPS.pause }, () => this.cb.onPause()),
      );
    }
    bar.append(this.#button('×', { class: 'dismiss', 'aria-label': 'Hide focus bar for this page', title: TIPS.dismiss }, () => {
      this.dismissed = true;
      this.host.hidden = true;
      this.cb.onDismiss();
    }));
    return bar;
  }

  #button(label, attrs, onClick) {
    const b = el(this.doc, 'button', { type: 'button', ...attrs }, label);
    b.addEventListener('click', (event) => {
      if (this.isUserEvent(event)) onClick();
    });
    return b;
  }
}
