export const SAVE_KEY = 'nolan-de-bolsillo.v1';
export const TARGET = 21;
export const DRAWING_LIMIT = 70_000;
export const DRAWING_COUNT = 5;
export const DECOR_LIMIT = 32;
const HOUR = 60 * 60 * 1000;
const LITTER_INTERVAL = 2 * HOUR;
const LITTER_SAD_DELAY = 6 * HOUR;
const LITTER_SICK_DELAY = 24 * HOUR;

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

const keys = [...Object.keys(needs), 'clean'];
const careSet = (value) => Array.isArray(value) ? [...new Set(value.filter((key) => keys.includes(key)))] : [];
const validTime = (value) => Number.isSafeInteger(value) && value >= 0;

export function dayKey(date = new Date()) {
  const part = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${part(date.getMonth() + 1)}-${part(date.getDate())}`;
}

export function newGame(now = Date.now()) {
  return {
    version: 1,
    started: now,
    litter: { since: now, treated: null, cleaned: [] },
    lastCare: {},
    days: {},
    photos: [],
    drawing: '',
    drawingUpdated: 0,
    drawings: [],
    desk: { photo: null, drawing: null },
    roomStyle: null,
    cornerStyle: null,
    activeRoom: null,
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
    const photos = Array.isArray(data.photos) ? data.photos.filter(validPhoto).slice(0, 18) : [];
    const drawing = typeof data.drawing === 'string' && data.drawing.startsWith('data:image/png;base64,')
      ? data.drawing : '';
    const number = (value) => Number.isSafeInteger(value) ? Math.max(0, value) : 0;
    return {
      ...newGame(data.started), lastCare, days, photos, drawing, litter: readLitter(data.litter),
      drawings: Array.isArray(data.drawings) ? recentDrawings(data.drawings.filter(validDrawing)) : [],
      desk: { photo: readDeskSlot(data.desk?.photo, validPhoto), drawing: readDeskSlot(data.desk?.drawing, validDrawing) },
      roomStyle: readRoomStyle(data.roomStyle),
      cornerStyle: readRoomStyle(data.cornerStyle), activeRoom: readActiveRoom(data.activeRoom),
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
    litter: mergeLitter(first.litter, second.litter),
    drawing: sketch.drawing, drawingUpdated: sketch.drawingUpdated,
    drawings: recentDrawings([...(first.drawings ?? []), ...(second.drawings ?? [])]),
    desk: {
      photo: newerSlot(first.desk?.photo, second.desk?.photo),
      drawing: newerSlot(first.desk?.drawing, second.desk?.drawing)
    },
    roomStyle: newerRoomStyle(first.roomStyle, second.roomStyle),
    cornerStyle: newerRoomStyle(first.cornerStyle, second.cornerStyle),
    activeRoom: newerActiveRoom(first.activeRoom, second.activeRoom),
    arcadeBest: Math.max(first.arcadeBest, second.arcadeBest),
    flightBest: Math.max(first.flightBest, second.flightBest)
  };
}

export function readDecor(pieces) {
  if (!Array.isArray(pieces)) return null;
  const unique = new Map();
  for (const piece of pieces.slice(0, DECOR_LIMIT)) {
    if (!piece || !/^[a-z0-9-]{1,48}$/.test(piece.id ?? '') || !/^[a-z0-9-]{1,32}$/.test(piece.type ?? '') ||
      ![piece.x, piece.y, piece.scale].every(Number.isFinite)) continue;
    unique.set(piece.id, {
      id: piece.id, type: piece.type, x: Math.min(97, Math.max(3, piece.x)), y: Math.min(97, Math.max(9, piece.y)),
      scale: Math.min(1.65, Math.max(.55, piece.scale)), flip: piece.flip === true,
      view: ['front', 'rear', 'angle'].includes(piece.view) ? piece.view : undefined,
      layer: Number.isSafeInteger(piece.layer) ? Math.min(1_000_000, Math.max(-1_000_000, piece.layer)) : undefined
    });
  }
  return [...unique.values()];
}

function readRoomStyle(style) {
  if (!validTime(style?.updated) || (style.pieces !== null && !Array.isArray(style.pieces))) return null;
  return { updated: style.updated, pieces: readDecor(style.pieces), bed: readBed(style.bed), litterBox: readBed(style.litterBox) };
}

function readBed(bed) {
  if (!Number.isFinite(bed?.x) || !Number.isFinite(bed?.y)) return undefined;
  return { x: Math.min(86, Math.max(14, bed.x)), y: Math.min(97, Math.max(62, bed.y)) };
}

function newerRoomStyle(first, second) {
  const delta = (first?.updated ?? -1) - (second?.updated ?? -1);
  if (delta) return delta > 0 ? first : second;
  return JSON.stringify(first?.pieces) > JSON.stringify(second?.pieces) ? first : second ?? null;
}

export function saveRoomStyle(state, pieces, now = Date.now(), room = 'studio', bed, litterBox) {
  const key = room === 'corner' ? 'cornerStyle' : 'roomStyle';
  const updated = Math.max(now, (state[key]?.updated ?? -1) + 1);
  return { ...state, [key]: { updated, pieces: readDecor(pieces), bed: readBed(bed ?? state[key]?.bed), litterBox: readBed(litterBox ?? state[key]?.litterBox) } };
}

function readActiveRoom(value) {
  return validTime(value?.updated) && ['studio', 'corner'].includes(value.id) ? { updated: value.updated, id: value.id } : null;
}

function newerActiveRoom(first, second) {
  const delta = (first?.updated ?? -1) - (second?.updated ?? -1);
  if (delta) return delta > 0 ? first : second;
  return first?.id === 'corner' ? first : second ?? null;
}

export function chooseRoom(state, id, now = Date.now()) {
  if (!['studio', 'corner'].includes(id) || id === (state.activeRoom?.id ?? 'studio')) return state;
  return { ...state, activeRoom: { id, updated: Math.max(now, (state.activeRoom?.updated ?? -1) + 1) } };
}

function validKeepsake(item) {
  return item && typeof item.id === 'string' && typeof item.time === 'number' && Number.isFinite(new Date(item.time).getTime());
}

function validPhoto(photo) {
  return validKeepsake(photo) && Number.isInteger(photo.stage) && photo.stage >= 0 && photo.stage < stages.length;
}

function validDrawing(drawing) {
  return validKeepsake(drawing) && typeof drawing.image === 'string' && drawing.image.length <= DRAWING_LIMIT &&
    /^data:image\/(?:png|webp);base64,[A-Za-z0-9+/]+=*$/.test(drawing.image);
}

function recentDrawings(drawings) {
  return [...new Map(drawings.map((item) => [item.id, item])).values()]
    .sort((a, b) => b.time - a.time || a.id.localeCompare(b.id)).slice(0, DRAWING_COUNT);
}

function readDeskSlot(slot, validate) {
  return validTime(slot?.updated) && (slot.item === null || validate(slot.item)) ? slot : null;
}

function newerSlot(first, second) {
  const delta = (first?.updated ?? -1) - (second?.updated ?? -1);
  if (delta) return delta > 0 ? first : second;
  if (first?.item === null || second?.item === null) return first?.item === null ? first : second;
  return (first?.item?.id ?? '') > (second?.item?.id ?? '') ? first : second ?? null;
}

export function saveDrawing(state, item) {
  if (!validDrawing(item)) return state;
  return { ...state, drawings: recentDrawings([item, ...state.drawings]) };
}

export function hangOnDesk(state, kind, item, now = Date.now()) {
  const old = state.desk[kind];
  if ((old?.item ?? null) === item) return state;
  const updated = Math.max(now, (old?.updated ?? -1) + 1);
  return { ...state, desk: { ...state.desk, [kind]: { updated, item } } };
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
  const now = date.getTime();
  if (key === 'clean') {
    if (!litterStatus(state, now).waste) return state;
    state = { ...state, litter: readLitter({ ...state.litter, cleaned: [...state.litter.cleaned, now] }) };
  }
  const today = dayKey(date);
  const days = { ...state.days, [today]: careSet([...(state.days[today] ?? []), key]) };
  return { ...state, days, lastCare: { ...state.lastCare, [key]: now } };
}

export function meter(state, key, now = Date.now()) {
  const need = needs[key];
  const cared = state.lastCare[key];
  const elapsed = Math.max(0, now - (cared ?? state.started)) / HOUR;
  return Math.round(Math.max(need.floor, (cared === undefined ? need.initial : 100) - elapsed * need.decay));
}

function readLitter(value) {
  if (!validTime(value?.since)) return { since: null, treated: null, cleaned: [] };
  const since = value.since;
  const treated = validTime(value.treated) && value.treated >= since ? value.treated : null;
  const cleaned = Array.isArray(value.cleaned) ? value.cleaned : [];
  const scooped = Array.isArray(value.scooped) ? value.scooped : [];
  const validScoops = scooped.filter((entry) => entry && validTime(entry.drop) && validTime(entry.at) && entry.drop > (treated ?? since) && entry.at >= entry.drop)
    .sort((a, b) => a.at - b.at || a.drop - b.drop);
  return {
    since,
    treated,
    cleaned: [...new Set(cleaned.filter((time) => validTime(time) && time > (treated ?? since)))].sort((a, b) => a - b),
    scooped: [...new Map(validScoops.reverse().map(({ drop, at }) => [drop, { drop, at }])).values()].reverse()
  };
}

function mergeLitter(first, second) {
  if (first?.since == null) return readLitter(second);
  if (second?.since == null) return readLitter(first);
  return readLitter({
    since: Math.min(first.since, second.since),
    treated: Math.max(first.treated ?? -1, second.treated ?? -1),
    cleaned: [...first.cleaned, ...second.cleaned],
    scooped: [...(first.scooped ?? []), ...(second.scooped ?? [])]
  });
}

export function startLitter(state, now = Date.now()) {
  if (state.litter?.since != null) return state;
  return { ...state, litter: { since: now, treated: null, cleaned: [] } };
}

export function litterContents(state, now = Date.now()) {
  const litter = state.litter;
  if (litter?.since == null) return { drops: [], mood: 'well' };
  let next = (litter.treated ?? litter.since) + LITTER_INTERVAL;
  let drops = [];
  let sick = false;
  function fill(time) {
    const arrivals = Math.max(0, Math.floor((time - next) / LITTER_INTERVAL) + 1);
    const available = Math.min(3 - drops.length, arrivals);
    for (let index = 0; index < available; index++) drops.push(next + index * LITTER_INTERVAL);
    next += arrivals * LITTER_INTERVAL;
    sick ||= drops.length > 0 && time - drops[0] >= LITTER_SICK_DELAY;
  }
  const actions = [...litter.cleaned.map((at) => ({ at })), ...(litter.scooped ?? [])].sort((a, b) => a.at - b.at);
  for (const action of actions) {
    if (action.at > now) break;
    fill(action.at);
    if (action.drop !== undefined) drops = drops.filter((drop) => drop !== action.drop);
    else if (drops.length) {
      drops = [];
      next = action.at + LITTER_INTERVAL;
    }
  }
  fill(now);
  return { drops, mood: sick ? 'sick' : now - drops[0] >= LITTER_SAD_DELAY ? 'sad' : 'well' };
}

export function litterStatus(state, now = Date.now()) {
  const { drops, mood } = litterContents(state, now);
  return { waste: drops.length, mood };
}

export function scoopLitter(state, drop, date = new Date()) {
  const at = date.getTime();
  const { drops } = litterContents(state, at);
  if (!drops.includes(drop)) return state;
  if (drops.length === 1) return care(state, 'clean', date);
  const litter = readLitter({ ...state.litter, scooped: [...(state.litter.scooped ?? []), { drop, at }] });
  return { ...state, litter };
}

export function visitVet(state, now = Date.now()) {
  if (litterStatus(state, now).mood !== 'sick') return state;
  return { ...state, litter: readLitter({ ...state.litter, treated: now }) };
}
