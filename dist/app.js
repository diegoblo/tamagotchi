import { care, chooseRoom, DRAWING_COUNT, DRAWING_LIMIT, growthMood, hangOnDesk, litterContents, litterStatus, mergeSaves, meter, needs, progress, readSave, saveDrawing, saveRoomStyle, scoopLitter, stages, startLitter, visitVet } from './game.js?v=30';
import { icon, litterPilePositions, paintBasket, paintCat, paintLitter, spritesReady } from './art.js?v=30';
import { setMusicMood, toggleMusic } from './music.js?v=30';
import { mountRoomCare } from './room-care.js?v=30';
import { basketSpot, mountPetMotion } from './pet-motion.js?v=30';
import { mountCloud } from './cloud.js?v=30';
import { roomFrame, roomTime } from './lighting.js?v=30';
import { mountFlight } from './flight.js?v=30';
import { makePolaroid, photoDate } from './polaroid.js?v=30';
import { mountDecorEditor } from './decor-editor.js?v=30';
import { starterCorner } from './decor-art.js?v=30';

let floatingWindow;
const $ = (id) => document.getElementById(id) ?? floatingWindow?.document.getElementById(id);
const badge = $('stage-badge');
const pet = $('pet');
const room = $('room');
const actor = mountPetMotion(room, $('pet-wrap'), pet, updateNap);
const effect = $('pet-effect');
const feedback = $('pet-message');
const backdrop = $('backdrop');
const litterBox = $('litter-box');
const litterDrops = $('litter-drops');
const dropSlots = [null, null, null];
let lastLitterCheck = 0;
let arrivingDrop;
let cleaning = false;
const litterLabel = $('litter-status');
const cleanButton = $('clean');
const vetButton = $('vet');
const carrier = $('decor-carrier');
const carrierCat = $('carrier-cat');
const carrierReaching = $('carrier-reaching');
const themeButton = $('theme');
const device = $('device');
const dialog = $('dialog');
const dialogContent = $('dialog-content');
const installButton = $('install');
const floatButton = $('float');
const deskGallery = $('desk-gallery');
let deskItems = [];
const arcadeKeys = Object.keys(needs);
const meters = { ...needs, clean: { label: 'Limpieza', icon: 'scoop' } };
const themeKey = 'nolan-de-bolsillo.theme';
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
let chosenTheme;
try { chosenTheme = localStorage.getItem(themeKey); } catch { /* Use the system theme. */ }
const growthLabels = {
  settling: ['Acomodándose', 'Sus primeros cuidados le ayudan a crecer.'],
  together: ['Cogiendo confianza', 'Le sienta bien pasar un rato contigo.'],
  thriving: ['Creciendo bien', 'Los cuidados de Tania le están sentando genial.'],
  returning: ['Le apetece compañía', 'Nolan tiene ganas de volver a pasar un rato contigo.'],
  adult: ['Ya es adulto', 'Sigue disfrutando de vuestros ratitos juntos.']
};

let state = readSave();
let storageAvailable = true;
let installPrompt;
let arcadeSession = 0;
let stopArcade;
let syncStatus = 'Partida local';
let musicPlaying = false;
let dreaming = false;
const musicButtons = [$('sound'), $('floating-sound')];

function getLocal(key, optional = false) {
  if (!key) return state;
  try {
    const saved = localStorage.getItem(key);
    return saved || !optional ? readSave(saved) : undefined;
  } catch {
    storageAvailable = false;
    return optional ? undefined : readSave();
  }
}

function persist(next) {
  state = startLitter(next);
  try {
    const serialized = JSON.stringify(state);
    const key = cloud.key();
    if (localStorage.getItem(key) !== serialized) localStorage.setItem(key, serialized);
    storageAvailable = true;
  } catch {
    storageAvailable = false;
  }
  render();
  if (state !== next) cloud.queue();
}

const cloud = mountCloud({
  getLocal, adopt: persist,
  describe(text) {
    syncStatus = text;
    render();
  }
});
state = getLocal(cloud.key());
if (cloud.code()) syncStatus = 'Conectando…';

function change(update) {
  const saved = getLocal(cloud.key(), true);
  persist(update(saved ? mergeSaves(state, saved) : state));
  cloud.queue();
}

function fillIcons(root) {
  root.querySelectorAll('[data-icon]').forEach((el) => { el.innerHTML = icon(el.dataset.icon); });
}

function renderTheme() {
  const dark = chosenTheme ? chosenTheme === 'dark' : systemTheme.matches;
  const theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
  if (floatingWindow) floatingWindow.document.documentElement.dataset.theme = theme;
  themeButton.setAttribute('aria-pressed', String(dark));
  themeButton.firstElementChild.innerHTML = icon(dark ? 'sun' : 'moon');
  document.querySelector('meta[name="theme-color"]').content = dark ? '#181323' : '#f5f0ff';
}

function renderMeter(key, value) {
  $(`meter-${key}`).value = value;
  $(`small-${key}`).value = value;
  $(`value-${key}`).textContent = `${value}%`;
}

