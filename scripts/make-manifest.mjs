// بيكتب dist/packs/snowball/manifest.json: الإصدار، وحجم وبصمة كل ملف (اللودر بيتأكد منها بعد التحميل)
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)));
const dir = new URL('../dist/packs/snowball/', import.meta.url).pathname;
const files = readdirSync(dir)
  .filter((f) => f !== 'manifest.json' && statSync(join(dir, f)).isFile())
  .map((path) => {
    const buf = readFileSync(join(dir, path));
    return { path, size: buf.length, sha256: createHash('sha256').update(buf).digest('hex') };
  });
const manifest = {
  id: 'snowball',
  title: 'حرب التلج',
  description: 'حرب كرات تلج 3D ضد الكمبيوتر',
  version: pkg.version,
  api: 1,
  entry: 'snowball.js',
  files,
  totalSize: files.reduce((a, f) => a + f.size, 0),
  builtAt: new Date().toISOString(),
};
writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log(`manifest: v${manifest.version}, ${files.length} file(s), ${(manifest.totalSize / 1024).toFixed(0)} KB`);
