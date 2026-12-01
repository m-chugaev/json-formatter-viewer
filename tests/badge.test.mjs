import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const workerSource = readFileSync(new URL('../src/service-worker.js', import.meta.url), 'utf8');

test('a disabled tab gets an OFF badge and can reload', () => {
  const badges = [];
  const titles = [];
  const reloads = [];
  const colors = [];
  let listener;
  const chrome = {
    runtime: {
      OnInstalledReason: { INSTALL: 'install' },
      onInstalled: { addListener() {} },
      onMessage: {
        addListener(fn) {
          listener = fn;
        },
      },
      setUninstallURL() {
        return Promise.resolve();
      },
    },
    i18n: {
      getMessage(key) {
        return key === 'badgeOffTitle' ? 'Formatting is off for this site' : 'JSON Formatter & Viewer';
      },
    },
    action: {
      setBadgeText(value) {
        badges.push(value);
      },
      setBadgeBackgroundColor(value) {
        colors.push(value);
      },
      setTitle(value) {
        titles.push(value);
      },
    },
    tabs: {
      create() {
        return Promise.resolve({ id: 1 });
      },
      reload(tabId) {
        reloads.push(tabId);
      },
    },
  };
  vm.runInNewContext(workerSource, { chrome, console });
  listener({ type: 'jfv-badge', disabled: true, reload: true }, { tab: { id: 7 } });
  assert.equal(badges.length, 1);
  assert.equal(badges[0].tabId, 7);
  assert.equal(badges[0].text, 'OFF');
  assert.equal(colors[0].tabId, 7);
  assert.equal(titles[0].title, 'Formatting is off for this site');
  assert.equal(reloads.length, 1);
  assert.equal(reloads[0], 7);
  listener({ type: 'jfv-badge', disabled: false }, { tab: { id: 7 } });
  assert.equal(badges[1].text, '');
  assert.equal(titles[1].title, 'JSON Formatter & Viewer');
  assert.equal(reloads.length, 1);
});
