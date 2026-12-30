# Architecture

**Last changed:** 2026-12-30 · **Source:** https://github.com/raulkivi/focus-extension

## Overview

![Component overview](diagrams/overview.drawio.svg)

Messages:

| Type | From to | Payload / reply |
|---|---|---|
| `hidden-count` | content to background | `{ count }`, `count = videos + shelves` (toolbar badge) |
| `get-tab-state` | popup to content | reply `{ videos, shelves, revealed }` |
| `get-channel` | popup to content | reply `{ name, handle }` on a watch page once rendered, else `null` |
| `set-reveal` | popup to content | `{ revealed: boolean }`, reply `{ ok: true }` |
| port `classify` | content to background | `{ topics: [{ name, keywords }], video: { title, channel } }`, reply `{ answer: index or null }` or `{ failed }`; one port per question, closing it cancels |

Everything else goes through `chrome.storage.sync` (`update`, `onChanged`), except the label cache, which the content
script keeps in `chrome.storage.local`.

## Layers

| Layer | Files | Depends on Chrome/DOM? | Tested by |
|-------|-------|------------------------|-----------|
| Core domain | `src/core/text.js`, `id.js`, `topics.js`, `channels.js` (channel allow/block entries), `channelRules.js`, `focusPolicy.js` (`FocusPolicy`: channel rules, then topics), `matcher.js`, `topicOps.js`, `badge.js`, `pause.js`, `explain.js`, `packs.js`, `backup.js`, `welcome.js` (welcome-page picks → settings), `videoLabel.js` (decision → label text), and for the AI fallback `aiFallback.js` (cache and queue per tab), `classifyPort.js`, `topicClassifier.js` (sessions), `aiPrompt.js`, `aiModel.js`, and for human-only topics `aiLabels.js` (`AiLabels`: queue per tab), `labelCache.js` (`LabelCache`: expiry, cap, merge between tabs), `labelRetention.js` (when the cache is deleted) | No (pure) | unit |
| Persistence | `src/core/settings.js` (`SettingsStore`; fields `enabled`, `surfaces`, `topics`, `pausedUntil`, `pauseLength`, `focusBar`, `dimHidden`, `videoLabels`, `aiFallback`, and `channels` under its own storage key because of the 8 KB item limit), `chromeStorage.js` (adapters `chromeSyncStorage`, `chromeLocalStorage`) | Adapter only | unit (in-memory fake) |
| Content logic | `src/content/page.js`, `selectors.js`, `extractor.js`, `handle.js`, `pageChannel.js` (channel of the video being watched), `hider.js`, `labeler.js` (`AttributeLabeler`), `feedFilter.js`, `session.js` (`FocusSession`), `focusBar.js` (`FocusBar`, shadow root), `debounce.js`, `aiLabelFetch.js` (`createLabelFetcher`; `fetch` is injected) | DOM only | unit (jsdom + fixtures) |
| UI helpers | `src/ui/errors.js` (`reportingErrors`), `src/ui/components.js` (`switchButton`, `chip`, `card`, `sectionTitle`), `src/popup/model.js` (`popupModel`: popup and focus-bar mode and copy), `src/ui/titleVerdict.js` (Test a video title copy), `src/ui/importReport.js` (backup import result), `src/ui/modelSetup.js` (AI model state and download) | No | unit |
| Wiring / UI | `src/content/index.js`, `src/background/index.js`, `src/popup/index.js`, `src/options/`, `src/welcome/`, `src/ui/dom.js` | Yes | e2e (`e2e/smoke.mjs` loads the area files in `e2e/`) |

## Security

Threats, ratings and open findings: [threat-model.md](threat-model.md).

- Permissions: `storage` only. No host permissions; the content script runs on `https://www.youtube.com/*`.
- The content script makes network requests only for human-only topics: `GET /watch?v=<id>` on its own origin,
  `credentials: 'omit'`, `referrerPolicy: 'no-referrer'` and `redirect: 'error'`, so no other site is ever asked. The id must match `^[\w-]{11}$`. The response text is only searched for the markers, never parsed
  or run.
