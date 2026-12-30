# Plan

**Last changed:** 2026-12-30 · **Source:** https://github.com/raulkivi/focus-extension

## Decisions (agreed with the user)

| Question | Decision |
|----------|----------|
| Matching | Local keywords (topic name + keywords); matching makes no network calls |
| Off-topic videos | Hidden completely, with a counter on the badge and in the popup |
| AI fallback | Chrome's built-in on-device model only, off by default, no new permission; the fallback itself makes no network requests |
| Human-made only topics | Off by default, no new permission; with the switch on, the extension requests watch pages from youtube.com without cookies or a referrer to read the AI label |
| Surfaces | Home feed, search results, watch sidebar, Shorts (each can be switched off) |
| Stack | Manifest V3, plain JavaScript (ES modules) bundled with esbuild; Vitest + jsdom; Playwright e2e |

## Phase 1: MVP ✅

- [x] Core: text normalization, topics model, `KeywordMatcher`, pure topic operations
- [x] `SettingsStore` behind a storage adapter (`chrome.storage.sync`)
- [x] Content script: surface detection, extraction for rich-item, lockup, search and compact renderers
- [x] Shorts shelf and Shorts video hiding
- [x] Live re-filtering on settings change, SPA navigation and lazy loading
- [x] Popup: master switch, per-surface switches, hidden count, active topics
- [x] Options page: add, remove, enable/disable topics and edit keywords
- [x] Toolbar badge with the hidden count
- [x] Toolbar/extension icons (SVG source, rendered PNGs; manifest test checks sizes)
- [x] Unit tests (88) and e2e smoke test (8 checks) in Chromium
- [x] Selectors checked against live YouTube (2026-10-28): home, search and watch pages. Fixed camelCase
      lockup classes (channel names were not read) and bare lockups in search results (were not filtered)
- [x] README screenshots and demo GIF, rendered from a mock feed by `npm run screenshots`

## Security hardening ✅

- [x] Explicit extension-page CSP (`script-src 'self'; object-src 'none'`), checked by the manifest test
- [x] Badge text accepts only positive integers, capped at `999+`
- [x] Popup and options show storage write errors (for example sync quota) instead of failing silently
- [x] CI workflow: unit tests, build and e2e smoke test on every PR
- [x] Release workflow: a version tag builds the store zip in CI, with a checksum, into a draft release
- [x] e2e launches full Chromium (`channel: 'chromium'`); the default headless shell cannot load extensions
- [x] Focus bar buttons ignore clicks made by scripts in YouTube's page
- [x] AI label requests stop after 20 s and do not follow redirects
  - Live check, 2026-12-24 (signed out, from a data centre): two watch pages answered without a redirect. After that,
    YouTube's bot check redirected to `www.google.com`, which the extension would have followed before.
  - [ ] Owner: run `npm run check:live` from a normal connection. The bot check left the AI label itself unconfirmed.
- [x] Backup import says when it added Human-made only topics or always-hidden channels
- [x] The list of checked videos is deleted when no topic is Human-made only any more
- [x] A YouTube bot check stops the AI label requests and is not stored as "not labelled"
- [x] A title or description that is exactly "Made with AI" no longer counts as the AI label (new marker not rechecked live)
- [x] Random-input tests (fast-check) for backups, stored settings, phrases and the label cache; they found two import bugs

### Code scanning alerts (OpenSSF Scorecard, 2026-12-30)

- [x] Fuzzing: `tests/fuzz/`
- SAST: rises by itself, as CodeQL now runs on every pull request
- Maintained: clears by itself once the repository is 90 days old (2027-03-23)
- Code-Review and Branch-Protection: need a second person to approve; with one maintainer that would block every merge
- [ ] CII-Best-Practices (owner): optional questionnaire at bestpractices.dev

### Threat model findings

Details, fixes and first tests: [threat-model.md](threat-model.md).

