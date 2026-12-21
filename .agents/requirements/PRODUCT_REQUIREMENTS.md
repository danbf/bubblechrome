# Bubblechrome Product Requirements

Status: Implemented requirements for version 0.20.

## Product summary

Bubblechrome is a Google Chrome extension that turns an eligible website homepage into an interactive, BubbleFeed-style fountain of feed articles. It supports RSS, Atom, and JSON Feed data sources and uses the original BubbleFeed implementation behavior as the visual and interaction reference.

## Goals

- On a site's homepage, discover a declared RSS, Atom, or JSON Feed link, or try conventional same-origin feed paths if no supported link is declared.
- If a usable feed is available, show its articles as interactive bubbles.
- If the page is not a homepage or there is no usable feed, leave the regular page available and unchanged.

## Out of scope for the first implementation

- Transforming category pages, article pages, search results, or other non-homepage URLs.
- Crawling arbitrary links to find a feed or using a third-party search engine/feed directory.
- General-purpose discovery of undocumented APIs or embedded CMS data outside explicit site adapters.
- Guessing or crawling for feeds on non-homepage URLs.
- Persisting page URLs, feed contents, or article activity.

## User and page behavior

1. The extension may inspect eligible HTTPS page URLs because the user chose broad HTTPS site access during installation, but only after the user affirmatively enables homepage processing in the first-run disclosure. Its transformation behavior is restricted to homepages.
2. Treat a URL whose path is `/` (with or without a trailing slash) as a homepage. A query string does not make the root path a subpage. Do not infer that paths such as `/home`, `/index.html`, or localized paths are homepages.
3. On a homepage, look for a `link` element whose `rel` contains the `alternate` token and whose MIME type is `application/rss+xml`, `application/atom+xml`, or `application/feed+json` (case-insensitive; ignore MIME parameters).
4. Resolve a relative feed `href` against the page URL. If multiple matching links exist, prefer one whose title is `RSS` (case-insensitive); for Atom or JSON Feed declarations, otherwise use the first matching link in document order.
5. Fetch and parse the declared feed. If no supported feed is declared, try standard same-origin fallbacks. On WordPress-detected pages, try `/feed/`, `/?feed=rss2`, `/feed/atom/`, `/feed/rdf/`, and `/feed/rss/` before the general fallbacks. Also support the general `/feed`, `/rss`, `/rss.xml`, `/feed.xml`, `/atom.xml`, and `/feed.json` candidates. Stop at the first response containing usable articles. Do not fall back if a supported declaration exists but is invalid or fails.
6. When the feed contains valid article entries, replace the page's visible content with Bubblechrome's article-bubble experience. Provide a clear way to open each original article.
7. If the page is not an eligible homepage or no usable feed is found, make no page changes.
8. Do not transform, obscure, or inject a loading screen into the page until feed retrieval and parsing have succeeded. If the feed cannot be fetched or parsed, or contains no usable articles, leave the regular page available and unchanged.
9. On any failure, fail open to the site's normal content; do not leave an overlay, loading screen, or broken extension UI.
10. Users can manage domain-wide exclusions in the extension's Options page. Entries bypass Bubblechrome on all paths and subdomains.

## Feed discovery and parsing

### Discovery priority

1. A qualifying declared feed link wins. Bubblechrome checks `link[rel]` alternate links in document order and supports `application/rss+xml`, `application/atom+xml`, and `application/feed+json`, ignoring MIME parameters and matching tokens case-insensitively. Prefer a matching declaration titled `RSS`; otherwise use the first matching declaration. Relative URLs resolve against the homepage URL.
2. If no supported declaration exists, use documented same-origin fallback paths. A declared feed that is invalid, fails, or contains no usable articles must not trigger fallbacks.
3. Explicit host adapters run only when no supported declaration is present and only on known root hostnames. Unless a site-specific rule says it replaces generic same-origin fallbacks, the adapter may run after those fallbacks. Adapters never use search-engine results or third-party directories.

### WordPress handling