function render() {
  const { stage, today, total } = progress(state);
  const title = stages[stage].title;
  $('save-state').textContent = cloud.code() || storageAvailable ? syncStatus : 'Guardado no disponible';
  badge.textContent = title;
  room.dataset.stage = String(stage);
  pet.setAttribute('aria-label', `Nolan, gato ${title.toLowerCase()}`);
  actor.setStage(stage);
  if (!carrier.hidden) paintCarrier(stage);
  const light = roomTime();
  $('clock').textContent = light.time;
  $('room-clock').setAttribute('aria-label', `Hora local ${light.time}. ${light.label}.`);
  if (room.dataset.phase !== light.phase) {
    room.dataset.phase = light.phase;
    backdrop.src = roomFrame(light.phase).src;
    $('clock-icon').innerHTML = icon(light.icon);
  }

  renderLitter(today.includes('clean'));
  renderDesk();
  decorEditor.render();
  actor.setTree(room.dataset.scene === 'corner' ? room.querySelector('[data-decor-object="cat-tree"]') : null);

  for (const key of arcadeKeys) {
    renderMeter(key, meter(state, key));
    const action = device.querySelector(`[data-care="${key}"]`);
    action.classList.toggle('cared-today', today.includes(key));
    if (key === 'rest' && $('rest-label').textContent === 'Despertar') {
      action.title = 'Despertar a Nolan';
      action.setAttribute('aria-label', 'Despertar a Nolan');
    } else {
      action.title = today.includes(key) ? 'Cuidado hecho hoy. Puedes repetirlo.' : 'Elegir este cuidado';
      action.setAttribute('aria-label', `${action.textContent.trim()}${today.includes(key) ? ', cuidado hecho hoy' : ''}`);
    }
  }
  const growth = growthMood(state);
  const [label, hint] = growthLabels[growth];
  const growthPanel = $('growth-status').parentElement;
  growthPanel.dataset.mood = growth;
  if ($('growth-title').textContent !== label) {
    $('growth-title').textContent = label;
    $('growth-hint').textContent = hint;
  }
  const next = stages[stage + 1];
  const growthProgress = $('growth-progress');
  growthProgress.max = stages.length - 1;
  growthProgress.value = next ? stage + (total - stages[stage].day) / (next.day - stages[stage].day) : stage;
  growthProgress.setAttribute('aria-valuetext', next ? `${title}, avanzando hacia ${next.title.toLowerCase()}` : 'Adulto, todas las etapas completadas');
  [...$('growth-stages').children].forEach((item, index) => {
    item.classList.toggle('reached', index <= stage);
    if (index === stage) item.setAttribute('aria-current', 'step');
    else item.removeAttribute('aria-current');
  });
  const count = state.photos.length;
  $('album-count').textContent = count ? `${count} ${count === 1 ? 'recuerdo' : 'recuerdos'}` : 'Guarda su primera foto';
}

function renderLitter(cleanedToday) {
  const now = Date.now();
  const { drops, mood } = litterContents(state, now);
  const fresh = lastLitterCheck && drops.find((drop) => drop > lastLitterCheck && now - drop < 40_000);
  lastLitterCheck = now;
  if (fresh && !arrivingDrop) {
    arrivingDrop = fresh;
    actor.useLitter(litterBox, () => {
      arrivingDrop = undefined;
      render();
    });
  }
  const visible = drops.filter((drop) => drop !== arrivingDrop);
  const waste = drops.length;
  const label = mood === 'sick' ? 'Nolan está enfermo' : mood === 'sad' ? 'Nolan está triste' : '';
  if (litterLabel.textContent !== label) litterLabel.textContent = label;
  litterLabel.hidden = !label;
  renderMeter('clean', Math.round((3 - waste) * 100 / 3));
  const previous = dropSlots.join(',');
  dropSlots.forEach((drop, index) => { if (!visible.includes(drop)) dropSlots[index] = null; });
  for (const drop of visible) {
    if (!dropSlots.includes(drop)) dropSlots[dropSlots.indexOf(null)] = drop;
  }
  if (litterBox.dataset.drops !== dropSlots.join(',')) {
    litterBox.dataset.drops = dropSlots.join(',');
    paintLitter(litterBox.firstElementChild, dropSlots.flatMap((drop, index) => drop === null ? [] : [index]));
  }
  if (previous !== dropSlots.join(',') || litterDrops.hidden === cleaning) {
    litterDrops.hidden = !cleaning;
    litterDrops.replaceChildren(...dropSlots.flatMap((drop, index) => {
      if (drop === null) return [];
      const button = document.createElement('button');
      const [x, y] = litterPilePositions[index];
      button.type = 'button';
      button.className = 'litter-drop';
      button.style.left = `${100 * (x + 3) / 48}%`;
      button.style.top = `${100 * (y + 2) / 26}%`;
      button.setAttribute('aria-label', `Recoger caquita ${index + 1}`);
      button.onclick = () => {
        recordCare('clean', { drop, message: '¡Arenero limpio!', symbol: '✦' }, false);
        if (!litterStatus(state).waste) setCleaning(false);
        (litterDrops.querySelector('button') ?? cleanButton).focus({ preventScroll: true });
      };
      return [button];
    }));
  }
  room.dataset.litterMood = mood;
  actor.setMood(mood);
  cleanButton.classList.toggle('cared-today', cleanedToday);
  cleanButton.classList.toggle('needs-cleaning', waste > 0);
  vetButton.hidden = mood !== 'sick';
}

