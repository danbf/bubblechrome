const MAX_FEED_BYTES = 2 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 12000;
const MAX_FEED_URL_LENGTH = 8192;

function isAllowedPage(value) {
  try {
    const url = new URL(value);
    return (url.protocol === "http:" || url.protocol === "https:") &&
      url.pathname === "/";
  } catch {
    return false;
  }
}

function isAllowedFeed(value) {
  if (typeof value !== "string" || value.length > MAX_FEED_URL_LENGTH) {
    return false;
  }

  try {
    const url = new URL(value);
    return (url.protocol === "http:" || url.protocol === "https:") &&
      url.username === "" &&
      url.password === "";
  } catch {
    return false;
  }
}

async function readLimitedResponse(response) {
  const declaredLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_FEED_BYTES) {
    throw new Error("Feed exceeds the size limit.");
  }

  if (!response.body) {
    const text = await response.text();
    if (new TextEncoder().encode(text).byteLength > MAX_FEED_BYTES) {
      throw new Error("Feed exceeds the size limit.");
    }
    return text;
  }

  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      total += value.byteLength;
      if (total > MAX_FEED_BYTES) {
        await reader.cancel();
        throw new Error("Feed exceeds the size limit.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

async function fetchFeed(feedUrl) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(feedUrl, {
      method: "GET",
      credentials: "omit",
      cache: "no-store",
      redirect: "follow",
      referrerPolicy: "no-referrer",
      signal: controller.signal,
      headers: {
        Accept: "application/rss+xml, application/atom+xml, application/feed+json, application/xml, text/xml;q=0.9, application/json;q=0.9, */*;q=0.1"
      }
    });
    if (!response.ok) {
      throw new Error(`Feed request failed with status ${response.status}.`);
    }
    const finalUrl = new URL(response.url || feedUrl);
    if (
      (finalUrl.protocol !== "http:" && finalUrl.protocol !== "https:") ||
      finalUrl.username !== "" ||
      finalUrl.password !== ""
    ) {
      throw new Error("Feed redirects to an unsafe URL.");
    }
    return await readLimitedResponse(response);
  } finally {
    clearTimeout(timeout);
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (
    message?.type !== "BUBBLECHROME_FETCH_FEED" ||
    sender.id !== chrome.runtime.id ||
    !isAllowedPage(sender.url) ||
    !isAllowedFeed(message.feedUrl)
  ) {
    return false;
  }

  fetchFeed(message.feedUrl).then(
    (text) => sendResponse({ ok: true, text }),
    (error) => {
      console.warn("Bubblechrome could not load the feed.", error);
      sendResponse({ ok: false });
    }
  );
  return true;
});

function openPrivacySettings() {
  chrome.runtime.openOptionsPage().catch((error) => {
    console.warn("Bubblechrome could not open its first-run privacy settings.", error);
  });
}

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === "install") {
    openPrivacySettings();
    return;
  }
  if (details.reason !== "update") return;
  chrome.storage.local.get("homepageDataConsent", (settings) => {
    if (chrome.runtime.lastError) {
      console.warn("Bubblechrome could not check for first-run privacy consent.", chrome.runtime.lastError.message);
      return;
    }
    if (settings.homepageDataConsent === undefined) openPrivacySettings();
  });
});