- Detect WordPress markers in `<meta name="generator">`, `/wp-json/`, `/wp-content/`, `/wp-includes/`, or WordPress body/script/classes.
- For detected WordPress sites, try `/feed/` first, then `/?feed=rss2`, `/feed/atom/`, `/feed/rdf/`, `/feed/rss/`, and then the general fallback list.
- Enterprise WordPress/VIP sites may omit standard feed discovery tags or rewrite `/feed/` through a CDN, proxy, or FeedBurner-style redirect. Bubblechrome must remain feed-link-based or path-based rather than inventing a custom page crawl. If WordPress markers or a custom feed declaration identify the site, follow HTTPS feed redirects when the final URL is safe and the response parses as a supported feed. HTTP downgrade redirects must not be requested.
- `/feed/` and `/?feed=rss2` represent RSS 2.0; `/feed/atom/` represents Atom 1.0; `/feed/rdf/` represents RSS 1.0/RDF; `/feed/rss/` represents RSS 0.92.
- WordPress comments, category, tag, and author feed paths are not homepage discovery targets. The homepage-only requirement includes a feed URL on the homepage, not a guessed section/category feed.
- Featured images may come from RSS `media:thumbnail`, `media:content`, image enclosures, or the first `<img>` in an RSS `<description>`/encoded HTML content. This includes 9to5Mac-style WordPress feeds with HTML entity-safe image URLs.

### Format parsing

- Support RSS 2.0, RSS 1.0/RDF, and RSS 0.92 item entries.
- If declared as RSS but the body is valid namespaced Atom XML, fall back to the Atom parser. This is supported for sites such as Business Insider whose homepage declares `application/rss+xml` while the endpoint returns `application/atom+xml`.
- Support Atom 1.0 entries and alternate/self link handling, summaries/content text, category terms/labels, XML base, and image fields.
- Support JSON Feed 1.0 and 1.1 `items`, `url`/`external_url` article links, title, summary/content text, tags, image/banner fields, and image attachments.
- Validate format structure before rendering: RSS/RDF require feed/item structure, Atom requires a namespaced Atom feed and entries, and JSON Feed requires a supported version plus an `items` array.
- Guessed HTML pages, arbitrary JSON, malformed XML, oversized feeds, and feeds with no usable title/link entries must not render.
- Feed text is treated as untrusted. Strip HTML from descriptions and render no executable or unsanitized markup.

## Feed and article handling

- Treat all feed content as untrusted input.
- An article is usable when it has a non-empty title and a valid `https:` article link. Ignore entries that do not meet both conditions.
- Preserve feed order. XML response MIME mismatches must not prevent parsing; valid RSS/Atom/JSON structure is authoritative. Display article titles; use a feed-provided article image when a supported image field is available, and provide a readable title-based bubble when no image is available.
- Extract RSS descriptions and categories, `content:encoded` HTML, Atom summaries/categories/xml:base/media links, and JSON Feed summary/content text/tags/images according to the supported formats. For RSS, prefer explicit media/enclosure fields, then the first image in `<description>`, then the first image in `content:encoded`.
- Strip HTML from preview descriptions and render feed text as text, not trusted HTML. Do not insert descriptions or other feed fields as executable or unsanitized page markup.
- Each article bubble must be keyboard accessible and have an accessible name based on its article title.
- Selecting or tapping a bubble opens an accessible preview using the available feed image, category, and description. A separate **Read Full Article** link opens the original HTTPS article URL in a new tab. Invalid schemes such as `http:` or `javascript:` must never navigate or execute. Subsequent navigation redirects are controlled by the destination and browser.
- Do not fetch article pages to enrich feed entries. Use only data in the feed.
- Avoid persisting page URLs, feed contents, or article activity beyond what is necessary to render the current page.

## Permissions and privacy

