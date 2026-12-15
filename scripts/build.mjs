import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';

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

await mkdir('dist/server', { recursive: true });
const code = await readFile('dist/game.js', 'utf8');
const worker = await readFile('worker/index.js', 'utf8');
await writeFile('dist/server/index.js', `${code}\nconst SITE_FILES = ${JSON.stringify(files)};\n${worker}`);
