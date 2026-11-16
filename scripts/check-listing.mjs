import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { packs } from './locale-packs.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const descriptions = path.join(root, 'store', 'formatter', 'descriptions');
const failures = [];

function pngSize(file) {
  const buffer = readFileSync(file);
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function fail(message) {
  failures.push(message);
}

const codes = Object.keys(packs);
const files = readdirSync(descriptions).filter((name) => name.endsWith('.txt'));
if (codes.length < 30) fail(`only ${codes.length} locales`);
for (const code of codes) {
  const pack = { ...packs.en, ...packs[code] };
  if ([...pack.name].length > 75) fail(`${code} name is ${[...pack.name].length} chars`);
  if ([...pack.description].length > 132) fail(`${code} short description is ${[...pack.description].length} chars`);
  if (!pack.name.trim() || pack.name !== pack.name.trim()) fail(`${code} name has extra space`);
  if (pack.description !== pack.description.trim()) fail(`${code} short description has extra space`);
  if (!files.includes(`${code}.txt`)) fail(`missing long description ${code}.txt`);
}
for (const file of files) {
  const code = file.replace(/\.txt$/, '');
  if (!packs[code]) fail(`description without locale pack: ${file}`);
  const text = readFileSync(path.join(descriptions, file), 'utf8').trim();
  const length = [...text].length;
  const paragraphs = text.split(/\n\n+/).filter(Boolean);
  const compact = ['ja', 'ko', 'zh_CN', 'zh_TW'].includes(code);
  const min = compact ? 1500 : 4200;
  const max = 6000;
  if (length < min || length > max) fail(`${file} is ${length} chars`);
  if (paragraphs.length < 12 || paragraphs.length > 15) fail(`${file} has ${paragraphs.length} paragraphs`);
  if (/https?:\/\/|www\./i.test(text)) fail(`${file} contains a link`);
  for (const line of text.split('\n')) {
    const emoji = line.match(/\p{Extended_Pictographic}/gu);
    if (emoji && emoji.length > 1) fail(`${file} has multiple emoji on one line`);
  }
}

const shots = path.join(root, 'store', 'formatter', 'screenshots');
for (const name of readdirSync(shots)) {
  const size = pngSize(path.join(shots, name));
  if (size.width !== 1280 || size.height !== 800) fail(`${name} is ${size.width}x${size.height}`);
}
const promo = pngSize(path.join(root, 'store', 'formatter', 'promo-440x280.png'));
if (promo.width !== 440 || promo.height !== 280) fail(`promo is ${promo.width}x${promo.height}`);
for (const size of [16, 32, 48, 128]) {
  const icon = pngSize(path.join(root, 'src', 'icons', `icon-${size}.png`));
  if (icon.width !== size || icon.height !== size) fail(`icon-${size} is ${icon.width}x${icon.height}`);
}

const zip = path.join(root, 'store', 'formatter', 'json-formatter-viewer.zip');
if (!existsSync(zip)) fail('zip missing');

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log(`listing ok: ${codes.length} locales, ${files.length} descriptions`);
