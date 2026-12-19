# generate — Create or update the Chrome extension

Use this guidance when creating or changing Bubblechrome's extension files and related documentation. Read `AGENTS.md` first and keep changes within the requested scope.

## Implementation guidance
- Start from the requested behavior and existing code; do not invent product features or select a framework or build system without a reason.
- Use Manifest V3 for new extension work and keep the manifest aligned with the actual entry points and resources.
- Request the least privilege needed: minimize API permissions, host permissions, content-script matches, and web-accessible resources.
- Respect Chrome extension content security policy and package executable code with the extension; do not depend on remotely hosted executable code.
- Validate messages and external inputs at trust boundaries. Avoid unsafe HTML injection and exposing privileged operations to untrusted pages.
- Do not place secrets in the extension package or repository. Document configuration and any new permissions in the README.

## Validation
- Run the relevant tests, lint, and build commands if the project provides them; do not claim checks that were not run.
- When extension behavior changes, load the built or source extension through `chrome://extensions` in Developer mode and exercise the affected behavior.
- Check the extension's errors and relevant browser consoles, and test permission prompts and denied access where applicable.
- If Chrome or another required tool is unavailable, state what remains unverified.

## Notes
This repository follows a trunk-style agent layout: `AGENTS.md` is the entry point, and `.agents/` contains specialized guidance and workflows.
