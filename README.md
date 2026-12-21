# Bubblechrome

Bubblechrome is a Manifest V3 Chrome extension that turns eligible homepages into an interactive bubble fountain using declared RSS, Atom, or JSON Feed content, documented same-origin feed paths, and narrowly defined site adapters. The product requirements in [.agents/requirements/PRODUCT_REQUIREMENTS.md](.agents/requirements/PRODUCT_REQUIREMENTS.md) define its behavior, privacy, and supported-site handling.

The fountain is capped at 50 bubbles, automatically cycles through the complete loaded article list, uses randomized platforms and collisions, and supports bubble dragging and story previews. The original page remains available through **Show original page**. Reduced-motion mode uses a stationary accessible layout.

## Load locally in Chrome

1. Open `chrome://extensions` in Google Chrome.
2. Enable **Developer mode**.
3. Select **Load unpacked** and choose this repository's root (the directory containing `manifest.json`).
4. Review the broad HTTPS site-access request and enable access for local testing.
5. On first install, review the homepage-data disclosure in Bubblechrome settings. Choose **I agree and enable Bubblechrome** to opt in; if you close the settings without opting in, pages remain unchanged. An update reopens the disclosure only if you have never made a consent choice.
6. Open or reload an eligible homepage. The extension leaves pages unchanged when no usable content is found.

## Exclude sites

1. Open `chrome://extensions`, select **Details** for Bubblechrome, then choose **Extension options**.
2. Use **Turn off homepage processing** to revoke consent, or re-enable it with **I agree and enable Bubblechrome**. Revocation restores open Bubblechrome pages; reload any page that remains unchanged.
3. Enter a domain such as `example.com` and select **Add site**. A pasted HTTP/HTTPS URL is normalized to its domain.
4. Each entry excludes that domain and all its subdomains on every path. Bubblechrome operates only on HTTPS pages. Remove an entry from the same settings page to re-enable Bubblechrome on that site.

Consent and the exclusion list are saved locally using Chrome extension storage. Chrome Web Store policy treats local processing of page URLs and website content as user-data handling; Bubblechrome uses it only for its disclosed story-browsing feature. If Bubblechrome cannot read the settings, it leaves the page unchanged.

To package the extension without installing dependencies:

```sh
./scripts/package-extension.sh
```

The command validates Manifest V3 metadata and referenced runtime files, then creates `dist/Bubblechrome-v<manifest-version>.zip` with `manifest.json` at the archive root. It excludes docs and test fixtures, verifies the ZIP, and refuses to overwrite a package with the same version. The generated `dist/` directory is ignored by Git.

**The current package is not yet ready for Chrome Web Store submission.** It includes the owner-approved 128×128 PNG icon at [`icons/bubblechrome-128.png`](icons/bubblechrome-128.png). The owner has authorized use of their 1280×800 screenshot at [`store-assets/bubblechrome-store-screenshot.png`](store-assets/bubblechrome-store-screenshot.png) and considers its third-party content fair use. Remaining work includes testing the HTTPS-only changes in an installed extension, verifying consent and revocation, completing dashboard data-use disclosures, and assessing broad host access against Store policy. The policy source is [`docs/privacy.html`](docs/privacy.html); publish and verify the updated policy at `https://danbf.github.io/bubblechrome/privacy.html` before submission. See [.agents/skills/publish/PUBLISH.md](.agents/skills/publish/PUBLISH.md) and [.agents/workflows/DEPLOYMENT.md](.agents/workflows/DEPLOYMENT.md). No upload or publication is performed by the package command.

## Regression fixtures

These are dependency-free browser tests; open each file in Chrome and confirm it displays `PASS`:

- `tests/fountain.test.html`
- `tests/background.test.html`
- `tests/preview.test.html`
- `tests/preview.test.html?animation`
- `tests/preview.test.html?header`
- `tests/preview.test.html?feed`
- `tests/preview.test.html?images`
- `tests/feed.test.html`
- `tests/settings.test.html`

The feed fixture also supports scenarios such as `?scenario=declared-atom`, `declared-json`, `declared-failure`, `declared-empty`, `declared-invalid`, `fallback-last`, `buzzfeed`, `huffpost`, `tasty`, `yahoo`, `yahoo-failure`, `no-consent`, `consent-revoked`, `revoke-after-render`, `excluded`, `storage-error`, `section`, and `exhausted`. External feed availability can vary due to authentication, rate limiting, or anti-bot controls; live site failures should leave the original page intact.

## Feed and privacy notes

On eligible HTTPS root homepages, a supported declared RSS, Atom, or JSON Feed link takes priority. If none is declared, the extension follows the WordPress/general same-origin fallback rules and documented site adapters in the requirements. Yahoo root homepages without a declared feed use Yahoo's public News RSS feed. The extension requests HTTPS feeds and images without cookies or referrers; unsupported images or images blocked by a site's content security policy fall back to title-only bubbles. After opt-in, the extension processes page URLs and homepage/feed data for its story-browsing feature and stores only the user's consent and excluded-domain preferences in local extension storage, so the Chrome Web Store privacy disclosures and hosted policy must describe actual data handling accurately.

If the extension does not appear active, open its card in `chrome://extensions`, confirm it is enabled and has site access, select **Reload** after changing extension files, and reload the homepage. For feed failures, inspect the homepage DevTools console and the extension service-worker inspector.
