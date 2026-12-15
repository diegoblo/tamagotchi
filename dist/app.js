import { care, growthMood, mergeSaves, meter, needs, progress, readSave, stages } from './game.js?v=9';
import { icon, paintBasket, paintCat, spritesReady } from './art.js?v=9';
import { setMusicMood, toggleMusic } from './music.js?v=9';
import { mountRoomCare } from './room-care.js?v=9';
import { basketSpot, mountPetMotion } from './pet-motion.js?v=9';
import { mountCloud } from './cloud.js?v=9';
import { roomFrame, roomTime } from './lighting.js?v=9';
import { mountFlight } from './flight.js?v=9';

let floatingWindow;
const $ = (id) => document.getElementById(id) ?? floatingWindow?.document.getElementById(id);
const badge = $('stage-badge');
const pet = $('pet');
const room = $('room');
const actor = mountPetMotion(room, $('pet-wrap'), pet, updateNap);
const effect = $('pet-effect');
const feedback = $('pet-message');
const backdrop = $('backdrop');
const device = $('device');
const dialog = $('dialog');
const dialogContent = $('dialog-content');
const installButton = $('install');
const floatButton = $('float');
const dateFormat = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short' });
const arcadeKeys = Object.keys(needs);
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
  state = next;
  try {
    const serialized = JSON.stringify(state);
    const key = cloud.key();
    if (localStorage.getItem(key) !== serialized) localStorage.setItem(key, serialized);
    storageAvailable = true;
  } catch {
    storageAvailable = false;
  }
  render();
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