function message(text, symbol = '') {
  feedback.textContent = text;
  if (!symbol) return;
  effect.classList.remove('active');
  room.classList.remove('flash');
  void pet.offsetWidth;
  effect.textContent = symbol;
  effect.classList.add('active');
}

function keepsakeId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function addPhoto(state, date, look) {
  const photo = {
    id: keepsakeId(), time: date.getTime(), offset: date.getTimezoneOffset(),
    stage: progress(state, date).stage, look, light: roomTime(date).phase
  };
  if (state.activeRoom?.id === 'corner') {
    photo.room = 'corner';
    photo.decor = state.cornerStyle?.pieces ?? starterCorner;
  } else if (state.roomStyle?.pieces) photo.decor = state.roomStyle.pieces;
  const bed = (photo.room === 'corner' ? state.cornerStyle : state.roomStyle)?.bed;
  if (bed) photo.bed = bed;
  return { ...state, photos: [photo, ...state.photos].slice(0, 18) };
}

function giveCare(key, details) {
  if (key === 'rest') {
    actor.react(key);
    message('Nolan va hacia su cestita.');
    return;
  }
  recordCare(key === 'brush' ? 'love' : key, details);
}

function recordCare(key, details = {}, animate = true) {
  const date = new Date();
  let effect = details.symbol ?? needs[key]?.effect;
  let text = details.message ?? needs[key]?.message;
  change((current) => {
    const next = key === 'clean' ? scoopLitter(current, details.drop, date) : care(current, key, date);
    if (key === 'clean') {
      if (next === current) {
        text = 'El arenero ya está limpio.';
        effect = '';
        return current;
      }
      const litter = litterStatus(next, date.getTime());
      if (litter.waste) {
        text = litter.waste === 1 ? 'Queda una caquita.' : `Quedan ${litter.waste} caquitas.`;
        effect = '';
      } else if (litter.mood === 'sick') text = 'Arenero limpio. Nolan aún necesita ir al veterinario.';
    }
    const stage = progress(next, date).stage;
    if (stage === progress(current, date).stage) return next;
    text = `¡Mira, Nolan ha crecido! Ahora es ${stages[stage].title.toLowerCase()}.`;
    effect = '✦';
    return addPhoto(next, date);
  });
  if (animate) actor.react(key);
  message(text, effect);
}

function setCleaning(active) {
  cleaning = active;
  room.classList.toggle('cleaning', active);
  cleanButton.setAttribute('aria-pressed', String(active));
  render();
}

function cleanRoomLitter() {
  roomCare.cancel();
  setCleaning(!cleaning);
  if (cleaning) message(litterStatus(state).waste ? 'Pala en mano. Toca cada caquita para recogerla.' : 'El arenero ya está limpio.');
}

function takeNolanToVet() {
  roomCare.cancel();
  if (cleaning) setCleaning(false);
  let treated = false;
  change((current) => {
    const next = visitVet(current);
    treated = next !== current;
    return next;
  });
  if (vetButton.hidden) cleanButton.focus({ preventScroll: true });
  if (treated) message('Nolan ha vuelto del veterinario recuperado. Su arenero está limpio.', '♥');
}

function updateMusicButtons() {
  const title = dreaming ? 'Música de siesta' : 'Música';
  for (const button of musicButtons) {
    button.title = title;
    button.setAttribute('aria-pressed', String(musicPlaying));
    button.setAttribute('aria-label', `${musicPlaying ? 'Pausar' : 'Activar'} música${dreaming ? ' de siesta' : ''}`);
    button.firstElementChild.innerHTML = icon(musicPlaying ? 'sound' : 'muted');
  }
}

function updateNap(phase, source = 'bed') {
  if (source === 'tree') {
    $('rest-label').textContent = phase === 'asleep' ? 'Despertar' : 'Siesta';
    device.querySelector('[data-care=rest]').setAttribute('aria-pressed', String(phase === 'asleep'));
    if (phase === 'asleep') message('Nolan se ha acurrucado en una cestita del rascador.');
    else render();
    return;
  }
  dreaming = phase === 'asleep';
  room.classList.toggle('sleeping', dreaming);
  room.dataset.napPlace = dreaming ? source : '';
  $('rest-label').textContent = phase === 'awake' ? 'Siesta' : 'Despertar';
  device.querySelector('[data-care=rest]').setAttribute('aria-pressed', String(phase !== 'awake'));
  setMusicMood(dreaming ? 'dream' : 'day');
  updateMusicButtons();
  if (dreaming) recordCare('rest', { message: 'Nolan se acurruca y se queda dormido.', symbol: '' }, false);
  else render();
}

function takePhoto() {
  change((current) => addPhoto(current, new Date(), actor.snapshot()));
  message('¡Clic! Una Polaroid para tu álbum.', '✧');
  room.classList.add('flash');
}

function downloadPng(canvas, name) {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  });
}