- The selected permission model is broad host access for all sites, requested by the extension at installation, to enable automatic operation on arbitrary homepages and retrieve declared or conventional feeds. The owner has chosen to retain this model and accepts its Chrome Web Store review risk; do not silently replace it with click-to-run or a bounded site list.
- Before reading the current page URL, page DOM, or feed content, require explicit opt-in through the first-run privacy disclosure. On a fresh install, open the Options page; if it is closed without opt-in, all pages remain unchanged and no homepage URL is checked. If an update finds no prior consent choice, open the disclosure again; do not reopen it when the user explicitly opted in or out. Store consent locally in `chrome.storage.local`; fail closed if settings cannot be read.
- The disclosure must explain the URL/page-content processing, publisher feed and image requests, local-only processing/storage, and the user's ability to revoke consent. The in-product action must clearly affirm consent; the Store listing and privacy policy must describe this user-facing feature and data handling.
- Revoking consent must stop pending feed processing and restore Bubblechrome's original page on already transformed tabs. Turning consent back on applies on subsequent page loads or reloads.
- Treat the current URL and homepage markup/feed content as website content and web browsing activity handled for the single user-facing purpose. Disclose the handling accurately in Chrome Web Store data-use fields.
- Request only the Chrome permissions required to inspect eligible pages, fetch their declared feeds, and open selected article links. Do not request unrelated browser permissions.
- Despite broad host access, inspect and transform only HTTPS root homepages with a usable feed.
- Explain the broad host access and homepage-only behavior in extension-facing permission or onboarding copy.
- Feed requests go to an HTTPS declared feed URL, a documented conventional same-origin path, or a specific explicit adapter URL. Feed and image requests omit credentials and referrers, allow HTTPS redirects, reject unsafe final credentials or schemes, use a 12-second timeout, and enforce a 2 MiB response limit. The extension worker's connection policy blocks HTTP redirect targets before requests are sent. The background worker validates sender identity, HTTPS sender context, root-homepage context, URL length, and URL scheme before fetching.
- The service worker fetch Accept header covers RSS, Atom, JSON Feed, XML, and JSON. Images are fetched by the worker over HTTPS, limited to supported raster formats, and displayed from local data URLs with a title-only fallback when loading or page policy blocks them. Feed and image providers receive requests necessary for the feature and may receive standard network information.
- Provide an Options page with user-managed processing consent and excluded-domain preferences persisted using `chrome.storage.local` only. The Chrome `storage` permission is used only for these preferences.
- Normalize entries from a bare domain or pasted HTTP/HTTPS URL to a lowercase hostname, removing a leading `www.`. An entry excludes that hostname and all its subdomains on HTTPS pages and all paths; no wildcard syntax is needed.
- Check the exclusion before feed discovery, feed requests, DOM changes, or rendering. If the current page is on an excluded domain, leave it entirely unchanged. If exclusion settings cannot be read, log the issue and fail open by leaving the page unchanged.
- Open article links only after explicit user activation.
- Publish a privacy policy that accurately discloses consent-gated local processing of page URLs, homepage DOM, and feed content; feed and image requests to third-party providers; absence of persistent page/feed/activity storage; local persistence of consent and the user-selected excluded-domain list; and broad host access. Include an affirmative statement that Bubblechrome's use of data complies with Chrome Web Store Limited Use requirements. Keep the policy synchronized with actual implementation and dashboard disclosures.
- Host the policy as a public, accessible GitHub Pages page before Chrome Web Store submission; its contact channel must be usable by the public.

## Explicit homepage adapters

- A host-specific adapter is allowed only for a known homepage with a documented discovery pattern. Adapters must not use Google Search or third-party search results.
- The BuzzFeed adapter applies only to `buzzfeed.com` and `www.buzzfeed.com` root homepages.
  - It fetches the explicit BuzzFeed RSS directory at `https://www.buzzfeed.com/rss`.
  - It accepts only a same-site feed link resolving to `/index.xml` and then fetches that RSS 2.0 feed.
  - It does not guess other BuzzFeed URLs, crawl article links, or run if a supported feed declaration exists.
  - The parsed BuzzFeed feed uses standard RSS titles, links, descriptions, categories, and `media:thumbnail` images.
- The HuffPost adapter applies only to `huffpost.com` and `www.huffpost.com` root homepages.
  - It parses article cards directly from the server-rendered homepage markup.
  - A valid HuffPost article is a homepage card or entry link with a non-empty title and an HTTPS `huffpost.com` article URL.
  - Card titles, links, images, and zone/category labels are taken from their homepage elements rather than search or undocumented external APIs.
  - The adapter must not infer feeds on HuffPost section, article, or other non-homepage paths.
  - If a direct homepage parse yields no usable card/article entries, leave the original page unchanged.
