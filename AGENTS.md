# AGENTS.md

This repository contains Bubblechrome, a Manifest V3 Google Chrome extension. Its product scope and acceptance criteria are authoritative in `.agents/requirements/PRODUCT_REQUIREMENTS.md`.

## Project map

- `manifest.json` — extension metadata, permissions, background worker, and content-script entry points
- `icons/` — extension icon artwork and packaged 128×128 PNG
- `src/` — dependency-free extension runtime, including settings-domain matching
- `options.html`, `options.css`, `options.js` — first-run privacy consent and excluded-domain settings
- `tests/*.test.html` — browser-run regression fixtures
- `docs/privacy.html` — public privacy policy served by GitHub Pages
- `.github/workflows/pages.yml` — publishes static `docs/` content through GitHub Pages
- `.agents/skills/generate/GENERATE.md` — implementation and package-generation guidance
- `.agents/skills/publish/PUBLISH.md` — Chrome Web Store release preparation and submission
- `.agents/workflows/` — review and deployment procedures
- `scripts/package-extension.sh` — creates a versioned Chrome Web Store ZIP

## Working rules

- Read this file and `.agents/requirements/PRODUCT_REQUIREMENTS.md` before changing product behavior. Preserve homepage-only scope, safe rendering, privacy, and fail-open behavior.
- Keep the implementation dependency-free unless the task requires otherwise. Do not introduce remotely hosted executable code or unnecessary permissions.
- Treat page data, feeds, and messages as untrusted. Never add secrets or credentials to the repository or release artifact.
- Add or update the smallest relevant browser regression fixture. Run the existing checks and report what was not verified in Chrome.
- Update the relevant requirements, README, skills, or workflows whenever implementation or release behavior changes.
- Keep `manifest.json` aligned with runtime files and the permissions actually required. Before a store release, review the broad host access against current Chrome Web Store minimum-permission policy; ask before changing the product's access model.
- Do not inspect page URLs, page DOM, or feeds before the user's explicit local-processing consent. Gate all work on `homepageDataConsent`, fail closed on storage errors, and stop/restore active pages when consent is revoked.

## Release guidance

- For code generation, use `.agents/skills/generate/GENERATE.md`.
- For packaging or Chrome Web Store work, use `.agents/skills/publish/PUBLISH.md` and `.agents/workflows/DEPLOYMENT.md`.
- Keep `docs/privacy.html` synchronized with actual runtime data handling. Do not describe the Pages URL as live until the GitHub Pages deployment succeeds.
- Excluded domains belong only in `chrome.storage.local`; they are not synced. Keep the options UI, page bypass, privacy policy, tests, and requirements aligned.
- Consent is stored only in `chrome.storage.local`. Explain that local page/feed processing still counts as user-data handling under Chrome Web Store policy; keep the in-product disclosure, Store copy, privacy policy, and dashboard data-use disclosures consistent.
- Package with `./scripts/package-extension.sh`; the version comes from `manifest.json`.
- Never upload, submit for review, or publish without the user's explicit authorization. Do not put Chrome Web Store credentials or API tokens in source control.
