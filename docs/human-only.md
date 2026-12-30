# Human-made only topics: plan

**Last changed:** 2026-12-30 · **Source:** https://github.com/raulkivi/focus-extension

Status: done (HO-1 to HO-9). Decisions confirmed by the owner on 2026-12-23.

## Goal

A topic can be marked **Human-made only**. A video that matches such a topic is hidden when YouTube labels it as
made with AI.

## Decisions

| Topic | Decision |
|---|---|
| Where the flag lives | On each topic (`humanOnly`, off by default). |
| What "AI" means | YouTube's own label on the video. An unlabelled video counts as human-made. |
| Source of the label | The extension requests the video's watch page from `www.youtube.com` (owner's choice). This ends "no network requests by the extension" for users who turn the flag on. |
| Scope | Each video is judged by its own label. A channel is never marked as a whole. |
| Label not known yet | The video stays until the answer arrives, then the page is rescanned. A failed request counts as "not labelled". |
| Several topics | Only the first matching topic in the list counts. |
| Order of rules | Shorts switch, blocked channel, allowed channel, topic (keyword or on-device AI), then the label check for a human-only topic. An always-shown channel is never checked. |
| Cookies | Requests are sent without cookies (`credentials: 'omit'`), so they are not tied to the signed-in account. |
| Referrer | Requests are sent without a referrer (`referrerPolicy: 'no-referrer'`), so YouTube does not learn which page listed the video. |
| Redirects | Not followed (`redirect: 'error'`), so only `www.youtube.com` is asked. A redirect counts as a failed request. |
| Time limit | 20 s per request, then it counts as failed; otherwise two requests that never end would block all later checks in the tab. |
| Permission | None added. The request is same-origin from the content script. |

## Live findings (2026-12-23, signed out, from the owner's machine)

- Feed tiles carry no AI label: two search pages had none in the tile data or DOM.
- The watch page carries it for the watched video, in `videoPrimaryInfoRenderer.badges` (label "AI",
  accessibility label "AI: Content was made with AI") and as a "Made with AI" row in the description panel.
  4 of 8 opened videos had it; 2 of 4 obvious Sora clips did not.
- The text is localised (French: "IA"). `&hl=en` does not change it without cookies; the request header
  `Accept-Language: en` does.
- The help-centre link in the description row (`answer/15447836`) also covers camera-captured content, so it
  cannot serve as a language-independent marker.
- Cost per video: `GET /watch?v=<id>` is about 1.4 MB of text, 142 KB on the wire, 0.6 to 0.8 s.
  `POST /youtubei/v1/next` is a third of the text but needs the page's client version; `/youtubei/v1/player`
  (9 KB) has no label.

## Design

```text
FeedFilter ──> FocusPolicy.decide(video)
                 ├─ ChannelRules, KeywordMatcher, AiFallback   (unchanged)
                 └─ labels.isLabelled(video) → true | false | null      (only for a human-only topic)
                      AiLabels  (core: queue, limits, stop on failures)
                        ├─ fetchLabel(videoId, signal) → boolean         (content: one GET, marker test)
                        └─ LabelCache (core, over chrome.storage.local)  (survives reloads, shared by tabs)
```

- `AiLabels` follows `AiFallback`: `isLabelled` answers at once, unknown videos are queued, `onAnswer` asks for a
  rescan.
- Markers and the request language sit in `src/content/selectors.js`, as all YouTube-specific strings do.
- `FocusPolicy` receives `labels` by injection; `explainVideo` passes none, so the title test never requests anything.

## Data

```js
// topic
{ id, name, keywords, enabled, humanOnly: false }
// chrome.storage.local key "aiLabels": video id → [labelled (0 or 1), day number of the check]
{ 'kEH068xLGMU': [1, 20810] }
```

The cache holds at most 3,000 videos. "Labelled" is kept for 90 days and "not labelled" for 7, because YouTube can add
a label later. The cache is deleted when no topic is human-only any more.

## Tasks

Each task starts with its failing tests. Complexity and model as in the owner's planning rules.

| Id | Task | Files | Complexity | Model |
|---|---|---|---|---|
| HO-1 ✅ | `humanOnly` on the topic model, `toggleHumanOnly`, backup export and import | `core/topics.js`, `core/topicOps.js`, `core/backup.js` | low | setup8 |
| HO-2 ✅ | Label markers, request language; `videoId` from a tile | `content/selectors.js`, `content/extractor.js`, fixtures | low | Haiku |
| HO-3 ✅ | `AiLabels`: queue, concurrency, limits, stop after failures | `core/aiLabels.js` | medium | Sonnet |
| HO-4 ✅ | `LabelCache` over a storage adapter, with expiry, cap and merge on save | `core/labelCache.js` | medium | setup8 |
| HO-5 ✅ | `fetchLabel`: one request, marker test, error types | `content/aiLabelFetch.js` | low | Haiku |
| HO-6 ✅ | Policy: label check after a topic match; label text; title-test wording | `core/focusPolicy.js`, `core/videoLabel.js`, `core/explain.js`, `ui/titleVerdict.js` | medium | Sonnet |
| HO-7 ✅ | Wiring, the options switch on each topic, e2e with a mock watch page | `content/index.js`, `options/index.js`, `scripts/mockSite.mjs`, `e2e/` | medium | Sonnet |
| HO-8 ✅ | Privacy statement, store listing, README, architecture and diagram, PLAN, changelog | `docs/`, `README.md`, `CHANGELOG.md` | low | Sonnet |
| HO-9 ✅ | `check:live` reports whether a labelled video still shows the marker | `scripts/` | low | Haiku |

Order: HO-1, HO-2, HO-3, HO-5 together → HO-4 → HO-6 → HO-7 → HO-8, HO-9.

## Risks

| Risk | Handling |
|---|---|
| YouTube rewords the label | The filter silently stops hiding. HO-9 makes `check:live` notice; markers are in one file. |
| Unlabelled AI videos | Not detectable. The options text says "videos that YouTube labels". |
| Many requests look automated | Two at a time, at most 60 queued, stop after three failures in a row, an HTTP 429 or 403, or a bot check. Cached answers are not asked again. |
| Labelled videos of an always-shown channel | Stay, by the rule order. |
| Shorts tiles without a watch link | No video id, so no check; the Shorts switch handles them. |
