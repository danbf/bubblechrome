# Publish — prepare and submit to the Chrome Web Store

Use this guidance when preparing a Chrome Web Store release. Read `AGENTS.md`, `.agents/requirements/PRODUCT_REQUIREMENTS.md`, and `.agents/workflows/DEPLOYMENT.md` first. Follow Google's current [preparation](https://developer.chrome.com/docs/webstore/prepare/), [publishing](https://developer.chrome.com/docs/webstore/publish/), [listing](https://developer.chrome.com/docs/webstore/cws-dashboard-listing/), [privacy](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy/), and [image](https://developer.chrome.com/docs/webstore/images/) guidance; policy requirements can change.

## Authorization and credentials

- Preparing or packaging a candidate does not authorize uploading, submitting for review, or publishing it. Do those actions only after the user explicitly authorizes that release action.
- Use the Chrome Web Store Developer Dashboard with the publisher's account. Do not request, store, print, or commit passwords, recovery codes, API secrets, or tokens. Do not configure automated publishing unless the user specifically asks and a secure secret-management approach is approved.
- When submitting, choose deferred publishing unless the user explicitly asks for automatic publication after review.

## Release gates

Do not represent a package as store-ready until each applicable item below is complete:

1. **Version and manifest:** Check the package's `manifest.json`, name, description (132-character maximum), version, Manifest V3 fields, permissions, match patterns, and local resource paths. Every uploaded update must use a version higher than the last uploaded version.
2. **Permissions and single purpose:** Request the narrowest permissions necessary. Bubblechrome declares broad HTTPS host access and static content-script matches on HTTPS sites, which is an outstanding review risk—not a risk solved by wording. It enables automatic checks across arbitrary publishers and cross-origin feed and image fetching; it also exposes sites where no feed exists to the content-script match even though runtime checks fail open. The selected product behavior has no user click on each homepage, so `activeTab` alone cannot provide equivalent behavior. If reducing host access is a release priority, change the product to click-to-run or a bounded user-selected host list and update requirements, code, privacy disclosures, and tests before release. Do not claim `activeTab` is behavior-equivalent or that justifications guarantee approval. The `storage` permission exists for two concrete local preferences: explicit homepage-data consent and excluded domains. It stores neither page URLs nor feed/story data.
3. **Package icon:** Include a 128×128 PNG extension icon in the ZIP and declare it in the manifest. The owner approved the revised blue bubble-fountain-on-parchment-scroll artwork at `icons/bubblechrome.svg` and `icons/bubblechrome-128.png`.
4. **Listing assets:** Supply at least one 1280×800 or 640×400 screenshot and the required store listing icon. The owner has authorized use of their screenshot, `store-assets/bubblechrome-store-screenshot.png`, a 1280×800 crop of the real extension, and considers the third-party content shown to be fair use.
5. **Privacy disclosures:** Bubblechrome handles visited-page URLs and website content locally after opt-in, requests HTTPS feeds and images from destination providers without cookies or referrers, and stores consent and excluded-domain preferences in `chrome.storage.local` without syncing them. Its worker CSP restricts connections to HTTPS, including redirects; article navigation after a user click is controlled by the destination and browser. Current Chrome Web Store policy classifies local processing as data handling. Disclose website content and web browsing activity accurately in the dashboard's current data-use fields; do not claim no user data is handled. The first-run disclosure must explain this feature and obtain affirmative consent before page processing. Publish the updated `docs/privacy.html` and verify `https://danbf.github.io/bubblechrome/privacy.html` before using it. Validate the installed extension's network behavior against Google's [user data requirements](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq) before submission.
6. **Testing:** Run all relevant browser fixtures listed in the README. Load the candidate unpacked in Chrome, verify first-run disclosure and affirmative opt-in, confirm no page processing without consent, test revocation/restoration and install/update prompts for missing versus explicit consent, representative supported and unsupported homepages, fail-open behavior, previews, and extension/service-worker errors. Do not rely on syntax or fixture tests alone.
7. **Package audit:** Run `./scripts/package-extension.sh`; inspect the ZIP listing and contents. Confirm `manifest.json` is at archive root, every packaged resource is referenced by the manifest or Options UI, tests/docs/secrets/development files are absent, and no remote executable code is used. Keep the packaging allowlist explicit; do not recursively include source directories. Preserve readable local JavaScript; minification does not cure unused-file clutter and can hinder review.
8. **Store listing:** Prepare an accurate title, short and full description, category, language, support contact/URL, privacy policy URL, distribution settings, single-purpose statement, permission justifications, and test instructions if needed. Avoid unsupported claims or copied branding/assets.

## Store listing

Use this copy in the Developer Dashboard. It describes the current implementation; do not claim that every site is supported or that the extension never processes browsing data.

