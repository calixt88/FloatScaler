# CSFloat Actual Float

Chrome extension that reads CSFloat item data from the page's own network responses, normalizes each item's float to a `0.0-1.0` trade-up value, and displays it on the listing card.

## Formula

```text
actualFloat = (itemFloat - minFloat) / (maxFloat - minFloat)
```

Example:

```text
itemFloat = 0.035
minFloat = 0.00
maxFloat = 0.12
actualFloat = 0.2916666667
```

## Files

- `manifest.json`: MV3 extension manifest
- `page-hook.js`: intercepts page `fetch` and `XMLHttpRequest` JSON responses to discover float caps
- `content.js`: matches DOM cards with captured item data and injects the normalized value
- `styles.css`: small label styling

## Load In Chrome

1. Open `chrome://extensions`
2. Turn on Developer mode
3. Click Load unpacked
4. Select `C:\Users\CJ\Source\Repos\ActualFloatExtension`

## Notes

- This extension does not hardcode skin caps; it relies on `min_float` and `max_float` values returned by CSFloat.
- If CSFloat changes their DOM structure, the matching heuristics in `content.js` may need a small selector update.
- If an item's float is already outside its stated cap, the displayed value is clamped to `0` or `1`.