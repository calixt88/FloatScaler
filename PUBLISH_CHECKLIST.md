# Chrome Web Store Checklist

Use this before submitting the extension.

## Code and package

- Confirm `manifest.json` has the final `name`, `version`, `icons`, and a description under 132 characters.
- Zip the extension with `manifest.json` at the root of the archive.
- Keep all executable code bundled locally inside the extension package.
- Keep permissions minimal. This build only requests `storage` plus CSFloat match patterns for the content script.

## Store listing

- Upload screenshots showing the popup and highlighted CSFloat listings.
- Upload the included `icons/icon128.png` as the main store icon if needed.
- Use the draft copy in `STORE_LISTING.md` for the short description, detailed description, and single-purpose explanation.
- Add clear test instructions for reviewers, including that the extension works on `https://csfloat.com/search`.

## Privacy

- Publish a hosted privacy policy based on `PRIVACY.md`.
- Add the privacy policy URL in the Chrome Web Store dashboard.
- In the privacy fields, disclose that the extension reads CSFloat page content to calculate floats and stores user thresholds locally.

## Final QA

- Reload the unpacked extension and verify the popup saves settings correctly.
- Verify cards load blue normalized float values.
- Verify yellow highlighting only appears for listings outside your chosen thresholds.
- Verify infinite-scroll results get processed after they load.