- **Name:** Bubblechrome
- **Short description:** Turn eligible homepages into an interactive story-browsing bubble fountain.
- **Single purpose:** After the user opts in, Bubblechrome transforms eligible homepages with usable story feeds into an interactive bubble fountain, letting users preview and open the stories they choose.
- **Detailed description:** After you opt in in the first-run settings, Bubblechrome checks HTTPS page URLs to identify root homepages, then checks eligible homepages for supported RSS, Atom, or JSON feeds and documented site-specific story sources. When usable stories are available, it presents them as an animated, interactive bubble fountain. Select a bubble to preview a story and use its article link to open it. Pages without usable stories and domains excluded in settings remain unchanged. Page URLs, homepage content, and feed data are processed locally for this feature. Feed and image providers receive requests needed to serve their content. Consent and excluded-domain preferences are saved locally in Chrome storage. Automatic operation requires broad HTTPS site access.
- **`storage` permission justification:** Saves only the user's homepage-data consent choice and excluded-domain list in local Chrome extension storage. Consent gates homepage processing; exclusions let users bypass selected domains. Neither preference is synced; page URLs and story/feed content are not stored there.
- **HTTPS host access justification:** After the user enables processing, static content scripts check HTTPS page URLs to identify root homepages, and read feed declarations or documented homepage story markup only on root pages. The service worker fetches the selected feed and its images, which may be on different hosts, for the story-bubble feature. This supports automatic operation across publishers. The extension leaves HTTP pages, non-homepage paths, excluded domains, and pages without usable stories unchanged. This broad access is still a review risk because it applies to arbitrary HTTPS sites; the permission text must not imply that Chrome technically restricts access to homepage URLs.
- **Single-purpose boundary:** Consent and exclusions are controls for the same story-browsing feature. Keep settings, previews, and site adapters limited to enabling, bypassing, or presenting stories from eligible homepages; do not add unrelated product features to the listing or package.
- **Access-model decision:** The owner chose to retain automatic all-site operation and accepts the associated broad-host-access review risk. Do not silently switch to click-to-run or a bounded site list. `activeTab` grants temporary access after a user gesture; it does not preserve automatic operation on arbitrary homepages or alone authorize fetches from arbitrary cross-origin feed hosts. Revisit only with owner approval if the product model changes or Chrome Web Store review requires it.
- **Remote code:** No remote executable code is used.
- **Support URL/contact:** Use the public GitHub Issues URL only after the repository is public and the page has been verified accessible.
- **Privacy policy URL:** Use `https://danbf.github.io/bubblechrome/privacy.html` only after Pages is enabled and the URL is verified publicly accessible.
- **Screenshots:** At least one screenshot of the running extension at 1280×800 or 640×400 is required. Cropping and resizing are acceptable; the screenshot must accurately reflect the extension and must not imply unavailable behavior.
- **Category, distribution, and data-use certifications:** Choose and certify these in the dashboard based on its current options and the actual extension behavior. Chrome's current User Data FAQ treats local processing of visited-page URLs and website content as user-data handling. Disclose website content and web browsing activity as applicable in the dashboard's current data-use categories. The feature must be described prominently in both the listing and the in-product opt-in.

## GitHub Pages privacy policy

- Keep the static policy in `docs/privacy.html`. The Pages workflow deploys the `docs/` directory from `main` and on manual dispatch.
- GitHub Pages is configured with **Build and deployment → Source: GitHub Actions**. Run or trigger the Pages workflow to deploy; do not change repository visibility as part of this workflow.
- Verify the completed deployment at `https://danbf.github.io/bubblechrome/privacy.html` and confirm the linked GitHub Issues contact is publicly accessible before entering the URL in the Chrome Web Store dashboard.
- Review the policy whenever network, storage, permissions, or content-processing behavior changes. Update its effective/updated dates for policy changes.

## Dashboard flow

1. Sign in to the authorized publisher account at the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole).
2. For a first release, create an item and upload the generated ZIP. For an existing listing, upload the higher-version ZIP to that item.
3. Complete Package, Store Listing, Privacy, Distribution, and any required test-instruction fields. Keep disclosures consistent with the extension, README, and hosted privacy policy.
4. Review the dashboard's validation and policy warnings. Resolve them; do not dismiss a permission or data-practice warning without owner review.
5. Only after explicit authorization, submit for review. Record whether publication is deferred or automatic; prefer deferred publication by default.
6. Track review status and required actions. After approval, publish only when authorized. Chrome's current publishing guide says a reviewed staged submission can expire after 30 days.

## Report

Record the manifest version, generated ZIP path, checks and Chrome tests run, dashboard actions authorized/completed, review status, and outstanding blockers. Never claim approval or publication based solely on a successful ZIP build.
