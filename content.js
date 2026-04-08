(() => {
  const EVENT_NAME = "csfloat-actual-float-data";
  const CARD_SELECTOR = "item-card[data-betterfloat]";
  const DEBUG = true;
  const processedCards = new WeakMap();
  const entriesById = new Map();
  const entriesByFloat = new Map();

  function log(...args) {
    if (DEBUG) {
      console.log("[CSFloat Actual Float]", ...args);
    }
  }

  function warn(...args) {
    if (DEBUG) {
      console.warn("[CSFloat Actual Float]", ...args);
    }
  }

  function injectPageHook() {
    const script = document.createElement("script");
    script.src = chrome.runtime.getURL("page-hook.js");
    script.async = false;
    (document.head || document.documentElement).appendChild(script);
    script.remove();
    log("Injected page hook");
  }

  function clamp(value) {
    if (!Number.isFinite(value)) {
      return null;
    }

    if (value < 0) {
      return 0;
    }

    if (value > 1) {
      return 1;
    }

    return value;
  }

  function toFloatKey(value) {
    return Number(value).toFixed(8);
  }

  function rememberEntry(entry) {
    for (const id of entry.ids || []) {
      entriesById.set(String(id), entry);
    }

    const floatKey = toFloatKey(entry.floatValue);
    const list = entriesByFloat.get(floatKey) || [];
    entriesByFloat.set(
      floatKey,
      [entry, ...list.filter((item) => item.normalizedText !== entry.normalizedText)].slice(0, 10)
    );

    log("Remembered API entry", {
      ids: entry.ids,
      floatValue: entry.floatValue,
      normalized: entry.normalizedText,
      minFloat: entry.minFloat,
      maxFloat: entry.maxFloat
    });
  }

  function parseCardData(card) {
    const raw = card.getAttribute("data-betterfloat");
    if (!raw) {
      return null;
    }

    try {
      return JSON.parse(raw);
    } catch (error) {
      warn("Failed to parse data-betterfloat", error, card);
      return null;
    }
  }

  function parsePercent(value) {
    if (typeof value !== "string") {
      return null;
    }

    const match = value.match(/(-?\d+(?:\.\d+)?)%/);
    if (!match) {
      return null;
    }

    const parsed = Number(match[1]);
    return Number.isFinite(parsed) ? parsed : null;
  }

  function getVisibleFloat(card, cardData) {
    const fromData = Number(cardData?.item?.float_value);
    if (Number.isFinite(fromData)) {
      return fromData;
    }

    const wearNode = findWearNode(card);
    if (!wearNode) {
      return null;
    }

    const parsed = Number((wearNode.textContent || "").trim());
    return Number.isFinite(parsed) ? parsed : null;
  }

  function findFloatBar(card) {
    return card.querySelector("item-float-bar .float-bar");
  }

  function buildEntryFromFloatBar(card, cardData) {
    const floatBar = findFloatBar(card);
    const visibleFloat = getVisibleFloat(card, cardData);
    if (!floatBar || !Number.isFinite(visibleFloat)) {
      return null;
    }

    const startPercent = parsePercent(floatBar.style.left) ?? 0;
    const widthPercent = parsePercent(floatBar.style.width);
    if (!Number.isFinite(widthPercent) || widthPercent <= 0) {
      warn("Missing float bar width for card", cardData?.id, floatBar.style.cssText);
      return null;
    }

    const minFloat = startPercent / 100;
    const maxFloat = (startPercent + widthPercent) / 100;
    const normalized = clamp((visibleFloat - minFloat) / (maxFloat - minFloat));
    if (normalized === null) {
      return null;
    }

    const id = cardData?.id ? String(cardData.id) : null;
    const entry = {
      ids: id ? [id] : [],
      floatValue: visibleFloat,
      minFloat,
      maxFloat,
      normalized,
      normalizedText: normalized.toFixed(6)
    };

    log("Built DOM entry", {
      id,
      visibleFloat,
      startPercent,
      widthPercent,
      normalized: entry.normalizedText
    });

    return entry;
  }

  function findEntryForCard(card) {
    const cardData = parseCardData(card);
    if (!cardData) {
      warn("Card missing parsable data-betterfloat", card);
      return null;
    }

    const cardId = cardData.id ? String(cardData.id) : null;
    if (cardId && entriesById.has(cardId)) {
      log("Matched card by API id", cardId);
      return entriesById.get(cardId);
    }

    const visibleFloat = getVisibleFloat(card, cardData);
    if (Number.isFinite(visibleFloat)) {
      const byFloat = entriesByFloat.get(toFloatKey(visibleFloat));
      if (byFloat?.[0]) {
        log("Matched card by API float", visibleFloat);
        return byFloat[0];
      }
    }

    return buildEntryFromFloatBar(card, cardData);
  }

  function findWearNode(card) {
    return card.querySelector("item-float-bar .text-info .wear") || card.querySelector(".wear");
  }

  function upsertActualFloat(card, entry) {
    const wearNode = findWearNode(card);
    if (!wearNode) {
      warn("Wear node not found", card);
      return;
    }

    const nextText = `${entry.normalizedText}`;
    const title = `Actual float normalized from ${entry.floatValue} with cap ${entry.minFloat}-${entry.maxFloat}`;
    const existing = processedCards.get(card);

    if (existing) {
      if (existing.textContent !== nextText) {
        existing.textContent = nextText;
        existing.title = title;
        log("Updated actual float", nextText);
      }
      return;
    }

    const actualNode = document.createElement("div");
    actualNode.className = wearNode.className ? `${wearNode.className} csfloat-actual-float` : "csfloat-actual-float";
    actualNode.textContent = nextText;
    actualNode.title = title;

    wearNode.insertAdjacentElement("afterend", actualNode);
    processedCards.set(card, actualNode);
    log("Inserted actual float", nextText);
  }

  function scanCards(root = document) {
    const cards = root.querySelectorAll(CARD_SELECTOR);
    log("Scanning cards", cards.length);
    for (const card of cards) {
      const entry = findEntryForCard(card);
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
      const entry = findEntryForCard(card);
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

    log("Started DOM observer");
  }

  window.addEventListener(EVENT_NAME, (event) => {
    const entry = event.detail;
    if (!entry || !Number.isFinite(entry.floatValue)) {
      return;
    }

    rememberEntry(entry);
    scanCards();
  });

  injectPageHook();

  const bootstrap = () => {
    log("Bootstrapping content script", window.location.href);
    scanCards();
    startObserver();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap, { once: true });
  } else {
    bootstrap();
  }
})();