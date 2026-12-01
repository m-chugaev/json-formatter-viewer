import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { packs } from './locale-packs.mjs';
import { siteCopy } from './site-copy.mjs';

const placeholders = {
  invalid: [
    ['line', '$1'],
    ['col', '$2'],
  ],
  showMore: [['count', '$1']],
  manyItems: [['count', '$1']],
  charCount: [['count', '$1']],
  findCount: [
    ['cur', '$1'],
    ['total', '$2'],
  ],
  findCountMore: [
    ['cur', '$1'],
    ['total', '$2'],
  ],
  siteEnabled: [['host', '$1']],
  removeSiteNamed: [['host', '$1']],
};

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const english = { ...packs.en, ...siteCopy.en };

export async function writeLocales(targetRoot = path.join(root, 'src')) {
  for (const [code, pack] of Object.entries(packs)) {
    const localized = siteCopy[code] || (code.startsWith('en') ? siteCopy.en : {});
    const merged = { ...english, ...pack, ...localized, appTitle: pack.appTitle || pack.name };
    const messages = {};
    for (const [key, message] of Object.entries(merged)) {
      const entry = { message };
      if (placeholders[key]) {
        entry.placeholders = {};
        for (const [name, content] of placeholders[key]) {
          entry.placeholders[name] = { content };
        }
      }
      messages[key] = entry;
    }
    const dir = path.join(targetRoot, '_locales', code);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, 'messages.json'), `${JSON.stringify(messages, null, 2)}\n`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await writeLocales();
}
