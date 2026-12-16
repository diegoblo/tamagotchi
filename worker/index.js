import { readSave, mergeSaves } from '../src/game.ts';
const SAVE_PATH = '/api/partida';
const CODE = /^Bearer [23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{20}$/;
const LIMIT = 1_300_000;
const encoder = new TextEncoder();

function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
}

async function digest(code) {
  const result = await crypto.subtle.digest('SHA-256', encoder.encode(code));
  return [...new Uint8Array(result)].map((value) => value.toString(16).padStart(2, '0')).join('');
}

async function readBody(request) {
  if (!request.body || Number(request.headers.get('Content-Length')) > LIMIT) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let serialized = '';
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > LIMIT) {
        await reader.cancel();
        return null;
      }
      serialized += decoder.decode(value, { stream: true });
    }
    serialized += decoder.decode();
    const data = JSON.parse(serialized);
    return data?.version === 1 && Number.isFinite(data.started) ? readSave(serialized) : null;
  } catch {
    return null;
  }
}

async function saves(request, env) {
  if (!['GET', 'POST', 'PUT'].includes(request.method)) return json({ error: 'method' }, 405);
  const authorization = request.headers.get('Authorization') ?? '';
  if (!CODE.test(authorization)) return json({ error: 'code' }, 401);
  if (!env.DB) return json({ error: 'unavailable' }, 503);
  const hash = await digest(authorization.slice(7));
  const select = env.DB.prepare('SELECT save_json, revision FROM nolan_saves WHERE code_hash = ?').bind(hash);
  if (request.method === 'GET') {
    const row = await select.first();
    return row ? json(readSave(row.save_json)) : json({ error: 'unknown' }, 404);
  }

  const client = await readBody(request);
  if (!client) return json({ error: 'invalid-save' }, 400);
  if (request.method === 'POST') {
    const result = await env.DB.prepare('INSERT OR IGNORE INTO nolan_saves (code_hash, save_json) VALUES (?, ?)')
      .bind(hash, JSON.stringify(client)).run();
    return result.meta.changes ? json(client, 201) : json({ error: 'exists' }, 409);
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    const row = await select.first();
    if (!row) return json({ error: 'unknown' }, 404);
    const merged = mergeSaves(readSave(row.save_json), client);
    const serialized = JSON.stringify(merged);
    if (serialized === row.save_json) return json(merged);
    const result = await env.DB.prepare(
      'UPDATE nolan_saves SET save_json = ?, revision = revision + 1 WHERE code_hash = ? AND revision = ?'
    ).bind(serialized, hash, row.revision).run();
    if (result.meta.changes) return json(merged);
  }
  return json({ error: 'busy' }, 409);
}

function asset(request, pathname) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405 });
  const files = SITE_FILES;
  const entry = files[pathname === '/' ? '/index.html' : pathname];
  if (!entry || !Object.hasOwn(files, pathname === '/' ? '/index.html' : pathname)) {
    return new Response('Página no encontrada.', { status: 404 });
  }
  const [type, content, binary] = entry;
  const headers = {
    'Content-Type': type,
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, nofollow',
    'Referrer-Policy': 'no-referrer',
    'Cache-Control': pathname === '/sw.js' || type.startsWith('text/html')
      ? 'no-cache' : 'public, max-age=300'
  };
  if (pathname === '/sw.js') headers['Service-Worker-Allowed'] = '/';
  const body = binary ? () => Uint8Array.from(atob(content), (character) => character.charCodeAt(0)) : () => content;
  return new Response(request.method === 'HEAD' ? null : body(), { headers });
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname !== SAVE_PATH) return asset(request, pathname);
    try {
      return await saves(request, env);
    } catch {
      return json({ error: 'unavailable' }, 503);
    }
  }
};
