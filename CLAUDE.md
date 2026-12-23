# CLAUDE.md

- Test-driven development: write or extend a failing test (`tests/`) before changing `src/`.
- Keep `src/core/` and `src/content/` (except `index.js`) free of `chrome.*`, and inject collaborators instead.
- YouTube selectors go only in `src/content/selectors.js`, with matching fixtures in `tests/fixtures/youtube.js`.
- Before committing, run `npm test`, then `npm run build && npm run test:e2e`.
- Update `docs/PLAN.md` and `docs/architecture.md` when behaviour or design changes.
