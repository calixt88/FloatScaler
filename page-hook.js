(function () {
  const EVENT_NAME = "csfloat-actual-float-data";
  const DEBUG = true;
  const seenKeys = new Map();

  function log(...args) {
    if (DEBUG) {
      console.log("[CSFloat Actual Float:Hook]", ...args);
    }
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

  function toNumber(value) {
    if (typeof value === "number") {
      return Number.isFinite(value) ? value : null;
    }

    if (typeof value !== "string") {
      return null;
    }

    const trimmed = value.trim();
    if (!trimmed) {
      return null;
    }

    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }

  function normalizeFloat(itemFloat, minFloat, maxFloat) {
    if (![itemFloat, minFloat, maxFloat].every(Number.isFinite)) {
      return null;
    }

    const range = maxFloat - minFloat;
    if (range <= 0) {
      return null;
    }

    return clamp((itemFloat - minFloat) / range);
  }

  function getCandidateIds(source) {
    const ids = [];
    const directKeys = ["id", "asset_id", "listing_id", "item_id", "inspect_id"];

    for (const key of directKeys) {
      const value = source?.[key];
      if (typeof value === "string" || typeof value === "number") {
        ids.push(String(value));
      }
    }

    const nestedCandidates = [source?.item, source?.listing, source?.asset, source?.auction];
    for (const candidate of nestedCandidates) {
      if (!candidate || typeof candidate !== "object") {
        continue;
      }

      for (const key of directKeys) {
        const value = candidate[key];
        if (typeof value === "string" || typeof value === "number") {
          ids.push(String(value));
        }
      }
    }

    return [...new Set(ids)];
  }

  function buildEntry(source) {
    if (!source || typeof source !== "object") {
      return null;
    }

    const itemFloat =
      toNumber(source.float_value) ??
      toNumber(source.float) ??
      toNumber(source.item?.float_value) ??
      toNumber(source.item?.float);
    const minFloat =
      toNumber(source.min_float) ??
      toNumber(source.min_float_value) ??
      toNumber(source.item?.min_float) ??
      toNumber(source.reference?.min_float);
    const maxFloat =
      toNumber(source.max_float) ??
      toNumber(source.max_float_value) ??
      toNumber(source.item?.max_float) ??
      toNumber(source.reference?.max_float);
    const normalized = normalizeFloat(itemFloat, minFloat, maxFloat);

    if (normalized === null) {
      return null;
    }

    const entry = {
      ids: getCandidateIds(source),
      marketHashName:
        source.market_hash_name ??
        source.item?.market_hash_name ??
        source.name ??
        source.item?.name ??
        null,
      floatValue: itemFloat,
      minFloat,
      maxFloat,
      normalized,
      normalizedText: normalized.toFixed(6)
    };

    log("Built API entry", {
      ids: entry.ids,
      floatValue: entry.floatValue,
      minFloat: entry.minFloat,
      maxFloat: entry.maxFloat,
      normalized: entry.normalizedText
    });

    return entry;
  }

  function emitEntry(entry) {
    const keys = [];

    for (const id of entry.ids) {
      keys.push(`id:${id}`);
    }

    keys.push(`float:${entry.floatValue.toFixed(8)}|${entry.minFloat.toFixed(8)}|${entry.maxFloat.toFixed(8)}`);

    let shouldEmit = false;
    for (const key of keys) {
      const previous = seenKeys.get(key);
      if (previous !== entry.normalizedText) {
        seenKeys.set(key, entry.normalizedText);
        shouldEmit = true;
      }
    }

    if (!shouldEmit) {
      return;
    }

    window.dispatchEvent(new CustomEvent(EVENT_NAME, {
      detail: entry
    }));
  }

  function walk(value, visit, seen = new WeakSet()) {
    if (!value || typeof value !== "object") {
      return;
    }

    if (seen.has(value)) {
      return;
    }

    seen.add(value);
    visit(value);

    if (Array.isArray(value)) {
      for (const item of value) {
        walk(item, visit, seen);
      }
      return;
    }

    for (const nestedValue of Object.values(value)) {
      walk(nestedValue, visit, seen);
    }
  }

  function processPayload(payload) {
    walk(payload, (candidate) => {
      const entry = buildEntry(candidate);
      if (entry) {
        emitEntry(entry);
      }
    });
  }

  function parseJsonSafely(text) {
    if (typeof text !== "string" || !text.trim()) {
      return null;
    }

    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  }

  const originalFetch = window.fetch;
  window.fetch = async function (...args) {
    const response = await originalFetch.apply(this, args);

    try {
      const clone = response.clone();
      const contentType = clone.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        clone.json().then(processPayload).catch(() => {});
      } else {
        clone.text().then(parseJsonSafely).then((json) => {
          if (json) {
            processPayload(json);
          }
        }).catch(() => {});
      }
    } catch {
      // Ignore response parsing issues so the page continues working normally.
    }

    return response;
  };

  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this.__csfloatUrl = url;
    return originalOpen.call(this, method, url, ...rest);
  };

  XMLHttpRequest.prototype.send = function (...args) {
    this.addEventListener("load", function () {
      try {
        const contentType = this.getResponseHeader("content-type") || "";
        if (contentType.includes("application/json")) {
          processPayload(JSON.parse(this.responseText));
          return;
        }

        const parsed = parseJsonSafely(this.responseText);
        if (parsed) {
          processPayload(parsed);
        }
      } catch {
        // Ignore XHR parse failures for non-JSON responses.
      }
    });

    return originalSend.apply(this, args);
  };

  log("Page hook ready");
})();