# Deployment

This project has no compile step or dependency installation. Its release ZIP is generated directly from the Manifest V3 source.

## Local release validation

1. Run the relevant browser fixtures documented in `README.md`.
2. Load the repository root as an unpacked extension from `chrome://extensions` with Developer mode enabled. Test first-run disclosure/opt-in and revocation, then test the release candidate on representative supported and unsupported homepages, review site-access prompts, and inspect extension/service-worker errors.
3. Review `manifest.json` and confirm all permissions, HTTPS content-script matches, and host permissions are necessary and accurately disclosed. Broad HTTPS access remains a review risk; do not treat a justification as removing that risk. `activeTab` is not equivalent to automatic all-site operation.
4. Generate the ZIP:

   ```sh
   ./scripts/package-extension.sh
   ```

5. Inspect `dist/Bubblechrome-v<version>.zip`. The script uses an explicit runtime-file allowlist, verifies the archive and referenced local manifest files, and excludes repository docs and tests. The script refuses to overwrite an existing same-version package. `dist/` is ignored by Git.
6. Resolve all store-readiness blockers in `.agents/skills/publish/PUBLISH.md`. The revised packaged 128×128 PNG icon and `store-assets/bubblechrome-store-screenshot.png` are owner-approved; the owner considers the screenshot's third-party content fair use. Publish and verify the updated privacy policy. Validate HTTPS-only behavior in the installed extension. The owner accepts the broad-host-access review risk in order to retain automatic operation; accurately justify it and resolve any Chrome Web Store dashboard warnings before submission. The `storage` permission is used for local consent and exclusions.

## GitHub Pages privacy policy

- The policy source is `docs/privacy.html`; the intended public URL is `https://danbf.github.io/bubblechrome/privacy.html`.
- `.github/workflows/pages.yml` publishes the `docs/` directory from `main` using GitHub Pages Actions.
- GitHub Pages is configured to use **GitHub Actions**. Run the workflow or push a change under `docs/` on `main` to deploy; do not change repository visibility as part of deployment.
- Verify that the policy URL loads publicly and that its GitHub Issues contact is accessible before using it in a Chrome Web Store listing.
- The policy must reflect actual extension behavior. Recheck it when the extension's permissions, page/feed processing, network requests, storage, or third-party interactions change.

## Chrome Web Store submission

- Follow the current [Chrome Web Store preparation](https://developer.chrome.com/docs/webstore/prepare/), [publishing](https://developer.chrome.com/docs/webstore/publish/), [privacy practices](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy/), [listing](https://developer.chrome.com/docs/webstore/cws-dashboard-listing/), and [image](https://developer.chrome.com/docs/webstore/images/) guidance.
- Upload the verified ZIP through the authorized publisher account in the Chrome Web Store Developer Dashboard. Keep the listing, permission justifications, data-use disclosures, and privacy policy consistent with the actual code.
- Use a higher manifest version for every update. Never put dashboard credentials or API tokens in source control.
- Uploading, submitting for review, or publishing requires explicit user authorization. Prefer deferred publishing unless the user requests publication after approval.
- Record the version, artifact path, validation results, dashboard state, and remaining limitations. A successful package is not evidence that a listing was accepted or published.
