import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const context = { globalThis: {} };
context.globalThis = context;
vm.runInNewContext(readFileSync(new URL('../src/shared/format.js', import.meta.url), 'utf8'), context);
const { parseJson, beautify, minify, excerpt, isTextFile, hasNul, jsonParts } = context.JF;

test('beautify and minify round-trip', () => {
  const parsed = parseJson('{"b":1,"a":[true,null]}');
  assert.equal(parsed.ok, true);
  assert.equal(minify(parsed.value), '{"b":1,"a":[true,null]}');
  assert.match(beautify(parsed.value), /"b": 1/);
  assert.deepEqual(parseJson(beautify(parsed.value)).value, parsed.value);
});

test('empty input is not a syntax error', () => {
  const parsed = parseJson('  \n');
  assert.equal(parsed.ok, false);
  assert.equal(parsed.empty, true);
  assert.equal(parsed.error, null);
});

test('trailing comma reports the closing line', () => {
  const text = '{\n  "active": true,\n}\n';
  const parsed = parseJson(text);
  assert.equal(parsed.ok, false);
  assert.equal(parsed.error.line, 3);
  assert.equal(parsed.error.column, 1);
  const rows = excerpt(parsed.text, parsed.error.line, parsed.error.column);
  assert.equal(rows.some((row) => row.bad && row.n === 3), true);
});

test('a byte order mark is ignored', () => {
  const parsed = parseJson('\uFEFF{"ok":true}');
  assert.equal(parsed.ok, true);
  assert.equal(parsed.value.ok, true);
});

test('text files are accepted and binary files are not', () => {
  assert.equal(isTextFile('data.json', 'application/json'), true);
  assert.equal(isTextFile('notes.txt', ''), true);
  assert.equal(isTextFile('raw.json', 'application/octet-stream'), true);
  assert.equal(isTextFile('page.md', 'text/markdown'), true);
  assert.equal(isTextFile('photo.png', 'image/png'), false);
  assert.equal(isTextFile('data.json', 'image/png'), false);
  assert.equal(isTextFile('pack.zip', 'application/zip'), false);
  assert.equal(hasNul('{"ok":true}'), false);
  assert.equal(hasNul('a\u0000b'), true);
});

test('colored parts match plain JSON text', () => {
  const value = { b: 1, a: [true, null, 'x'], ok: false, note: 'hi "there"' };
  const pretty = jsonParts(value, true).map((part) => part.text).join('');
  const compact = jsonParts(value, false).map((part) => part.text).join('');
  assert.equal(pretty, JSON.stringify(value, null, 2));
  assert.equal(compact, JSON.stringify(value));
  assert.equal(jsonParts(value, true).find((part) => part.text === '"b"').cls, 'jfv-key');
  assert.equal(jsonParts(value, true).find((part) => part.text === 'true').cls, 'jfv-bool');
  assert.equal(jsonParts(value, true).find((part) => part.text === 'null').cls, 'jfv-null');
  assert.equal(jsonParts(value, true).find((part) => part.text === '1').cls, 'jfv-number');
  assert.equal(jsonParts({ '': 0 }, false).map((part) => part.text).join(''), '{"":0}');
});
