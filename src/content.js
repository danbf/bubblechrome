(() => {
  let pageUrl;
  let consentRevoked = false;
  let restoreBubblechrome = null;
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local" || !changes.homepageDataConsent ||
        changes.homepageDataConsent.newValue === true) return;
    consentRevoked = true;
    restoreBubblechrome?.();
  });

  chrome.storage.local.get({ homepageDataConsent: false, excludedDomains: [] }, (settings) => {
    if (chrome.runtime.lastError) {
      console.warn("Bubblechrome could not read privacy settings.", chrome.runtime.lastError.message);
      return;
    }
    if (settings?.homepageDataConsent !== true) {
      console.info("Bubblechrome is disabled until homepage data processing is enabled in settings.");
      return;
    }

    if (consentRevoked) return;
    pageUrl = new URL(window.location.href);
    if (!BubblechromeFeed.isHomepageUrl(pageUrl.href)) return;
    if (BubblechromeSettings.isExcludedDomain(pageUrl.hostname, settings?.excludedDomains)) {
      console.info("Bubblechrome skipped an excluded site.", pageUrl.hostname);
      return;
    }
    startBubblechrome();
  });

  function startBubblechrome() {
  if (consentRevoked) return;
  const declaredFeed = BubblechromeFeed.findFeed(document, pageUrl.href);
  const adapter = BubblechromeFeed.findHomepageAdapter(pageUrl.href);
  const squarespaceFeeds = declaredFeed ? [] : BubblechromeFeed.findSquarespaceCollectionFeeds(document, pageUrl.href);
  const youtubeFeeds = declaredFeed ? [] : (adapter === "youtube" ? BubblechromeFeed.findYouTubeChannelFeeds(document, pageUrl.href) : []);
  const feeds = declaredFeed
    ? [declaredFeed]
    : [
        ...squarespaceFeeds,
        ...youtubeFeeds,
        ...(adapter === "youtube" || adapter === "yahoo" ? [] : BubblechromeFeed.fallbackFeeds(pageUrl.href, document)),
        ...(adapter === "buzzfeed" ? [{ type: "buzzfeed-directory", url: "https://www.buzzfeed.com/rss" }] : []),
        ...(adapter === "huffpost" ? [{ type: "huffpost-homepage", url: pageUrl.href }] : []),
        ...(adapter === "tasty" ? [{ type: "tasty-homepage", url: pageUrl.href }] : []),
        ...(adapter === "mashable" ? [{ type: "rss", url: "https://mashable.com/feeds/rss/all" }] : []),
        ...(adapter === "tmz" ? [{ type: "tmz-homepage", url: pageUrl.href }] : []),
        ...(adapter === "reddit" ? [{ type: "atom", url: "https://www.reddit.com/r/popular/.rss" }] : []),
        ...(adapter === "yahoo" ? [{ type: "rss", url: "https://news.yahoo.com/rss/" }] : []),
        ...(adapter === "seekingalpha" ? [
          { type: "rss", url: "https://seekingalpha.com/feed.xml" },
          { type: "rss", url: "https://seekingalpha.com/market_currents.xml" }
        ] : [])
      ];

  function tryFeed(index) {
    if (consentRevoked) return;
    if (index >= feeds.length) {
      console.info("Bubblechrome found no usable homepage feed.");
      return;
    }
    const feed = feeds[index];
    if (!feed.url) {
      console.warn("Bubblechrome found a declared feed with an invalid URL.");
      return;
    }

    if (feed.type === "tmz-homepage") {
      let articles;
      try {
        articles = BubblechromeFeed.parseTmzHomepage(document.documentElement.outerHTML, pageUrl.href);
      } catch (error) {
        console.warn("Bubblechrome could not parse the TMZ homepage.", error);
        return;
      }
      if (articles.length === 0) {
        console.info("Bubblechrome found no usable TMZ homepage articles.");
        return;
      }
      mountBubblechrome(articles);
      console.info(`Bubblechrome loaded ${articles.length} TMZ homepage articles.`);
      return;
    }

    if (feed.type === "tasty-homepage") {
      let articles;
      try {
        articles = BubblechromeFeed.parseTastyHomepage(document.documentElement.outerHTML, pageUrl.href);
      } catch (error) {
        console.warn("Bubblechrome could not parse the Tasty homepage.", error);
        return;
      }
      if (articles.length === 0) {
        console.info("Bubblechrome found no usable Tasty homepage recipes.");
        return;
      }
      mountBubblechrome(articles);
      console.info(`Bubblechrome loaded ${articles.length} Tasty homepage recipes.`);
      return;
    }

    if (feed.type === "huffpost-homepage") {
      let articles;
      try {
        articles = BubblechromeFeed.parseHuffPostHomepage(document.documentElement.outerHTML, pageUrl.href);
      } catch (error) {
        console.warn("Bubblechrome could not parse the HuffPost homepage.", error);
        return;
      }
      if (articles.length === 0) {
        console.info("Bubblechrome found no usable HuffPost homepage articles.");
        return;
      }
      mountBubblechrome(articles);
      console.info(`Bubblechrome loaded ${articles.length} HuffPost homepage articles.`);
      return;
    }

    chrome.runtime.sendMessage(
      { type: "BUBBLECHROME_FETCH_FEED", feedUrl: feed.url },
      (response) => {
        if (consentRevoked) return;
        if (chrome.runtime.lastError) {
          console.warn("Bubblechrome could not contact its background worker.", chrome.runtime.lastError.message);
          return;
        }
        if (!response?.ok || typeof response.text !== "string") {
          console.warn("Bubblechrome could not retrieve a homepage feed.", feed.url);
          tryFeed(index + 1);
          return;
        }

        if (feed.type === "buzzfeed-directory") {
          const resolved = BubblechromeFeed.findBuzzFeedDirectoryFeed(response.text, feed.url);
          if (!resolved) {
            console.warn("Bubblechrome could not find a BuzzFeed index XML feed.");
            return;
          }
          chrome.runtime.sendMessage(
            { type: "BUBBLECHROME_FETCH_FEED", feedUrl: resolved },
            (feedResponse) => {
              if (consentRevoked) return;
              if (chrome.runtime.lastError || !feedResponse?.ok || typeof feedResponse.text !== "string") {
                console.warn("Bubblechrome could not retrieve the BuzzFeed homepage feed.");
                return;
              }
              let articles;
              try {
                articles = BubblechromeFeed.parseFeed(feedResponse.text, resolved, "rss");
              } catch (error) {
                console.warn("Bubblechrome could not parse the BuzzFeed homepage feed.", error);
                return;
              }
              if (articles.length === 0) {
                console.info("Bubblechrome found no usable BuzzFeed homepage articles.");
                return;
              }
              mountBubblechrome(articles);
              console.info(`Bubblechrome loaded ${articles.length} BuzzFeed homepage articles.`);
            }
          );
          return;
        }

        let articles;
        try {
          articles = BubblechromeFeed.parseFeed(response.text, feed.url, feed.type);
        } catch (error) {
          console.warn("Bubblechrome could not parse a homepage feed.", feed.url, error);
          tryFeed(index + 1);
          return;
        }
        if (articles.length === 0) {
          console.info("Bubblechrome found no usable articles in feed.", feed.url);
          tryFeed(index + 1);
          return;
        }
        try {
          mountBubblechrome(articles);
          console.info(`Bubblechrome loaded ${articles.length} articles from`, feed.url);
        } catch (error) {
          console.error("Bubblechrome could not render the feed articles.", error);
        }
      }
    );
  }
  tryFeed(0);

  function mountBubblechrome(articles) {
    const host = document.createElement("div");
    host.id = "bubblechrome-extension-host";
    host.setAttribute("data-bubblechrome-root", "true");
    const shadow = host.attachShadow({ mode: "open" });
    const stylesheet = new CSSStyleSheet();
    stylesheet.replaceSync(`
      :host { all: initial; color-scheme: dark; }
      * { box-sizing: border-box; }
      .screen {
        position: fixed; inset: 0; overflow: auto; color: #f7f8ff;
        background: radial-gradient(ellipse at 18% 0%, #29477b, transparent 52%),
          radial-gradient(ellipse at 85% 100%, #164e63, transparent 48%), #10152a;
        font: 16px/1.45 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      }
      .header {
        position: fixed; top: 20px; right: 20px; z-index: 2; display: flex; align-items: center;
        justify-content: space-between; gap: 1rem; padding: 1rem;
        max-width: calc(100vw - 40px); border-radius: 15px;
        background: rgba(12, 19, 39, .9); box-shadow: 0 8px 32px #0006;
        opacity: 1; transition: opacity .5s ease;
      }
      .header.faded:not(:focus-within) { opacity: 0; pointer-events: none; }
      .brand { margin: 0; font-size: clamp(1.3rem, 3vw, 1.8rem); letter-spacing: -.04em; }
      .subtitle { margin: .15rem 0 0; color: #d3ddf2; font-size: .9rem; }
      button {
        border: 1px solid rgba(255,255,255,.4); border-radius: 999px;
        padding: .55rem .9rem; color: #fff; background: #273756;
        font: inherit; cursor: pointer;
      }
      button:not(.bubble):hover:not(:disabled) { background: #3b5178; }
      button:disabled { opacity: .48; cursor: default; }
      button:focus-visible, a:focus-visible { outline: 3px solid #ffe27a; outline-offset: 3px; }
      .stage {
        position: relative; height: max(360px, 100dvh); overflow: hidden;
        isolation: isolate; touch-action: none;
      }
      .platform {
        position: absolute; z-index: 0; border-radius: 999px;
        background-image: linear-gradient(#ffffff4d, #00000033);
        box-shadow: 0 5px 16px #07132677, inset 0 1px 3px #ffffffaa;
        pointer-events: none;
      }
      .bubble {
        position: absolute; top: 0; left: 0; z-index: 1; display: grid; place-items: center;
        overflow: hidden; padding: 0; border: 2px solid #ffffff99; border-radius: 50%;
        color: #fff; background: radial-gradient(circle at 30% 20%, #7db8d3, #38517e 65%, #202c53);
        box-shadow: inset 0 0 15px #ffffff77, 0 8px 18px #0006;
        text-align: center; text-decoration: none; will-change: transform;
        touch-action: none; user-select: none; cursor: grab;
      }
      .bubble:hover, .bubble:focus-visible { z-index: 2; border-color: #ffe27a; }
      .bubble.dragging { z-index: 3; cursor: grabbing; }
      .photo { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
      .scrim { position: absolute; inset: 0; background: linear-gradient(transparent 25%, #10172be8); }
      .title {
        position: relative; align-self: end; width: 100%; padding: 0 12% 16%;
        display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 3;
        color: #fff; font-size: clamp(.65rem, 1vw, .85rem); font-weight: 700;
        line-height: 1.2; overflow-wrap: anywhere; text-shadow: 0 1px 3px #000;
      }
      .empty-image .title { align-self: center; padding: 15%; -webkit-line-clamp: 4; }
      .bubble:hover .title, .bubble:focus-visible .title { -webkit-line-clamp: 5; }
      .reduced-motion {
        height: auto; min-height: 100dvh; overflow: visible;
        display: grid; grid-template-columns: repeat(auto-fit, minmax(135px, 1fr));
        justify-items: center; align-content: start; gap: 1rem; padding: 8rem 1.5rem 1.5rem; touch-action: auto;
      }
      .reduced-motion .platform { display: none; }
      .reduced-motion .bubble {
        position: relative; width: min(100%, 190px); aspect-ratio: 1; will-change: auto;
        touch-action: auto;
      }
      .preview {
        position: fixed; margin: auto; padding: 0; width: min(90vw, 90vh, 700px);
        max-width: 90vw; max-height: 90vh; overflow: auto; border: 3px solid #ffffff99;
        border-radius: 2rem; color: #202c53; background: #f7f8ff;
        box-shadow: 0 20px 60px #071326aa;
        font: 16px/1.45 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        text-align: center;
      }
      .preview::backdrop { background: #000b; }
      .preview-content { padding: clamp(1.25rem, 5vw, 3rem); }
      .preview-close { display: block; margin: 0 0 0 auto; }
      .preview-image {
        display: block; width: min(160px, 40vw); aspect-ratio: 1; object-fit: cover;
        margin: 0 auto 1rem; border-radius: 50%; border: 3px solid #9db4dd;
      }
      .preview-image[hidden], .preview-category[hidden] { display: none; }
      .preview-category {
        display: inline-block; padding: .25rem .75rem; border-radius: 999px;
        background: #38517e; color: white; font-size: .85rem;
      }
      .preview-title { margin: .75rem 0; font-size: clamp(1.2rem, 4vw, 1.6rem); line-height: 1.25; overflow-wrap: anywhere; }
      .preview-description { overflow-wrap: anywhere; }
      .preview-link {
        display: inline-block; margin-top: .5rem; padding: .7rem 1.2rem; border-radius: 999px;
        background: #273756; color: white; font-weight: 700; text-decoration: none;
      }
      .preview-link:hover { background: #3b5178; }
      @media (prefers-reduced-motion: reduce) {
        .header { transition: none; }
      }
      @media (max-width: 560px) {
        .header { top: 10px; right: 10px; max-width: calc(100vw - 20px); align-items: flex-start; }
        .subtitle { max-width: 17rem; }
        .restore { flex: none; font-size: .8rem; }
        .reduced-motion { height: auto; }
      }
    `);
    shadow.adoptedStyleSheets = [stylesheet];
    shadow.innerHTML = `
      <div class="screen">
        <header class="header">
          <div>
            <h1 class="brand">Bubblechrome</h1>
            <p class="subtitle">Click a bubble to read the article.</p>
          </div>
          <button class="restore" type="button">Show original page</button>
        </header>
        <main>
          <div class="stage" aria-label="Article bubbles"></div>
        </main>
      </div>
      <dialog class="preview" aria-labelledby="preview-title" aria-describedby="preview-description">
        <div class="preview-content">
          <button class="preview-close" type="button" aria-label="Close preview">Close</button>
          <img class="preview-image" alt="" referrerpolicy="no-referrer" hidden>
          <span class="preview-category" hidden></span>
          <h2 class="preview-title" id="preview-title"></h2>
          <p class="preview-description" id="preview-description"></p>
          <a class="preview-link" target="_blank" rel="noopener noreferrer">Read Full Article (opens in a new tab)</a>
        </div>
      </dialog>
    `;

    const stage = shadow.querySelector(".stage");
    const header = shadow.querySelector(".header");
    const preview = shadow.querySelector(".preview");
    const previewClose = shadow.querySelector(".preview-close");
    const previewImage = shadow.querySelector(".preview-image");
    const previewCategory = shadow.querySelector(".preview-category");
    const previewTitle = shadow.querySelector(".preview-title");
    const previewDescription = shadow.querySelector(".preview-description");
    const previewLink = shadow.querySelector(".preview-link");
    let fountain = null;
    let previewOpener = null;
    let fadeTimeout = null;
    let feedTimer = null;
    let feedPointer = null;
    let disposed = false;
    let activeImages = 0;
    const imageQueue = [];
    const pendingImages = new Map();
    const imageCache = new Map();

    function pumpImages() {
      while (!disposed && !consentRevoked && activeImages < 4 && imageQueue.length) {
        const { url, resolve } = imageQueue.shift();
        activeImages++;
        chrome.runtime.sendMessage({ type: "BUBBLECHROME_FETCH_IMAGE", imageUrl: url }, (response) => {
          activeImages--;
          pendingImages.delete(url);
          let dataUrl = null;
          if (chrome.runtime.lastError) {
            console.warn("Bubblechrome could not contact its background worker for an image.", chrome.runtime.lastError.message);
          } else if (response?.ok && typeof response.dataUrl === "string" &&
              /^data:image\/(?:avif|webp|png|jpeg|gif);base64,/i.test(response.dataUrl)) {
            dataUrl = response.dataUrl;
            if (!disposed && !consentRevoked) {
              imageCache.set(url, dataUrl);
              if (imageCache.size > 12) imageCache.delete(imageCache.keys().next().value);
            }
          } else {
            console.warn("Bubblechrome could not retrieve an article image.", url);
          }
          resolve(dataUrl);
          pumpImages();
        });
      }
    }

    function loadImage(url) {
      if (imageCache.has(url)) return Promise.resolve(imageCache.get(url));
      if (pendingImages.has(url)) return pendingImages.get(url);
      if (imageQueue.length >= 100) {
        console.warn("Bubblechrome skipped an article image because the request queue is full.");
        return Promise.resolve(null);
      }
      const promise = new Promise((resolve) => imageQueue.push({ url, resolve }));
      pendingImages.set(url, promise);
      pumpImages();
      return promise;
    }

    function stopFeeding() {
      clearInterval(feedTimer);
      feedTimer = null;
      const pointer = feedPointer;
      feedPointer = null;
      if (pointer !== null && stage.hasPointerCapture(pointer)) stage.releasePointerCapture(pointer);
    }

    function startFeeding() {
      if (feedTimer !== null || document.hidden) return;
      fountain.feedOne();
      feedTimer = setInterval(() => fountain.feedOne(), 180);
    }

    stage.addEventListener("pointerdown", (event) => {
      if (event.target !== stage || !event.isPrimary || event.button !== 0 ||
          feedTimer !== null || document.hidden) return;
      feedPointer = event.pointerId;
      stage.setPointerCapture(event.pointerId);
      startFeeding();
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      stage.addEventListener(type, (event) => {
        if (event.pointerId === feedPointer) stopFeeding();
      });
    }
    window.addEventListener("blur", stopFeeding);
    document.addEventListener("visibilitychange", stopFeeding);

    function revealHeader() {
      header.classList.remove("faded");
      clearTimeout(fadeTimeout);
      fadeTimeout = setTimeout(() => header.classList.add("faded"), 10000);
    }

    host.addEventListener("pointermove", revealHeader);
    host.addEventListener("pointerdown", revealHeader);
    host.addEventListener("keydown", revealHeader);
    header.addEventListener("focusin", revealHeader);

    previewImage.addEventListener("error", () => { previewImage.hidden = true; });
    function finishPreview() {
      const opener = previewOpener;
      previewOpener = null;
      if (opener?.isConnected) {
        opener.focus();
        setTimeout(() => {
          if (opener.isConnected) opener.focus({ preventScroll: true });
        }, 50);
      }
      if (fountain) {
        fountain.previewOpen = false;
        fountain.previewBubble = null;
        fountain.focused = false;
        fountain.lastTime = null;
      }
    }

    function closePreview() {
      if (preview.open) preview.close();
      finishPreview();
    }

    previewClose.addEventListener("click", closePreview);
    preview.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closePreview();
      }
    });
    preview.addEventListener("click", (event) => {
      if (event.target !== preview) return;
      const rect = preview.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) closePreview();
    });

    function showPreview(article, opener) {
      previewOpener = opener;
      previewTitle.textContent = article.title;
      previewDescription.textContent = article.description || "No description available.";
      previewCategory.textContent = article.category;
      previewCategory.hidden = !article.category;
      previewImage.hidden = true;
      previewImage.removeAttribute("src");
      if (article.image) {
        loadImage(article.image).then((dataUrl) => {
          if (!disposed && !consentRevoked && preview.open && previewOpener === opener && dataUrl) {
            previewImage.src = dataUrl;
            previewImage.hidden = false;
          }
        });
      }
      previewLink.href = article.link;
      fountain.previewBubble = opener;
      fountain.previewOpen = true;
      preview.showModal();
      previewClose.focus();
    }

    function showFountain() {
      const bubbleArticles = new WeakMap();
      const createBubble = (article) => {
        const link = document.createElement("button");
        bubbleArticles.set(link, article);
        link.type = "button";
        link.className = "bubble empty-image";
        link.draggable = false;
        link.setAttribute("aria-label", `Preview ${article.title}`);
        link.addEventListener("click", (event) => {
          if (!event.defaultPrevented) showPreview(article, link);
        });
        link.title = article.title;
        if (article.image) {
          const image = document.createElement("img");
          image.className = "photo";
          image.alt = "";
          image.draggable = false;
          image.referrerPolicy = "no-referrer";
          image.addEventListener("error", () => {
            image.remove();
            link.classList.add("empty-image");
          }, { once: true });
          loadImage(article.image).then((dataUrl) => {
            if (!disposed && !consentRevoked && link.isConnected && dataUrl) {
              image.src = dataUrl;
              link.classList.remove("empty-image");
              link.prepend(image);
            }
          });
        }
        const scrim = document.createElement("span");
        scrim.className = "scrim";
        scrim.setAttribute("aria-hidden", "true");
        const title = document.createElement("span");
        title.className = "title";
        title.textContent = article.title;
        link.append(scrim, title);
        return link;
      };
      const initialArticles = articles.slice(0, 50);
      const bubbles = initialArticles.map((article) => {
        const bubble = createBubble(article);
        stage.append(bubble);
        return bubble;
      });
      fountain = new BubblechromeFountain(
        stage,
        bubbles,
        (bubble, article) => article ? createBubble(article) : createBubble(bubbleArticles.get(bubble)),
        articles
      );
    }

    const originalState = Array.from(document.body.children).map((element) => ({
      element,
      inert: element.inert,
      ariaHidden: element.getAttribute("aria-hidden")
    }));
    const restore = () => {
      disposed = true;
      imageCache.clear();
      for (const { resolve } of imageQueue.splice(0)) resolve(null);
      pendingImages.clear();
      if (restoreBubblechrome === restore) restoreBubblechrome = null;
      clearTimeout(fadeTimeout);
      stopFeeding();
      window.removeEventListener("blur", stopFeeding);
      document.removeEventListener("visibilitychange", stopFeeding);
      host.removeEventListener("pointermove", revealHeader);
      host.removeEventListener("pointerdown", revealHeader);
      host.removeEventListener("keydown", revealHeader);
      header.removeEventListener("focusin", revealHeader);
      if (preview.open) preview.close();
      if (fountain) fountain.destroy();
      for (const state of originalState) {
        state.element.inert = state.inert;
        if (state.ariaHidden === null) {
          state.element.removeAttribute("aria-hidden");
        } else {
          state.element.setAttribute("aria-hidden", state.ariaHidden);
        }
      }
      host.remove();
    };
    restoreBubblechrome = restore;
    shadow.querySelector(".restore").addEventListener("click", restore);

    try {
      for (const state of originalState) {
        state.element.inert = true;
        state.element.setAttribute("aria-hidden", "true");
      }
      document.body.append(host);
      showFountain();
      revealHeader();
    } catch (error) {
      restore();
      throw error;
    }
  }
  }
})();
