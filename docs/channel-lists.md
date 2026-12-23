# Channel allowlist and blocklist: plan

Status: done (CH-0 to CH-10). All decisions are confirmed by the owner (2026-12-22).

## Goals

1. **Always show** a channel: its videos stay even when no topic matches.
2. **Always hide** a channel: its videos go even when a topic matches.
3. Existing behaviour is unchanged while both lists are empty. No new permission and no network calls.

## Decisions

| Topic | Decision |
|---|---|
| Order of rules | Shorts switch, then blocked channel, then allowed channel, then topics. |
| Shorts from an allowed channel | Stay hidden while **Hide Shorts** is on. |
| Channel in both lists | Impossible: each channel is stored once with a `rule`; adding it to the other list moves it. |
| No active topic | The safety valve stays: an allowlist alone hides nothing. A blocklist still hides its channels. |
| Surface switched off | Neither list applies there, as with topics. Channel pages and subscriptions stay unfiltered. |
| Matching | By handle when both the entry and the video have one, else by the **whole** normalized name. "Rust" must not match "Rust Belt Cooking". |
| Adding a channel | By name in the options, with an optional `@handle` (first), and from the popup on a watch page (second). |
| Namesakes | Entries with different handles stay separate. Adding a name without a handle changes every entry with that name. |
| Namesakes that disagree | Where YouTube shows no handle, hiding wins. |
| Show them / Dim instead of hide | Blocked videos appear dimmed, like every other hidden video. |
| Test a video title | Takes an optional channel name and uses the same policy as the feed. |
| Popup buttons | Two toggles for the channel of the video being watched; clicking the active one takes the channel off the list. The playing video itself is never hidden. |
| Importing a backup | A channel already listed keeps its current rule. |
| Buttons on video tiles | Deferred: YouTube recycles the tiles, and buttons need real elements, unlike the CSS-only video labels. |

### Live findings (2026-12-22, signed out, one search and one watch page)

- Search: 20 of 20 items link to the channel's handle.
- Watch sidebar: 0 of 20 items have a channel link or handle, only the name. Matching by name is therefore
  required, and an entry with only a handle could never work there.
- The watch page's own channel (`ytd-watch-metadata ytd-channel-name a`) gives both name and handle, so CH-9 is feasible.
- The signed-in home feed was checked by hand by the owner on 2026-12-23 and works.

## Data

```js
// chrome.storage.sync key "channels", separate from "settings"
[{ id, name: 'Jon Gjengset', handle: '@jonhoo' /* or null */, rule: 'allow' /* or 'block' */ }]
```

**Why a separate key:** `chrome.storage.sync` limits each item to 8,192 bytes, and all topics already share the
`settings` item. A long channel list there would make saving topics fail. The list is capped at 100 channels, with an error that says so; the byte limit can still be hit earlier by long names, and is reported by `reportingErrors`.

`SettingsStore` keeps its interface and exposes `settings.channels`. It loads both keys and writes only
those that changed, in one `set` call, so editing topics never rewrites the channel list. Change events carry only the changed key, so `subscribe` must reload rather than sanitize the event value;
otherwise editing a topic would appear to clear the channel list.

## Design

```text
FeedFilter ──> policy { active, decide(video) }           (injected: createPolicy(settings))
                 └─ FocusPolicy
                      ├─ ChannelRules { ruleFor(video) → 'allow' | 'block' | null, hasBlocks }
                      └─ KeywordMatcher (unchanged)
```

- **Single responsibility:** `ChannelRules` identifies channels, `KeywordMatcher` matches topics, `FocusPolicy` orders them.
- **Open/closed:** a later rule (for example the AI fallback) changes the policy, not `FeedFilter`.
- **Dependency inversion:** `FeedFilter` receives `createPolicy`; only `content/index.js` builds the real one.

## Tasks

Each task starts with its failing tests.

| Id | Task | Files | Key tests | Depends on |
|---|---|---|---|---|
| CH-0 ✅ | Selectors rechecked live: search and watch on 2026-12-22, signed-in home by hand on 2026-12-23; no change needed | `selectors.js`, fixtures | Fixture for any new markup | none |
| CH-1 ✅ | Channel model and pure operations: parse, sanitize, add, move, remove | `core/channels.js` | Junk dropped; duplicates by handle or name; add moves between lists; cap | none |
| CH-2 ✅ | Store the list under its own key | `core/settings.js` | Existing users load an empty list; a topic change keeps channels and the reverse; only changed keys written | CH-1 |
| CH-3 ✅ | `ChannelRules` | `core/channelRules.js` | Handle beats name; whole name only; accents and case; names that normalize to nothing (emoji) | CH-1 |
| CH-4 ✅ | `FocusPolicy`, and `FeedFilter` using it | `core/focusPolicy.js`, `content/feedFilter.js`, `content/index.js` | Every row of the rule order; safety valve; blocklist without topics | CH-2, CH-3 |
| CH-5 ✅ | Extract the channel handle | `content/extractor.js`, fixtures | `/@handle`, encoded handles, `/channel/UC…` gives none, no link gives `null` | CH-0 |
| CH-6 ✅ | Options section with both lists | `options/index.js`, `static/options.html` | e2e: add, move, remove, feed reacts | CH-4 ✅ |
| CH-7 ✅ | Include channels in the backup | `core/backup.js` | Old backups import; export stays `version: 1` so older installs can still read the topics | CH-1 |
| CH-8 ✅ | Copy: "off-topic items" and "only Shorts are hidden" are wrong once channels can be blocked | `popup/model.js`, `content/focusBar.js` | Wording with and without blocks | CH-4 ✅ |
| CH-9 ✅ | Popup on a watch page: Always show / Always hide this channel | `popup/`, content message `get-channel` | Channel read from the watch page; no buttons elsewhere | CH-5, CH-6 |
| CH-10 ✅ | README, architecture, diagram, screenshots | `docs/`, `README.md` | none | all |

Order: CH-0 → CH-1 → CH-2 and CH-3 → CH-4 → CH-5 → CH-6 to CH-8 (a usable release) → CH-9 → CH-10.

## Risks

| Risk | Handling |
|---|---|
| Some layouts show no channel link, so only the name is available | Confirmed for the watch sidebar. The name is mandatory and the handle only narrows a match. |
| Two channels share a name | Prefer handles. A name-only entry affects both; the options text says so. |
| A channel renames itself | Entries with a handle survive on layouts with links; name-only entries must be re-added. |
| Collaboration videos show a combined name | Not matched in the first version; topics decide. |
| Channel text is missing or wrong after a markup change | A blocked channel would reappear silently. `check:live` fails when channels are unreadable on more than 20% of items. |
