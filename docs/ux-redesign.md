# UX redesign: implementation tasks

Implements the owner's design mockups.

## Goals

1. A new install never shows an unfiltered or empty feed without guidance (first-run suggestions, welcome page).
2. Stepping away is a **pause that ends by itself**, not an Off switch you forget.
3. Hiding is visible: a count with a plain breakdown, a focus bar on YouTube, and **Show them** to peek.
4. Keywords are chips, and a **Test a video title** box explains matching.
5. The popup puts the switch, the count and the topics first; surface switches shrink to four toggles.

## Decisions

| Topic | Decision |
|---|---|
| Hidden count | A Shorts shelf counts as one item; videos inside a hidden shelf are not counted again. Reported as `{ videos, shelves }`. |
| Pause | Stored as `pausedUntil` (epoch ms) in settings. No `alarms` permission: the content script compares against the clock on each scan and sets a timer for the resume moment. |
| "Until tomorrow" | The next 07:00 local time after now. |
| Show them | Per tab, not persisted. Switches the hider to dim mode for that tab. |
| Dim instead of hide | A persisted setting `dimHidden` that uses the same dim mode on every tab. |
| Focus bar | A floating pill at the bottom left, in a shadow root. It needs no YouTube selectors and avoids the miniplayer (bottom right). This differs from the inline bar in the mockup. |
| Topic packs | A fixed list in the extension, with no network calls. |
| Welcome page | Opened by the background on `chrome.runtime.onInstalled` with `reason === 'install'`. `chrome.tabs.create` needs no permission. |
| Deferred | Topic tags on kept videos (Feed mockup): they would have to be injected into YouTube's recycled tiles. Tracked as UX-18; done later as video labels. |

## Data and messages after the redesign

Settings (`src/core/settings.js`), new fields in bold:

```js
{
  enabled: true,
  surfaces: { home, search, watch, shorts },
  topics: [{ id, name, keywords, enabled }],
  pausedUntil: null,        // number (epoch ms) or null
  pauseLength: '15m',       // '15m' | '1h' | 'tomorrow'
  focusBar: true,           // show the focus bar on YouTube
  dimHidden: false,         // dim instead of hide, on every tab
}
```

Messages:

| Type | From → to | Payload / reply |
|---|---|---|
| `hidden-count` | content → background | `{ count }`, where `count = videos + shelves` (badge) |
| `get-tab-state` | popup → content | reply `{ videos, shelves, revealed }` (replaces `get-hidden-count`) |
| `set-reveal` | popup → content | `{ revealed: boolean }`, reply `{ ok: true }` |

## Rules for every task

- Test first: write the failing test in `tests/`, then change `src/` (`CLAUDE.md`).
- `src/core/` and `src/content/` (except `index.js`) stay free of `chrome.*`.
- YouTube selectors only in `src/content/selectors.js`, with fixtures in `tests/fixtures/youtube.js`.
- Before committing: `npm test`, then `npm run build && npm run test:e2e`.
- **setup6 tasks** (local model): the orchestrator writes the acceptance tests first and keeps them out of the local agent's worktree. It hands over only the spec below, then runs the tests and the full suite outside the VM. After two failures the task moves to the Claude model named in brackets.

## Tasks

Complexity: low / medium / high. Model: **setup6** (local), Haiku, Sonnet or Opus.

### Wave 1: pure foundations (independent; run setup6 tasks one at a time)

#### UX-1 Settings schema: pause, focus bar, dim
- Complexity: low. Model: setup6 (fallback Sonnet). Depends on: none.
- Files: `src/core/settings.js`, `tests/core/settings.test.js`.
- Spec: add to `DEFAULT_SETTINGS` (frozen): `pausedUntil: null`, `pauseLength: '15m'`, `focusBar: true`, `dimHidden: false`.
  In `sanitize(raw)`:
  - `pausedUntil` is kept only if it is a finite number greater than 0, else `null`.
  - `pauseLength` is kept only if it is one of `'15m'`, `'1h'` or `'tomorrow'`, else `'15m'`.
  - `focusBar` and `dimHidden` are kept only if boolean, else the default.
- Acceptance: defaults are returned when nothing is stored. Invalid values (`'x'`, `-5`, `NaN`, `'2h'`, `1`) fall back to defaults. Valid values round-trip through `update()`. Existing tests pass.

