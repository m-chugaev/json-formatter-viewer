# JSON Formatter & Viewer

Расширение Chrome (Manifest V3). Оно показывает сырой JSON-документ деревом и форматирует JSON, который вы вставляете: украсить, сжать, проверить. Сеть, аналитика и удалённый код не используются. Единственное разрешение — `storage`, и только для выбранной темы.

Сайт: https://json.web-dev.su  
Chrome Web Store: https://chromewebstore.google.com/detail/cggagmpalefelhjohlninhdgglmmldie

## Сборка

```bash
npm install
npm test
npm run build
```

`npm run build` пишет локали в `src/_locales`, копию расширения в `dist/formatter` и архив `store/formatter/json-formatter-viewer.zip`.

Загрузка без упаковки: chrome://extensions → режим разработчика → «Загрузить распакованное» → `dist/formatter`.

## Проверка

```bash
npm run verify
```

Скрипт поднимает локальный JSON, открывает Chrome for Testing с расширением и проверяет дерево на сырой странице и поле вставки. Нужен браузер из кэша Playwright (`npx playwright install chromium`) либо Chrome, который принимает `--load-extension`.

`npm run check` проверяет длины названий, кратких и полных описаний и размеры картинок.

## Магазин

Тексты, значки, скриншоты, промо-тайл и политика конфиденциальности лежат в `store/formatter`. Какой файл в какое поле дашборда класть, написано в `store/formatter/UPLOAD.md`.
