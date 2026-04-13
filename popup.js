const STORAGE_KEY = "highlightThresholds";
const DEFAULT_HIGHLIGHT_COLOR = "#ffd54a";

const belowInput = document.getElementById("belowFloat");
const aboveInput = document.getElementById("aboveFloat");
const colorInput = document.getElementById("highlightColor");
const colorPreview = document.getElementById("colorPreview");
const saveButton = document.getElementById("saveButton");
const clearButton = document.getElementById("clearButton");
const summary = document.getElementById("summary");
const status = document.getElementById("status");

function setStatus(message) {
  status.textContent = message;
}

function parseThresholdInput(input) {
  const raw = input.value.trim();
  if (!raw) {
    return null;
  }

  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) {
    return undefined;
  }

  return parsed;
}

function normalizeColor(value) {
  if (typeof value !== "string") {
    return DEFAULT_HIGHLIGHT_COLOR;
  }

  const trimmed = value.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed.toLowerCase() : DEFAULT_HIGHLIGHT_COLOR;
}

function formatThreshold(value) {
  return Number(value).toFixed(6);
}

function renderColorPreview(value) {
  const normalizedColor = normalizeColor(value);
  colorInput.value = normalizedColor;
  colorPreview.textContent = normalizedColor.toUpperCase();
  colorPreview.style.borderColor = normalizedColor;
  colorPreview.style.boxShadow = `inset 0 0 0 1px ${normalizedColor}33`;
}

function updateSummary(settings) {
  const parts = [];

  if (settings.highlightBelow !== null) {
    parts.push(`below ${formatThreshold(settings.highlightBelow)}`);
  }

  if (settings.highlightAbove !== null) {
    parts.push(`above ${formatThreshold(settings.highlightAbove)}`);
  }

  const colorText = normalizeColor(settings.highlightColor || DEFAULT_HIGHLIGHT_COLOR).toUpperCase();

  summary.textContent = parts.length > 0
    ? `Highlight actual floats ${parts.join(" and ")} using ${colorText}.`
    : `No active highlight filters. Outline color: ${colorText}.`;
}

function readSettingsFromInputs() {
  return {
    highlightBelow: parseThresholdInput(belowInput),
    highlightAbove: parseThresholdInput(aboveInput),
    highlightColor: normalizeColor(colorInput.value)
  };
}

function loadSettings() {
  chrome.storage.local.get([STORAGE_KEY], (result) => {
    const settings = result[STORAGE_KEY] || {};
    belowInput.value = settings.highlightBelow ?? "";
    aboveInput.value = settings.highlightAbove ?? "";
    renderColorPreview(settings.highlightColor || DEFAULT_HIGHLIGHT_COLOR);
    updateSummary({
      highlightBelow: settings.highlightBelow ?? null,
      highlightAbove: settings.highlightAbove ?? null,
      highlightColor: settings.highlightColor || DEFAULT_HIGHLIGHT_COLOR
    });
  });
}

colorInput.addEventListener("input", () => {
  renderColorPreview(colorInput.value);
});

saveButton.addEventListener("click", () => {
  const settings = readSettingsFromInputs();

  if (settings.highlightBelow === undefined || settings.highlightAbove === undefined) {
    setStatus("Use numbers from 0 to 1.");
    return;
  }

  chrome.storage.local.set({ [STORAGE_KEY]: settings }, () => {
    updateSummary(settings);
    setStatus("Filters saved.");
  });
});

clearButton.addEventListener("click", () => {
  belowInput.value = "";
  aboveInput.value = "";

  const settings = {
    highlightBelow: null,
    highlightAbove: null,
    highlightColor: DEFAULT_HIGHLIGHT_COLOR
  };

  renderColorPreview(DEFAULT_HIGHLIGHT_COLOR);

  chrome.storage.local.set({ [STORAGE_KEY]: settings }, () => {
    updateSummary(settings);
    setStatus("Filters cleared.");
  });
});

loadSettings();