#### UX-2 Pause logic
- Complexity: low. Model: setup6 (fallback Sonnet). Depends on: none.
- Files: `src/core/pause.js`, `tests/core/pause.test.js`.
- Spec (pure; `now` is epoch ms):
  - `pauseEnd(now, length)`:
    - `'15m'` returns `now + 15 * 60_000`; `'1h'` returns `now + 60 * 60_000`.
    - `'tomorrow'` returns the next 07:00 local time strictly after `now`.
    - Any other value throws `Error('Unknown pause length: <value>')`.
  - `isPaused(settings, now)`: true when `settings.pausedUntil` is a number and `now < settings.pausedUntil`.
  - `isFiltering(settings, now)`: `settings.enabled && !isPaused(settings, now)`.
  - `remainingMinutes(settings, now)`: `Math.ceil((pausedUntil - now) / 60_000)` while paused, else `0`.
- Acceptance: cover each length; 06:30 → 07:00 the same day; 07:00 → 07:00 the next day; 23:59 → 07:00 the next day; expired pause → not paused; `isFiltering` with `enabled: false`. Tests build `now` with `new Date(y, m, d, h, min).getTime()`, so they are independent of the time zone.

#### UX-3 Hidden count breakdown without double counting
- Complexity: medium. Model: Sonnet. Depends on: none.
- Files: `src/content/feedFilter.js`, `src/content/index.js`, `src/popup/index.js` (reply shape only), `tests/content/feedFilter.test.js`.
- Spec: `FeedFilter.scan(url)` returns `{ videos, shelves }`.
  - Shelf elements chosen from `SHORTS_SHELVES` count as shelves.
  - A video item inside an element already chosen for hiding is neither added nor counted.
  - `content/index.js` sends `hidden-count` with `count = videos + shelves` and answers `get-tab-state` with `{ videos, shelves, revealed: false }`. Keep answering `get-hidden-count` with `{ count }` until UX-7b lands.
- Acceptance: a home page with one Shorts shelf holding a short and two off-topic videos returns `{ videos: 2, shelves: 1 }`. Only the shelf's outer element carries the hidden attribute. The e2e test still passes.

#### UX-4 Dim mode in the hider
- Complexity: low. Model: setup6 (fallback Sonnet). Depends on: none.
- Files: `src/content/hider.js`, `tests/content/hider.test.js`.
- Spec: `AttributeHider` gets `setMode(mode)`, where `mode` is `'hide'` or `'dim'` (anything else throws `Error('Unknown hide mode: <mode>')`).
  - It sets `data-youtube-focus-mode="<mode>"` on `doc.documentElement`. The constructor sets `'hide'`.
  - The injected stylesheet becomes:
    - `html[data-youtube-focus-mode="hide"] [data-youtube-focus-hidden] { display: none !important; }`
    - `html[data-youtube-focus-mode="dim"] [data-youtube-focus-hidden] { opacity: 0.45 !important; }`
  - Export `MODE_ATTR = 'data-youtube-focus-mode'`.
- Acceptance: the stylesheet is still injected once; `setMode('dim')` sets the attribute; an invalid mode throws; `hide`/`show` are unchanged.

#### UX-6 UI tokens and shared components
- Complexity: medium. Model: Sonnet. Depends on: none.
- Files: `static/ui.css`, `src/ui/components.js`, `tests/ui/components.test.js`.
- Spec:
  - **Tokens:** `ui.css` defines tokens on `:root` taken from the mockups:
    - colors: `--accent #3F3CBB`, `--accent-ink #2E2B9E`, `--accent-soft #ECEBFA`, `--ink #1C1B3A`, `--muted #5B5A7A`, `--line #E3E2EE`, `--ground #F6F6FA`
    - pause colors: `--pause-bg #FFF4E0`, `--pause-ink #5C3300`, `--pause-line #F0C98C`
    - shape: radius 12/16 px; minimum target 44 px
    - a dark-mode set under `prefers-color-scheme: dark`
  - **Components** (`components.js`), built on `h()`:
    - `switchButton({ checked, label, onToggle })` renders `<button type="button" role="switch" aria-checked aria-label>`.
    - `chip({ label, pressed, onToggle, onRemove })` renders a toggle button with `aria-pressed`, plus a remove button with `aria-label="Remove <label>"` when `onRemove` is given.
    - `card(...children)`.
    - `sectionTitle(text)`.
