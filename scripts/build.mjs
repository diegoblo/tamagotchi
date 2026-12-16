import { build } from 'vite';
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';

await build();

const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.jpg': 'image/jpeg'
};
const files = {};
for (const directory of ['dist', 'dist/assets']) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const type = types[entry.name.slice(entry.name.lastIndexOf('.'))];
    if (!type) continue;
    const path = `${directory}/${entry.name}`;
    const binary = type.startsWith('image/');
    files[path.slice('dist'.length)] = [type, await readFile(path, binary ? 'base64' : 'utf8'), binary];
  }
}

const template = await readFile('scripts/sw.js', 'utf8');
const hash = createHash('sha256').update(JSON.stringify(files)).update(template).digest('hex').slice(0, 16);
const assets = Object.keys(files).map(path => '.' + path);
const sw = `const CACHE = 'nolan-pocket-${hash}';\nconst ASSETS = ${JSON.stringify(assets)};\n${template}`;
await writeFile('dist/sw.js', sw);
files['/sw.js'] = [types['.js'], sw, false];

await build({
  configFile: false,
  publicDir: false,
  define: { SITE_FILES: 'bundledFiles' },
  build: {
    ssr: 'worker/index.js',
    rolldownOptions: { output: { banner: 'const bundledFiles = ' + JSON.stringify(files) + ';' } },
    outDir: 'dist/server',
    target: 'es2023'
  }
});