function keepsakePreview(kind, item) {
  if (kind === 'photo') return makePolaroid(document, item);
  const image = document.createElement('img');
  image.src = item.image;
  image.alt = 'Dibujo de Tania';
  return { image, ready: image.decode() };
}

function renderDesk() {
  const items = Object.entries(state.desk).filter(([, slot]) => slot?.item)
    .map(([kind, slot]) => [kind, slot.item]);
  const ids = items.map(([kind, item]) => `${kind}:${item.id}`);
  if (ids.length === deskItems.length && ids.every((id, index) => id === deskItems[index])) return;
  deskItems = ids;
  deskGallery.hidden = !items.length;
  deskGallery.replaceChildren(...items.map(([kind, item]) => {
    const preview = keepsakePreview(kind, item);
    void preview.ready.catch(() => undefined);
    const frame = document.createElement('span');
    frame.className = 'desk-paper';
    frame.dataset.kind = kind;
    frame.setAttribute('aria-hidden', 'true');
    frame.append(preview.canvas ?? preview.image);
    return frame;
  }));
}

function keepOnDesk(kind, item) {
  change((current) => hangOnDesk(current, kind, item));
  message(item ? 'Ya está colgado sobre el escritorio.' : 'Recuerdo descolgado.');
}

function showKeepsakes(title, items, empty) {
  $('dialog-title').textContent = title;
  dialogContent.replaceChildren();
  if (!items.length) {
    const text = document.createElement('p');
    text.textContent = empty;
    dialogContent.append(text);
    return;
  }
  const grid = document.createElement('div');
  grid.className = 'album-grid';
  const feedback = document.createElement('span');
  feedback.className = 'visually-hidden';
  feedback.setAttribute('role', 'status');
  dialogContent.append(grid, feedback);
  const updatePins = [];
  for (const [kind, item] of items) {
    const card = document.createElement('figure');
    card.className = 'photo';
    const preview = keepsakePreview(kind, item);
    const caption = document.createElement('figcaption');
    const pin = document.createElement('button');
    const exportButton = document.createElement('button');
    const noun = kind === 'photo' ? 'Polaroid' : 'dibujo';
    const date = photoDate(item).replace(/  /, ' a las ');
    pin.type = exportButton.type = 'button';
    pin.className = 'button';
    exportButton.className = 'icon-button';
    exportButton.innerHTML = icon('download');
    exportButton.title = `Descargar ${noun}`;
    exportButton.setAttribute('aria-label', `Descargar ${noun} del ${date}`);
    const updatePin = () => {
      const onDesk = state.desk[kind]?.item?.id === item.id;
      pin.textContent = onDesk ? 'Descolgar' : 'Colgar';
      pin.setAttribute('aria-label', `${pin.textContent} ${noun} del ${date}`);
    };
    if (kind === 'drawing') {
      const label = document.createElement('time');
      label.dateTime = new Date(item.time).toISOString();
      label.textContent = date;
      card.append(preview.image, label);
    } else card.append(preview.canvas);
    pin.onclick = () => {
      const onDesk = state.desk[kind]?.item?.id === item.id;
      keepOnDesk(kind, onDesk ? null : item);
      updatePins.forEach((update) => update());
      feedback.textContent = onDesk ? 'Recuerdo descolgado.' : 'Recuerdo colgado en el escritorio.';
    };
    updatePins.push(updatePin);
    updatePin();
    exportButton.disabled = true;
    void preview.ready.then(() => { exportButton.disabled = false; }, () => {
      exportButton.title = 'No se pudo abrir la imagen';
    });
    exportButton.onclick = () => {
      if (preview.canvas) return downloadPng(preview.canvas, `nolan-${item.id}.png`);
      const canvas = document.createElement('canvas');
      canvas.width = preview.image.naturalWidth;
      canvas.height = preview.image.naturalHeight;
      canvas.getContext('2d').drawImage(preview.image, 0, 0);
      downloadPng(canvas, `dibujo-${item.id}.png`);
    };
    caption.append(pin, exportButton);
    card.append(caption);
    grid.append(card);
  }
}

function showAlbum() {
  showKeepsakes('Álbum de Polaroids', state.photos.map((photo) => ['photo', photo]),
    'La cámara del cuarto guarda tus Polaroids aquí.');
}

function showDrawings() {
  showKeepsakes('Dibujos guardados', state.drawings.map((item) => ['drawing', item]),
    'Guarda un dibujo desde el bloc de Tania.');
}

function showDesk() {
  const items = Object.entries(state.desk).filter(([, slot]) => slot?.item)
    .map(([kind, slot]) => [kind, slot.item]);
  showKeepsakes('Sobre el escritorio', items, 'Cuelga una Polaroid o un dibujo guardado.');
}

function snapshotDrawing(sketch) {
  const image = sketch.toDataURL('image/png');
  if (image.length <= DRAWING_LIMIT) return image;
  const paper = document.createElement('canvas');
  paper.width = sketch.width;
  paper.height = sketch.height;
  const context = paper.getContext('2d');
  context.fillStyle = '#fffafa';
  context.fillRect(0, 0, paper.width, paper.height);
  context.drawImage(sketch, 0, 0);
  const compressed = paper.toDataURL('image/webp', .82);
  if (compressed.length <= DRAWING_LIMIT) return compressed;
  const reduced = document.createElement('canvas');
  reduced.width = 480;
  reduced.height = Math.round(paper.height * reduced.width / paper.width);
  reduced.getContext('2d').drawImage(paper, 0, 0, reduced.width, reduced.height);
  return reduced.toDataURL('image/webp', .72);
}

