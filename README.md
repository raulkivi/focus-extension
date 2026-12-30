# Focus

[![CI](https://github.com/raulkivi/focus-extension/actions/workflows/ci.yml/badge.svg)](https://github.com/raulkivi/focus-extension/actions/workflows/ci.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/raulkivi/focus-extension/badge)](https://scorecard.dev/viewer/?uri=github.com/raulkivi/focus-extension)

**Last changed:** 2026-12-30 · **Source:** https://github.com/raulkivi/focus-extension

A Chrome extension (Manifest V3) that keeps your YouTube recommendations on topic. You define
**focus topics** (for example *Rust* with keywords `cargo, tokio`), and the extension hides every
recommended video that doesn't match one of them.

![Demo: pick the packs Rust programming and Chess on the welcome page, see the feed filtered with the focus bar, use Show them and Pause in the popup, then hide a channel on a video page](docs/images/demo.gif)

*Recorded against a mock feed that uses YouTube's markup; see [Screenshots](#screenshots).*

## How it works

1. **First run:** installing opens a welcome page. Pick topic packs (or add your own topic) and click **Start focusing**.
2. **On YouTube:** videos whose title, channel or description match no active topic are hidden, and so are Shorts. Channels on
   your lists are always shown or always hidden. A topic marked **Human-made only** also hides videos that YouTube
   labels as made with AI.
   A **focus bar** at the bottom left says how many items were hidden.
3. **Popup:** the toolbar icon shows the count and its breakdown (videos and Shorts shelves).
   **Show them** brings the hidden items back dimmed on this tab. **Pause** turns focus off for 15 minutes,
   1 hour or until tomorrow morning, and it resumes by itself. On a video page, **Always show** and **Always hide**
   list that video's channel.
4. **Options:** keyword chips and a **Human-made only** switch per topic, **Undo** after deleting a topic, channel lists, **Test a video title** to see why a video stays or goes, break length,
   focus bar, dim and label switches, and backup (export and import).

## Screenshots

| Welcome page (first run) |
|---|
| ![Welcome page with the packs Rust programming and Chess selected, the surface switches and the Start focusing button](docs/images/welcome.png) |

| Toolbar popup | Feed with focus on Rust and Chess |
|---|---|
| ![Popup with Focus on, 7 items hidden, Show them and Pause buttons, topic chips and surface switches](docs/images/popup.png) | ![The mock feed showing only the six Rust and chess videos, with the focus bar at the bottom left](docs/images/feed-after.png) |

| Feed without focus |
|---|
| ![Mock feed with twelve mixed videos and a Shorts shelf](docs/images/feed-before.png) |

| Popup on a video page |
|---|
| ![Popup with a This channel section for Hype Machine, where Always hide is switched on](docs/images/popup-channel.png) |

| Options page |
|---|
| ![Options page with topic cards, each with keyword chips and a Human-made only switch, the Test a video title box explaining a hidden channel, the Always show and Always hide channel lists, surface switches, break settings and backup buttons](docs/images/options.png) |

## Features

- **Welcome page and topic packs:** eight ready-made packs (Rust programming, Chess, Cooking and more) plus custom topics.
- **Focus topics:** each topic has a name and optional extra keywords, shown as chips. The name always counts as a keyword.
- **Human-made only** (per topic, off by default): hides the topic's videos that YouTube labels as made with AI. See
  [Human-made only topics](#human-made-only-topics).
- **Local keyword matching** on the video title, channel name and description snippet. It is whole-word
  and case-insensitive and ignores accents. `c++` and `c#` work, and a trailing `*` matches a prefix (`lesson*`).
- **Test a video title** on the options page shows whether a title stays in your feed and which keyword matched.
- **Filters these surfaces**, each with its own switch in the popup and options page:
  - Home feed
  - Search results
  - Watch-page sidebar ("Up next")
  - Shorts: hides Shorts shelves and Shorts videos everywhere
  - Ads in the first three follow the same rules as videos: one stays only if its title or advertiser matches an active topic. An ad without a
    readable title is hidden. Ads that play in or around the video are not affected.
- **Popup:** the number of hidden items with a breakdown, a **Show them** button that dims them on the current tab,
  and a **Pause** button that ends by itself. The toolbar badge shows the same count.
- **Focus bar** on YouTube with the count, Show them and Pause. Turn it off in the options.
- **Dim instead of hide** (options): hidden videos stay in place, faded.
- **Video labels** (options, off by default): a small label on each video says why it stays or goes, such as the matching
  topic, "Rust (AI)" for a topic the AI picked, "Labelled AI" or "No topic matches" on dimmed videos.
- **Breaks:** choose a pause of 15 minutes, 1 hour or until tomorrow morning.
- **Channels:** list channels to **always show** or **always hide**, whatever your topics say.
  On a video page, the popup has both buttons for that channel. In the options, enter the name
  exactly as on YouTube; a handle is optional and tells namesakes apart.
- **AI for unclear titles** (experimental, off by default): when no keyword matches, Chrome's built-in AI can still
  assign a video to one of your topics. See [AI for unclear titles](#ai-for-unclear-titles-experimental).
- **Backup:** export and import topics and channels as a `.json` file. Each topic keeps its **Human-made only** setting,
  and the import says how many topics have it on and how many channels it hides.
- **Help in the interface:** every control has a tooltip, the options page lists which rule wins, and a **Help** link in
  the popup, the options and the welcome page opens this guide.
- **Undo:** deleting a topic in the popup or the options offers **Undo** until you close that page; the topic comes back
  with its keywords, at its place.
- A master **Focus mode** switch turns filtering off and brings every video back immediately.
- Settings are stored in `chrome.storage.sync`, so they follow your Chrome profile.
- What leaves the device, and when: see [Privacy](#privacy).
- The only permission is `storage`, and the extension runs only on `www.youtube.com`.

> **Safety valve:** if no topic is active, only channels you always hide are filtered (and Shorts, if that switch is on).
> Without this, a fresh install would show an empty feed.

## Human-made only topics

1. Open the options page (the gear in the popup) and find the topic's card under **Focus topics**.
2. Turn on **Human-made only** at the bottom of the card. It applies at once, on every open YouTube tab.
3. A video that matches the topic is now hidden when YouTube labels it as made with AI.
4. To see what was hidden and why, turn on **Label each video with the reason** and click **Show them** in the popup or
   the focus bar: such a video reads **Labelled AI**.
5. Turn the switch off to bring those videos back.

- **Check:** feed tiles carry no label, so the extension requests the video's watch page from `www.youtube.com`, two at a
  time.
- **Delay:** a video stays until the answer arrives, then it is hidden if labelled.
- **Several topics:** when a video matches more than one, only the first matching topic in your list counts.
- **Channels:** each video is judged by its own label. Videos of an always-shown channel are never checked.
- **Cache:** answers are kept in `chrome.storage.local`, at most 3,000 videos; "labelled" for 90 days and "not labelled"
  for 7. The list is deleted when no topic is **Human-made only** any more.
- **Test a video title:** it never asks YouTube, so for such a topic it says the video stays, and is hidden if labelled.
- **Failures:** a failed request, or one that takes over 20 seconds, counts as "not labelled". After an HTTP 429 or 403, a
  bot check, or three failures in a row, the extension stops asking until you reload the page or turn filtering off and on.

Known limitations:

- Only videos that YouTube labels are hidden. An AI video without the label counts as human-made and passes.
- If YouTube changes the label's wording, labelled videos pass until the extension is updated.
- A Shorts tile without a watch link is not checked. **Hide Shorts** covers it.

Design and live findings: [docs/human-only.md](docs/human-only.md).

## AI for unclear titles (experimental)

Turn it on in the options under **AI**. It is asked only about videos that match no keyword, and it can only keep a
video, never hide one. Such a video stays hidden until the AI answers. Channel lists and Hide Shorts always win.

- **Requirements:** desktop Chrome 138 or later. Per Chrome's documentation: 22 GB free disk space, and a GPU with more
  than 4 GB of memory or 16 GB of RAM with 4 CPU cores. The options page shows whether your computer qualifies.
- **Download:** Chrome itself downloads the model once, only after you click **Download the model**.
- **Privacy:** the model runs on your computer. The AI fallback sends titles nowhere and makes no network requests.
- **Limits:** answers can be wrong. Chrome lists English, Spanish, Japanese, German and French as supported; the
  extension asks for English only, so titles in other languages are a best effort.

Without a ready model everything works as with the switch off. Design and test list: [docs/ai-fallback.md](docs/ai-fallback.md).

## Privacy

- Matching happens in your browser.
- Your topics, channels and switches leave the device only through Chrome Sync, if you have it turned on.
- While no topic is **Human-made only**, the extension makes no network requests of its own.
- With the switch on, it requests `www.youtube.com/watch?v=<id>` for videos that match such a topic. The requests are sent
  without cookies and without a referrer, so they carry neither your sign-in nor the page you are on. YouTube sees
  them, with your IP address, as it sees any page load.
- The checked video ids stay on this device.

Full statement: [docs/store/privacy.md](docs/store/privacy.md).

## Install (developer mode)

```bash
npm install
npm run build            # produces dist/
```

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select the `dist/` folder.
3. The welcome page opens. Pick your topics and click **Start focusing**. Open the options later from the gear in the popup.
4. Open or refresh YouTube.

`npm run zip` packs `dist/` into `youtube-focus.zip`. The package for the Chrome Web Store is built in CI from a version
tag: see [Releasing](CONTRIBUTING.md#releasing).

## Development

```bash
npm test                 # unit tests (Vitest + jsdom)
npm run test:watch       # TDD loop
npm run build && npm run test:e2e   # end-to-end tests in Chromium (Playwright): e2e/smoke.mjs loads the area files in e2e/
```

The toolbar icon's source is `assets/icon.svg`. After editing it, run `npm run icons` to re-render
`static/icons/icon-{16,32,48,128}.png`.

`npm run screenshots` rebuilds the extension and re-renders the README images and demo GIF in `docs/images/`
from a mock feed ([`scripts/screenshots.mjs`](scripts/screenshots.mjs)). It needs `ffmpeg` on `PATH`.
Run it after changing the popup, options page, welcome page or focus bar.

`npm run store-assets` renders the Chrome Web Store images into `docs/store/images/`; the listing text and
submission checklist are in [docs/store/listing.md](docs/store/listing.md).

The e2e test needs Playwright's full Chromium build (`npx playwright install chromium`); the headless shell
cannot load extensions. To use another browser instead: `CHROMIUM_PATH=/path/to/chromium npm run test:e2e`
(same for `npm run icons`, `npm run screenshots` and `npm run store-assets`).

CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs the unit tests, the build and the e2e test on every pull request.
CodeQL, OpenSSF Scorecard and a hidden-Unicode scan run beside it, and Dependabot proposes updates weekly.

The project is developed test-first. See [docs/architecture.md](docs/architecture.md) for the
design and [docs/PLAN.md](docs/PLAN.md) for status and next steps.

## When YouTube changes its markup

All YouTube DOM selectors and the AI label markers live in [`src/content/selectors.js`](src/content/selectors.js), and the matching
test fixtures in [`tests/fixtures/youtube.js`](tests/fixtures/youtube.js). If filtering stops working
after a YouTube redesign:

1. Run `npm run check:live`. It opens YouTube signed out and lists what the selectors miss on the search and
   watch pages, and whether YouTube's AI label is still recognised. The signed-out home feed is usually empty, so
   check that one by hand.
2. Inspect a feed item in DevTools.
3. Add the new markup to the fixtures, so a test fails.
4. Update the selectors until the test passes.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and the [code of conduct](CODE_OF_CONDUCT.md). Changes are listed in
[CHANGELOG.md](CHANGELOG.md).

## Security

Report vulnerabilities privately, as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
