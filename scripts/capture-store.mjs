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

const flat = {
  station: 'Pier 39',
  city: 'San Francisco',
  active: true,
  windKnots: 14,
  gustKnots: null,
  note: 'Pier wind',
};

const broken = '{\n  "station": "Pier 39",\n  "active": true,\n  "windKnots": 14,\n}\n';

function startServer() {
  const pretty = `${JSON.stringify(sample, null, 2)}\n`;
  const minified = JSON.stringify(sample);
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname === '/sample.json') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(pretty);
      return;
    }
    if (url.pathname === '/raw.txt') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(minified);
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

function wrapTokens(text) {
  return text.replaceAll(',', ',\u200b').replaceAll(':', ':\u200b');
}

async function shot(page, selector, file) {
  const handle = await page.waitForSelector(selector);
  await handle.evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'center' }));
  let box = await handle.boundingBox();
  if (!box) throw new Error(`no box for ${selector}`);
  const view = await page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight }));
  if (box.x < 1 || box.y < 1 || box.x + box.width > view.width - 1 || box.y + box.height > view.height - 1) {
    await page.setViewport({
      width: Math.max(view.width, Math.ceil(box.width + 80)),
      height: Math.max(view.height, Math.ceil(box.height + 80)),
      deviceScaleFactor: 2,
    });
    await handle.evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'center' }));
    box = await handle.boundingBox();
  }
  await page.screenshot({
    path: path.join(out, file),
    clip: {
      x: Math.max(0, box.x),
      y: Math.max(0, box.y),
      width: box.width,
      height: Math.min(box.height, 1800),
    },
  });
}

async function openApp(page, extensionId) {
  await page.goto(`chrome-extension://${extensionId}/popup/popup.html?view=page`, {
    waitUntil: 'domcontentloaded',
  });
  await page.waitForSelector('#json-input');
}