- Acceptance (jsdom): roles and aria attributes are correct; clicking calls the callbacks once; no `innerHTML` is used.

#### UX-10a Explain a match
- Complexity: low. Model: setup6 (fallback Haiku). Depends on: none.
- Files: `src/core/explain.js`, `tests/core/explain.test.js`.
- Spec: `explainTitle(topics, title)` returns one of:
  - `{ kept: true, topicName, keyword }`, or `{ kept: false }`;
  - `null` when `title` normalizes to empty.
  It uses `new KeywordMatcher(topics).match({ title })` and looks up the topic name by `topicId`.
- Acceptance: `"Async Rust with Tokio"` with topic Rust (`tokio`) returns kept, topic `Rust`, keyword `rust`. The keyword is the first rule that matches, and rules are ordered name first. A disabled topic never matches. An empty title returns `null`.

#### UX-11 Topic packs
- Complexity: low. Model: setup6 (fallback Haiku). Depends on: none.
- Files: `src/core/packs.js`, `tests/core/packs.test.js`.
- Spec: export `TOPIC_PACKS` (frozen) with exactly these `{ name, keywords }` entries:

  | Name | Keywords |
  |---|---|
  | Rust programming | `rust`, `cargo`, `tokio`, `borrow checker` |
  | Chess | `openings`, `endgame`, `gambit*` |
  | Cooking | `recipe*`, `baking`, `knife skills` |
  | Guitar | `chords`, `fingerstyle`, `riff*` |
  | Fitness | `workout*`, `mobility`, `strength` |
  | Photography | `camera`, `lens*`, `lightroom` |
  | Machine learning | `pytorch`, `transformer*`, `llm*` |
  | History | `ancient`, `medieval`, `archaeolog*` |

  `applyPacks(settings, names, makeId)` adds each named pack as an enabled topic through `addTopic` (from `topicOps.js`). It skips names that already exist (any case) and ignores unknown names.
- Acceptance: adding two packs adds two topics with their keywords; adding twice does not duplicate; an unknown name is ignored; the input settings are not mutated.

#### UX-12a Backup format
- Complexity: low. Model: setup6 (fallback Sonnet). Depends on: none.
- Files: `src/core/backup.js`, `tests/core/backup.test.js`.
- Spec:
  - `exportTopics(settings)` returns `JSON.stringify({ app: 'youtube-focus', version: 1, topics: [{ name, keywords, enabled }] }, null, 2)`.
  - `importTopics(settings, text)` returns `{ settings, added, skipped }`. It parses JSON and requires `app === 'youtube-focus'` and `version === 1`; otherwise it throws `Error('Not a Focus backup')`.
  - It runs the topics through `sanitizeTopics`, then adds those whose name (any case) is new with fresh ids. Existing ones count as `skipped`.
- Acceptance: round trip into empty settings recreates the topics; duplicates are skipped and counted; malformed JSON and a wrong `app` throw the same message.

### Wave 2: behaviour

#### UX-5 Content script: pause, auto-resume, reveal, dim
- Complexity: medium. Model: Sonnet. Depends on: UX-1, UX-2, UX-3, UX-4.
- Files: `src/content/session.js` (new, no `chrome.*`), `src/content/index.js`, `tests/content/session.test.js`.
- Spec: `class FocusSession({ filter, hider, now, setTimer, clearTimer })` has these methods:
  - `apply(settings, url)` passes `{ ...settings, enabled: isFiltering(settings, now()) }` to the filter, sets the hider mode (`'dim'` when `revealed || settings.dimHidden`, else `'hide'`) and scans.
    - While paused, it schedules a single timer for `pausedUntil - now()` that re-applies.
    - It returns `{ videos, shelves, revealed }`.
  - `setRevealed(bool)`.
  - `state()`.

  `index.js` wires storage changes, the debounced scan, and the `get-tab-state`/`set-reveal` messages to the session.
- Acceptance (fake clock and timers):
  - Paused settings hide nothing and schedule one timer; the timer re-applies and hides again.
  - Reveal switches the mode to dim and back; `dimHidden` forces dim.
  - The badge total equals `videos + shelves`.

