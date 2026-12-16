import { useSyncExternalStore } from 'react';
import { mergeSaves, startLitter, readSave, type Save } from './game.ts';
import { mountCloud } from './cloud.ts';

let save = readSave();
let storageAvailable = true;
let status = 'Partida local';
const listeners = new Set<() => void>();

function getLocal(key?: string): Save;
function getLocal(key: string, optional: true): Save | undefined;
function getLocal(key?: string, optional = false) {
  if (!key) return save;
  try {
    const saved = localStorage.getItem(key);
    return saved || !optional ? readSave(saved) : undefined;
  } catch {
    storageAvailable = false;
    return optional ? undefined : readSave();
  }
}

function persist(next: Save) {
  save = startLitter(next);
  try {
    const serialized = JSON.stringify(save);
    const key = cloud.key();
    if (localStorage.getItem(key) !== serialized) localStorage.setItem(key, serialized);
    storageAvailable = true;
  } catch {
    storageAvailable = false;
  }
  refresh();
  if (save !== next) cloud.queue();
}

export const cloud = mountCloud({
  getLocal, adopt: persist,
  describe(text: string) {
    status = text;
    refresh();
  }
});
save = getLocal(cloud.key());
if (cloud.code()) status = 'Conectando…';

function snapshot() {
  const code = cloud.code();
  return { save, code, storageAvailable, now: Date.now(),
    status: code || storageAvailable ? status : 'Guardado no disponible' };
}
let current = snapshot();
export const getSnapshot = () => current;

export function refresh() {
  current = snapshot();
  listeners.forEach(listener => listener());
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useGame() {
  return useSyncExternalStore(subscribe, getSnapshot);
}

export function change(update: (current: Save) => Save) {
  const saved = getLocal(cloud.key(), true);
  persist(update(saved ? mergeSaves(save, saved) : save));
  cloud.queue();
}

window.addEventListener('storage', event => {
  if (cloud.restoreAcrossTabs(event) || event.key !== cloud.key()) return;
  save = readSave(event.newValue);
  refresh();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refresh();
});
setInterval(refresh, 15_000);
persist(save);
void cloud.sync();
