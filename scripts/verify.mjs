import http from 'node:http';
import { existsSync, readdirSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir, homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

function findChrome() {
  const root = path.join(homedir(), '.cache', 'ms-playwright');
  if (existsSync(root)) {
    for (const entry of readdirSync(root)) {
      const candidate = path.join(root, entry, 'chrome-linux64', 'chrome');
      if (existsSync(candidate)) return candidate;
    }
  }
  return '/usr/bin/google-chrome';
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const extension = path.join(root, 'dist', 'formatter');
const shots = path.join(root, 'store', 'formatter', 'screenshots');

const sample = {
  station: 'Pier 39',
  city: 'San Francisco',
  active: true,
  windKnots: 14,
  gustKnots: null,
  updated: '2026-11-16T18:40:00Z',
  report: 'https://example.com/stations/pier-39',
  readings: [
    { hour: '18:00', tempC: 15.2, note: 'Clear' },
    { hour: '19:00', tempC: 14.6, note: 'Wind rising' },
  ],
};

const broken = '{\n  "station": "Pier 39",\n  "active": true,\n  "windKnots": 14,\n}\n';

function startServer() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname === '/sample.json') {
      const body = Buffer.from(`${JSON.stringify(sample, null, 2)}\n`);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(body);
      return;
    }
    if (url.pathname === '/plain.json') {
      const body = Buffer.from(`${JSON.stringify(sample)}\n`);
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(body);
      return;
    }
    if (url.pathname === '/broken.json') {
      const body = Buffer.from(broken);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(body);
      return;
    }
    const body = Buffer.from(
      '<!DOCTYPE html><html lang="en"><head><title>Harbor notes</title></head><body><h1>Harbor notes</h1><pre>{"ok":true}</pre><p>A normal page that mentions JSON.</p></body></html>',
    );
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(body);
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolve({ server, port: address.port });
    });
  });
}

async function shot(page, name) {
  await page.screenshot({
    path: path.join(shots, name),
    clip: { x: 0, y: 0, width: 1280, height: 800 },
  });
}