async function fitContent(page, selector, width, fontSize) {
  await page.evaluate((selector, width, fontSize) => {
    const el = document.querySelector(selector);
    const tools = el.parentElement && el.parentElement.querySelector('.jfv-result-tools');
    if (tools) tools.style.display = 'none';
    el.style.setProperty('width', `${width}px`, 'important');
    el.style.setProperty('max-width', `${width}px`, 'important');
    el.style.setProperty('font-size', `${fontSize}px`, 'important');
    el.style.setProperty('line-height', '1.38', 'important');
    el.style.setProperty('min-block-size', '0', 'important');
    el.style.setProperty('max-block-size', 'none', 'important');
    el.style.setProperty('resize', 'none', 'important');
    el.style.setProperty('overflow', 'hidden', 'important');
    el.style.setProperty('height', 'auto', 'important');
    el.style.setProperty('block-size', 'auto', 'important');
    el.style.setProperty('padding', '18px 22px 26px', 'important');
    el.querySelectorAll('.jfv-raw, .jfv-code, .jfv-tree').forEach((node) => {
      node.style.setProperty('font-size', `${fontSize}px`, 'important');
      node.style.setProperty('line-height', '1.38', 'important');
    });
    const height = Math.ceil(el.scrollHeight);
    el.style.setProperty('height', `${height + 8}px`, 'important');
  }, selector, width, fontSize);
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
    protocolTimeout: 120000,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', `--user-data-dir=${profile}`],
  });
  try {
    const worker = await browser.waitForTarget(
      (target) => target.type() === 'service_worker' && target.url().startsWith('chrome-extension://'),
    );
    const extensionId = new URL(worker.url()).host;
    const page = await browser.newPage();
    await page.setViewport({ width: 1500, height: 1100, deviceScaleFactor: 2 });
    await openApp(page, extensionId);
    await page.evaluate(async () => {
      await chrome.storage.local.set({ theme: 'light' });
    });
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');

    await page.$eval('#json-input', (el, value) => {
      el.value = value;
    }, JSON.stringify(flat));
    await page.evaluate(() => document.getElementById('beautify').click());
    await page.waitForSelector('#output .jfv-string');
    await page.$eval('#json-input', (el, value) => {
      el.value = value;
    }, wrapTokens(JSON.stringify(flat)));
    await fitContent(page, '#json-input', 440, 32);
    await fitContent(page, '#output', 640, 34);
    console.log('shot minified');
    await shot(page, '#json-input', 'minified.png');
    console.log('shot beautify');
    await shot(page, '#output', 'beautify.png');

    await openApp(page, extensionId);
    await page.$eval('#json-input', (el, value) => {
      el.value = value;
    }, JSON.stringify(sample));
    await page.evaluate(() => document.getElementById('tree').click());
    await page.waitForSelector('#output details');
    console.log('shot tree');
    await shot(page, '.jfv-pane:last-child .jfv-field', 'tree.png');
    await page.evaluate(() => {
      document.getElementById('find-open').click();
      const input = document.getElementById('find-input');
      input.value = 'Pier';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.waitForFunction(() => document.querySelectorAll('#output mark.jfv-hit').length >= 3);
    console.log('shot find');
    await shot(page, '.jfv-pane:last-child .jfv-field', 'find.png');
    await page.evaluate(() => document.getElementById('find-close').click());

    await page.$eval('#json-input', (el, value) => {
      el.value = value;
    }, broken);
    await page.evaluate(() => document.getElementById('validate').click());
    await page.waitForSelector('#jfv-error-title');
    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      const output = document.querySelector('#output');
      output.style.outline = 'none';
      output.style.setProperty('min-block-size', '0', 'important');
      output.style.setProperty('max-block-size', 'none', 'important');
      output.style.setProperty('overflow', 'hidden', 'important');
      output.style.setProperty('height', 'auto', 'important');
      output.style.setProperty('height', `${Math.ceil(output.scrollHeight) + 16}px`, 'important');
    });
    await shot(page, '.jfv-pane:last-child .jfv-field', 'error.png');

    await page.evaluate(async () => {
      await chrome.storage.local.set({ theme: 'dark' });
    });
    await openApp(page, extensionId);
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    await page.$eval('#json-input', (el, value) => {
      el.value = value;
    }, JSON.stringify(flat));
    await page.evaluate(() => document.getElementById('beautify').click());
    await page.waitForSelector('#output .jfv-string');
    await page.evaluate(() => {
      const panes = document.querySelectorAll('.jfv-pane');
      if (panes[0]) panes[0].style.display = 'none';
    });
    await fitContent(page, '#output', 820, 40);
    console.log('shot dark');
    await shot(page, '#output', 'dark.png');

    await page.evaluate(async () => {
      await chrome.storage.local.set({ theme: 'light' });
    });
    const raw = await browser.newPage();
    await raw.setViewport({ width: 900, height: 1400, deviceScaleFactor: 2 });
    await raw.goto(`http://127.0.0.1:${port}/sample.json`, { waitUntil: 'domcontentloaded' });
    await raw.waitForSelector('.jfv-tree', { timeout: 20000 });
    await raw.waitForFunction(() => document.documentElement.dataset.theme === 'light');
    await raw.evaluate(() => {
      document.querySelectorAll('.jfv-kids').forEach((el) => {
        el.style.contentVisibility = 'visible';
      });
      const tree = document.querySelector('.jfv-tree');
      tree.style.fontSize = '28px';
      tree.style.lineHeight = '1.45';
      tree.style.padding = '16px 28px 48px 12px';
      tree.style.background = '#ffffff';
      tree.style.width = '640px';
      tree.style.boxSizing = 'border-box';
      const app = document.getElementById('jfv-app');
      app.style.minHeight = '0';
      document.documentElement.style.height = 'auto';
      document.body.style.height = 'auto';
      document.body.style.overflow = 'visible';
    });
    await shot(raw, '.jfv-tree', 'raw-light.png');

    const plain = await puppeteer.launch({
      executablePath: '/usr/bin/google-chrome',
      headless: 'new',
      pipe: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    });
    try {
      const bare = await plain.newPage();
      await bare.setViewport({ width: 720, height: 900, deviceScaleFactor: 2 });
      await bare.goto(`http://127.0.0.1:${port}/raw.txt`, { waitUntil: 'domcontentloaded' });
      const starts = await bare.evaluate((text) => {
        document.body.replaceChildren();
        const pre = document.createElement('pre');
        pre.id = 'raw';
        pre.textContent = text.replaceAll(',', ',\u200b').replaceAll(':', ':\u200b');
        pre.style.margin = '0';
        pre.style.padding = '8px 8px 20px';
        pre.style.width = '520px';
        pre.style.boxSizing = 'border-box';
        pre.style.whiteSpace = 'pre-wrap';
        pre.style.overflowWrap = 'anywhere';
        pre.style.font = '34px/1.38 ui-monospace, monospace';
        pre.style.color = '#1a1a1a';
        pre.style.background = '#ffffff';
        document.body.style.margin = '0';
        document.body.style.background = '#ffffff';
        document.body.append(pre);
        return pre.textContent.slice(0, 1);
      }, JSON.stringify(sample));
      if (starts !== '{') throw new Error(`raw page does not start with brace: ${JSON.stringify(starts)}`);
      await shot(bare, '#raw', 'raw-plain.png');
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
