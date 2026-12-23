# Contributing to Focus

**Last changed:** 2026-12-23 · **Source:** https://github.com/raulkivi/focus-extension

Bug reports, selector fixes and small improvements are welcome. For a larger change, open an issue first so the design can be agreed before you write code.

## Setup

- Node 22.22.2+, 24.15+ or 26+.
- `npm ci`
- `npx playwright install chromium` (the e2e test needs the full Chromium build, not the headless shell).

## Rules

- Test first: write or extend a failing test in `tests/` before changing `src/`.
- Keep `src/core/` and `src/content/` (except `index.js`) free of `chrome.*`. Inject collaborators instead.
- YouTube selectors go only in `src/content/selectors.js`, with matching fixtures in `tests/fixtures/youtube.js`.
- The only permission is `storage`. A change that needs another permission, a network request or new data use must be discussed in an issue first.
- Update `docs/PLAN.md` and `docs/architecture.md` when behavior or design changes, and the texts in `docs/store/` when data use changes.
- Add user-visible changes to the `[Unreleased]` section of `CHANGELOG.md`.

## Before opening a pull request

```bash
npm test
npm run build && npm run test:e2e
```

- Keep pull requests small, one change each.
- If you changed the popup, options page, welcome page or focus bar, run `npm run screenshots` (needs `ffmpeg`).
- If YouTube changed its markup, follow [When YouTube changes its markup](README.md#when-youtube-changes-its-markup).

## License

Contributions are licensed under the [MIT License](LICENSE).
