globalThis.BubblechromeSettings = (() => {
  function normalizeDomain(value) {
    if (typeof value !== "string" || !value.trim()) return null;
    const input = value.trim();
    const hasScheme = /^[a-z][a-z\d+.-]*:\/\//i.test(input);
    let url;
    try {
      url = new URL(hasScheme ? input : `https://${input}`);
    } catch {
      return null;
    }
    if ((url.protocol !== "http:" && url.protocol !== "https:") ||
        url.username || url.password) return null;
    const hostname = url.hostname.toLowerCase().replace(/\.$/, "").replace(/^www\./, "");
    if (/^\[[\da-f:]+\]$/i.test(hostname)) return hostname;
    if (!hostname || hostname.length > 253) return null;
    const labels = hostname.split(".");
    if (labels.some((label) => label.length > 63 ||
        !/^[a-z\d](?:[a-z\d-]*[a-z\d])?$/i.test(label))) return null;
    return hostname;
  }

  function isExcludedDomain(hostname, excludedDomains) {
    const currentDomain = normalizeDomain(hostname);
    if (!currentDomain || !Array.isArray(excludedDomains)) return false;
    return excludedDomains.some((entry) => {
      const domain = normalizeDomain(entry);
      return domain && (currentDomain === domain || currentDomain.endsWith(`.${domain}`));
    });
  }

  return Object.freeze({ normalizeDomain, isExcludedDomain });
})();