#### UX-7a Popup view model
- Complexity: low. Model: setup6 (fallback Sonnet). Depends on: UX-1, UX-2.
- Files: `src/popup/model.js`, `tests/popup/model.test.js`.
- Spec: `popupModel(settings, tab, now)`, where `tab` is `{ videos, shelves, revealed }` or `null` when the active tab is not YouTube. It returns `{ mode, title, subtitle, count, countLabel, revealLabel, resumeLabel }`. Copy is exact:
  - **Modes:** `mode` is `'firstrun'` when there are no topics, else `'paused'` when paused, else `'on'` when `enabled`, else `'off'`.
  - **On:** title `Focus is on`; subtitle `Showing <active names joined by ", ">`, or `No active topics` when none are active.
  - **Off:** title `Focus is off`; subtitle `All recommendations are visible`.
  - **Count:** `count` is `videos + shelves`, or `null` when `tab` is `null`.
  - **Count label:**
    - `tab` null: `Open YouTube to start filtering`.
    - Revealed: `off-topic items shown dimmed on this tab`.
    - Otherwise: `off-topic items hidden: <v> video(s), <s> Shorts shelf/shelves`. Use the singular for 1; omit a part that is 0; if both are 0, use `nothing hidden on this page`.
  - **Reveal label:** `revealLabel` is `Hide again` when revealed, else `Show them`.
  - **Resume label** (when paused): `Back on in <n> min`, or `Back on at 07:00` when `pauseLength === 'tomorrow'`.
- Acceptance: one case per mode and per count-label branch; singular and plural forms.

### Wave 3: screens

#### UX-7b Popup redesign
- Complexity: medium. Model: Sonnet. Depends on: UX-5, UX-6, UX-7a.
- Files: `src/popup/index.js`, `static/popup.html`, `static/ui.css`.
- Spec: lay out the "Popup · Focus on / Paused" boards:
  - header with a settings button (`chrome.runtime.openOptionsPage`);
  - focus card with the switch, the count, **Show them** (`set-reveal`) and **Pause <length>** (sets `pausedUntil = pauseEnd(now, pauseLength)`);
  - a paused card with **Resume focus now** (`pausedUntil: null`);
  - topic chips (toggle and remove), a quick-add field using `addTopic` (errors shown in `#save-error`), and a 2×2 grid of surface toggles.

  All writes go through `reportingErrors`. Retire `get-hidden-count`.
- Acceptance: update the e2e popup checks (active topics listed, count text, pause then resume restores hiding). Popup width is 360 px.

#### UX-8 Popup first run
- Complexity: low. Model: Haiku. Depends on: UX-7b, UX-11.
- Files: `src/popup/index.js`.
- Spec: in `mode === 'firstrun'`, show the "What do you come to YouTube for?" card. It has buttons for the first six `TOPIC_PACKS` names (applied with `applyPacks`) and a link **Browse topic packs** that opens `welcome.html`.
- Acceptance: an e2e check that a fresh profile shows the card and that one click adds a topic.

#### UX-9 Options page redesign with keyword chips and Test a title
- Complexity: medium. Model: Sonnet. Depends on: UX-6, UX-10a.
- Files: `src/options/index.js`, `static/options.html`, `static/ui.css`.
- Spec: lay out the "Options page" board:
  - **Sections:** Topics, Where to filter, Breaks, Backup, with anchor navigation.
  - **Topic cards:** a switch, a delete button, keyword chips (the name chip cannot be removed) and an add-keyword form using `setKeywords`.
  - **New topic:** a card with name and keywords fields.
  - **Test a video title:** an aside built on `explainTitle`, with copy `Stays in your feed` / `Matches <topic> through the keyword “<keyword>”.` or `Hidden` / `No active topic matches. Add a keyword if this should stay.`
  - **Where to filter:** switch rows with descriptions.
  - **Breaks:** the `pauseLength` radio group plus the `focusBar` and `dimHidden` checkboxes.
- Acceptance: the e2e options checks still pass (add topic, duplicate rejected), plus one check that typing a title updates the verdict.

#### UX-12b Backup UI
- Complexity: low. Model: Haiku. Depends on: UX-9, UX-12a.
- Files: `src/options/index.js`.
- Spec: **Export topics (.json)** downloads `youtube-focus-topics.json` through a `Blob` and an `<a download>`. **Import topics** uses a hidden `<input type="file" accept="application/json">`, reads it with `file.text()` and calls `importTopics`. It reports `Imported <added>, skipped <skipped>` or the error message in `#save-error`.
- Acceptance: an e2e check that importing a fixture file adds its topics.

