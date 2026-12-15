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
    drawingUpdated: 0,
    arcadeBest: 0,
    flightBest: 0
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
    const number = (value) => Number.isSafeInteger(value) ? Math.max(0, value) : 0;
    return {
      ...newGame(data.started), lastCare, days, photos, drawing,
      drawingUpdated: number(data.drawingUpdated), arcadeBest: number(data.arcadeBest),
      flightBest: number(data.flightBest)
    };
  } catch {
    return newGame(now);
  }
}

export function mergeSaves(first, second) {
  const started = Math.min(first.started, second.started);
  const days = Object.fromEntries([...new Set([...Object.keys(first.days), ...Object.keys(second.days)])]
    .sort().map((day) => [day, careSet([...(first.days[day] ?? []), ...(second.days[day] ?? [])]).sort()]));
  const lastCare = Object.fromEntries(keys.map((key) => (
    [key, Math.max(first.lastCare[key] ?? -Infinity, second.lastCare[key] ?? -Infinity)]
  )).filter(([, value]) => Number.isFinite(value)));
  const photos = [...new Map([...second.photos, ...first.photos].map((photo) => [photo.id, photo])).values()]
    .sort((a, b) => b.time - a.time || a.id.localeCompare(b.id)).slice(0, 18);
  const firstDrawing = first.drawingUpdated || (first.drawing ? 1 : 0);
  const secondDrawing = second.drawingUpdated || (second.drawing ? 1 : 0);
  const sketch = secondDrawing > firstDrawing ? second : first;
  return {
    ...newGame(started), lastCare, days, photos,
    drawing: sketch.drawing, drawingUpdated: sketch.drawingUpdated,
    arcadeBest: Math.max(first.arcadeBest, second.arcadeBest),
    flightBest: Math.max(first.flightBest, second.flightBest)
  };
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