- The label markers contain unescaped quotes, so a title or description that contains one cannot fake it. Text that
  is exactly `Made with AI` might: finding F-4 in the [threat model](threat-model.md#f-4-a-video-titled-made-with-ai-can-fake-the-ai-label).
- No `externally_connectable` or `web_accessible_resources`, so web pages cannot message the extension.
- Extension pages use an explicit CSP, `script-src 'self'; object-src 'none'` (checked by `tests/manifest.test.js`).
- Video titles are untrusted input for the AI fallback: they are passed as JSON data, each in its own session clone, and
  only a listed topic number or "none" is accepted. A hostile title can at worst keep its own video.
- UI text is set through `textContent` (`src/ui/dom.js`); the content script only reads text and sets attributes.
  Topic names reach YouTube's page only as an attribute value (video labels), never as HTML or CSS.
- User phrases are regex-escaped before compiling (`compilePhrase`), so keywords cannot inject patterns.
- Message payloads are validated: `badgeText` accepts only positive integers for the badge.
- Popup and options wrap storage writes in `reportingErrors`, so a `chrome.storage.sync` quota error is shown,
  not lost as an unhandled rejection.
- A backup file can come from someone else, so its contents are sanitized, and the import result says how many added topics
  are Human-made only (which sends requests to YouTube) and how many added channels are always hidden.
- `tests/fuzz/untrustedInput.test.js` feeds random input (fast-check) to the code that parses backups, stored settings, the
  label cache and phrases. Each run uses new input, and a failure prints the seed and the smallest failing case.
- The focus bar's buttons ignore clicks that are not `isTrusted`, so YouTube's scripts cannot press Pause and change the
  synced settings. The shadow root stays open: a page can still read the bar or cover it to trick the user into a click.
- Accepted risk: YouTube's own scripts can see the hide attribute and the injected `<style>`, so the site could
  detect or undo the filtering. With video labels on, they can also read the names of matching topics.
- CI (`.github/workflows/ci.yml`) runs unit tests, the build and the e2e smoke test on every PR, with read-only token permissions
  and actions pinned by commit SHA.
- Supply chain: CodeQL (`codeql.yml`, JavaScript and workflows), OpenSSF Scorecard (`scorecard.yml`), a hidden-Unicode scan
  (`unicode-smuggling-guard.yml`) and Dependabot for npm and actions with a 7-day cooldown. `tests/workflows.test.js`
  checks that every action is pinned by commit SHA and that no workflow grants write access by default.

## SOLID notes

- **Single responsibility:** extraction (what a video *is*), matching (does it *belong*), hiding (how to
  *remove* it), page detection (where we *are*) and orchestration (`FeedFilter`) are separate modules.
- **Open/closed:** supporting a new YouTube layout means changing selector data (`selectors.js`), not the
  filter logic. The AI fallback and the label check were added as injected collaborators of `FocusPolicy`, not inside it.
- **Liskov / interface segregation:** `FeedFilter` relies on small interfaces only:
  - policy (used by `FeedFilter`): `{ decide(video) → {keep, reason}, active }`
  - matcher and channel rules (used by `FocusPolicy`): `{ match(video) → {matched}, hasActiveTopics }`,
    `{ ruleFor(video), hasBlocks }`
  - fallback (used by `FocusPolicy` after a keyword miss): `{ topicFor(video) → topic id or null }`
  - labels (used by `FocusPolicy` after a topic match): `{ isLabelled(video) → true, false or null }`
  - label cache (used by `AiLabels`): `{ get, set }`; `clearUnusedLabels` needs only `{ clear }`
  - hider: `{ hide, show, hiddenElements }`
  - labeler: `{ apply(root, labels) }`, with `labels` a Map of element to text
  - storage: `{ get, set, onChanged }`
- **Dependency inversion:** collaborators are injected through constructors. Only the entry-point files
  (`*/index.js`) touch `chrome.*`.

## Filtering algorithm

On every (debounced) scan:

1. `surfaceForUrl(location.href)` → `home | search | watch | null`. On `null` (channel pages, subscriptions…)
   nothing is hidden.
2. If filtering is disabled (`enabled` off) or paused (`pausedUntil` in the future) → hide nothing. `FocusSession`
   sets one timer that resumes filtering when the pause ends.
3. If the Shorts switch is on → hide every Shorts shelf. For `ytd-rich-shelf-renderer[is-shorts]`, the
   enclosing `ytd-rich-section-renderer` is hidden so the heading disappears too.
4. For each video item of the current surface:
   - no title rendered yet → skip it; a later mutation triggers a rescan
   - an ad (`AD_SLOT`) is evaluated like a video, by its title and advertiser, which counts as the channel; its small print is
     ignored. Without a readable title it matches no topic, so it is hidden while a
     topic is active, and the AI is not asked. On the home feed the item around the slot is hidden, so no gap stays.
     An empty slot is ignored
   - Shorts link and the Shorts switch is on → hide
   - else, if the surface is on, `FocusPolicy` decides: blocked channel → hide; allowed channel → keep; no active
     topic → keep; no topic match → ask the AI fallback, and hide
     unless it knows a topic (reason `ai`)
   - a match on a human-only topic, by keyword or AI, is then checked: a video labelled as made with AI → hide (reason
     `ai-made`); not labelled or not known yet → keep
5. `scan` returns `{ videos, shelves }`. Shelves are counted once; video items inside a hidden shelf are
   neither hidden separately nor counted. The `hidden-count` badge message carries `videos + shelves`;
   `get-tab-state` replies `{ videos, shelves, revealed }`. `set-reveal` (`{ revealed }`) switches this tab to
   dim mode until cleared, and the `dimHidden` setting does the same on every tab. `FocusSession` (`content/session.js`, no
   `chrome.*`) owns this: it applies settings, honours `pausedUntil` with one auto-resume timer, holds the
   reveal flag and calls `onApplied` after every apply. The badge message and the focus bar render hang off it. The focus bar (`focusBar` setting) shows the count with
   Show them and Pause while filtering, and Resume focus while paused; its buttons write `pausedUntil` to storage.
   The focus bar writes only inside its shadow root after mounting, so its updates never trigger a rescan.
6. Diff against the currently hidden elements: show the ones that should no longer be hidden, then hide the new set.

The hidden set is **recomputed from scratch** on each scan, with no per-element cache. YouTube recycles
item elements when it loads new videos, so a cache would go stale. A scan is cheap: about 200 items × a
few precompiled regular expressions.

Hiding sets a `data-youtube-focus-hidden` attribute. The injected stylesheet acts on it according to
`data-youtube-focus-mode` on the root element (`AttributeHider.setMode`): `hide` gives `display: none !important`,
`dim` gives `opacity: 0.45 !important`. Undoing it is just removing the attribute.

### Video labels

With `videoLabels` on (off by default), each evaluated video shows why it stays or goes. `FeedFilter` asks the policy once
per video and uses that decision for both hiding and the label; `videoLabel` turns it into text. A video without
an active topic to compare with, and any reason `videoLabel` does not know, gets no label. A video the AI
keeps is marked, as in "Rust (AI)". With labels on, videos are
evaluated even when the policy is inactive, so always-shown channels are labelled without topics; nothing more is hidden.
Shorts shelves, and the videos in them, get no label.

`AttributeLabeler` sets `data-youtube-focus-label`, and its stylesheet draws it with `::after { content: attr(…) }`:

- **No scan loop:** the page observer watches `childList` only, and a label adds no child nodes. The stylesheet itself is
  added with the first label and removed with the last, which costs one extra scan each time.
- **Recycled elements:** each scan makes the labels match its result exactly, so stale ones are updated or removed.
- **Placement:** the thumbnail's top corner, out of the flow and click-through, clear of the title, duration and menu.
  It has its own background, so it reads the same in both YouTube themes. Long names are cut off with an ellipsis.
  A course or playlist result in search draws a stack above its thumbnail, so there the label sits 10 px lower
  (`STACKED_THUMBNAIL`, checked live on 2026-12-23).
- **Dim mode:** on a labelled video the fading moves from the item to its children, so the label stays readable.
- **Accessibility tradeoff:** CSS-generated text is not read reliably by screen readers, and it cannot be selected or found
  with Ctrl+F. Real elements would be, but they would live in tiles YouTube recycles and would trigger rescans.
  **Test a video title** in the options gives the same reasons as real text.

### Scan scheduling

YouTube's DOM is almost never at rest, so a plain debounce could starve. `debounce(run, 150, { maxWait: 600 })`
runs 150 ms after mutations pause, and at least every 600 ms while they keep coming.

### Channel identity

A handle decides when both the list entry and the video have one; otherwise the whole normalized name does. The watch
sidebar shows no handles, so there the name always decides, and `block` wins if namesakes disagree.

Two entries can turn out to be one channel: "Ann" without a handle, and "Bob" with `@b`, once Ann's handle is `@b`. They
are merged into the first, so no channel is listed twice.

### Live selector check

`npm run check:live` guards against markup changes that fixtures cannot reveal. `scripts/live-check.mjs` opens
home, search and watch pages; `scripts/selectorHealth.js` (pure DOM code, unit-tested) runs the real `extractVideo`
and selectors on each page. A page is `broken` when a title or channel is unreadable on more than 20% of items,
when the watch page's own channel is unreadable, or when a video link in the surface (`SURFACE_ROOTS`) is outside every known item. A page without videos is
`inconclusive`, never `ok`. It is not part of CI, because it depends on an external site.

The same run asks about three videos known to carry YouTube's AI label, through the extension's own `createLabelFetcher`
(`checkAiLabel` in `scripts/livePages.js`). `ai-label` is `broken` when at least two of them could be read and none
shows a marker, which means YouTube reworded the label; a removed sample video only makes it `inconclusive`.

### Release build

Pushing a tag such as `v0.3.0` starts `.github/workflows/release.yml`, so the store package comes from a tagged commit and
not from someone's computer:

1. `checks` runs all of `ci.yml`.
2. `package` stops unless the tag is on `main`. It builds, and `scripts/release.mjs` writes the zip, its SHA-256 checksum
   and the notes. `scripts/releaseInfo.js` stops the release unless the tag equals the version in `package.json`,
   `package-lock.json` and the built manifest, and `CHANGELOG.md` has a section for it.
3. `publish` checks the checksum and creates a **draft** release. It is the only job with write access, and it runs no
   code from npm or the repository.

`scripts/zipDir.js` writes the zip itself, so it needs no `zip` program (Windows has none). It always starts a new
archive and fixes names, dates and modes, so building the same tag again gives the same bytes with the same Node version. The npm cache is off in `package`. The owner publishes the draft and uploads the
zip to the Chrome Web Store by hand, so GitHub holds no store credentials. `tests/workflows.test.js` guards these rules.

## AI fallback (optional)

`AiFallback.topicFor(video)` answers from memory at once. An unknown video is queued and stays hidden; the answer
schedules a rescan. The background worker runs Chrome's on-device model, one prompt at a time for all tabs. Any failure
means "no topic", so the feed behaves as without the AI. Details and limits: [ai-fallback.md](ai-fallback.md).

## Human-only topics

`FocusPolicy` asks `labels.isLabelled(video)` only when the first matching topic is human-only. `explainVideo` passes no
`labels`, so the title test requests nothing.

1. `AiLabels.isLabelled` answers at once from the `LabelCache`, which `index.js` loads from `aiLabels` in
   `chrome.storage.local` before the first scan.
2. An unknown video gives `null`, so it stays, and is queued: two requests at a time, at most 60 waiting.
3. `fetchLabel(videoId, signal)` (`content/aiLabelFetch.js`) requests the watch page with `Accept-Language: en` and looks
   for `AI_LABEL_MARKERS` from `selectors.js`. The "Made with AI" marker includes its `trailingLabel` key, because a
   suggested title or a description with that exact text stands under `content` too. Without a label, it looks for
   `BOT_CHECK_MARKERS`.
4. The answer goes into the cache. `index.js` saves it after a 1 s pause (at most 5 s), merged with what other tabs saved.
   A "labelled" answer also triggers a rescan, which hides the video.
5. A failed request, or one stopped after 20 s, counts as "not labelled" until the page reloads. HTTP 429 or 403, a bot
   check (sent with status 200), or three failures in a row, stop all asking until the feature is turned off and on or the
   page reloads. A bot check is recognised by its reason text, because age-restricted videos should have the same
   `LOGIN_REQUIRED` status (not checked live).
6. Pause, the master switch or no active human-only topic aborts the running requests and empties the queue. An in-app
   navigation empties the queue only.

7. When no topic is human-only any more, `clearUnusedLabels` deletes the cache. Every open tab does so, since each holds a
   copy in memory, and the background worker covers a change made without a YouTube tab. A load or save under way when
   the cache is cleared stops, so it cannot bring entries back. A human-only topic that is only switched off keeps it.

The cache holds at most 3,000 videos; "labelled" lasts 90 days and "not labelled" 7. Decisions and live findings:
[human-only.md](human-only.md).

## Matching

- Normalization: Unicode NFD, strip combining marks, lowercase, and turn everything except letters,
  digits, `+` and `#` into single spaces.
- Each topic name and keyword compiles once to `(?:^|\s)<phrase>(?=\s|$)`. A trailing `*` becomes `\S*`
  (prefix match).
- Title, channel and description are matched as separate fields, so a phrase can't span two fields.