- The Tasty adapter applies only to `tasty.co` and `www.tasty.co` root homepages.
- The Reddit adapter applies only to `reddit.com`, `www.reddit.com`, and `old.reddit.com` root homepages. It uses `https://www.reddit.com/r/popular/.rss` because the root `/.rss` endpoint is unavailable and arbitrary subreddit/feed crawling is out of scope. 429/rate-limit, auth/403, malformed, or empty responses leave the original page unchanged.
- The Mashable adapter applies only to `mashable.com` and `www.mashable.com` root homepages. It uses the declared `https://mashable.com/feeds/rss/all` RSS feed, accepts XML response MIME mismatches, and extracts images from `content:encoded`, `<description>`, or media fields. It does not fetch individual Mashable article pages.
- The Seeking Alpha adapter applies only to `seekingalpha.com` and `www.seekingalpha.com` root homepages. It uses `https://seekingalpha.com/feed.xml` first and `/market_currents.xml` second; it does not infer article images or fetch article pages. Seeking Alpha feed entries without images remain readable title-only bubbles.
- The Yahoo adapter applies only to `yahoo.com` and `www.yahoo.com` root homepages. When the homepage has no supported feed declaration, it uses the public `https://news.yahoo.com/rss/` RSS feed and does not probe generic same-origin fallback paths. Standard RSS media fields, including `media:content`, provide story thumbnails. Feed failure, malformed or empty content leaves the original page unchanged; it does not fetch story pages.
  - It parses homepage recipe/video cards from visible links and embedded JSON-LD/Next.js metadata.
  - A usable Tasty entry must have a non-empty title and an HTTPS `tasty.co` recipe URL, plus an optional `thumbnail_url` or JSON-LD image.
  - It must not fetch article pages or probe undocumented Tasty APIs.
  - If homepage parsing yields no usable entries, leave the original page unchanged.
- The YouTube handle and channel adapters apply to `/channel/<ID>`, `/@handle`, `/c/<name>`, and `/user/<name>` pages on `youtube.com`, `www.youtube.com`, and `m.youtube.com`, plus the YouTube root when a current public channel ID can be resolved safely. The generic YouTube root cannot guarantee a public personal/channel feed and may remain unchanged when no channel ID is available.
  - It derives a channel feed only from a channel ID found in canonical/OG/channel metadata or same-site `/channel/<ID>` links.
  - It fetches `https://www.youtube.com/feeds/videos.xml?channel_id=<ID>` and parses it as YouTube Atom XML.
  - Each entry uses its YouTube watch URL and `media:thumbnail` image. Media description text may be used as preview summary data.
  - It does not infer channel IDs from arbitrary search results, third-party APIs, or unrelated video links.
  - YouTube channel feeds normally contain the latest 15 videos rather than a complete channel archive.
- The TMZ adapter applies only to `tmz.com` and `www.tmz.com` root homepages.
  - It parses homepage story cards and maps their `/YYYY/MM/DD/<slug>/` links to nearby `imagez.tmz.com` thumbnails.
  - It does not fetch individual TMZ article pages or use article HTML not present on the homepage.
  - The adapter may fall back to title-only bubbles if a card has no usable image.
- If the page declares a supported feed, explicit adapters do not run and conventional fallback does not run after declaration failure.
- Adapter failures are fail-open and must not leave Bubblechrome UI or loading content installed.

## Experience and accessibility

- Build a responsive Bubblechrome interface with a BubbleFeed-style fountain, while retaining Bubblechrome branding.
- Show all loaded stories in one fountain without pagination or Previous/Next controls.
- Generate bar/platform count, width, height, position, and color dynamically by viewport. Regenerate bars on resize and keep collision geometry synchronized with them.
- Launch bubbles with upward momentum and gravity, support wall, platform, and bubble collisions, remove bubbles that reach the lower-right corner, and recreate fresh bubbles automatically at the responsive interval. Holding an empty part of the background sends additional bubbles.
- Keep recreated bubbles bounded to the loaded article set and preserve feed order, article access, and lower-right exit behavior.
- Support mouse and touch selection/dragging. A quick click or tap opens the preview; a hold and drag releases the bubble with a fling velocity and must not open the preview.
- Do not show extension UI while checking a page or loading its feed; reveal the article experience only after successful parsing. The original page remains available if any step fails.
- Ensure bubbles are usable by keyboard as well as pointer, have visible focus, and maintain readable text and sufficient contrast.
- The preview is dismissible by its close button, Escape, or the backdrop. Return focus to the selected bubble after closing. Keep fountain motion running during and after the preview and protect the previewed/focused bubble from replacement or lower-right exit while it is selected.
- Display the heading, **Click a bubble to read the article.** instruction, and **Show original page** button in an overlay. Reveal it on pointer, touch, or keyboard interaction; fade it after 10 seconds of inactivity; keep it visible and interactive while an element inside it is focused.
- Respect reduced-motion preferences. Use a stationary, accessible layout that does not prevent reading or activating articles.
- When a Chrome tab becomes hidden, animation pauses and marks the fountain suspended to conserve resources. When the tab/window becomes visible or receives focus, the fountain automatically resumes without requiring a pointer click; a visibilitychange, window focus, or pageshow event restarts the requestAnimationFrame loop and clears stale focus pause state.
- Handle missing article images without broken-image placeholders or loss of the article link.
- Prevent DNS, redirect, image, and feed failures from leaving a broken extension overlay; fail open to the original homepage.

