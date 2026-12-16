import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import worker from '../dist/server/index.js';

const root = new URL('http://localhost/');
const script = await readFile('dist/sw.js', 'utf8');
const precache = new Set(JSON.parse(script.match(/^const ASSETS = (.+);$/m)[1]));
const manifest = JSON.parse(await readFile('dist/manifest.webmanifest', 'utf8'));
const html = await readFile('dist/index.html', 'utf8');
const references = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(match => match[1]);
const assets = await readdir('dist/assets');
for (const path of ['index.html', ...references, ...manifest.icons.map(icon => icon.src), ...assets.map(name => 'assets/' + name)]) {
  const url = new URL(path, root);
  assert.equal(url.origin, root.origin, path);
  assert.ok(precache.has('.' + url.pathname), 'Falta en la caché: ' + path);
}
for (const path of [...precache, './sw.js']) {
  const url = new URL(path, root);
  assert.equal(url.origin, root.origin);
  assert.ok(!url.pathname.startsWith('/api/'), 'La API de partidas debe quedar fuera de la caché');
  const response = await worker.fetch(new Request(url), {});
  assert.equal(response.status, 200, path);
  const bytes = Buffer.from(await response.arrayBuffer());
  assert.ok(bytes.equals(await readFile('dist' + url.pathname)), 'El Worker sirve una versión distinta de ' + path);
}
console.log(`Worker verificado · ${precache.size} recursos sin conexión y sw.js`);