function showDrawing() {
  $('dialog-title').textContent = 'Bloc de Tania';
  dialogContent.innerHTML = `<p>El lienzo se guarda automáticamente. Puedes conservar tus ${DRAWING_COUNT} últimos dibujos guardados y colgar uno sobre el escritorio.</p>
    <canvas id="sketch" width="640" height="350" aria-label="Lienzo para dibujar"></canvas>
    <div class="palette" aria-label="Colores"></div>
    <div class="dialog-actions">
      <button class="button primary" type="button" data-save-drawing disabled>Guardar dibujo</button>
      <button class="button" type="button" data-hang-drawing disabled>Guardar y colgar</button>
      <button class="button" type="button" data-clear>Limpiar lienzo</button>
      <button class="button" type="button" data-export>${icon('download')} Descargar</button>
      <span role="status" data-sketch-feedback></span>
    </div>`;
  const sketch = $('sketch');
  const context = sketch.getContext('2d');
  const palette = dialogContent.querySelector('.palette');
  const status = dialogContent.querySelector('[data-sketch-feedback]');
  const saveButton = dialogContent.querySelector('[data-save-drawing]');
  const hangButton = dialogContent.querySelector('[data-hang-drawing]');
  const clearButton = dialogContent.querySelector('[data-clear]');
  let stroke = '#64459d';
  let active;
  let previous;
  let loading = Boolean(state.drawing);
  clearButton.disabled = loading;
  if (state.drawing) {
    const saved = new Image();
    saved.onload = () => {
      context.drawImage(saved, 0, 0);
      loading = clearButton.disabled = saveButton.disabled = hangButton.disabled = false;
    };
    saved.onerror = () => {
      loading = clearButton.disabled = false;
      status.textContent = 'No se pudo abrir el último dibujo.';
    };
    saved.src = state.drawing;
  }
  for (const [colour, name] of [
    ['#64459d', 'Mora'], ['#d478a4', 'Rosa'], ['#d89455', 'Melocotón'],
    ['#50775d', 'Verde'], ['#3289a5', 'Azul'], ['#2c2140', 'Tinta']
  ]) {
    const swatch = document.createElement('button');
    swatch.className = 'swatch';
    swatch.type = 'button';
    swatch.style.setProperty('--swatch', colour);
    swatch.setAttribute('aria-label', name);
    swatch.setAttribute('aria-pressed', String(stroke === colour));
    swatch.onclick = () => {
      stroke = colour;
      palette.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed', 'false');
      swatch.setAttribute('aria-pressed', 'true');
    };
    palette.append(swatch);
  }

  function point(event) {
    const rect = sketch.getBoundingClientRect();
    return [(event.clientX - rect.left) * sketch.width / rect.width,
      (event.clientY - rect.top) * sketch.height / rect.height];
  }

  function draw(from, to, pressure) {
    context.strokeStyle = stroke;
    context.lineWidth = Math.max(2.5, pressure * 12);
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(...from);
    context.lineTo(...to);
    context.stroke();
  }

  sketch.onpointerdown = (event) => {
    if (loading || active !== undefined || event.button !== 0) return;
    active = event.pointerId;
    sketch.setPointerCapture(active);
    previous = point(event);
    draw(previous, [previous[0] + .1, previous[1] + .1], event.pressure);
  };
  sketch.onpointermove = (event) => {
    if (active !== event.pointerId) return;
    const next = point(event);
    draw(previous, next, event.pressure);
    previous = next;
  };
  sketch.onpointerup = sketch.onpointercancel = sketch.onlostpointercapture = (event) => {
    if (active !== event.pointerId) return;
    active = undefined;
    change((current) => ({ ...current, drawing: sketch.toDataURL(), drawingUpdated: Date.now() }));
    saveButton.disabled = hangButton.disabled = false;
    status.textContent = storageAvailable ? 'Guardado' : 'Solo en esta sesión';
  };
  clearButton.onclick = () => {
    context.clearRect(0, 0, sketch.width, sketch.height);
    saveButton.disabled = hangButton.disabled = true;
    change((current) => ({ ...current, drawing: '', drawingUpdated: Date.now() }));
    status.textContent = 'Lienzo limpio';
  };
  function archiveDrawing(hang) {
    const image = snapshotDrawing(sketch);
    if (image.length > DRAWING_LIMIT) {
      status.textContent = 'Este dibujo es demasiado grande para archivarlo. Puedes descargar el PNG.';
      return;
    }
    change((current) => {
      const item = current.drawings.find((drawing) => drawing.image === image) ?? {
        id: keepsakeId(), time: Date.now(), offset: new Date().getTimezoneOffset(), image
      };
      const next = saveDrawing(current, item);
      return hang ? hangOnDesk(next, 'drawing', item) : next;
    });
    status.textContent = hang ? 'Dibujo guardado y colgado.' : 'Dibujo guardado en la colección.';
  }
  saveButton.onclick = () => archiveDrawing(false);
  hangButton.onclick = () => archiveDrawing(true);
  dialogContent.querySelector('[data-export]').onclick = () => downloadPng(sketch, 'dibujo-de-tania.png');
}

