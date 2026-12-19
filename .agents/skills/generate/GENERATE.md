# Generate — implement, validate, and package Bubblechrome

Use this guidance when creating or changing the extension or generating a release ZIP. Read `AGENTS.md` and `.agents/requirements/PRODUCT_REQUIREMENTS.md` first; requirements are the source of truth for product behavior.

## Implementation

1. Inspect the existing implementation and targeted browser fixtures before editing. Preserve the dependency-free Manifest V3 architecture unless a user request requires a change.
2. Implement only requested behavior and applicable product requirements. Ask before making material scope or permission-model decisions.
3. Keep all executable code packaged locally; do not use remote code. Treat page content, feed data, and messages as untrusted.
4. Persist the user-managed excluded-domain list only in `chrome.storage.local`. Keep normalized domain matching consistent between `src/settings-utils.js`, the Options UI, and the content-script bypass. Do not sync or transmit the list.
5. Update the targeted `tests/*.test.html` fixture and relevant requirements/docs when behavior changes.
6. Run the affected browser fixture(s), any existing checks, and `git diff --check`. For runtime changes, reload the unpacked extension in Chrome and test the affected flow when possible.
7. Report test results and any Chrome behavior that could not be verified.

## Generate a Chrome extension package

This project has no transpilation or dependency-install step. To create a package from the checked-out source:

```sh
./scripts/package-extension.sh
```

The script validates the Manifest V3 JSON and referenced runtime files, then writes `dist/Bubblechrome-v<manifest-version>.zip`. The ZIP has `manifest.json` at its root and includes the runtime `src/` files and Options UI, not repository documentation or browser test fixtures. Generated `dist/` output is ignored by Git.

The package script produces a development/release candidate ZIP; it does not certify store readiness. Before upload, resolve the blockers listed in `.agents/skills/publish/PUBLISH.md`, including the required packaged 128×128 PNG icon and required store screenshot.

Do not change the manifest version for ordinary development. For an authorized release, increase it to a valid version greater than the last uploaded version, then regenerate and inspect the ZIP.
