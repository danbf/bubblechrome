(() => {
  const form = document.getElementById("exclude-form");
  const input = document.getElementById("domain-input");
  const list = document.getElementById("domain-list");
  const emptyState = document.getElementById("empty-state");
  const status = document.getElementById("status");
  const consentStatus = document.getElementById("consent-status");
  const enableProcessing = document.getElementById("enable-processing");
  const disableProcessing = document.getElementById("disable-processing");
  let excludedDomains = [];
  let homepageDataConsent = false;

  function announce(message) {
    status.textContent = message;
  }

  function render() {
    list.replaceChildren();
    emptyState.hidden = excludedDomains.length > 0;
    for (const domain of excludedDomains) {
      const item = document.createElement("li");
      const label = document.createElement("span");
      label.textContent = domain;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Remove";
      remove.setAttribute("aria-label", `Remove ${domain}`);
      remove.addEventListener("click", () => {
        save(excludedDomains.filter((entry) => entry !== domain), `Removed ${domain}.`);
      });
      item.append(label, remove);
      list.append(item);
    }
  }

  function renderConsent() {
    consentStatus.textContent = homepageDataConsent
      ? "Homepage processing is enabled on this device."
      : "Homepage processing is off. Pages will remain unchanged.";
    enableProcessing.hidden = homepageDataConsent;
    disableProcessing.hidden = !homepageDataConsent;
  }

  function saveConsent(value) {
    enableProcessing.disabled = true;
    disableProcessing.disabled = true;
    chrome.storage.local.set({ homepageDataConsent: value }, () => {
      if (chrome.runtime.lastError) {
        consentStatus.textContent = `Could not save consent settings: ${chrome.runtime.lastError.message}`;
        enableProcessing.disabled = false;
        disableProcessing.disabled = false;
        return;
      }
      homepageDataConsent = value;
      renderConsent();
      enableProcessing.disabled = false;
      disableProcessing.disabled = false;
      consentStatus.textContent = value
        ? "Homepage processing is enabled on this device. Reload open pages to apply it."
        : "Homepage processing is off. Open Bubblechrome pages have been told to restore; reload any page that remains unchanged.";
    });
  }

  enableProcessing.addEventListener("click", () => saveConsent(true));
  disableProcessing.addEventListener("click", () => saveConsent(false));

  function save(nextDomains, message) {
    chrome.storage.local.set({ excludedDomains: nextDomains }, () => {
      if (chrome.runtime.lastError) {
        announce(`Could not save settings: ${chrome.runtime.lastError.message}`);
        return;
      }
      excludedDomains = nextDomains;
      render();
      announce(message);
    });
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const domain = BubblechromeSettings.normalizeDomain(input.value);
    if (!domain) {
      announce("Enter a valid HTTP or HTTPS domain.");
      input.focus();
      return;
    }
    if (excludedDomains.includes(domain)) {
      announce(`${domain} is already excluded.`);
      input.select();
      return;
    }
    const nextDomains = [...excludedDomains, domain].sort((a, b) => a.localeCompare(b));
    input.value = "";
    save(nextDomains, `Added ${domain}. The domain and its subdomains are excluded on every path.`);
  });

  chrome.storage.local.get({ excludedDomains: [], homepageDataConsent: false }, (settings) => {
    if (chrome.runtime.lastError) {
      form.querySelectorAll("input, button").forEach((control) => { control.disabled = true; });
      enableProcessing.disabled = true;
      disableProcessing.disabled = true;
      announce(`Could not load settings: ${chrome.runtime.lastError.message}`);
      return;
    }
    homepageDataConsent = settings.homepageDataConsent === true;
    const values = Array.isArray(settings.excludedDomains) ? settings.excludedDomains : [];
    excludedDomains = [...new Set(values.map(BubblechromeSettings.normalizeDomain).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b));
    render();
    renderConsent();
  });
})();