- [x] Threat model of version 0.2.1
- [x] F-1 (owner): enable private vulnerability reporting on GitHub
- [x] F-2 (owner): protect `main`
- [x] F-2: build the release zip in CI (#15)
- [ ] F-2 (owner): add a rule for `v*` tags
- [x] F-3: focus bar ignores clicks made by scripts (#11)
- [x] F-4: AI label marker that a title cannot match (#16); still needs a look at a live labelled page
- [x] F-5: backup import says when it turns on Human-made only (#12)
- [x] F-6: timeout and redirect rule for label requests (#13)
- [x] F-6: bot checks count as a refusal (#17)
- [x] F-7: clear the list of checked videos (#14)

## Known limitations

- YouTube changes its markup without notice. Selectors were last checked against the live site on
  2026-12-22 (search and watch) and 2026-12-23 (home); recheck them with `npm run check:live`. It is run by hand; CI uses fixtures and cannot
  notice a change on YouTube. The signed-in home feed needs a manual look.
- Ads in the feeds are filtered (`ytd-ad-slot-renderer`), tested with the markup of a real image ad from the home feed.
  - [ ] Owner: look at a search and a sidebar with ads; their markup is assumed to use the same slot. Ads in and around the player are left alone.
- Keyword matching misses videos that use other words for a topic. Add synonyms as keywords, or try the AI fallback.
- The AI fallback has been tested only with a fake model; the quality and speed of its real answers are unknown.
- **Human-made only** hides only what YouTube labels; an unlabelled AI video passes.
- If YouTube rewords the AI label, **Human-made only** stops hiding without an error.
- A Shorts tile without a watch link has no video id, so its label is not checked.
- Mobile (`m.youtube.com`) is not supported.

## Phase 2a: UX redesign

Task specs, decisions and order: [ux-redesign.md](ux-redesign.md).

- [x] Wave 1: UX-1 settings schema, UX-2 pause logic, UX-3 count breakdown, UX-4 dim mode, UX-6 UI tokens and
      components, UX-10a explain a match, UX-11 topic packs, UX-12a backup format
- [x] Wave 2: UX-5 content session (pause, auto-resume, reveal), UX-7a popup view model
- [x] Wave 3: UX-7b popup, UX-8 popup first run, UX-9 options page, UX-12b backup UI, UX-13 welcome page,
      UX-14 focus bar on YouTube
  - Live check, 2026-10-29 (signed out, 1366×800, headless Chromium): on a search page the bar sits at the
    bottom left above YouTube's content, clear of the masthead; it was widened to 760 px so it stays on one row.
    The signed-out home feed shows nothing to hide, so no bar there. The miniplayer (bottom right) was not
    exercised.
- [x] Wave 4: UX-16 e2e coverage, UX-17 docs, diagram and visuals
- [x] UX-18 topic tags on kept videos: merged with the "why was this hidden / kept" overlay into video labels (Phase 2 ideas)

## Selector drift

- [x] `npm run check:live`: visits live YouTube signed out and reports unreadable titles or channels, and videos
      that no selector reaches (the fault found on 2026-10-28)
- [x] Search and watch pages rechecked on 2026-12-22 (signed out): 20 of 20 items read on each, none missed, so
      no selector change was needed
- [x] Signed-in home feed checked by hand by the owner on 2026-12-23, with the channel lists

## Phase 2b: channel allowlist and blocklist ✅

Decisions, design and tasks: [channel-lists.md](channel-lists.md).

- [x] CH-1: channel model and pure list operations (`src/core/channels.js`)
- [x] CH-2 to CH-8: storage, rules, options page with the title test, backup, copy
- [x] CH-9: always show or hide the current channel from the popup
- [x] CH-10: component diagram, README screenshots and demo GIF

## Phase 2c: human-made only topics

Decisions, live findings, design and tasks: [human-only.md](human-only.md).

- [x] HO-1: `humanOnly` on the topic model, toggle, backup
- [x] HO-2: label markers, request language, video id from a tile
- [x] HO-3: `AiLabels` queue and limits
- [x] HO-4: `LabelCache` with expiry and cap
- [x] HO-5: `fetchLabel`
- [x] HO-6: policy label check, label text, title-test wording
- [x] HO-7: wiring, options switch, e2e with a mock watch page
- [x] HO-8: documentation
- [x] HO-9: `check:live` reports whether a labelled video still shows the marker
  - Live check, 2026-12-23 (signed out, French locale, search for Sora videos): the built extension asked about 17
    results within 9 s, hid the 2 that YouTube labels, and sent no cookie and no referrer. `check:live` found the
    marker on 3 of 3 known labelled videos.

## Phase 2d: help in the interface

Assessment on 2026-12-23: no help link, no tooltips, a topic deleted with one click and no way back, the order of
rules explained only in the README, and channel cards stretched to empty boxes.

| Id | Task | Files | Complexity | Model |
|---|---|---|---|---|
| UH-1 ✅ | `restoreTopic`: put a deleted topic back at its place | `core/topicOps.js` | low | setup8 |
| UH-2 ✅ | Popup: tooltips from the view model, Help link, Undo after deleting a topic | `popup/`, `ui/components.js`, `ui/help.js` | medium | Sonnet |
| UH-3 ✅ | Options and welcome: Help link, tooltips, Undo, rule order in "How matching works", channel card alignment | `options/`, `welcome/`, `static/` | medium | Sonnet |
| UH-4 ✅ | Focus bar tooltips | `content/focusBar.js` | low | Haiku |
| UH-5 ✅ | README, changelog, screenshots | `README.md`, `CHANGELOG.md`, `docs/` | low | Sonnet |

Order: UH-1 and UH-4 → UH-2 → UH-3 → UH-5.

## Phase 2 ideas

- [x] "Why was this hidden / kept" overlay, merged with UX-18 topic tags into one feature, **video labels**: the
      `videoLabels` setting (off by default, the owner's decision) puts the reason on each video
  - Live check, 2026-12-23 (signed out, search and watch, light and dark): labels sit on the thumbnail's top corner,
    move nothing and cause no scan loop. The owner checked the signed-in home feed. Not checked live: in-app navigation between videos.
- [x] Optional on-device AI fallback for titles without a keyword match, off by default: [ai-fallback.md](ai-fallback.md)
  - The owner tried it with the real model on 2026-12-23 and reported that it works
- [ ] Chrome Web Store listing
  - [x] Material prepared in [store/](store/listing.md): listing text, privacy statement, screenshots and promo tiles
        (`npm run store-assets`), kept in step with the manifest by `tests/store.test.js`
  - [x] Name: "Focus", chosen by the owner, because "YouTube Focus" starts with Google's trademark
  - [ ] Owner: submit, following the checklist there
