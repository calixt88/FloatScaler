# CSFloat Actual Float

CSFloat Actual Float is a Manifest V3 Chrome extension that calculates a normalized trade-up float for each visible CSFloat listing and lets you highlight listings outside your target range.

## What it does

- Reads the visible float and item float-bar range from each `item-card` on CSFloat.
- Calculates the normalized trade-up float with `(float - min) / (max - min)`.
- Inserts the normalized value directly below the listing float.
- Highlights cards in yellow when the normalized value is below or above your saved thresholds.

## Privacy

- No accounts, analytics, or tracking.
- No data is sent to external servers.
- Settings are stored locally with Chrome `storage` only.
- The extension runs only on `https://csfloat.com/*` and `https://www.csfloat.com/*`.

## Local testing

1. Open `chrome://extensions`.
2. Turn on Developer mode.
3. Click Load unpacked.
4. Select `C:\Users\CJ\Source\Repos\ActualFloatExtension`.
5. Open `https://csfloat.com/search` and refresh.

## Popup usage

- `Highlight below`: outlines listings whose normalized actual float is lower than this value.
- `Highlight above`: outlines listings whose normalized actual float is higher than this value.
- Leave either field blank to disable that side of the filter.

## Files

- `manifest.json`: extension metadata and permissions.
- `content.js`: computes normalized floats from CSFloat cards and applies highlighting.
- `popup.html`, `popup.css`, `popup.js`: popup UI and saved filter settings.
- `styles.css`: injected listing styles.
- `icons/`: extension icons for Chrome and the Web Store listing.

## Publish notes

Before submitting to the Chrome Web Store, prepare:

- A privacy policy URL using the contents of `PRIVACY.md`.
- Store screenshots of the popup and highlighted cards.
- A 128x128 icon, which is included in `icons/icon128.png`.
- Your store description and single-purpose explanation using `STORE_LISTING.md`.