## Bubble fountain UI specification

### Full-page presentation

- Bubblechrome overlays the visible homepage content only after a usable feed is fetched and parsed; it never installs a loading overlay first.
- The Bubblechrome view is a full-viewport, fixed screen with a translucent dark background, allowing the rendered homepage to remain visible underneath while keeping the fountain legible.
- The fountain stage occupies the full viewport, is `position: relative`, hides overflow, and uses isolated stacking.
- The original page remains mounted beneath the extension host but is inert and `aria-hidden` until **Show original page** restores it.

### Overlay elements

- A compact, fixed overlay is positioned 20px from the top and right on desktop and 10px from the top and right on small screens.
- The overlay contains, in reading order:
  - the **Bubblechrome** heading,
  - the instruction **Click a bubble to read the article.**, and
  - a pill-shaped **Show original page** button.
- The overlay has a near-opaque dark background, rounded corners, a soft shadow, and a 500ms opacity fade.
- It starts visible, fades completely after 10 seconds without interaction, and becomes `pointer-events: none` while faded.
- Pointer movement, pointer down/touch, or keyboard interaction reveals it again and resets the 10-second timer.
- When any overlay element has focus, the overlay remains visible and interactive; fading resumes only after focus leaves the overlay.
- As an unadvertised easter egg, holding an empty part of the background with mouse or touch immediately sends a bubble and continues sending bubbles until release, cancellation, focus loss, or the page becomes hidden. Bubble, overlay, and keyboard interactions do not trigger it; do not display an instruction for this action.
- Reduced-motion mode disables the overlay fade transition, while retaining reveal and focus behavior.

### Bubble rendering

- Each feed article is rendered as a circular `<button>` bubble, not a link to the article.
- Bubble circles use a 2px translucent white border, 50% border-radius, center-aligned content, hidden overflow, and a pointer/drag affordance.
- Bubbles use a blue radial gradient fallback: highlight near the upper left, medium blue toward the center, and dark navy at the edge. They also cast an inset highlight and a soft external shadow.
- A bubble with a supported feed image shows a circular-cover image filling the bubble, with no broken-image placeholder. An image error removes the image and restores the title-only bubble style.
- A bubble without an image uses the title-only styling and vertically centers its title.
- Every bubble includes an accessible name derived from the article title and a visible focus ring.
- The title is rendered as text, not HTML, is positioned near the lower portion of image bubbles, and is clamped to three lines. Hover/focus may expand it to five lines.
- A translucent scrim darkens the lower portion of image bubbles so the title remains readable.
- Dragged bubbles rise above neighboring bubbles with a larger z-index and change to the grabbing cursor.

### Platforms

- Platforms are decorative, rounded, fixed-height bars behind bubbles and are excluded from assistive technology.
- Desktop creates 5–7 platforms; widths are randomized from 100–300px, heights are 35px, and horizontal padding is 50px.
- Viewports up to 768px create 6 platforms, except viewports up to 480px create 4 platforms. Mobile platform widths are 50–150px, heights are 25px, and padding is 10px.
- Platform horizontal and vertical positions are randomized on every generation. Every platform has a randomized solid fill overlaid with a subtle highlight-to-shadow gradient.
- Platforms regenerate whenever the viewport is resized. The physics reads current DOM offsets on each step so rendering and collision geometry stay synchronized.

