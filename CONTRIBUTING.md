# Contributing to Focus

**Last changed:** 2026-12-24 · **Source:** https://github.com/raulkivi/focus-extension

Bug reports, selector fixes and small improvements are welcome. For a larger change, open an issue first so the design can be agreed before you write code.

## Setup

- Node 22.22.2+, 24.15+ or 26+.
- `npm ci`
- `npx playwright install chromium` (the e2e test needs the full Chromium build, not the headless shell).

## Rules

- Test first: write or extend a failing test in `tests/` before changing `src/`.
- Keep `src/core/` and `src/content/` (except `index.js`) free of `chrome.*`. Inject collaborators instead.
- Code that parses data the user did not write also gets a random-input test in `tests/fuzz/`. When one fails, copy the printed
  input into the module's own test, then fix the code.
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

## Releasing

For the owner:

1. In a pull request, set the new version in `static/manifest.json`, `package.json` and `package-lock.json`, and give it a
   dated section in `CHANGELOG.md`. Merge it.
2. Tag that commit on `main` and push the tag: `git tag v1.2.3 && git push origin v1.2.3`.
3. Wait for the **Release** workflow. It runs all checks and creates a draft release with the zip and its checksum. If it
   stops, no release is created.
4. Read the draft and publish it. Download its zip, compare it with `sha256sum --check`, and upload that file to the Chrome
   Web Store.

To check a published zip, use the Node major version of `.github/workflows/release.yml` (24), run `npm ci`, `npm run build` and `node scripts/release.mjs v1.2.3` on the tag, and compare the
checksums.

## License

Contributions are licensed under the [MIT License](LICENSE).
