import { SAVE_KEY, mergeSaves, readSave } from './game.js?v=31';

const SESSION_KEY = 'nolan-de-bolsillo.account.v1';
const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const valid = /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{20}$/;
const format = (code) => code.match(/.{4}/g).join('–');
const normalize = (code) => code.toUpperCase().replace(/[\s\-–—]/g, '');

async function cacheKey(code) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code)));
  return `${SAVE_KEY}.cloud.${[...digest].slice(0, 12).map((part) => part.toString(16).padStart(2, '0')).join('')}`;
}

function savedSession() {
  try {
    const data = JSON.parse(localStorage.getItem(SESSION_KEY));
    if (valid.test(data?.code ?? '') && /^nolan-de-bolsillo\.v1\.cloud\.[0-9a-f]{24}$/.test(data.key)) return data;
  } catch {
    // The local game is still usable when storage is disabled.
  }
  return undefined;
}

async function request(code, method, state) {
  const response = await fetch('./api/partida', {
    method,
    headers: {
      Authorization: `Bearer ${code}`,
      ...(state ? { 'Content-Type': 'application/json' } : {})
    },
    body: state ? JSON.stringify(state) : undefined,
    credentials: 'omit',
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000)
  });
  if (response.status === 404) throw new Error('No encontramos una partida con ese código.');
  if (!response.ok) throw new Error('La nube no está disponible ahora. Prueba de nuevo en un momento.');
  const result = await response.text();
  return readSave(result);
}

export function mountCloud({ getLocal, adopt, describe }) {
  let session = savedSession();
  let activeRequest;
  let queued = false;
  let timer;

  function queue() {
    if (!session) return;
    queued = true;
    clearTimeout(timer);
    timer = setTimeout(sync, 650);
  }

  async function sync() {
    if (!session || activeRequest === session) return;
    const account = session;
    if (!navigator.onLine) {
      describe('Sin conexión · guardado en este dispositivo');
      return;
    }
    activeRequest = account;
    queued = false;
    try {
      const result = await request(account.code, 'PUT', getLocal());
      if (session !== account) return;
      adopt(mergeSaves(result, getLocal()));
      describe('Partida sincronizada');
    } catch {
      if (session === account) describe('Pendiente de sincronizar');
    } finally {
      if (activeRequest === account) activeRequest = undefined;
      if (session === account && queued) queue();
    }
  }

  function storeSession(account) {
    try {
      if (account) localStorage.setItem(SESSION_KEY, JSON.stringify(account));
      else localStorage.removeItem(SESSION_KEY);
    } catch {
      // The session remains available until this tab closes.
    }
    clearTimeout(timer);
    session = account;
    queued = false;
  }

  async function connect(rawCode) {
    const code = rawCode === undefined
      ? Array.from(crypto.getRandomValues(new Uint8Array(20)), (part) => alphabet[part & 31]).join('')
      : normalize(rawCode);
    if (!valid.test(code)) throw new Error('Introduce un código de 20 letras y números.');
    const key = await cacheKey(code);
    const creating = rawCode === undefined;
    const remote = await request(code, creating ? 'POST' : 'GET', creating ? getLocal() : undefined);
    const cached = creating ? getLocal() : getLocal(key, true);
    storeSession({ code, key });
    adopt(cached ? mergeSaves(remote, cached) : remote);
    describe('Partida sincronizada');
    if (cached) queue();
    return format(code);
  }

  function disconnect() {
    // Push the last local snapshot before restoring the separate guest game.
    if (session && queued) void request(session.code, 'PUT', getLocal()).catch(() => undefined);
    storeSession(undefined);
    adopt(getLocal(SAVE_KEY));
    describe('Partida local');
  }

  function restoreAcrossTabs(event) {
    if (event.key !== SESSION_KEY) return false;
    clearTimeout(timer);
    queued = false;
    session = savedSession();
    adopt(getLocal(session?.key ?? SAVE_KEY));
    describe(session ? 'Conectando…' : 'Partida local');
    if (session) queue();
    return true;
  }

  addEventListener('online', sync);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void sync(); });
  setInterval(() => { if (!document.hidden) void sync(); }, 28_000);

  return {
    connect, disconnect, queue, sync, restoreAcrossTabs,
    key: () => session?.key ?? SAVE_KEY,
    code: () => session ? format(session.code) : undefined
  };
}
