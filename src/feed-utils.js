globalThis.BubblechromeFeed = (() => {
  const MAX_FEED_BYTES = 2 * 1024 * 1024;
  const MAX_FEED_URL_LENGTH = 8192;
  const TYPES = new Map([
    ["application/rss+xml", "rss"],
    ["application/atom+xml", "atom"],
    ["application/feed+json", "json"]
  ]);
  const FALLBACK_PATHS = ["/feed", "/rss", "/rss.xml", "/feed.xml", "/atom.xml", "/feed.json"];
  const WORDPRESS_PATHS = ["/feed/", "/feed/atom/", "/feed/rdf/", "/feed/rss/"];

  function isHomepageUrl(value) {
    try {
      const url = new URL(value);
      if (url.protocol !== "http:" && url.protocol !== "https:") return false;
      if (url.pathname === "/") return true;

      const hostname = url.hostname.toLowerCase();
      if (hostname === "youtube.com" || hostname === "www.youtube.com" || hostname === "m.youtube.com") {
        return /^\/(?:channel\/[^/]+|c\/[^/]+|user\/[^/]+|@[^/]+)\/?$/.test(url.pathname);
      }
      return false;
    } catch {
      return false;
    }
  }

  function resolveHttpUrl(value, baseUrl) {
    if (typeof value !== "string" || value.trim() === "") {
      return null;
    }

    try {
      const url = new URL(value.trim(), baseUrl);
      if (
        (url.protocol !== "http:" && url.protocol !== "https:") ||
        url.username !== "" ||
        url.password !== ""
      ) {
        return null;
      }
      return url.href;
    } catch {
      return null;
    }
  }

  function findFeed(document, pageUrl) {
    const links = Array.from(document.querySelectorAll("link[rel]"));
    const matches = links.filter((link) => {
      const rel = (link.getAttribute("rel") || "")
        .toLowerCase()
        .split(/\s+/);
      const mimeType = (link.getAttribute("type") || "")
        .split(";", 1)[0]
        .trim()
        .toLowerCase();
      return rel.includes("alternate") && TYPES.has(mimeType);
    });

    const preferred = matches.find((link) =>
      (link.getAttribute("title") || "").trim().toLowerCase() === "rss"
    );
    const selected = preferred || matches[0];
    if (!selected) return null;
    const type = (selected.getAttribute("type") || "").split(";", 1)[0].trim().toLowerCase();
    return { url: resolveHttpUrl(selected.getAttribute("href"), pageUrl), type: TYPES.get(type) };
  }

  function isWordPress(document) {
    if (!document) return false;
    const generator = Array.from(document.querySelectorAll('meta[name="generator" i]'))
      .some((meta) => (meta.getAttribute("content") || "").toLowerCase().includes("wordpress"));
    if (generator) return true;
    if (document.querySelector('link[rel="https://api.w3.org/" i], link[href*="/wp-json/"]')) return true;
    if (document.querySelector('script[src*="/wp-includes/"], script[src*="/wp-content/"], link[href*="/wp-content/"], link[href*="/wp-includes/"]')) return true;
    if (Array.from(document.body?.classList || []).some((name) => name === "home" || name.startsWith("wp-"))) return true;
    return false;
  }

  function isSquarespace(document) {
    if (!document) return false;
    if (document.querySelector('meta[name="squarespace-platform"]')) return true;
    if (document.querySelector('script[src*="squarespace.com"], link[href*="squarespace.com"]')) return true;
    if (Array.from(document.querySelectorAll('script')).some((script) => {
      const text = script.textContent || "";
      return /Static\.SQUARESPACE_CONTEXT|squarespace/i.test(text);
    })) return true;
    return false;
  }

  function fallbackFeeds(pageUrl, document) {
    const origin = new URL(pageUrl).origin;
    const wordpress = isWordPress(document);
    const candidates = wordpress
      ? ["/feed/", "/?feed=rss2", ...WORDPRESS_PATHS.slice(1), ...FALLBACK_PATHS]
      : FALLBACK_PATHS;
    const unique = [];
    for (const candidate of candidates) {
      let url;
      if (candidate === "/?feed=rss2") url = new URL(candidate, origin).href;
      else url = new URL(candidate, origin).href;
      if (!unique.some((feed) => feed.url === url)) {
        unique.push({ url, type: "auto" });
      }
    }
    return unique;
  }

  function findSquarespaceCollectionFeeds(document, pageUrl) {
    const hostname = new URL(pageUrl).hostname.toLowerCase();
    if (!isSquarespace(document) && hostname !== "ben-evans.com" && hostname !== "www.ben-evans.com") return [];
    const candidates = [];
    const seen = new Set();
    const origin = new URL(pageUrl).origin;

    for (const anchor of Array.from(document.querySelectorAll('a[href]'))) {
      let href;
      try { href = new URL(anchor.getAttribute("href"), pageUrl); }
      catch { continue; }
      if (href.origin !== origin) continue;
      if (!href.pathname || href.pathname === "/") continue;
      const path = href.pathname.replace(/\/+$/, "");
      const segments = path.split("/").filter(Boolean);
      if (/\/\d{4}\/\d{1,2}\/\d{1,2}(?:\/|$)/.test(path) || segments.length > 2) continue;

      const url = new URL(path + "?format=rss", pageUrl).href;
      if (!seen.has(url)) {
        seen.add(url);
        candidates.push({ url, type: "rss", squarespaceCollection: true, depth: segments.length });
      }
    }

    candidates.sort((a, b) => a.depth - b.depth);

    if (hostname === "ben-evans.com" || hostname === "www.ben-evans.com") {
      const benEvansUrl = "https://www.ben-evans.com/benedictevans?format=rss";
      const known = { url: benEvansUrl, type: "rss", squarespaceCollection: true, depth: 0 };
      return [known, ...candidates.filter((candidate) => candidate.url !== benEvansUrl)].slice(0, 12);
    }

    return candidates.slice(0, 12);
  }

  function parseTastyHomepage(html, pageUrl) {
    if (typeof html !== "string") return [];
    const doc = new DOMParser().parseFromString(html, "text/html");
    const articles = [];
    const seen = new Set();

    for (const script of Array.from(doc.querySelectorAll('script[type="application/ld+json"]'))) {
      let data;
      try { data = JSON.parse(script.textContent || "{}"); }
      catch { continue; }
      const nodes = Array.isArray(data) ? data : (data?.["@graph"] ? data["@graph"] : [data]);
      for (const node of nodes) {
        if (!node || typeof node !== "object") continue;
        const name = typeof node.name === "string" ? node.name.trim() : "";
        const rawUrl = typeof node.url === "string" ? node.url : "";
        const link = resolveHttpUrl(rawUrl, pageUrl);
        if (!name || !link || seen.has(link)) continue;
        if (!/^https:\/\/tasty\.co\//.test(link) && !/^https:\/\/www\.tasty\.co\//.test(link)) continue;
        const image = resolveHttpUrl(
          typeof node.thumbnailUrl === "string" ? node.thumbnailUrl :
          (typeof node.image === "string" ? node.image :
            (Array.isArray(node.image) ? node.image[0]?.url || node.image[0] : null)),
          pageUrl
        );
        seen.add(link);
        articles.push({ title: name, link, image, category: "Tasty", description: "" });
      }
    }

    for (const script of Array.from(doc.querySelectorAll("script"))) {
      const text = script.textContent || "";
      for (const match of text.matchAll(/"(?:name|title)"\s*:\s*"([^"]+)"[^{}]{0,400}?"slug"\s*:\s*"([^"]+)"/g)) {
        const title = match[1].trim();
        const slug = match[2];
        const link = resolveHttpUrl(slug.startsWith("/") ? slug : `/recipe/${slug}`, pageUrl);
        if (!title || !link || seen.has(link)) continue;
        const tail = text.slice(Math.max(0, match.index - 500), match.index + 1200);
        const thumbnailMatch = tail.match(/"thumbnail_url"\s*:\s*"([^"]+)"/);
        seen.add(link);
        articles.push({
          title,
          link,
          image: resolveHttpUrl(thumbnailMatch?.[1], pageUrl),
          category: "Recipe",
          description: ""
        });
      }
    }

    if (articles.length === 0) {
      for (const anchor of Array.from(doc.querySelectorAll('a[href]'))) {
        const href = anchor.getAttribute("href") || "";
        if (!/^\/recipe\//.test(href) && !/^https:\/\/tasty\.co\/recipe\//.test(href)) continue;
        const link = resolveHttpUrl(href, pageUrl);
        const title = (anchor.textContent || "").replace(/\s+/g, " ").trim();
        const imageElement = anchor.querySelector("img[src]");
        const image = resolveHttpUrl(imageElement?.getAttribute("src"), pageUrl);
        if (!title || !link || seen.has(link)) continue;
        seen.add(link);
        articles.push({ title, link, image, category: "Recipe", description: "" });
      }
    }
    return articles.slice(0, 50);
  }

  function findYouTubeChannelFeeds(document, pageUrl) {
    const feeds = [];
    const seen = new Set();
    if (typeof document === "undefined") return feeds;

    let channelId = null;
    const metaChannel = document.querySelector('meta[itemprop="channelId"]')?.getAttribute("content") ||
      document.querySelector('meta[property="og:url"]')?.getAttribute("content") || "";
    const channelMatch = metaChannel.match(/\/channel\/([^/?#]+)/) ||
      metaChannel.match(/(?:channel_id=|channelId=)([\w-]+)/);
    if (channelMatch) channelId = channelMatch[1];

    if (!channelId) {
      const canonical = document.querySelector('link[rel="canonical"]')?.getAttribute("href") || "";
      const canonicalMatch = canonical.match(/\/channel\/([^/?#]+)/);
      if (canonicalMatch) channelId = canonicalMatch[1];
    }

    if (!channelId) {
      const html = document.documentElement?.outerHTML || "";
      const patterns = [
        /"browseId"\s*:\s*"(UC[A-Za-z0-9_-]+)"/,
        /"externalId"\s*:\s*"(UC[A-Za-z0-9_-]+)"/,
        /"channelId"\s*:\s*"(UC[A-Za-z0-9_-]+)"/,
        /<link[^>]+rel="canonical"[^>]+href="https:\/\/www\.youtube\.com\/channel\/(UC[A-Za-z0-9_-]+)"/i
      ];
      for (const pattern of patterns) {
        const match = html.match(pattern);
        if (match) {
          channelId = match[1];
          break;
        }
      }
    }

    if (channelId) {
      const url = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`;
      seen.add(url);
      feeds.push({ url, type: "atom", youtubeChannel: true });
    }

    return feeds;
  }

  function findHomepageAdapter(pageUrl) {
    let hostname;
    try {
      hostname = new URL(pageUrl).hostname.toLowerCase();
    } catch {
      return null;
    }
    if (hostname === "buzzfeed.com" || hostname === "www.buzzfeed.com") return "buzzfeed";
    if (hostname === "huffpost.com" || hostname === "www.huffpost.com") return "huffpost";
    if (hostname === "tasty.co" || hostname === "www.tasty.co") return "tasty";
    if (hostname === "seekingalpha.com" || hostname === "www.seekingalpha.com") return "seekingalpha";
    if (hostname === "tmz.com" || hostname === "www.tmz.com") return "tmz";
    if (hostname === "mashable.com" || hostname === "www.mashable.com") return "mashable";
    if (hostname === "youtube.com" || hostname === "www.youtube.com" || hostname === "m.youtube.com") return "youtube";
    if (hostname === "reddit.com" || hostname === "www.reddit.com" || hostname === "old.reddit.com") return "reddit";
    if (hostname === "yahoo.com" || hostname === "www.yahoo.com") return "yahoo";
    return null;
  }

  function findBuzzFeedDirectoryFeed(directoryHtml, directoryUrl) {
    if (typeof directoryHtml !== "string") return null;
    const doc = new DOMParser().parseFromString(directoryHtml, "text/html");
    for (const link of Array.from(doc.querySelectorAll("a[href], link[href]"))) {
      const href = link.getAttribute("href");
      if (!href) continue;
      const resolved = resolveHttpUrl(href, directoryUrl);
      if (!resolved) continue;
      const url = new URL(resolved);
      if (url.hostname === "www.buzzfeed.com" || url.hostname === "buzzfeed.com") {
        if (/\/index\.xml(?:$|[?#])/i.test(url.pathname)) return resolved;
      }
    }
    return null;
  }

  function parseTmzHomepage(html, pageUrl) {
    if (typeof html !== "string") return [];
    const doc = new DOMParser().parseFromString(html, "text/html");
    const articles = [];
    const seen = new Set();

    for (const anchor of Array.from(doc.querySelectorAll('a[href]'))) {
      let href;
      try { href = new URL(anchor.getAttribute("href"), pageUrl); }
      catch { continue; }
      if (href.origin !== "https://www.tmz.com") continue;
      if (!/^\/\d{4}\/\d{1,2}\/\d{1,2}\//.test(href.pathname)) continue;

      const link = href.href.split("#")[0];
      if (seen.has(link)) continue;

      let card = anchor;
      for (let candidate = anchor; candidate && candidate !== doc.body; candidate = candidate.parentElement) {
        if (/^(ARTICLE|LI|DIV)$/i.test(candidate.tagName) && candidate.querySelector("img[src]")) {
          card = candidate;
          break;
        }
      }
      const imageElement = anchor.querySelector("img[src]") || card.querySelector("img[src]");
      const image = resolveHttpUrl(imageElement?.getAttribute("src"), pageUrl);
      const title = (anchor.textContent || imageElement?.getAttribute("alt") || "").replace(/\s+/g, " ").trim();
      if (!title || !link) continue;

      seen.add(link);
      articles.push({ title, link, image, category: "TMZ", description: "" });
    }
    return articles.slice(0, 50);
  }

  function parseHuffPostHomepage(html, pageUrl) {
    if (typeof html !== "string") return [];
    const doc = new DOMParser().parseFromString(html, "text/html");
    const articles = [];
    const seen = new Set();

    for (const card of Array.from(doc.querySelectorAll(".card"))) {
      const headline = card.querySelector(".card__headline__text") || card.querySelector(".card__headline");
      const headlineLink = card.querySelector("a.card__headline") || card.querySelector("a[href]");
      const title = (headline?.textContent || card.getAttribute("data-vars-item-name") || "").trim();
      const href = headlineLink?.getAttribute("href") || "";
      const link = resolveHttpUrl(href, pageUrl);
      if (!title || !link || seen.has(link)) continue;

      let category = "";
      const zone = card.closest(".zone");
      const zoneTitle = zone?.querySelector(".zone__title");
      if (zoneTitle) category = zoneTitle.textContent.trim();
      if (!category) {
        const subunit = card.getAttribute("data-vars-subunit-name") || "";
        const match = subunit.match(/zone_(\d+)/);
        if (match) category = "News";
      }

      let image = null;
      const pictureImage = card.querySelector("picture img[src], img[src]");
      if (pictureImage) image = resolveHttpUrl(pictureImage.getAttribute("src"), pageUrl);
      if (!image) {
        const source = card.querySelector("picture source[srcset]");
        const candidate = source?.getAttribute("srcset")?.split(/\s+/)[0];
        image = resolveHttpUrl(candidate, pageUrl);
      }

      const description = "";
      seen.add(link);
      articles.push({ title, link, image, category, description });
    }

    if (articles.length === 0) {
      for (const link of Array.from(doc.querySelectorAll("a[href]"))) {
        const href = link.getAttribute("href") || "";
        if (!/\/entry\/[^/]+/i.test(href)) continue;
        const resolved = resolveHttpUrl(href, pageUrl);
        if (!resolved) continue;
        const title = (link.textContent || "").replace(/\s+/g, " ").trim();
        if (!title || title.length > 300 || seen.has(resolved)) continue;
        seen.add(resolved);
        articles.push({ title, link: resolved, image: null, category: "", description: "" });
      }
    }
    return articles;
  }

  function childText(element, name) {
    const child = Array.from(element.children).find(
      (candidate) => candidate.localName.toLowerCase() === name
    );
    return child ? child.textContent.trim() : "";
  }

  function htmlText(value) {
    if (!value) return "";
    const template = document.createElement("template");
    template.innerHTML = value;
    return template.content.textContent.trim();
  }

  function elementBase(element, feedUrl) {
    const ancestors = [];
    for (let current = element; current; current = current.parentElement) ancestors.push(current);
    let base = feedUrl;
    for (const current of ancestors.reverse()) {
      const value = current.getAttributeNS("http://www.w3.org/XML/1998/namespace", "base");
      if (value) base = resolveHttpUrl(value, base) || base;
    }
    return base;
  }

  function imageUrl(item, feedUrl) {
    const elements = Array.from(item.getElementsByTagName("*"));
    for (const element of elements) {
      const name = element.localName.toLowerCase();
      const type = (element.getAttribute("type") || "").toLowerCase();
      let candidate = null;

      if (name === "thumbnail") {
        candidate = element.getAttribute("url");
      } else if (
        name === "content" &&
        (
          (element.getAttribute("medium") || "").toLowerCase() === "image" ||
          type.startsWith("image/")
        )
      ) {
        candidate = element.getAttribute("url");
      } else if (name === "enclosure" && type.startsWith("image/")) {
        candidate = element.getAttribute("url");
      } else if (name === "image" && element.namespaceURI) {
        candidate = element.getAttribute("href") || element.getAttribute("url");
      }

      if (name === "link" && (element.getAttribute("rel") || "").toLowerCase() === "enclosure" &&
          type.startsWith("image/")) {
        candidate = element.getAttribute("href");
      }
      const resolved = resolveHttpUrl(candidate, elementBase(element, feedUrl));
      if (resolved) {
        return resolved;
      }
    }

    for (const name of ["description", "encoded"]) {
      const element = elements.find((candidate) =>
        candidate.localName.toLowerCase() === name && candidate.textContent.trim());
      if (!element) continue;
      const template = document.createElement("template");
      template.innerHTML = element.textContent;
      const embedded = template.content.querySelector("img[src]");
      const resolved = resolveHttpUrl(embedded?.getAttribute("src"), elementBase(element, feedUrl));
      if (resolved) return resolved;
    }

    return null;
  }

  function parseRss(xml, feedUrl, Parser = DOMParser) {
    if (
      typeof xml !== "string" ||
      new TextEncoder().encode(xml).byteLength > MAX_FEED_BYTES ||
      /<!DOCTYPE/i.test(xml)
    ) {
      return [];
    }

    const document = new Parser().parseFromString(xml, "application/xml");
    const root = document.documentElement;
    if (!root) {
      return [];
    }

    const rootName = root.localName.toLowerCase();
    if (
      rootName !== "rss" &&
      rootName !== "rdf"
    ) {
      return [];
    }

    const elements = Array.from(document.getElementsByTagName("*"));
    if (elements.some((element) => element.localName.toLowerCase() === "parsererror")) {
      return [];
    }

    const articles = [];
    for (const item of elements.filter((element) =>
      element.localName.toLowerCase() === "item"
    )) {
      const title = childText(item, "title");
      const link = resolveHttpUrl(childText(item, "link"), feedUrl);
      if (title && link) {
        articles.push({
          title,
          link,
          image: imageUrl(item, feedUrl),
          category: childText(item, "category"),
          description: htmlText(childText(item, "description"))
        });
      }
    }
    return articles;
  }

  function parseAtom(xml, feedUrl, Parser = DOMParser) {
    if (typeof xml !== "string" || new TextEncoder().encode(xml).byteLength > MAX_FEED_BYTES ||
        /<!DOCTYPE/i.test(xml)) return [];
    const doc = new Parser().parseFromString(xml, "application/xml");
    const root = doc.documentElement;
    const namespace = "http://www.w3.org/2005/Atom";
    if (!root || root.localName !== "feed" || root.namespaceURI !== namespace ||
        doc.getElementsByTagName("parsererror").length) return [];
    const articles = [];
    for (const item of Array.from(root.children).filter((element) =>
      element.localName === "entry" && element.namespaceURI === namespace)) {
      const atomChildren = Array.from(item.children).filter((element) => element.namespaceURI === namespace);
      const titleElement = atomChildren.find((element) => element.localName === "title");
      const title = titleElement?.getAttribute("type") === "html"
        ? htmlText(titleElement.textContent) : (titleElement?.textContent || "").trim();
      const links = atomChildren.filter((element) => element.localName === "link" &&
        (!element.hasAttribute("rel") || element.getAttribute("rel") === "alternate"));
      let link = null;
      for (const candidate of links) {
        link = resolveHttpUrl(candidate.getAttribute("href"), elementBase(candidate, feedUrl));
        if (link) break;
      }
      if (!title || !link) continue;
      const summary = atomChildren.find((element) => element.localName === "summary") ||
        atomChildren.find((element) => element.localName === "content" && !element.hasAttribute("src"));
      const description = summary
        ? (summary.getAttribute("type") === "html" ? htmlText(summary.textContent) : summary.textContent.trim())
        : "";
      const category = atomChildren.find((element) => element.localName === "category");
      articles.push({
        title, link, description,
        category: category?.getAttribute("label") || category?.getAttribute("term") || "",
        image: imageUrl(item, feedUrl)
      });
    }
    return articles;
  }

  function parseJsonFeed(text, feedUrl) {
    if (typeof text !== "string" || new TextEncoder().encode(text).byteLength > MAX_FEED_BYTES) return [];
    let feed;
    try {
      feed = JSON.parse(text);
    } catch (error) {
      if (error instanceof SyntaxError) return [];
      throw error;
    }
    if (!feed || !["https://jsonfeed.org/version/1", "https://jsonfeed.org/version/1.1"].includes(feed.version) ||
        !Array.isArray(feed.items)) return [];
    const articles = [];
    for (const item of feed.items) {
      if (!item || typeof item !== "object") continue;
      const title = typeof item.title === "string" ? item.title.trim() : "";
      const link = resolveHttpUrl(item.url, feedUrl) || resolveHttpUrl(item.external_url, feedUrl);
      if (!title || !link) continue;
      const attachments = Array.isArray(item.attachments) ? item.attachments : [];
      const imageAttachment = attachments.find((attachment) => attachment &&
        typeof attachment.mime_type === "string" && attachment.mime_type.toLowerCase().startsWith("image/"));
      const image = resolveHttpUrl(item.image, feedUrl) || resolveHttpUrl(item.banner_image, feedUrl) ||
        resolveHttpUrl(imageAttachment?.url, feedUrl);
      const description = typeof item.summary === "string" ? item.summary.trim() :
        (typeof item.content_text === "string" ? item.content_text.trim() :
          (typeof item.content_html === "string" ? htmlText(item.content_html) : ""));
      const category = Array.isArray(item.tags) ? item.tags.find((tag) => typeof tag === "string") || "" : "";
      articles.push({ title, link, image, category, description });
    }
    return articles;
  }

  function parseFeed(text, feedUrl, type = "auto") {
    if (type === "rss") {
      const rssArticles = parseRss(text, feedUrl);
      return rssArticles.length ? rssArticles : parseAtom(text, feedUrl);
    }
    if (type === "atom") return parseAtom(text, feedUrl);
    if (type === "json") return parseJsonFeed(text, feedUrl);
    if (type !== "auto") return [];
    return parseRss(text, feedUrl).concat(parseAtom(text, feedUrl), parseJsonFeed(text, feedUrl));
  }

  return Object.freeze({
    MAX_FEED_BYTES,
    MAX_FEED_URL_LENGTH,
    findFeed,
    fallbackFeeds,
    isWordPress,
    isSquarespace,
    findSquarespaceCollectionFeeds,
    findYouTubeChannelFeeds,
    findHomepageAdapter,
    findBuzzFeedDirectoryFeed,
    parseHuffPostHomepage,
    parseTmzHomepage,
    parseTastyHomepage,
    isHomepageUrl,
    parseFeed,
    parseRss,
    resolveHttpUrl
  });
})();