function render() {
  const { stage, today } = progress(state);
  const title = stages[stage].title;
  $('save-state').textContent = cloud.code() || storageAvailable ? syncStatus : 'Guardado no disponible';
  badge.textContent = title;
  room.dataset.stage = String(stage);
  pet.setAttribute('aria-label', `Nolan, gato ${title.toLowerCase()}`);
  actor.setStage(stage);
  const light = roomTime();
  $('clock').textContent = light.time;
  $('room-clock').setAttribute('aria-label', `Hora local ${light.time}. ${light.label}.`);
  if (room.dataset.phase !== light.phase) {
    room.dataset.phase = light.phase;
    backdrop.src = roomFrame(light.phase).src;
    $('clock-icon').innerHTML = icon(light.icon);
  }

  for (const [key, need] of Object.entries(needs)) {
    const value = meter(state, key);
    $(`meter-${key}`).value = value;
    $(`small-${key}`).value = value;
    $(`value-${key}`).textContent = `${value}%`;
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
  const count = state.photos.length;
  $('album-count').textContent = count ? `${count} ${count === 1 ? 'recuerdo' : 'recuerdos'}` : 'Guarda su primera foto';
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

function addPhoto(state, date, look) {
  const time = date.getTime();
  const id = globalThis.crypto?.randomUUID?.() ?? `${time}-${Math.random().toString(36).slice(2)}`;
  const photo = { id, time, stage: progress(state, date).stage, look, light: roomTime(date).phase };
  return { ...state, photos: [photo, ...state.photos].slice(0, 18) };
}

function giveCare(key, details) {
  if (key === 'rest') {
    actor.react(key);
    message('Nolan va hacia su cestita.');
    return;
  }
  recordCare(key, details);
}

function recordCare(key, details = {}, animate = true) {
  const date = new Date();
  let effect = details.symbol ?? needs[key].effect;
  let text = details.message ?? needs[key].message;
  change((current) => {
    const next = care(current, key, date);
    const stage = progress(next, date).stage;
    if (stage === progress(current, date).stage) return next;
    text = `¡Mira, Nolan ha crecido! Ahora es ${stages[stage].title.toLowerCase()}.`;
    effect = '✦';
    return addPhoto(next, date);
  });
  if (animate) actor.react(key);
  message(text, effect);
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

function updateNap(phase) {
  dreaming = phase === 'asleep';
  room.classList.toggle('sleeping', dreaming);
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

function drawPhoto(canvas, photo, print = false) {
  const context = canvas.getContext('2d');
  if (print) {
    context.fillStyle = '#fff8ef';
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  const edge = print ? 26 : 0;
  const w = canvas.width - 2 * edge;
  const h = Math.round(w * 2 / 3);
  const background = roomFrame(photo.light);
  if (background.complete && background.naturalWidth) {
    context.drawImage(background, edge, edge, w, h);
  } else {
    context.fillStyle = '#b890cc';
    context.fillRect(edge, edge, w, h);
  }
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 96;
  paintCat(sprite, photo.stage, photo.look ?? {});
  context.imageSmoothingEnabled = false;
  const size = w * .26;
  const x = Number.isFinite(photo.look?.x) ? Math.min(84, Math.max(16, photo.look.x)) / 100 : .5;
  const bottom = Number.isFinite(photo.look?.bottom) ? Math.min(20, Math.max(2, photo.look.bottom)) / 100 : .04;
  if (photo.look?.pose !== 'sleep') {
    const bed = document.createElement('canvas');
    bed.width = bed.height = 144;
    paintBasket(bed);
    context.drawImage(bed, edge + w * basketSpot.x / 100 - size / 2,
      edge + h * (1 - basketSpot.bottom / 100) - size, size, size);
  }
  context.drawImage(sprite, edge + w * x - size / 2, edge + h * (1 - bottom) - size, size, size);
  if (photo.look?.pose === 'sleep') {
    context.fillStyle = '#21104149';
    context.fillRect(edge, edge, w, h);
  }
  if (!print) return;
  context.fillStyle = '#513660';
  context.font = 'bold 22px monospace';
  context.fillText(`Nolan · ${stages[photo.stage].title}`, edge, h + 62);
  context.font = '18px monospace';
  context.fillText(dateFormat.format(photo.time), edge, h + 90);
}

function download(data, name) {
  const link = document.createElement('a');
  link.href = data;
  link.download = name;
  link.click();
}

function showAlbum() {
  $('dialog-title').textContent = 'Álbum de Polaroids';
  if (!state.photos.length) {
    dialogContent.innerHTML = '<p>La cámara del cuarto guarda tus Polaroids aquí. Nolan ya está posando.</p>';
    return;
  }
  dialogContent.innerHTML = '<div class="album-grid"></div>';
  const grid = dialogContent.firstElementChild;
  for (const photo of state.photos) {
    const card = document.createElement('figure');
    card.className = 'photo';
    card.innerHTML = `<canvas width="300" height="200" role="img"></canvas><figcaption>
      <span>${stages[photo.stage].title} · ${dateFormat.format(photo.time)}</span>
      <button class="icon-button" title="Descargar Polaroid" aria-label="Descargar Polaroid">${icon('download')}</button></figcaption>`;
    const preview = card.querySelector('canvas');
    preview.setAttribute('aria-label', `Polaroid de Nolan, etapa ${stages[photo.stage].title}`);
    void Promise.allSettled([spritesReady, roomFrame(photo.light).decode()]).then(() => drawPhoto(preview, photo));
    grid.append(card);
    card.querySelector('button').onclick = async () => {
      await Promise.allSettled([spritesReady, roomFrame(photo.light).decode()]);
      const print = document.createElement('canvas');
      print.width = 600;
      print.height = 476;
      drawPhoto(print, photo, true);
      download(print.toDataURL(), `nolan-${photo.id}.png`);
    };
  }
}

function showDrawing() {
  $('dialog-title').textContent = 'Bloc de Tania';
  dialogContent.innerHTML = `<p>Usa el ratón, un dedo o el lápiz del iPad. Tu último dibujo se queda aquí.</p>
    <canvas id="sketch" width="640" height="350" aria-label="Lienzo para dibujar"></canvas>
    <div class="palette" aria-label="Colores"></div>
    <div class="dialog-actions">
      <button class="button" type="button" data-clear>Limpiar lienzo</button>
      <button class="button" type="button" data-export>${icon('download')} Descargar</button>
      <span role="status" data-sketch-feedback></span>
    </div>`;
  const sketch = $('sketch');
  const context = sketch.getContext('2d');
  const palette = dialogContent.querySelector('.palette');
  const status = dialogContent.querySelector('[data-sketch-feedback]');
  let stroke = '#64459d';
  let active;
  let previous;
  let changed = false;
  if (state.drawing) {
    const saved = new Image();
    saved.onload = () => { if (!changed) context.drawImage(saved, 0, 0); };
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
    changed = true;
    context.strokeStyle = stroke;
    context.lineWidth = Math.max(2.5, pressure * 12);
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(...from);
    context.lineTo(...to);
    context.stroke();
  }

  sketch.onpointerdown = (event) => {
    if (active !== undefined || event.button !== 0) return;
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
    status.textContent = storageAvailable ? 'Guardado' : 'Solo en esta sesión';
  };
  dialogContent.querySelector('[data-clear]').onclick = () => {
    changed = true;
    context.clearRect(0, 0, sketch.width, sketch.height);
    change((current) => ({ ...current, drawing: '', drawingUpdated: Date.now() }));
    status.textContent = 'Lienzo limpio';
  };
  dialogContent.querySelector('[data-export]').onclick = () => download(sketch.toDataURL(), 'dibujo-de-tania.png');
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
  const handlers = { album: showAlbum, drawing: showDrawing, arcade: showArcade, account: showAccount };
  if (handlers[kind]) handlers[kind]();
  else showHelp(kind);
  dialog.setAttribute('aria-labelledby', 'dialog-title');
  dialog.showModal();
}

async function openFloat() {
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

$('meters').innerHTML = Object.entries(needs).map(([key, need]) => `<div class="meter ${key}">
  <span class="meter-label"><span data-icon="${need.icon}"></span>${need.label}</span>
  <progress id="meter-${key}" aria-label="${need.label}" max="100"></progress>
  <span id="value-${key}" class="meter-number" aria-hidden="true"></span>
</div>`).join('');

$('floating-meters').innerHTML = Object.entries(needs).map(([key, need]) => `<div class="small-meter ${key}">
  <span data-icon="${need.icon}" title="${need.label}"></span>
  <progress id="small-${key}" aria-label="${need.label}" max="100"></progress>
</div>`).join('');

fillIcons(document);
render();
void spritesReady.then(() => {
  paintBasket($('nap-basket'));
  render();
});

const roomCare = mountRoomCare(device, feedback, actor, giveCare);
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
