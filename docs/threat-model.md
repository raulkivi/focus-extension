# Threat model

**Last changed:** 2026-12-30 · **Source:** https://github.com/raulkivi/focus-extension

Covers version 0.2.1: the extension, its build and its release. Method: STRIDE on each trust boundary, then a rating by
likelihood and impact. Based on reading all of `src/`, the build and CI, and on the tests listed under
[Evidence](#evidence).

## Summary

The extension has a small attack surface: one permission, one site, no server, no runtime dependencies and no HTML
built from data. No way was found for a web page to run code in the extension or read its storage.

The most damaging threat is not in the code: whoever can publish an update reaches every user. There are seven
findings, none rated high. A fix in a pull request counts only once it is merged and released:

| Id | Finding | Rating | Status |
|---|---|---|---|
| [F-1](#f-1-private-vulnerability-reporting-is-off) | `SECURITY.md` sent reporters to a form that was switched off | Medium | Fixed: private reporting is on |
| [F-2](#f-2-one-account-can-change-main-and-publish) | `main` was unprotected, and one person holds the whole release path | Medium | Mostly fixed: `main` is protected and [#15](https://github.com/raulkivi/focus-extension/pull/15) builds releases in CI. No rule for `v*` tags yet |
| [F-3](#f-3-youtubes-page-can-pause-focus-on-every-device) | Scripts in YouTube's page can press the focus bar's buttons, which changes synced settings | Medium | Fixed in [#11](https://github.com/raulkivi/focus-extension/pull/11), released in 0.2.2 |
| [F-4](#f-4-a-video-titled-made-with-ai-can-fake-the-ai-label) | Text that is exactly `Made with AI` can fake the AI label | Medium | Fixed in [#16](https://github.com/raulkivi/focus-extension/pull/16), released in 0.2.2 |
| [F-5](#f-5-importing-a-backup-can-turn-on-network-requests) | Importing a backup can turn on Human-made only, and its requests, without saying so | Low | Fixed in [#12](https://github.com/raulkivi/focus-extension/pull/12), released in 0.2.2 |
| [F-6](#f-6-label-requests-have-no-timeout-size-limit-or-redirect-rule) | Label requests have no timeout, size limit or redirect rule | Low | Fixed in [#13](https://github.com/raulkivi/focus-extension/pull/13), released in 0.2.2; bot check fixed in [#17](https://github.com/raulkivi/focus-extension/pull/17), released in 0.2.2 |
| [F-7](#f-7-the-list-of-checked-videos-outlives-the-feature) | The list of checked videos stays after the feature is turned off | Low | Fixed in [#14](https://github.com/raulkivi/focus-extension/pull/14), released in 0.2.2 |

## What is protected

| Id | Asset | Why it matters |
|---|---|---|
| A-1 | The user's YouTube session | The content script runs on a signed-in site, so malicious extension code could act as the user there |
| A-2 | The release path: repository, npm packages, store account | An update reaches every user automatically |
| A-3 | Topics, keywords and channel lists | They can reveal health, religion, politics or other interests |
| A-4 | Checked video ids (`aiLabels`) | Shows which matching videos were listed to this user, and on which day |
| A-5 | Correct filtering | The purpose of the extension: hide what is off topic, and nothing else |
| A-6 | The privacy promises | The store listing and [privacy statement](store/privacy.md) must stay true |

## Who might attack

| Actor | Can do | Cannot do |
|---|---|---|
| Video or channel owner | Choose titles, channel names, handles and descriptions | Run scripts on YouTube |
| Script in YouTube's page (YouTube itself, an injected script, another extension) | Read and change the page, send clicks and events | Use `chrome.*` or the content script's variables |
| Author of a shared backup file | Choose every topic and channel in it | Skip the sanitizers |
| Supply-chain attacker | Change an npm package or GitHub Action, or take over an account | – |
| Person with access to the unlocked computer or Google account | Read and change stored settings | – |

**Trusted:** Chrome, its on-device model's sandbox, Chrome Sync and the operating system. A compromised browser or computer is
out of scope.

## Data flow and trust boundaries

```mermaid
flowchart LR
  subgraph page["YouTube page (untrusted)"]
    dom["DOM: titles, channels, links"]
    scripts["Page scripts"]
  end
  subgraph cs["Content script (isolated world)"]
    filter["Filter and labels"]
    bar["Focus bar"]
  end
  subgraph ext["Extension (trusted)"]
    worker["Background worker"]
    pages["Popup, options, welcome"]
  end
  yt["www.youtube.com"]
  store[("chrome.storage sync and local")]
  google["Google account (Chrome Sync)"]
  file["Backup file"]
  model["On-device model"]
  release["GitHub, npm, Chrome Web Store"]

  dom -->|"TB-1 text"| filter
  filter -->|"TB-1 attributes"| dom
  scripts -->|"TB-1 clicks"| bar
  filter <-->|"TB-2 GET /watch"| yt
  cs <-->|"TB-3 messages"| ext
  cs <--> store
  pages <--> store
  store <-->|"TB-4 sync"| google
  file -->|"TB-5 import"| pages
  worker <-->|"TB-6 prompt"| model
  release ==>|"TB-7 updates"| ext
```

## Threats

Rating: **likelihood / impact → risk**. S = spoofing, T = tampering, R = repudiation, I = information disclosure,
D = denial of service, E = elevation of privilege. Repudiation does not apply: there are no accounts or
transactions, and Git and the store dashboard record releases.

### TB-1: YouTube page and content script

| Id | Type | Threat | Existing control | Rating | Status |
|---|---|---|---|---|---|
| T-1 | E | A hostile title or channel name runs as code in the page or in extension pages | `textContent` and `setAttribute` only; no `innerHTML`; labels drawn with `attr()`; CSP `script-src 'self'` | Low / High → Low | Mitigated |
| T-2 | T | A page script presses Pause, and the change syncs to every device | None: the shadow root is open and any click counts | Low / Medium → Medium | **F-3**, fixed |
| T-3 | T | A page script removes the hide attribute or the stylesheet | Not possible: the page owns its DOM | Low / Low → Low | Accepted |
| T-4 | I | Page scripts read topic names from video labels, or guess topics from what is hidden | Labels are off by default; stated in the privacy statement | Medium / Low → Low | Accepted |
| T-5 | S | A channel copies the name of an allowed channel to stay visible | The handle decides where YouTube shows one; the watch sidebar shows none | Medium / Low → Low | Accepted |
| T-6 | T | Keywords stuffed into a title or description keep an off-topic video | None; the user can hide the channel | High / Low → Low | Accepted |
| T-7 | D | Text built to make a keyword's regular expression slow | Phrases are escaped, text is normalized, and there are no nested repeats | Low / Low → Low | Mitigated |

### TB-2: label requests to YouTube (only with a Human-made only topic)

| Id | Type | Threat | Existing control | Rating | Status |
|---|---|---|---|---|---|
| T-8 | S | Text in the watch page fakes the AI label, so a human-made video is hidden | Markers contain unescaped quotes, which stops only text that itself contains quotes | Medium / Medium → Medium | **F-4**, fixed |
| T-9 | I | YouTube links the requests to the user, and learns which videos match the topics | No cookies, no referrer. The IP address and timing remain, so the signed-in page load can still be correlated | Medium / Low → Low | Accepted, disclosed |
| T-10 | T | A crafted link makes the extension request another address | The id must match `^[\w-]{11}$`; the path is fixed | Low / Medium → Low | Mitigated |
| T-11 | D | A slow or huge answer blocks the label check | Two at a time; stops after failures. A request that never ends is not a failure | Low / Low → Low | **F-6**, fixed |
| T-12 | D | Too many requests get the user's address limited | 60 queued, cache, stop on 429 and 403. The limit is per tab, so many tabs add up | Low / Medium → Low | Accepted |

### TB-3: messages inside the extension

| Id | Type | Threat | Existing control | Rating | Status |
|---|---|---|---|---|---|
| T-13 | S | A web page or another extension sends messages | No `externally_connectable`, no external message listeners, no `web_accessible_resources` | Low / Medium → Low | Mitigated |
| T-14 | E | A compromised YouTube renderer uses the content script's access | It gains `chrome.storage`, the badge and AI prompts, and no other site or permission. Requests are checked by `isRequest` and `badgeText` | Low / Medium → Low | Accepted |

### TB-4 and TB-5: storage, sync and backup files

| Id | Type | Threat | Existing control | Rating | Status |
|---|---|---|---|---|---|
| T-15 | T | Damaged or hostile stored data breaks the extension | `sanitize`, `sanitizeTopics`, `sanitizeChannels` and `LabelCache` drop anything malformed; random-input tests check them | Low / Low → Low | Mitigated |
| T-16 | T, I | A shared backup hides channels or turns on network requests unnoticed | The user picks the file; existing entries win. The report shows only counts | Low / Medium → Low | **F-5**, fixed |
| T-17 | D | A huge backup freezes the options page or exceeds the sync quota | A quota error is shown and nothing is saved. The file size is not checked | Low / Low → Low | Accepted |
| T-18 | I | Someone with the computer or Google account reads topics and checked videos | None beyond Chrome's profile and account protection. Only checked videos stay off sync | Low / Medium → Low | **F-7**, fixed for the video list; the rest accepted |
| T-19 | T | Two tabs or devices save at the same moment and one change is lost | Topics and channels have separate keys; each save rereads first | Low / Low → Low | Accepted |

### TB-6: on-device AI (off by default)

| Id | Type | Threat | Existing control | Rating | Status |
|---|---|---|---|---|---|
| T-20 | T | A title instructs the model to keep the video | JSON data, one session clone per video, and only a listed topic number is accepted. At worst it keeps its own video | Medium / Low → Low | Accepted |
| T-21 | D | Prompts exhaust the computer | One at a time, 25 s limit, 50 queued per tab, stops after failures | Low / Low → Low | Mitigated |

### TB-7: build and release

| Id | Type | Threat | Existing control | Rating | Status |
|---|---|---|---|---|---|
| T-22 | E, T | A taken-over GitHub or store account ships malicious code | 2-Step Verification on the store account (owner's checklist). `main` takes only pull requests that pass `test`. The account can still change that rule | Low / High → Medium | **F-2** |
| T-23 | E, T | A malicious npm package changes the bundle | No runtime packages, `npm ci` with a lockfile and integrity hashes. esbuild still writes the shipped code | Low / High → Medium | **F-2** |
| T-24 | T | A CI action or pull request abuses the workflow | Actions pinned by SHA, read-only token, no secrets, `pull_request` trigger | Low / Medium → Low | Mitigated |
| T-25 | I | A vulnerability is reported in public, or not at all | `SECURITY.md` describes a private route, which works since 2026-12-24 | Low / Medium → Low | **F-1**, fixed |

## Findings

Fixes start with the failing test named here, and keep to the injected-collaborator design.

### F-1: Private vulnerability reporting is off

**Fixed on 2026-12-24:** the owner enabled it, and GitHub's API confirms it.

`SECURITY.md` says to use **Report a vulnerability** on the Security tab, but GitHub reported the setting as disabled, so
reporters had no private route.

- **Fix (owner, settings):** Settings → Security → **Private vulnerability reporting** → Enable.

### F-2: One account can change main and publish

**Partly fixed on 2026-12-24:** the ruleset "Protect main" is active, with no bypass. It requires a pull request and the
`test` check, and blocks force pushes and deletion. Since
2026-12-30, CI builds the store zip from a version tag ([#15](https://github.com/raulkivi/focus-extension/pull/15)).

`main` had no branch protection or ruleset, so a stolen GitHub session could change it without a pull request or passing CI.
The store package was built by hand; uploading it still is.

- **Still open:** no rule covers `v*` tags, which start the release build. Two-factor authentication on GitHub and Dependabot
  alerts are not confirmed.
- **Remains:** no approving review is required, because there is one maintainer, and whoever controls that account can
  merge a pull request or switch the rule off.

- **Fix (owner, settings):** add a ruleset for `main`: require a pull request and the `test` check, and block force pushes
  and deletion. Confirm two-factor authentication on GitHub. Turn on Dependabot alerts.
- **Fix (code):** build the zip in CI from a tag, with a checksum, and upload that file. Delete the old zip first:
  `zip -r` adds to an existing archive, so a file removed from `dist/` would still ship.

### F-3: YouTube's page can pause focus on every device

The focus bar uses an open shadow root and accepts clicks made by scripts. A page script can press **Pause**, which writes
`pausedUntil` to `chrome.storage.sync`. This goes beyond the accepted risk T-3, because it leaves the tab: it affects
all tabs and synced devices, and can be repeated.

- **Fix:** ignore events with `isTrusted === false`, and use a closed shadow root as a second layer. Inject the check, since jsdom
  clicks are never trusted.
- **Test first:** `tests/content/focusBar.test.js`: an untrusted click calls no callback. In `e2e/focusBar.mjs`, a click
  from the page's own script leaves `pausedUntil` at `null`.
- **Not covered:** a page can still trick the user into a real click by covering the bar.

### F-4: A video titled "Made with AI" can fake the AI label

The marker `"content":"Made with AI"` is searched for in the whole watch page. A title that *contains* the marker is
escaped and harmless, and that case is tested. A title or description that *is* `Made with AI` produces the marker exactly
wherever YouTube stores it under a `content` key. A suggestion with that title would then mark the video being checked, and the
wrong answer is kept for 90 days.

- **Confirmed in parts:** the wrong answer was reproduced with a made-up page. Two live watch pages each stored 20
  suggested titles, and the description, under a `content` key (2026-12-24). No live video with that exact title was tried.
- **Marker chosen:** `"trailingLabel":{"content":"Made with AI"`, from the page recorded on 2026-12-23. On two live pages that key
  held only YouTube's own date. It still needs a look at a live labelled page.
- **Fix:** record a live page's structure around the label first. Then require context that only the label has, such as
  its renderer's name, or read only the watched video's part of the data.
- **Test first:** `tests/content/aiLabelFetch.test.js`: a page with a suggestion titled `Made with AI`, and one with that
  description, resolve to `false`. Correct the comment in `selectors.js`, which claims this cannot happen.

### F-5: Importing a backup can turn on network requests

A backup may contain `humanOnly: true`. After the import the extension starts requesting watch pages, while the options
page says only `Imported 1, skipped 0`.

- **Fix:** name it in the result, for example "2 topics are Human-made only, which requests video pages from
  youtube.com", and give the number of hidden channels.
- **Test first:** `tests/core/backup.test.js`: `importBackup` also returns those two counts.

### F-6: Label requests have no timeout, size limit or redirect rule

Two requests that never finish stop all label checks in that tab until the page reloads or filtering is turned off and on. Redirects are followed, although the privacy
statement says that nothing is requested from another site.

- **Related:** a bot-check page that answers with status 200 counts as "not labelled" (see [Evidence](#evidence)).
  Treating it as a refusal, like 429, would avoid storing wrong answers.
- **Fix:** an injected timeout of about 20 s that counts as a failure, and `redirect: 'error'`. Check live that normal
  watch pages do not redirect. A size limit is optional, because the only sender is YouTube.
- **Test first:** `tests/core/aiLabels.test.js`: a request that never settles frees its place after the timeout.
  `tests/content/aiLabelFetch.test.js`: the request sets `redirect: 'error'`.

### F-7: The list of checked videos outlives the feature

The list stays in `chrome.storage.local` after the last Human-made only topic is turned off. The privacy
statement says that only removing the extension deletes it.

- **Fix:** a **Clear checked videos** button in the options, or clear the list when no topic uses it. Update the privacy
  statement with it.
- **Test first:** `tests/core/labelCache.test.js`: `clear()` empties memory and storage, and a later save does not bring
  old entries back.

## Remediation order

| Order | Findings | Effort | Who |
|---|---|---|---|
| 1 | F-1, F-2 settings (done) | Low | Owner |
| 2 | F-3 | Low | Code |
| 3 | F-4 | Medium, needs a live check | Code |
| 4 | F-6, F-5, F-7 | Low each | Code |
| 5 | F-2 release build in CI (done) | Medium | Code |

## Evidence

Checked on 2026-12-24:

| Check | Result |
|---|---|
| F-3 in Chromium with the built extension | A click from the page's script set `pausedUntil` to 07:00 the next morning. The page had no `chrome.storage`, but read the topic label "Rust" |
| F-4 with a made-up watch page | Title or description `Made with AI` → labelled. A title containing the whole marker → not labelled |
| F-5 with a made-up backup | `humanOnly: true` imported; the result holds only counts |
| F-6 with requests that never finish | 2 of 10 started, and the rest waited |
| Repository settings, through GitHub's API | At first: private vulnerability reporting off, `main` not protected, no rulesets. At 04:48 UTC: reporting on, "Protect main" active |
| `npm audit` | 0 known vulnerabilities |
| Published 0.2.1 zip against a build of tag `v0.2.1` | Identical files |

Live watch pages, signed out from a data centre: the first two requests got pages that asked to "confirm you're not a
bot" and held no AI label, although both videos are known to carry it. The extension would store such an answer as "not
labelled" for 7 days. The next two were redirected to `www.google.com`, which supports the redirect rule in F-6.

Not checked: the AI label on live pages from a normal connection, the real AI model, Dependabot's state, two-factor authentication on GitHub, and the package
uploaded to the Chrome Web Store.

## When to update this document

Review it when a change adds a permission, a site, a network request, a message type, a stored field or an import format,
when a finding is fixed, and before each minor release.