function showArcade() {
  $('dialog-title').textContent = 'Arcade';
  dialogContent.innerHTML = `
    <div class="arcade-tabs" aria-label="Juegos del arcade">
      <button class="button" type="button" data-game="memory" aria-pressed="false">Sigue la huella</button>
      <button class="button" type="button" data-game="flight" aria-pressed="true">Entre nubes</button>
    </div>
    <div class="handheld">
      <div class="handheld-grip left" aria-hidden="true"><i></i><b></b></div>
      <div class="handheld-screen"></div>
      <div class="handheld-grip right"><button type="button" data-handheld-jump aria-label="Saltar" hidden>A</button><i aria-hidden="true"></i><b aria-hidden="true"></b></div>
    </div>`;
  const screen = dialogContent.querySelector('.handheld-screen');
  const jumpButton = dialogContent.querySelector('[data-handheld-jump]');
  const switches = [...dialogContent.querySelectorAll('[data-game]')];

  function select(game) {
    stopArcade?.();
    stopArcade = undefined;
    arcadeSession += 1;
    jumpButton.hidden = game !== 'flight';
    switches.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.game === game)));
    if (game === 'memory') {
      showMemory(screen);
    } else {
      stopArcade = mountFlight(screen, progress(state).stage, state.flightBest, (score) => {
        if (score > 0) giveCare('play');
        if (score > state.flightBest) change((current) => ({ ...current, flightBest: Math.max(current.flightBest, score) }));
      });
    }
  }

  switches.forEach((button) => { button.onclick = () => select(button.dataset.game); });
  select('flight');
}

function showMemory(screen) {
  screen.innerHTML = `<div class="flight-info"><strong>Sigue la huella</strong></div><p class="arcade-help">Repite la secuencia de luces.</p>
    <p data-game-status role="status">Tu récord: ${state.arcadeBest}</p>
    <div class="arcade-grid">${arcadeKeys.map((key) => (
      `<button class="arcade-pad ${key}" aria-label="${needs[key].label}" type="button" disabled>${icon(needs[key].icon)}</button>`
    )).join('')}</div>
    <div class="dialog-actions"><button class="button primary" type="button" data-start>Empezar partida</button></div>`;
  const start = screen.querySelector('[data-start]');
  const status = screen.querySelector('[data-game-status]');
  const pads = [...screen.querySelectorAll('.arcade-pad')];
  let sequence = [];
  let input = 0;

  async function showSequence(session) {
    input = 0;
    pads.forEach((pad) => { pad.disabled = true; });
    status.textContent = `Mira · ronda ${sequence.length}`;
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    await wait(450);
    for (const value of sequence) {
      if (session !== arcadeSession) return;
      pads[value].classList.add('lit');
      await wait(440);
      pads[value].classList.remove('lit');
      await wait(190);
    }
    if (session !== arcadeSession) return;
    status.textContent = 'Tu turno';
    pads.forEach((pad) => { pad.disabled = false; });
    pads[0].focus();
  }

  start.onclick = () => {
    sequence = [Math.floor(Math.random() * pads.length)];
    start.textContent = 'Reiniciar partida';
    void showSequence(++arcadeSession);
  };
  pads.forEach((pad, index) => {
    pad.onclick = () => {
      if (sequence[input] !== index) {
        pads.forEach((button) => { button.disabled = true; });
        status.textContent = `Fin de la partida. Récord: ${state.arcadeBest}.`;
        start.focus();
        return;
      }
      input += 1;
      if (input < sequence.length) return;
      const passed = sequence.length;
      giveCare('play');
      if (passed > state.arcadeBest) change((current) => ({ ...current, arcadeBest: passed }));
      if (passed === 12) {
        pads.forEach((button) => { button.disabled = true; });
        status.textContent = '¡Has superado las 12 rondas!';
        start.focus();
        return;
      }
      sequence.push(Math.floor(Math.random() * pads.length));
      void showSequence(arcadeSession);
    };
  });
}

