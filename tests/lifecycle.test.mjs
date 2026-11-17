import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const workerSource = readFileSync(new URL('../src/service-worker.js', import.meta.url), 'utf8');
const WELCOME_URL = 'https://json.web-dev.su/welcome/';
const UNINSTALL_URL = 'https://json.web-dev.su/uninstall/';

function urls(created) {
  return created.map((tab) => tab.url);
}

function loadWorker(runtime = {}) {
  const created = [];
  const uninstall = [];
  const listeners = [];
  const chrome = {
    runtime: {
      OnInstalledReason: {
        INSTALL: 'install',
        UPDATE: 'update',
        CHROME_UPDATE: 'chrome_update',
        SHARED_MODULE_UPDATE: 'shared_module_update',
      },
      ...runtime,
      onInstalled: {
        addListener(listener) {
          listeners.push(listener);
        },
      },
      setUninstallURL(url) {
        uninstall.push(url);
        return Promise.resolve();
      },
    },
    tabs: {
      create(options) {
        created.push(options);
        return Promise.resolve({ id: created.length });
      },
    },
  };
  vm.runInNewContext(workerSource, { chrome, console });
  return { created, uninstall, listeners };
}

async function install(listeners, reason) {
  await listeners[0]({ reason });
}

test('startup registers the uninstall page', () => {
  const { uninstall, listeners } = loadWorker();
  assert.deepEqual(uninstall, [UNINSTALL_URL]);
  assert.equal(listeners.length, 1);
});

test('first install opens the welcome page', async () => {
  const installed = loadWorker();
  await install(installed.listeners, 'install');
  assert.deepEqual(urls(installed.created), [WELCOME_URL]);

  const byEnum = loadWorker({
    OnInstalledReason: { INSTALL: 'install-reason' },
  });
  await install(byEnum.listeners, 'install-reason');
  await install(byEnum.listeners, 'install');
  assert.deepEqual(urls(byEnum.created), [WELCOME_URL, WELCOME_URL]);

  const byString = loadWorker({ OnInstalledReason: undefined });
  await install(byString.listeners, 'install');
  assert.deepEqual(urls(byString.created), [WELCOME_URL]);
});

test('update reasons do not open a tab', async () => {
  for (const reason of ['update', 'chrome_update', 'shared_module_update']) {
    const { created, listeners } = loadWorker();
    await install(listeners, reason);
    assert.deepEqual(urls(created), [], reason);
  }
});

test('a failed welcome tab does not escape the install listener', async () => {
  const listeners = [];
  const errors = [];
  const chrome = {
    runtime: {
      OnInstalledReason: { INSTALL: 'install' },
      onInstalled: {
        addListener(listener) {
          listeners.push(listener);
        },
      },
      setUninstallURL() {
        return Promise.reject(new Error('unavailable'));
      },
    },
    tabs: {
      create() {
        return Promise.reject(new Error('blocked'));
      },
    },
  };
  vm.runInNewContext(workerSource, {
    chrome,
    console: {
      error(error) {
        errors.push(error);
      },
    },
  });
  await listeners[0]({ reason: 'install' });
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(errors.map((error) => error.message).sort(), ['blocked', 'unavailable']);
});