### Launch and fountain physics

- Bubble radii are randomized per bubble and constrained by viewport and stage dimensions. The normal desktop range is 40–60px radius; tablet is 38–50px; extra-small screens are 35–45px.
- New bubbles initially launch from the lower-left/launch area, with an upward rightward angle, randomized speed, gravity, friction, and a one-second spawn-protection upward velocity rule.
- Bubbles may collide with the left/right/top/bottom boundaries and bounce with 0.7 bounce energy plus friction.
- Right-wall exit is special: a bubble is removed only while it is in the lower 6.25% of the stage and crossing the right boundary; bubbles elsewhere on the right wall bounce back.
- Bubble-to-bubble overlap is resolved as a physical collision. New bubbles receive stronger separation from established bubbles during their spawn-protection period.
- Platforms use nearest-point circle collision: bubbles stop/rotate away or bounce vertically/horizontally, with overlap correction and friction.

### Bubble lifecycle and feeding

- Bubbles enter in staggered 130ms order, remain visually hidden until their launch slot, and become visible with no keyboard-tab position until active.
- Automatic recreation removes and recreates 1–5 bubbles per batch every 3500ms on desktop, 4000ms on tablet, and 5000ms on extra-small screens. Holding the background additionally recreates one bubble immediately and then one every 180ms while held.
- Feeding is independent of wall exits and works even if no bubble has exited.
- The initial rendered bubble set is limited to the first 50 usable feed articles in feed order. Large feeds such as Semafor must not create more than 50 initial bubbles.
- The rendered bubble set remains capped at 50 rather than growing permanently. Automatic and manual feeding advance through the entire feed article list, eventually cycling beyond article 50 and back to article 1.
- Removed bubbles are queued and recreated as fresh DOM elements. Replacement articles advance through the complete feed list by a continuous article cursor, not just the initial 50; the cursor wraps to the first feed article after the final article.
- At capacity, feeding may remove a random eligible bubble and replace it, rather than allowing the fountain to grow.
- Bubbles in motion continue in the background while a preview is open. The previewed bubble and currently focused bubble are protected from replacement and lower-right exit.

### Selection and dragging

- Mouse and touch interaction use pointer capture.
- A press starts drag tracking and pauses that bubble's physics.
- While a bubble is dragged, it follows the pointer and pushes overlapping active bubbles out of its path, imparting motion to them; this applies to both mouse and touch.
- Movement below 10px and duration below 200ms is a quick selection and opens the article preview.
- Movement of at least 10px or a longer drag/drop releases the bubble back into the fountain with throw velocity and suppresses the subsequent click.
- Quick selection gives the bubble a small upward/sideways bounce but does not directly navigate.
- Keyboard activation selects the bubble and opens the preview; focus is not treated as a drag.

### Article preview

- The preview is a native modal dialog centered in the viewport.
- It uses an approximately circular/rounded bubble-like shell on desktop, at a maximum of 700px and constrained to 90vw/90vh.
- It includes a close button, optional circular article image, optional category chip, article title, plain-text description/fallback, and a separate **Read Full Article (opens in a new tab)** link.
- Preview data comes only from the parsed feed entry. Preview HTML is never inserted as trusted markup.
- Closing is available through the Close button, Escape, or clicking the backdrop.
- Opening moves focus to the Close button. Closing moves focus back to the selected bubble when it remains connected.

### Reduced motion

- With `prefers-reduced-motion: reduce`, the fountain animation and dragging are disabled.
- The stage becomes a scrollable/static grid of article bubbles, platforms are hidden, and bubbles use accessible relative sizing.
- Bubble activation remains keyboard/pointer operable and opens the preview normally.
- Feeding replaces stationary bubbles without starting fountain animation.

## Acceptance criteria

