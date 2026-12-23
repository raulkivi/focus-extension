# Focus

**Last changed:** 2026-12-23 · **Source:** https://github.com/raulkivi/focus-extension

A Chrome extension (Manifest V3) that keeps your YouTube recommendations on topic. You define
**focus topics** (for example *Rust* with keywords `cargo, tokio`), and the extension hides every
recommended video that doesn't match one of them.

![Demo: pick the packs Rust programming and Chess on the welcome page, see the feed filtered with the focus bar, use Show them and Pause in the popup, then hide a channel on a video page](docs/images/demo.gif)

*Recorded against a mock feed that uses YouTube's markup; see [Screenshots](#screenshots).*

## How it works

1. **First run:** installing opens a welcome page. Pick topic packs (or add your own topic) and click **Start focusing**.
2. **On YouTube:** videos whose title, channel or description match no active topic are hidden, and so are Shorts. Channels on
   your lists are always shown or always hidden.
   A **focus bar** at the bottom left says how many items were hidden.
3. **Popup:** the toolbar icon shows the count and its breakdown (videos and Shorts shelves).
   **Show them** brings the hidden items back dimmed on this tab. **Pause** turns focus off for 15 minutes,
   1 hour or until tomorrow morning, and it resumes by itself. On a video page, **Always show** and **Always hide**
   list that video's channel.
4. **Options:** keyword chips per topic, channel lists, **Test a video title** to see why a video stays or goes, break length,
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
| ![Options page with topic cards and keyword chips, the Test a video title box explaining a hidden channel, the Always show and Always hide channel lists, surface switches, break settings and backup buttons](docs/images/options.png) |

## Features

- **Welcome page and topic packs:** eight ready-made packs (Rust programming, Chess, Cooking and more) plus custom topics.
- **Focus topics:** each topic has a name and optional extra keywords, shown as chips. The name always counts as a keyword.
- **Local keyword matching** on the video title, channel name and description snippet. It is whole-word
  and case-insensitive and ignores accents. `c++` and `c#` work, and a trailing `*` matches a prefix (`lesson*`).
- **Test a video title** on the options page shows whether a title stays in your feed and which keyword matched.
- **Filters these surfaces**, each with its own switch in the popup and options page:
  - Home feed
  - Search results
  - Watch-page sidebar ("Up next")
  - Shorts: hides Shorts shelves and Shorts videos everywhere
- **Popup:** the number of hidden items with a breakdown, a **Show them** button that dims them on the current tab,
  and a **Pause** button that ends by itself. The toolbar badge shows the same count.
- **Focus bar** on YouTube with the count, Show them and Pause. Turn it off in the options.
- **Dim instead of hide** (options): hidden videos stay in place, faded.
- **Video labels** (options, off by default): a small label on each video says why it stays or goes, such as the matching
  topic, "Rust (AI)" for a topic the AI picked, or "No topic matches" on dimmed videos.
- **Breaks:** choose a pause of 15 minutes, 1 hour or until tomorrow morning.
- **Channels:** list channels to **always show** or **always hide**, whatever your topics say.
  On a video page, the popup has both buttons for that channel. In the options, enter the name
  exactly as on YouTube; a handle is optional and tells namesakes apart.
- **AI for unclear titles** (experimental, off by default): when no keyword matches, Chrome's built-in AI can still
  assign a video to one of your topics. See [AI for unclear titles](#ai-for-unclear-titles-experimental).
- **Backup:** export and import topics and channels as a `.json` file.
- A master **Focus mode** switch turns filtering off and brings every video back immediately.
- Settings are stored in `chrome.storage.sync`, so they follow your Chrome profile.
- The extension makes no network requests. Your topics, channels and switches leave the device only through Chrome Sync,
  if you have it turned on. The only permission is `storage`, and the extension runs only on `www.youtube.com`.

> **Safety valve:** if no topic is active, only channels you always hide are filtered (and Shorts, if that switch is on).
> Without this, a fresh install would show an empty feed.

## AI for unclear titles (experimental)

Turn it on in the options under **AI**. It is asked only about videos that match no keyword, and it can only keep a
video, never hide one. Such a video stays hidden until the AI answers. Channel lists and Hide Shorts always win.

- **Requirements:** desktop Chrome 138 or later. Per Chrome's documentation: 22 GB free disk space, and a GPU with more
  than 4 GB of memory or 16 GB of RAM with 4 CPU cores. The options page shows whether your computer qualifies.
- **Download:** Chrome itself downloads the model once, only after you click **Download the model**.
- **Privacy:** the model runs on your computer. The extension sends titles nowhere and makes no network requests.
- **Limits:** answers can be wrong. Chrome lists English, Spanish, Japanese, German and French as supported; the
  extension asks for English only, so titles in other languages are a best effort.

Without a ready model everything works as with the switch off. Design and test list: [docs/ai-fallback.md](docs/ai-fallback.md).

## Install (developer mode)

```bash
npm install
npm run build            # produces dist/
```

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select the `dist/` folder.
3. The welcome page opens. Pick your topics and click **Start focusing**. Open the options later from the gear in the popup.
4. Open or refresh YouTube.

`npm run zip` creates `youtube-focus.zip` for the Chrome Web Store.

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

The project is developed test-first. See [docs/architecture.md](docs/architecture.md) for the
design and [docs/PLAN.md](docs/PLAN.md) for status and next steps.

## When YouTube changes its markup

All YouTube DOM selectors live in [`src/content/selectors.js`](src/content/selectors.js), and the matching
test fixtures in [`tests/fixtures/youtube.js`](tests/fixtures/youtube.js). If filtering stops working
after a YouTube redesign:

1. Run `npm run check:live`. It opens YouTube signed out and lists what the selectors miss on the search and
   watch pages. The signed-out home feed is usually empty, so check that one by hand.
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
