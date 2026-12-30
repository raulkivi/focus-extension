# Changelog

**Last changed:** 2026-12-30 · **Source:** https://github.com/raulkivi/focus-extension

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.2.2] - 2026-12-30

### Changed

- The stored list of checked videos is deleted when no topic is **Human-made only** any more.

### Fixed

- **Human-made only** no longer hides a video because its description, or the title of a suggested video, is exactly
  "Made with AI".
- A request for the AI label that never ends is stopped after 20 seconds, so it no longer blocks later checks.
- **Human-made only**: when YouTube answers with a bot check, the extension stops asking and no longer stores the video
  as "not labelled" for 7 days.
- A channel is no longer listed twice when its handle becomes known after another entry already has it. A backup with such a list
  could not be imported.
- Ads in the home feed, search results and the watch-page sidebar are filtered like videos: an ad stays only if it matches an
  active topic. Ads that play in or around the video are not affected.
- Importing a backup with junk among a topic's keywords skips the junk instead of failing.

### Security

- The focus bar ignores clicks made by scripts in YouTube's page, which could pause focus on all your synced devices.
- The requests for **Human-made only** topics no longer follow redirects, so they cannot reach another site.
- Importing a backup now says how many imported topics are Human-made only, which sends requests to YouTube, and how many
  imported channels are always hidden.

## [0.2.1] - 2026-12-23

### Changed

- The 128 px icon has 16 px of transparent padding around the artwork, as the Chrome Web Store asks. The toolbar icons
  are unchanged.

## [0.2.0] - 2026-12-23

### Added

- **Human-made only** switch on each topic, off by default: hides the topic's videos that YouTube labels as made with AI.
- Tooltips on every control of the popup, the options page, the welcome page and the focus bar.
- **Help** link to the user guide in the popup, the options page and the welcome page.
- **Undo** after deleting a topic, in the popup and on the options page.
- The options page lists which rule wins: Shorts, channel lists, topics, then Human-made only.

### Changed

- With a **Human-made only** topic, the extension now requests video pages from `youtube.com`, without cookies or a referrer, to read the
  AI label.
- New icon: a play triangle inside viewfinder brackets replaces the play triangle in a ring.

### Fixed

- The keyword placeholder on the options page no longer gets cut off.
- Video labels stay on the thumbnail of stacked course and playlist results in search.
- The channel list cards on the options page are as tall as their content, not as the form beside them.
- The popup no longer shows a lone dash as the count when the active tab is not YouTube.

## [0.1.0] - 2026-12-23

### Added

- Topic and keyword filtering of the YouTube home feed, search results, watch sidebar and Shorts.
- Channel lists: always show or always hide a channel.
- Popup, options page, welcome page, focus bar, pause with auto-resume, and dim mode.
- Optional video labels and optional on-device AI fallback, both off by default.
- Backup export and import.

[Unreleased]: https://github.com/raulkivi/focus-extension/compare/v0.2.2...HEAD
[0.2.2]: https://github.com/raulkivi/focus-extension/compare/v0.2.1...v0.2.2
[0.2.1]: https://github.com/raulkivi/focus-extension/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/raulkivi/focus-extension/compare/8d0f37a...v0.2.0