- [ ] A non-root URL is not transformed, even if it contains a feed link.
- [ ] A root homepage without a supported declared feed tries the documented fallback paths and stays unchanged if none is usable.
- [ ] A root homepage with a valid relative or absolute RSS, Atom, or JSON Feed link loads that exact feed and displays its usable articles as bubbles.
- [ ] Matching is case-insensitive for `rel`, MIME type, and the preferred `RSS` title; MIME parameters do not prevent a match.
- [ ] When multiple qualifying links exist, the titled `RSS` link wins; otherwise the first matching link is used.
- [ ] A failed feed request, invalid feed, or feed without usable entries leaves the regular page available and displays no broken Bubblechrome view.
- [ ] Feed text is rendered safely; invalid article URLs cannot execute scripts or navigate to unsupported schemes.
- [ ] Articles with and without images remain readable, show a preview on bubble activation, and open their original HTTPS URL only after activating the preview link.
- [ ] WordPress RSS descriptions expose featured images through embedded HTML `<img>` elements, and those images appear in bubbles and previews even when no `media:*` or enclosure field is present.
- [ ] HTML entities and query parameters in WordPress embedded image URLs are preserved safely and resolve to HTTPS image URLs.
- [ ] WordPress RSS `content:encoded` HTML supplies a preview thumbnail when no media, enclosure, or `<description>` image is present, including Engineering at Meta-style and NASA-style feeds.
- [ ] Randomized bars remain within the viewport and regenerate responsively on resize.
- [ ] Bubbles continue to launch, collide, exit at the lower right, and recreate automatically on schedule; holding the background sends additional bubbles without exceeding the cap and advances through feed order.
- [ ] Quick pointer/touch selection previews one article; drag/release throws the bubble without previewing it.
- [ ] Dragging a bubble into another displaces and jostles the other bubble without displacing the one under the pointer, for mouse and touch.
- [ ] The preview runs with the fountain in the background, closes via close button/Escape/backdrop, and restores focus to the selected bubble.
- [ ] The heading and **Show original page** control fade after inactivity and reveal on interaction while remaining focus-visible.
- [ ] No pagination controls or batched story pages are shown; the first 50 usable feed articles remain available in the single fountain.
- [ ] A feed containing more than 50 usable articles creates no more than 50 initial bubbles and recreation never exceeds 50 bubbles.
- [ ] Feeding advances past article 50 into the rest of the feed list and eventually cycles back through article 1 without increasing the bubble count.
- [ ] The experience is responsive, keyboard operable, and respects reduced-motion preferences.
- [ ] Invalid declaration URLs do not trigger fallback guesses; failed or empty declared feeds do not trigger conventional fallback guesses.
- [ ] Conventional fallback guesses are same-origin and stop at the first usable feed.
- [ ] WordPress-detected homepages try `/feed/`, `/?feed=rss2`, `/feed/atom/`, `/feed/rdf/`, `/feed/rss/`, then general fallbacks; plain permalink and pretty permalink feeds are both supported.
- [ ] WordPress RSS 2.0 entries can supply preview images from the first embedded `<img>` in `<description>` even without a separate media field.
- [ ] Business Insider's declared RSS link may return Atom XML and must use Atom parsing with media thumbnails instead of being rejected by MIME mismatch.
- [ ] Squarespace collection candidates use `?format=rss` and `?format=RSS` compatibility, accept RSS XML despite `text/xml` or `application/xml` response types, and stop at a collection with usable items.
- [ ] Squarespace collection feeds obey the normal 20–50 article initial batch rule and do not imply that archived or premium newsletter issues are complete.
- [ ] RSS, Atom, and JSON Feed format detection rejects HTML pages and arbitrary JSON.
- [ ] RSS 1.0/RDF and RSS 0.92 structures are recognized only as valid feed structures.
- [ ] Declared feed URLs are resolved safely against the homepage and credentials/usernames/passwords/non-HTTP schemes are rejected.
- [ ] Fallback requests obey the ordered WordPress/general candidate lists and stop after the first usable response.
- [ ] Safe HTTPS feed redirects, including WordPress proxy and FeedBurner-style redirects, are followed and the final response is validated as RSS/Atom/JSON/RDF before rendering; HTTP downgrade redirects are blocked before transmission.
- [ ] Unsafe redirect targets, credentials in redirects, 404/HTTP failures, timeouts, oversized responses, and malformed feeds leave the original homepage unchanged.
- [ ] The BuzzFeed adapter fetches only `/rss`, resolves `/index.xml`, and renders usable RSS entries on the BuzzFeed root homepage.
- [ ] The HuffPost adapter extracts only card/entry articles from its root homepage markup and remains unchanged on sections, article pages, or parser failure.
- [ ] Adapters use neither Google Search nor third-party feed-directory search results.
- [ ] Reddit root pages use `/r/popular/.rss` only; 404/429/403/empty responses fail open and Reddit Atom thumbnails remain usable.
- [ ] The TMZ adapter maps homepage card links to nearby `imagez.tmz.com` thumbnails without fetching individual article pages.
- [ ] Declared RSS feeds are parsed from XML body structure even when the HTTP response MIME is `application/xml`, `text/xml`, or another XML-compatible type rather than `application/rss+xml`.
- [ ] Mashable uses `https://mashable.com/feeds/rss/all` and extracts hero images from RSS `content:encoded` HTML when media/description fields are absent.
- [ ] YouTube root/homepage channel IDs produce `/feeds/videos.xml?channel_id=<ID>` Atom feeds with thumbnails and watch URLs.
- [ ] The Tasty adapter renders homepage recipe cards with titles, Tasty recipe URLs, and optional thumbnails without article-page fetching or undocumented API probes.
- [ ] Seeking Alpha uses only `/feed.xml` and `/market_currents.xml`; image-less entries render title-only bubbles and never trigger article-page fetching for thumbnails.
- [ ] Yahoo root homepages without a supported declared feed fetch only `https://news.yahoo.com/rss/`; usable RSS entries and media thumbnails render, while failed/empty responses leave the original page unchanged.
- [ ] Squarespace collection candidates are derived only from same-origin collection links visible on the homepage and not from arbitrary external links.
- [ ] Permission and onboarding copy explains why all-sites access is requested and that transformation is homepage-only.
- [ ] The full-viewport view contains no visible Bubblechrome loading state before a usable feed is ready.
- [ ] The rendered homepage remains visible through the dimmed fountain background, stays inert while the fountain is active, and returns to its original state on restore.
- [ ] Bubble images fill circular bubbles, image failures fall back to title-only bubbles, and titles are safe text with readable contrast.
- [ ] Platform generation matches the desktop/mobile counts and size ranges, and resize regeneration updates live collision geometry.
- [ ] A bubble crossing the right boundary in the lower-right area disappears and queues a replacement; right-wall contacts above that area bounce.
- [ ] Automatic recreation occurs on the desktop/tablet/extra-small schedule even when no bubble has exited. Holding an empty part of the background sends additional bubbles until release or cancellation, without interfering with bubble or overlay interactions.
- [ ] Selection, drag, fling, click suppression, preview focus, preview dismissal, and fountain continuation match the behavior above.
- [ ] Re-selecting a Chrome tab or browser window automatically resumes the fountain without an additional click or pointer interaction. Hidden tabs stop their frame loop; visibility, window focus, and pageshow events restart exactly one fresh loop and reset the animation timestamp.
- [ ] Users can add and remove excluded domains in extension settings; entries are normalized and stored only in `chrome.storage.local`.
- [ ] A first-run disclosure opens on installation and explains current-URL and homepage-content processing, feed/image requests, local handling, and opt-out; processing remains off until the user affirmatively enables it.
- [ ] An update opens the disclosure only when no consent choice has ever been stored; a stored opt-in or opt-out is respected without prompting again.
- [ ] Without consent or when consent settings cannot be read, the content script does not check the page URL, inspect the DOM, request feeds, or mutate the page.
- [ ] Consent and excluded domains persist locally only. Revoking consent stops pending feed responses from rendering and restores the original page on active Bubblechrome tabs; re-enabling applies after page reload.
- [ ] Store listing, in-product disclosure, and privacy policy accurately describe local handling of website content and browsing activity as needed for Bubblechrome's single purpose.
- [ ] An excluded domain bypasses Bubblechrome before feed discovery, network requests, or page mutation on both schemes, every path, and subdomains; unrelated suffix lookalikes are not excluded.
- [ ] If exclusion settings cannot be read, Bubblechrome logs the error and leaves the original page unchanged.
- [ ] Before store submission, the privacy policy is publicly reachable on GitHub Pages, matches the extension's actual processing/network/storage behavior, and provides a working public contact channel.
- [ ] The overlay shows the exact Bubblechrome heading and instruction text, fades after 10 seconds, reveals on interaction, and stays visible during focus.
