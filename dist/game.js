export const SAVE_KEY = 'nolan-de-bolsillo.v1';
export const TARGET = 21;
const HOUR = 60 * 60 * 1000;

export const stages = [
  { title: 'Bebé', day: 0 },
  { title: 'Cachorro', day: 7 },
  { title: 'Joven', day: 14 },
  { title: 'Adulto', day: 21 }
];

export const needs = {
  food: { label: 'Saciedad', icon: 'bowl', initial: 72, decay: 2.2, floor: 22, effect: '✦',
    message: 'Nolan relame el cuenco. ¡Rico!' },
  play: { label: 'Diversión', icon: 'game', initial: 65, decay: 1.7, floor: 28, effect: '♫',
    message: '¡Nolan hizo zoomies por el cuarto!' },
  love: { label: 'Cariño', icon: 'heart', initial: 82, decay: 1.3, floor: 36, effect: '♥',
    message: 'Nolan cierra los ojitos y ronronea.' },
  rest: { label: 'Energía', icon: 'moon', initial: 76, decay: 1.9, floor: 25, effect: 'zZ',
    message: 'Una siestita le ha sentado de maravilla.' }
};

const keys = Object.keys(needs);
const careSet = (value) => Array.isArray(value) ? [...new Set(value.filter((key) => keys.includes(key)))] : [];

export function dayKey(date = new Date()) {
  const part = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${part(date.getMonth() + 1)}-${part(date.getDate())}`;
}

export function newGame(now = Date.now()) {
  return {
    version: 1,
    started: now,
    lastCare: {},
    days: {},
    photos: [],
    drawing: '',
    arcadeBest: 0
  };
}

export function readSave(serialized, now = Date.now()) {
  if (!serialized) return newGame(now);
  try {
    const data = JSON.parse(serialized);
    if (data?.version !== 1 || !Number.isFinite(data.started)) return newGame(now);
    const validDate = /^\d{4}-\d{2}-\d{2}$/;
    const days = Object.fromEntries(Object.entries(data.days ?? {}).filter(([day]) => validDate.test(day))
      .map(([day, actions]) => [day, careSet(actions)]));
    const lastCare = Object.fromEntries(keys.filter((key) => Number.isFinite(data.lastCare?.[key]))
      .map((key) => [key, data.lastCare[key]]));
    const photos = Array.isArray(data.photos) ? data.photos.filter((photo) => (
      photo && typeof photo.id === 'string' && Number.isFinite(photo.time) &&
      Number.isInteger(photo.stage) && photo.stage >= 0 && photo.stage < stages.length
    )).slice(0, 18) : [];
    const drawing = typeof data.drawing === 'string' && data.drawing.startsWith('data:image/png;base64,')
      ? data.drawing : '';
    const arcadeBest = Number.isSafeInteger(data.arcadeBest) ? Math.max(0, data.arcadeBest) : 0;
    return { ...newGame(data.started), lastCare, days, photos, drawing, arcadeBest };
  } catch {
    return newGame(now);
  }
}

export function progress(state, date = new Date()) {
  const todayKey = dayKey(date);
  const completed = Object.entries(state.days).filter(([day, actions]) => day <= todayKey && actions.length >= 2).length;
  const total = Math.min(TARGET, completed);
  const stage = stages.findLastIndex(({ day }) => total >= day);
  return { total, stage, today: state.days[todayKey] ?? [] };
}

export function growthMood(state, date = new Date()) {
  const { stage, total, today } = progress(state, date);
  if (stage === stages.length - 1) return 'adult';
  const yesterday = new Date(date);
  yesterday.setDate(date.getDate() - 1);
  if (today.length >= 2 || state.days[dayKey(yesterday)]?.length >= 2) return 'thriving';
  if (today.length) return 'together';
  return total ? 'returning' : 'settling';
}

export function care(state, key, date = new Date()) {
  if (!keys.includes(key)) return state;
  const today = dayKey(date);
  const days = { ...state.days, [today]: careSet([...(state.days[today] ?? []), key]) };
  return { ...state, days, lastCare: { ...state.lastCare, [key]: date.getTime() } };
}

export function meter(state, key, now = Date.now()) {
  const need = needs[key];
  const cared = state.lastCare[key];
  const elapsed = Math.max(0, now - (cared ?? state.started)) / HOUR;
  return Math.round(Math.max(need.floor, (cared === undefined ? need.initial : 100) - elapsed * need.decay));
}