async function main() {
  const { server, port } = await startServer();
  const profile = await mkdtemp(path.join(tmpdir(), 'jfv-'));
  const errors = [];
  let browser;
  try {
    browser = await puppeteer.launch({
      executablePath: findChrome(),
      headless: 'new',
      protocolTimeout: 12000,
      args: [
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        `--user-data-dir=${profile}`,
        `--disable-extensions-except=${extension}`,
        `--load-extension=${extension}`,
      ],
    });
    const workerTarget = await browser.waitForTarget(
      (target) => target.type() === 'service_worker' && target.url().startsWith('chrome-extension://'),
      { timeout: 15000 },
    );
    const extensionId = new URL(workerTarget.url()).host;
    const worker = await workerTarget.worker();
    worker?.on('console', (message) => {
      if (message.type() === 'error') errors.push(`worker: ${message.text()}`);
    });

    const page = await browser.newPage();
    page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(`console: ${message.text()}`);
    });
    await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });

    const step = (label) => console.log('step', label);
    await page.goto(`http://127.0.0.1:${port}/notes`, { waitUntil: 'domcontentloaded' });
    step('html');
    const htmlUntouched = await page.evaluate(() => !document.getElementById('jfv-app') && document.querySelector('h1')?.textContent === 'Harbor notes');
    if (!htmlUntouched) throw new Error('HTML page was modified');

    await page.goto(`http://127.0.0.1:${port}/sample.json`, { waitUntil: 'domcontentloaded' });
    step('sample');
    await page.waitForSelector('#jfv-app details', { timeout: 5000 });
    const link = await page.$('a[href="https://example.com/stations/pier-39"]');
    if (!link) throw new Error('URL in the JSON tree is not clickable');
    const keyText = await page.evaluate(() => document.body.innerText);
    if (!keyText.includes('Pier 39') || !keyText.includes('windKnots')) {
      throw new Error('Tree is missing sample keys');
    }
    await shot(page, '01-raw-json-page.png');

    await page.goto(`http://127.0.0.1:${port}/plain.json`, { waitUntil: 'domcontentloaded' });
    step('plain');
    await page.waitForSelector('#jfv-app', { timeout: 5000 });

    await page.goto(`http://127.0.0.1:${port}/broken.json`, { waitUntil: 'domcontentloaded' });
    step('broken');
    await page.waitForSelector('#jfv-error-title', { timeout: 5000 });
    const errorText = await page.$eval('#jfv-error-title', (node) => node.textContent);
    if (!/line 5/i.test(errorText)) throw new Error(`Unexpected JSON error: ${errorText}`);

    const tool = await browser.newPage();
    tool.on('pageerror', (error) => errors.push(`tool: ${error.message}`));
    tool.on('console', (message) => {
      if (message.type() === 'error') errors.push(`tool console: ${message.text()}`);
    });
    await tool.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
    await tool.goto(`chrome-extension://${extensionId}/popup/popup.html?view=page`, { waitUntil: 'domcontentloaded' });
    step('tool');
    await tool.waitForSelector('#json-input');
    await tool.$eval('#json-input', (el, value) => {
      el.value = value;
    }, JSON.stringify(sample, null, 2));
    await tool.click('#tree');
    await tool.waitForSelector('#output details');
    const treeLink = await tool.$('#output a[href="https://example.com/stations/pier-39"]');
    if (!treeLink) throw new Error('Paste tool tree did not link the URL');
    await shot(tool, '02-paste-tree.png');

    await tool.click('#beautify');
    const pretty = await tool.$eval('#output', (node) => node.innerText);
    if (!pretty.includes('\n') || !pretty.includes('"station"')) throw new Error('Beautify did not pretty-print');
    const status = await tool.$eval('#status', (node) => node.textContent);
    if (!/Beautified/i.test(status)) throw new Error(`Beautify status missing: ${status}`);

    await tool.click('#minify');
    const mini = await tool.$eval('#output', (node) => node.innerText.trim());
    if (mini.includes('\n')) throw new Error('Minify left newlines');
    JSON.parse(mini);

    await tool.$eval('#json-input', (el, value) => {
      el.value = value;
    }, broken);
    step('validate');
    await tool.click('#validate');
    const invalid = await tool.$eval('#alert', (node) => node.textContent);
    if (!/line 5/i.test(invalid)) throw new Error(`Validate did not report the line: ${invalid}`);
    await shot(tool, '03-validate-error.png');

    await tool.click('#clear');
    const cleared = await tool.$eval('#json-input', (node) => node.value);
    if (cleared !== '') throw new Error('Clear did not empty the input');

    await page.goto(`http://127.0.0.1:${port}/sample.json`, { waitUntil: 'domcontentloaded' });
    step('theme');
    await page.waitForSelector('#jfv-theme', { timeout: 5000 });
    step('theme-button');
    const before = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    step(`before ${before}`);
    await page.$eval('#jfv-theme', (button) => button.click());
    step('clicked');
    await page.waitForFunction(
      (previous) => getComputedStyle(document.body).backgroundColor !== previous,
      {},
      before,
    );
    const dark = await page.evaluate(() => {
      const [r] = getComputedStyle(document.body).backgroundColor.match(/\d+/g).map(Number);
      return r < 40;
    });
    if (!dark) await page.click('#jfv-theme');
    await page.waitForFunction(() => {
      const [r] = getComputedStyle(document.body).backgroundColor.match(/\d+/g).map(Number);
      return r < 40;
    });
    await shot(page, '04-dark-theme.png');

    if (errors.length) throw new Error(errors.join('\n'));
    console.log('verified', extensionId);
  } finally {
    await browser?.close();
    server.close();
    await rm(profile, { recursive: true, force: true });
  }
}

await main();
