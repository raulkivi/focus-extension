# Security policy

**Last changed:** 2026-12-24 · **Source:** https://github.com/raulkivi/focus-extension

## Supported versions

Only the latest release gets security fixes.

## Reporting a vulnerability

Report it privately: on the repository's **Security** tab, choose **Report a vulnerability**. Do not open a public issue for a security problem.

Include:

- the extension version and Chrome version,
- steps to reproduce,
- what an attacker gains.

## Scope

- In scope: the extension's code in this repository, including the content script on `www.youtube.com`, the extension pages, the optional on-device AI fallback and the requests to `www.youtube.com` made for Human-made only topics.
- Out of scope: YouTube itself, Chrome and its built-in AI model.

The design's security notes and accepted risks are in [docs/architecture.md](docs/architecture.md#security);
threats and open findings are in [docs/threat-model.md](docs/threat-model.md).
