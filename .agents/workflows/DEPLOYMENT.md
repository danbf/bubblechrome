# Deployment

This workflow describes release guidance for the Chrome extension. No release tooling or publication destination is established yet.

- Run the project's available checks and build steps before packaging a release.
- Load the release artifact as an unpacked extension in Chrome and verify the affected features, permissions, and extension errors.
- Review the manifest, bundled resources, and permissions; ensure the package contains no secrets or remotely hosted executable code.
- If publishing to the Chrome Web Store, follow the current store submission and policy requirements, and verify listing and privacy disclosures match the release.
- Publish only when the user has authorized it. Record the version, checks performed, and any remaining limitations.