#### UX-13 Welcome page
- Complexity: medium. Model: Sonnet. Depends on: UX-6, UX-11.
- Files: `static/welcome.html`, `src/welcome/index.js`, `build.mjs` (new entry), `src/background/index.js`, `tests/manifest.test.js` (only if a manifest field changes).
- Spec: lay out the "Welcome after install" board:
  - selectable pack cards (`aria-pressed`);
  - a custom topic field;
  - "Filter on" checkboxes, with search off by default on this page;
  - **Start focusing**, which saves through `applyPacks` and the surfaces, then navigates to `https://www.youtube.com/`;
  - **Start focusing** is disabled until a topic is picked;
  - **Skip** saves nothing and closes the tab.

  The background opens `welcome.html` on `onInstalled` with `reason === 'install'`.
- Acceptance: an e2e check that opens `welcome.html`, picks two packs, starts, and finds both topics stored.

#### UX-14 Focus bar on YouTube
- Complexity: medium. Model: Sonnet (Opus if shadow DOM or YouTube stacking issues show up). Depends on: UX-5, UX-7a.
- Files: `src/content/focusBar.js`, `src/content/index.js`, `tests/content/focusBar.test.js`.
- Spec: `class FocusBar(doc, { onReveal, onPause, onResume, onDismiss })` has these methods:
  - `render(view)` mounts once into a shadow root on a host `<div data-youtube-focus-bar>` appended to `doc.body`. The host is fixed at the bottom left with `z-index` 2147483000. `view` comes from `popupModel`.
  - `remove()`.

  It shows nothing when the mode is `off` or `firstrun`, when `focusBar` is false, when the count is 0 while not paused, or after dismissal on this page load. Its copy and buttons match the Feed board: **Show them / Hide them**, **Pause <length>**, **Resume focus**, and a dismiss button with `aria-label="Hide focus bar for this page"`.
- Acceptance (jsdom): renders inside the shadow root; each button calls its callback; mode `off` renders nothing; dismissal sticks until `remove()`. A live check on YouTube follows (no overlap with the masthead or the miniplayer); note the result in `PLAN.md`.

### Wave 4: finish

#### UX-16 End-to-end coverage
- Complexity: medium. Model: Sonnet. Depends on: UX-7b, UX-8, UX-9, UX-12b, UX-13, UX-14.
- Files: `e2e/smoke.mjs` (split into `e2e/*.mjs` if it passes about 150 lines).
- Spec: add checks for pause/resume, reveal (dimmed items visible), the focus bar counts, welcome flow, backup import, and a first-run popup on a fresh profile.
- Acceptance: `npm run build && npm run test:e2e` passes locally and in CI.

#### UX-17 Docs, diagram and visuals
- Complexity: low. Model: Sonnet. Depends on: UX-16.
- Files: `docs/architecture.md` (+ `docs/diagrams/overview.drawio.svg`), `docs/PLAN.md`, `README.md`, `scripts/screenshots.mjs`, `docs/images/*`.
- Spec:
  - **Architecture:** add the new modules, settings fields and messages. Replace the Mermaid overview with a draw.io component diagram (`drawio-charts` skill), because the overview changes anyway.
  - **README:** update the features list and the "How it works" steps.
  - **Screenshots:** update `scripts/screenshots.mjs` for the new UI and re-render it with `npm run screenshots`.
- Acceptance: the README images show the new popup, options page and focus bar; links resolve.

#### UX-18 Topic tags on kept videos (done as video labels)
- Outcome: merged with the "why was this hidden / kept" overlay into the `videoLabels` setting; see "Video labels" in [architecture.md](architecture.md). No insertion point was needed, because the label is an attribute drawn by CSS.
- Complexity: high. Model: Opus. Depends on: UX-14.
- Spec to write first: tag kept tiles with the matched topic without breaking YouTube's element recycling. Needs a live markup check and a selector for a safe insertion point in `selectors.js`.

## Order and parallelism

| Wave | Tasks | Notes |
|---|---|---|
| 1 | UX-1, UX-2, UX-4, UX-10a, UX-11, UX-12a (setup6, one at a time); UX-3, UX-6 (Sonnet, in parallel) | No cross-dependencies |
| 2 | UX-5, UX-7a | |
| 3 | UX-7b, UX-9, UX-13, UX-14 in parallel; then UX-8, UX-12b | Separate files, except `ui.css`: merge UX-7b first |
| 4 | UX-16, UX-17 | UX-18 was done later, as video labels |