function showAccount() {
  $('dialog-title').textContent = 'Tu partida en la nube';
  const code = cloud.code();
  if (code) {
    dialogContent.innerHTML = `
      <p>En el otro dispositivo, abre el juego, entra en <strong>Cuenta</strong> y pega tu código.</p>
      <label class="account-field">Tu código de acceso<input id="device-code" type="text" readonly></label>
      <div class="dialog-actions">
        <button class="button primary" type="button" data-copy-code>Copiar código</button>
        <button class="button" type="button" data-save-now>Sincronizar ahora</button>
        <button class="button" type="button" data-sign-out>Cerrar sesión</button>
      </div>
      <p id="account-status" role="status"></p>`;
    $('device-code').value = code;
    $('account-status').textContent = syncStatus;
    dialogContent.querySelector('[data-copy-code]').onclick = async () => {
      try {
        await navigator.clipboard.writeText(code);
        if ($('account-status')) $('account-status').textContent = 'Código copiado.';
      } catch {
        $('device-code')?.select();
      }
    };
    dialogContent.querySelector('[data-save-now]').onclick = async () => {
      if ($('account-status')) $('account-status').textContent = 'Sincronizando…';
      await cloud.sync();
      if ($('account-status')) $('account-status').textContent = syncStatus;
    };
    dialogContent.querySelector('[data-sign-out]').onclick = () => {
      cloud.disconnect();
      showAccount();
    };
    return;
  }

  dialogContent.innerHTML = `
    <p>Si ya cuidas a Nolan en este dispositivo, crea aquí el código para llevarte tu partida al iPad.</p>
    <button class="button primary" type="button" data-create-code>Crear código con esta partida</button>
    <form class="account-form">
      <label class="account-field">Ya tengo un código<input name="code" type="text" autocapitalize="characters" spellcheck="false" autocomplete="off" required></label>
      <button class="button" type="submit">Entrar</button>
    </form>
    <p data-account-message role="status"></p>`;
  const create = dialogContent.querySelector('[data-create-code]');
  const signIn = dialogContent.querySelector('form');
  const status = dialogContent.querySelector('[data-account-message]');
  const submit = signIn.querySelector('button');
  async function connect(token) {
    create.disabled = submit.disabled = true;
    status.textContent = 'Conectando…';
    try {
      await cloud.connect(token);
      if (dialog.open && dialogContent.contains(status)) showAccount();
    } catch (error) {
      status.textContent = error.message || 'No se pudo conectar.';
    } finally {
      create.disabled = submit.disabled = false;
    }
  }
  create.onclick = () => void connect();
  signIn.onsubmit = (event) => {
    event.preventDefault();
    void connect(new FormData(signIn).get('code'));
  };
}

function showHelp(kind) {
  if (kind === 'float-help') {
    $('dialog-title').textContent = 'Ventana flotante';
    dialogContent.innerHTML = `<p>Abre el juego como página principal en Chrome o Microsoft Edge para usar este botón.</p>
      <p>En Windows también puedes instalar el juego como aplicación y fijar su ventana con
      <kbd>Win</kbd> + <kbd>Ctrl</kbd> + <kbd>T</kbd> si tienes activado Siempre visible en PowerToys.</p>
      <p><a href="https://learn.microsoft.com/es-es/windows/powertoys/always-on-top" target="_blank" rel="noopener">Siempre visible en PowerToys</a></p>`;
    return;
  }
  $('dialog-title').textContent = 'Instalar a Nolan';
  dialogContent.innerHTML = `<p>En Chrome o Microsoft Edge, abre el juego y usa el botón de instalación de la barra de direcciones
    o la opción <strong>Instalar esta página como aplicación</strong> en el menú.</p>
    <p>En Safari para iPad, toca <strong>Compartir</strong> y después <strong>Añadir a pantalla de inicio</strong>.</p>
    <p>Puedes llevarte la partida a otro dispositivo desde <strong>Cuenta</strong>.</p>`;
}

function openDialog(kind) {
  stopArcade?.();
  stopArcade = undefined;
  arcadeSession += 1;
  const handlers = { album: showAlbum, drawing: showDrawing, drawings: showDrawings, desk: showDesk, arcade: showArcade, account: showAccount };
  if (handlers[kind]) handlers[kind]();
  else showHelp(kind);
  dialog.setAttribute('aria-labelledby', 'dialog-title');
  if (!dialog.open) dialog.showModal();
}

async function openFloat() {
  decorEditor.cancel();
  if (floatingWindow && !floatingWindow.closed) {
    floatingWindow.focus();
    return;
  }
  if (!('documentPictureInPicture' in window)) {
    openDialog('float-help');
    return;
  }
  try {
    floatingWindow = await window.documentPictureInPicture.requestWindow({ width: 390, height: 390 });
  } catch {
    openDialog('float-help');
    return;
  }
  const floatingDocument = floatingWindow.document;
  floatingDocument.documentElement.lang = 'es';
  floatingDocument.documentElement.dataset.theme = document.documentElement.dataset.theme;
  floatingDocument.title = 'Nolan de bolsillo';
  const style = floatingDocument.createElement('link');
  style.rel = 'stylesheet';
  style.href = document.querySelector('link[rel=stylesheet]').href;
  floatingDocument.head.append(style);
  floatingDocument.body.className = 'pip-body';
  floatingDocument.body.append(device);
  actor.reconnect();
  roomCare.reconnect();
  $('floating-placeholder').hidden = false;
  floatButton.setAttribute('aria-pressed', 'true');
  floatingWindow.addEventListener('pagehide', () => {
    $('device-home').prepend(device);
    actor.reconnect();
    roomCare.reconnect();
    floatingWindow = undefined;
    $('floating-placeholder').hidden = true;
    floatButton.setAttribute('aria-pressed', 'false');
    render();
  }, { once: true });
  render();
}

