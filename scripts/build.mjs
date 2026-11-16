import { cp, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { writeLocales } from './sync-locales.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
await writeLocales(path.join(root, 'src'));
const dist = path.join(root, 'dist', 'formatter');
const zipPath = path.join(root, 'store', 'formatter', 'json-formatter-viewer.zip');

await rm(dist, { recursive: true, force: true });
await mkdir(path.dirname(dist), { recursive: true });
await cp(path.join(root, 'src'), dist, { recursive: true });
await mkdir(path.dirname(zipPath), { recursive: true });

const packed = spawnSync(
  'python3',
  [
    '-c',
    `
import zipfile
from pathlib import Path
root = Path(${JSON.stringify(dist)})
target = Path(${JSON.stringify(zipPath)})
with zipfile.ZipFile(target, "w", compression=zipfile.ZIP_DEFLATED) as archive:
    for path in sorted(root.rglob("*")):
        if path.is_file():
            archive.write(path, path.relative_to(root).as_posix())
print(target)
`,
  ],
  { encoding: 'utf8' },
);

if (packed.status !== 0) {
  process.stderr.write(packed.stderr || '');
  process.exit(packed.status || 1);
}
process.stdout.write(packed.stdout);
