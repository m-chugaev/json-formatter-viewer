# Chrome Web Store Listing — JSON Formatter & Viewer

> Last Updated: 2026-11-17

## Store Listing

**Extension Name**

JSON Formatter & Viewer

**Short Description**

JSON Formatter to beautify, validate, and minify JSON, with a tree viewer for raw JSON pages.

**Detailed Description**

See `store/formatter/descriptions/en.txt`. Other languages are the matching files in that folder. Localized names and short descriptions are the `name` and `description` messages in `src/_locales`.

**Category**

Developer Tools

**Single Purpose**

Format, validate, minify, and display JSON, including raw JSON pages opened in a tab.

**Primary Language**

English

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
| --- | --- | --- | --- |
| Store Icon | 128×128 PNG | Ready | store/formatter/icons/icon-128.png |
| Screenshot 1 | 1280×800 | Ready | store/formatter/graphics/screenshot-1.png |
| Screenshot 2 | 1280×800 | Ready | store/formatter/graphics/screenshot-2.png |
| Screenshot 3 | 1280×800 | Ready | store/formatter/graphics/screenshot-3.png |
| Screenshot 4 | 1280×800 | Ready | store/formatter/graphics/screenshot-4.png |
| Screenshot 5 | 1280×800 | Ready | store/formatter/graphics/screenshot-5.png |
| Small Promo Tile | 440×280 | Ready | store/formatter/graphics/promo-440x280-a.png |
| Marquee Promo Tile | 1400×560 | Ready | store/formatter/graphics/marquee-1400x560.png |

Screenshot 1 shows a raw JSON page turning into the tree. Screenshot 2 is minified JSON next to a colored result. Screenshot 3 is find with matches highlighted. Screenshot 4 is a validation error. Screenshot 5 is the tree with expand and collapse. The small promo tile is the light coral variant; an indigo alternate sits beside it.

## Permissions Justification

| Permission | Type | Justification |
| --- | --- | --- |
| storage | permissions | Stores the light or dark theme word, and hostnames the user turns off, in chrome.storage.local. Values are not synced and are not sent anywhere. Pasted JSON is not stored. |
| http://*/\* and https://*/\* | content script match | Detects a tab whose document is raw JSON and replaces that document with a tree. On an ordinary page the script returns immediately and does not read, change, store, or transmit the page. |

The manifest does not declare a separate `host_permissions` array. There is no `tabs` permission.

## Privacy & Data Use

**Does the extension collect user data?** No

The extension processes pasted text and raw JSON documents in memory to format and display them. That content is not saved and not transmitted. chrome.storage.local on the device may hold the optional theme word and the hostnames the user turns off.

### Data Use Certification

- Data is NOT sold to third parties
- Data is NOT used for purposes unrelated to the extension's core functionality
- Data is NOT used for creditworthiness or lending purposes

## Privacy Policy

Host `store/formatter/privacy.html` at a public HTTPS URL and paste that URL into the dashboard. The page states that no personal data is collected. Contact is the email shown on the store listing. Do not invent an address.

## Distribution

**Visibility**: Public
**Regions**: All regions
**Pricing**: Free

## Version History

| Version | Date | Changes | Status |
| --- | --- | --- | --- |
| 1.0.9 | 2026-12-01 | Compact footer switch shows the current hostname. The disabled-sites list is gone. Disabled hosts stay in local storage, and the toolbar badge still reads OFF. No new permissions. | Draft |
| 1.0.8 | 2026-12-01 | Popup switch turns formatting off for the current hostname. Disabled hosts are stored locally. The toolbar badge reads OFF on a disabled site. No new permissions. | Draft |
| 1.0.7 | 2026-11-17 | First install opens the welcome page. Removing the extension opens the uninstall page. | Draft |
| 1.0.4 | 2026-11-17 | Find in the result: highlights, next and previous, including matches inside a collapsed tree. | Draft |
| 1.0.3 | 2026-11-17 | Brace icon recentered on its ink bounds at 16, 32, 48, and 128. | Draft |
| 1.0.2 | 2026-11-17 | Full-tab controls sit in the header. Opening the full tab keeps the current JSON and mode. Transparent brace icon. Result pane resizes. Tree mode can expand and collapse. | Draft |
| 1.0.1 | 2026-11-17 | Popup and full-tab tool: mode switch for beautify, minify, validate, and tree; file drop; copy and clear icons; colored JSON result. Square store icon with padding. Screenshots refreshed. | Draft |
| 1.0.0 | 2026-11-16 | First listing. Tree view for raw JSON pages, paste tool to beautify, minify, and validate. | Draft |