$('meters').innerHTML = Object.entries(meters).map(([key, need]) => `<div class="meter ${key}">
  <span class="meter-label"><span data-icon="${need.icon}"></span>${need.label}</span>
  <progress id="meter-${key}" aria-label="${need.label}" max="100"></progress>
  <span id="value-${key}" class="meter-number" aria-hidden="true"></span>
</div>`).join('');

$('floating-meters').innerHTML = Object.entries(meters).map(([key, need]) => `<div class="small-meter ${key}">
  <span data-icon="${need.icon}" title="${need.label}"></span>
  <progress id="small-${key}" aria-label="${need.label}" max="100"></progress>
</div>`).join('');

function paintCarrier(stage) {
  paintCat(carrierCat, stage);
  paintCat(carrierReaching, stage, { pose: 'carrier-reach' });
}

const decorEditor = mountDecorEditor(device, {
  activeRoom: () => state.activeRoom?.id ?? 'studio',
  read: (scene) => (scene === 'corner' ? state.cornerStyle : state.roomStyle)?.pieces ?? null,
  readFixture: (scene, id) => (scene === 'corner' ? state.cornerStyle : state.roomStyle)?.[id] ?? (
    id === 'bed' ? { x: basketSpot.x, y: 100 - basketSpot.bottom } : { x: 85, y: 83 }
  ),
  previewFixture: (id, { x, y }) => {
    const element = id === 'bed' ? $('nap-basket') : litterBox;
    if (id === 'bed') {
      room.dataset.bedX = x;
      room.dataset.bedBottom = 100 - y;
    }
    element.style.left = `${x}%`;
    element.style.bottom = `${100 - y}%`;
  },
  save: (pieces, scene, { bed, litterBox }) => {
    change((current) => saveRoomStyle(current, pieces, Date.now(), scene, bed, litterBox));
    message('El cuarto se ha guardado.');
  },
  beforeOpen: () => {
    if (cleaning) setCleaning(false);
    roomCare.cancel();
    actor.hold();
    carrier.hidden = false;
    const stage = progress(state).stage;
    paintCarrier(stage);
    void spritesReady.then(() => { if (!carrier.hidden) paintCarrier(progress(state).stage); });
  },
  afterClose: () => {
    carrier.hidden = true;
    actor.resume();
  }
});

$('growth-stages').replaceChildren(...stages.map(({ title }) => {
  const item = document.createElement('li');
  item.textContent = title;
  return item;
}));
fillIcons(document);
renderTheme();
systemTheme.addEventListener('change', renderTheme);
themeButton.onclick = () => {
  chosenTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem(themeKey, chosenTheme); } catch { /* Keep this choice in memory. */ }
  renderTheme();
};
persist(state);
void spritesReady.then(() => {
  paintBasket($('nap-basket'));
  render();
});

const roomCare = mountRoomCare(device, feedback, actor, giveCare);
$('room-choice').onchange = (event) => {
  roomCare.cancel();
  if (cleaning) setCleaning(false);
  const scene = event.target.value;
  change((current) => chooseRoom(current, scene));
  message(scene === 'corner' ? 'Nolan está en el rincón de Tania.' : 'Nolan está en su estudio.');
};
cleanButton.onclick = cleanRoomLitter;
device.addEventListener('click', (event) => {
  if (cleaning && event.target.closest('[data-care]')) setCleaning(false);
}, true);
device.addEventListener('keydown', (event) => {
  if (cleaning && event.key === 'Escape') {
    setCleaning(false);
    cleanButton.focus();
  }
});
vetButton.onclick = takeNolanToVet;
document.querySelectorAll('[data-dialog]').forEach((button) => {
  button.onclick = () => openDialog(button.dataset.dialog);
});
dialog.addEventListener('close', () => {
  if (dialog.open) return;
  arcadeSession += 1;
  stopArcade?.();
  stopArcade = undefined;
  dialogContent.replaceChildren();
});
$('camera').onclick = () => takePhoto();
deskGallery.onclick = () => {
  window.focus();
  openDialog('desk');
};
floatButton.setAttribute('aria-label', 'Abrir ventana flotante');
floatButton.onclick = openFloat;
$('restore').onclick = $('return-window').onclick = () => floatingWindow?.close();
musicButtons.forEach((button) => {
  button.onclick = async () => {
    try {
      musicPlaying = await toggleMusic();
    } catch {
      message('La música no está disponible en este navegador.');
    }
    updateMusicButtons();
  };
});

function installed() { installButton.hidden = true; }
installButton.setAttribute('aria-label', 'Instalar Nolan');
if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) installed();
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
});
window.addEventListener('appinstalled', installed);
installButton.onclick = async () => {
  if (!installPrompt) {
    openDialog('install-help');
    return;
  }
  const event = installPrompt;
  installPrompt = undefined;
  try {
    await event.prompt();
    if ((await event.userChoice).outcome === 'accepted') installed();
  } catch {
    openDialog('install-help');
  }
};

window.addEventListener('storage', (event) => {
  if (cloud.restoreAcrossTabs(event) || event.key !== cloud.key()) return;
  state = readSave(event.newValue);
  render();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) render();
});
setInterval(render, 15_000);
void cloud.sync();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    installButton.title = 'Instalación sin conexión no disponible';
  });
}
