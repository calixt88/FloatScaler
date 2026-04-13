(() => {
  const CARD_SELECTOR = "item-card[data-betterfloat]";
  const STORAGE_KEY = "highlightThresholds";
  const FLOAT_SELECTOR = "item-float-bar .text-info .wear";
  const BAR_SELECTOR = "item-float-bar .float-bar";
  const HIGHLIGHT_CLASS = "csfloat-highlight-card";
  const VALUE_CLASS = "csfloat-actual-float";
  const DEFAULT_HIGHLIGHT_COLOR = "#ffd54a";
  const processedCards = new WeakMap();
  let highlightSettings = {
    highlightBelow: null,
    highlightAbove: null,
    highlightColor: DEFAULT_HIGHLIGHT_COLOR
  };

  function clamp(value) {
    if (!Number.isFinite(value)) {
      return null;
    }

    return Math.min(1, Math.max(0, value));
  }

  function parseOptionalThreshold(value) {
    if (value === null || value === undefined || value === "") {
      return null;
    }

    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  function normalizeColor(value) {
    if (typeof value !== "string") {
      return DEFAULT_HIGHLIGHT_COLOR;
    }

    const trimmed = value.trim();
    return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed.toLowerCase() : DEFAULT_HIGHLIGHT_COLOR;
  }

  function normalizeSettings(raw) {
    return {
      highlightBelow: parseOptionalThreshold(raw?.highlightBelow),
      highlightAbove: parseOptionalThreshold(raw?.highlightAbove),
      highlightColor: normalizeColor(raw?.highlightColor)
    };
  }

  function applyTheme() {
    const color = normalizeColor(highlightSettings.highlightColor);
    document.documentElement.style.setProperty("--aft-highlight-color", color);
    document.documentElement.style.setProperty("--aft-highlight-color-soft", `${color}33`);
  }

  function parsePercent(styleValue) {
    if (typeof styleValue !== "string") {
      return null;
    }

    const match = styleValue.match(/(-?\d+(?:\.\d+)?)%/);
    if (!match) {
      return null;
    }

    const parsed = Number(match[1]);
    return Number.isFinite(parsed) ? parsed : null;
  }

  function findFloatNode(card) {
    return card.querySelector(FLOAT_SELECTOR) || card.querySelector(".wear");
  }

  function findFloatBar(card) {
    return card.querySelector(BAR_SELECTOR);
  }

  function getVisibleFloat(card) {
    const raw = card.getAttribute("data-betterfloat");
    if (raw) {
      try {
        const data = JSON.parse(raw);
        const fromData = Number(data?.item?.float_value);
        if (Number.isFinite(fromData)) {
          return fromData;
        }
      } catch {
        // Ignore malformed card metadata and fall back to visible text.
      }
    }

    const node = findFloatNode(card);
    if (!node) {
      return null;
    }

    const parsed = Number((node.textContent || "").trim());
    return Number.isFinite(parsed) ? parsed : null;
  }

  function buildEntry(card) {
    const visibleFloat = getVisibleFloat(card);
    const floatBar = findFloatBar(card);
    if (!Number.isFinite(visibleFloat) || !floatBar) {
      return null;
    }

    const minPercent = parsePercent(floatBar.style.left) ?? 0;
    const widthPercent = parsePercent(floatBar.style.width);
    if (!Number.isFinite(widthPercent) || widthPercent <= 0) {
      return null;
    }

    const minFloat = minPercent / 100;
    const maxFloat = (minPercent + widthPercent) / 100;
    const normalized = clamp((visibleFloat - minFloat) / (maxFloat - minFloat));
    if (normalized === null) {
      return null;
    }

    return {
      floatValue: visibleFloat,
      minFloat,
      maxFloat,
      normalized,
      normalizedText: normalized.toFixed(6)
    };
  }

  function shouldHighlight(entry) {
    if (!entry || !Number.isFinite(entry.normalized)) {
      return false;
    }

    if (
      Number.isFinite(highlightSettings.highlightBelow) &&
      entry.normalized < highlightSettings.highlightBelow
    ) {
      return true;
    }

    if (
      Number.isFinite(highlightSettings.highlightAbove) &&
      entry.normalized > highlightSettings.highlightAbove
    ) {
      return true;
    }

    return false;
  }

  function applyHighlight(card, entry) {
    const target = card.querySelector("mat-card.item-card") || card;
    target.classList.toggle(HIGHLIGHT_CLASS, shouldHighlight(entry));
  }

  function upsertActualFloat(card, entry) {
    const floatNode = findFloatNode(card);
    if (!floatNode) {
      return;
    }

    const title = `Actual float normalized from ${entry.floatValue} with cap ${entry.minFloat}-${entry.maxFloat}`;
    const existing = processedCards.get(card);

    if (existing) {
      existing.textContent = entry.normalizedText;
      existing.title = title;
      applyHighlight(card, entry);
      return;
    }

    const actualNode = document.createElement("div");
    actualNode.className = floatNode.className ? `${floatNode.className} ${VALUE_CLASS}` : VALUE_CLASS;
    actualNode.textContent = entry.normalizedText;
    actualNode.title = title;

    floatNode.insertAdjacentElement("afterend", actualNode);
    processedCards.set(card, actualNode);
    applyHighlight(card, entry);
  }

  function scanCards(root = document) {
    const cards = root.querySelectorAll(CARD_SELECTOR);
    for (const card of cards) {
      const entry = buildEntry(card);
      if (entry) {
        upsertActualFloat(card, entry);
      }
    }
  }

  function scanAroundNode(node) {
    if (!(node instanceof HTMLElement)) {
      return;
    }

    const card = node.matches(CARD_SELECTOR) ? node : node.closest(CARD_SELECTOR);
    if (card) {
      const entry = buildEntry(card);
      if (entry) {
        upsertActualFloat(card, entry);
      }
      return;
    }

    scanCards(node);
  }

  function startObserver() {
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          scanAroundNode(node);
        }
      }
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });
  }

  function applySettings(settings) {
    highlightSettings = normalizeSettings(settings);
    applyTheme();
    scanCards();
  }

  function loadHighlightSettings() {
    chrome.storage.local.get([STORAGE_KEY], (result) => {
      applySettings(result[STORAGE_KEY]);
    });

    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== "local" || !changes[STORAGE_KEY]) {
        return;
      }

      applySettings(changes[STORAGE_KEY].newValue || {});
    });
  }

  loadHighlightSettings();

  const bootstrap = () => {
    applyTheme();
    scanCards();
    startObserver();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap, { once: true });
  } else {
    bootstrap();
  }
})();