# JSON Formatter & Viewer

Format, validate, minify, and explore JSON in Chrome, and turn raw JSON pages into a collapsible tree. Everything runs locally in the browser.

[![License: MIT](https://img.shields.io/github/license/m-chugaev/json-formatter-viewer)](LICENSE)
![Version](https://img.shields.io/badge/version-1.0.10-blue)
![Chrome](https://img.shields.io/badge/Chrome-123%2B-4285F4?logo=googlechrome&logoColor=white)
![Manifest V3](https://img.shields.io/badge/Manifest-V3-green)
![Locales](https://img.shields.io/badge/locales-38-lightgrey)

**[Chrome Web Store](https://chromewebstore.google.com/detail/cggagmpalefelhjohlninhdgglmmldie)** · **[Website](https://json.web-dev.su)**

![Raw JSON turned into a tree](store/formatter/screenshots/screenshot-1.png)

## Features

- **Beautify**: pretty-print one JSON value with two-space indentation, keeping the original key order.
- **Minify**: remove insignificant whitespace and return a single line.
- **Validate**: parse without rewriting. Errors report the line and column, with a short excerpt that marks the failing line.
- **Tree view**: collapsible objects and arrays with child counts. Long containers render in groups of 80 with a *Show more* control. `http` and `https` values become clickable links.
- **Find**: search keys and values in the result (`Ctrl`/`Cmd`+`F`), with next/previous, match count, and optional match case. In tree view, matches inside collapsed branches are revealed.
- **Raw JSON pages**: when a tab's document is JSON (a JSON content type, or plain text that is one JSON value), it is replaced with a viewer that has tree/raw switching, expand/collapse, copy, and a theme toggle. Ordinary web pages are left untouched. Documents over 1,500,000 characters stay as raw text until you click **Render tree**.
- **Files**: paste JSON, drop a file on the input, or use **Open file** (text files up to 8 MB).
- **Full tab**: open the tool in a full browser tab; the current input and mode carry over.
- **Per-site toggle**: a power icon in the bottom-right corner of the popup footer turns formatting on or off for the current site. It is accent-colored when on and grey when off; hover or focus shows a tooltip. While formatting is off for a site, the toolbar icon shows an `OFF` badge. The icon is hidden when the current tab has no site hostname.
- **Themes**: light and dark follow the system until you pin one.
- **Localized**: 38 locales.

## Install

### From the Chrome Web Store

Install [JSON Formatter & Viewer](https://chromewebstore.google.com/detail/cggagmpalefelhjohlninhdgglmmldie) and pin it to the toolbar.

### From source

Requirements: Node.js with `node --test` support (Node.js 18 or newer) and Python 3 (used to write the zip).

```bash
git clone https://github.com/m-chugaev/json-formatter-viewer.git
cd json-formatter-viewer
npm install
npm test
npm run build
```

`npm run build` writes the locales to `src/_locales`, the unpacked extension to `dist/formatter`, and the store package to `store/formatter/json-formatter-viewer.zip`.

To load it unpacked: open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select `dist/formatter`.

## Usage

1. Click the toolbar icon, then paste JSON or load a file.
2. Choose **Beautify**, **Minify**, **Validate**, or **Tree**. The last mode you picked is remembered for the next time.
3. Use **Copy** to copy the result, or **Clear** to empty the input.

To stop formatting on a particular site, open the popup on that site and click the power icon in the footer. Click it again to turn formatting back on.

## Permissions and privacy

| Permission | Why |
| --- | --- |
| `storage` | Saves the pinned theme, the last selected mode, and the hostnames where you turned formatting off, in `chrome.storage.local`. |
| Content script on `http://*/*` and `https://*/*` | Detects tabs whose document is raw JSON and draws the tree. On any other page the script returns without changing the page. |

- JSON you paste, drop, or open is processed in memory. It is not saved, logged, or sent anywhere.
- No analytics, advertising, cookies, or remote code. `chrome.storage.sync` is not used.
- The full policy is in [`store/formatter/privacy.md`](store/formatter/privacy.md).

## Development

| Command | What it does |
| --- | --- |
| `npm test` | Runs the unit tests in `tests/`. |
| `npm run build` | Builds `dist/formatter` and the store zip. |
| `npm run verify` | Serves a local JSON document, opens Chrome for Testing with the extension, and checks the raw-page tree and the paste tool. Needs a browser from the Playwright cache (`npx playwright install chromium`) or a Chrome that accepts `--load-extension`. |
| `npm run check` | Checks store listing text lengths and image sizes. |
| `npm run assets` | Regenerates icons and store graphics (requires Python with Pillow). |

```
src/            Extension source: manifest, popup, content script, service worker, shared modules, locales
scripts/        Build, locale, asset, and verification scripts
store/formatter Store listing texts, graphics, privacy policy, and the packaged zip
tests/          Unit tests
```

Store listing assets and upload notes are in [`store/formatter`](store/formatter) and [`store/formatter/UPLOAD.md`](store/formatter/UPLOAD.md).

## Contributing

Issues and pull requests are welcome. Before submitting a change, run `npm test` and `npm run build`, and `npm run verify` if you changed rendering or the raw-page viewer.

## License

[MIT](LICENSE) © 2026 Mikhail Chugaev
