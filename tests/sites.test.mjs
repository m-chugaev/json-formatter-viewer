import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { packs } from '../scripts/locale-packs.mjs';
import { siteCopy } from '../scripts/site-copy.mjs';

const context = { globalThis: {} };
context.globalThis = context;
vm.runInNewContext(readFileSync(new URL('../src/shared/sites.js', import.meta.url), 'utf8'), context);
const { normalizeHost, parseDisabledHosts, isHostDisabled, withHostDisabled } = context.JF;

function same(actual, expected) {
  assert.equal(JSON.stringify(actual), JSON.stringify(expected));
}

test('a disabled host is stored once, in lowercase', () => {
  assert.equal(normalizeHost(' Example.COM. '), 'example.com');
  same(withHostDisabled([], 'Example.com', true), ['example.com']);
  same(withHostDisabled(['example.com'], 'EXAMPLE.com', true), ['example.com']);
  assert.equal(isHostDisabled(['example.com'], 'example.com'), true);
  assert.equal(isHostDisabled(['example.com'], 'other.test'), false);
});

test('removing a host leaves the rest of the list', () => {
  const next = withHostDisabled(['b.test', 'a.test', 'a.test'], 'b.test', false);
  same(next, ['a.test']);
  assert.equal(isHostDisabled(next, 'b.test'), false);
});

test('a path or blank host is not stored', () => {
  same(parseDisabledHosts(['', 'ok.test', 'bad/host', ' spaced.test ']), ['ok.test', 'spaced.test']);
  same(withHostDisabled(['ok.test'], 'nope/host', true), ['ok.test']);
});

test('every locale has the site toggle strings', () => {
  const keys = ['siteEnabled', 'disabledSites', 'removeSite', 'removeSiteNamed', 'siteUnavailable', 'badgeOffTitle'];
  for (const code of Object.keys(packs)) {
    const copy = code.startsWith('en') ? siteCopy.en : siteCopy[code];
    assert.ok(copy, code);
    for (const key of keys) {
      assert.equal(typeof copy[key], 'string', `${code} ${key}`);
      assert.equal(copy[key].trim(), copy[key], `${code} ${key}`);
      const namesHost = key === 'siteEnabled' || key === 'removeSiteNamed';
      assert.equal(copy[key].includes('$HOST$'), namesHost, `${code} ${key}`);
    }
  }
});
