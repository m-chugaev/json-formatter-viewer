import http from 'node:http';
import { mkdtemp, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const extension = path.join(root, 'dist', 'formatter');
const out = path.join(root, 'tmp-store-captures');

const sample = {
  station: 'Pier 39',
  city: 'San Francisco',
  active: true,
  windKnots: 14,
  gustKnots: null,
  note: 'Pier wind',
  nest: { level: { place: 'Pier deep' } },
};

const broken = '{\n  "station": "Pier 39",\n  "active": true,\n  "windKnots": 14,\n}\n';

function startServer() {
  const pretty = `${JSON.stringify(sample, null, 2)}\n`;
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname === '/sample.json') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(pretty);
      return;
    }
    res.writeHead(404);
    res.end();
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolve({ server, port: address.port });
    });
  });
}

async function shot(page, selector, file) {
  const handle = await page.waitForSelector(selector);
  await handle.screenshot({ path: path.join(out, file) });
}

async function main() {
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  const { server, port } = await startServer();
  const profile = await mkdtemp(path.join(tmpdir(), 'jfv-store-'));
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    pipe: true,
    enableExtensions: [extension],
    protocolTimeout: 30000,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', `--user-data-dir=${profile}`],
  });
  try {
    const worker = await browser.waitForTarget(
      (target) => target.type() === 'service_worker' && target.url().startsWith('chrome-extension://'),
    );
    const extensionId = new URL(worker.url()).host;
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 2 });
    await page.goto(`chrome-extension://${extensionId}/popup/popup.html?view=page`, {
      waitUntil: 'domcontentloaded',
    });
    await page.evaluate(async () => {
      await chrome.storage.local.set({ theme: 'light' });
    });
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');
    await page.evaluate(() => {
      document.documentElement.style.zoom = '1.35';
    });

    await page.waitForSelector('#json-input');
    await page.$eval('#json-input', (el, value) => {
      el.value = value;
    }, JSON.stringify(sample));
    await page.click('#beautify');
    await page.waitForSelector('#output .jfv-string');
    await shot(page, '#json-input', 'minified.png');
    await shot(page, '#output', 'beautify.png');

    await page.click('#tree');
    await page.waitForSelector('#output details');
    await shot(page, '.jfv-pane:last-child .jfv-field', 'tree.png');

    await page.click('#find-open');
    await page.type('#find-input', 'Pier');
    await page.waitForFunction(() => document.querySelectorAll('#output mark.jfv-hit').length >= 3);
    await shot(page, '.jfv-pane:last-child .jfv-field', 'find.png');
    await page.keyboard.press('Escape');

    await page.$eval('#json-input', (el, value) => {
      el.value = value;
    }, broken);
    await page.click('#validate');
    await page.waitForSelector('#jfv-error-title');
    await shot(page, '.jfv-pane:last-child .jfv-field', 'error.png');

    const raw = await browser.newPage();
    await raw.setViewport({ width: 1100, height: 820, deviceScaleFactor: 2 });
    await raw.goto(`http://127.0.0.1:${port}/sample.json`, { waitUntil: 'domcontentloaded' });
    await raw.waitForSelector('#jfv-app details');
    await raw.waitForFunction(() => document.documentElement.dataset.theme === 'light');
    await shot(raw, '#jfv-view', 'raw-light.png');
    await raw.click('#jfv-theme');
    await raw.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    await shot(raw, '#jfv-view', 'raw-dark.png');

    const plain = await puppeteer.launch({
      executablePath: '/usr/bin/google-chrome',
      headless: 'new',
      pipe: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    });
    try {
      const bare = await plain.newPage();
      await bare.setViewport({ width: 720, height: 640, deviceScaleFactor: 2 });
      await bare.goto(`http://127.0.0.1:${port}/sample.json`, { waitUntil: 'domcontentloaded' });
      await bare.waitForSelector('body');
      await shot(bare, 'body', 'raw-plain.png');
    } finally {
      await plain.close();
    }
    console.log(out);
  } finally {
    await browser.close();
    server.close();
    await rm(profile, { recursive: true, force: true });
  }
}

await main();
