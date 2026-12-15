import { SAVE_KEY, TARGET, care, meter, needs, progress, readSave, stages } from './game.js';
import { icon, paintCat, spritesReady, toggleMusic } from './art.js';

let floatingWindow;
const $ = (id) => document.getElementById(id) ?? floatingWindow?.document.getElementById(id);
const badge = $('stage-badge');
const pet = $('pet');
const room = $('room');
const effect = $('pet-effect');
const feedback = $('pet-message');
const backdrop = $('backdrop');
const device = $('device');
const dialog = $('dialog');
const dialogContent = $('dialog-content');
const installButton = $('install');
const floatButton = $('float');
const dateFormat = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short' });
const clockFormat = new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit' });
const arcadeKeys = Object.keys(needs);

let state = readSave();
let storageAvailable = true;
let installPrompt;
let lastAction = 0;
let arcadeSession = 0;

try {
  state = readSave(localStorage.getItem(SAVE_KEY));
  if (!localStorage.getItem(SAVE_KEY)) localStorage.setItem(SAVE_KEY, JSON.stringify(state));
} catch {
  storageAvailable = false;
}

function change(update) {
  try {
    if (storageAvailable) state = readSave(localStorage.getItem(SAVE_KEY));
    state = update(state);
    if (storageAvailable) localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    storageAvailable = false;
  }
  render();
}

function fillIcons(root) {
  root.querySelectorAll('[data-icon]').forEach((el) => { el.innerHTML = icon(el.dataset.icon); });
}

function render() {
  const { stage, total, today } = progress(state);
  const title = stages[stage].title;
  $('save-state').textContent = storageAvailable ? 'Partida local' : 'Guardado no disponible';
  badge.textContent = title;
  pet.setAttribute('aria-label', `Nolan, gato ${title.toLowerCase()}`);
  paintCat(pet, stage);
  $('clock').textContent = clockFormat.format(new Date());

  for (const [key, need] of Object.entries(needs)) {
    const value = meter(state, key);
    $(`meter-${key}`).value = value;
    $(`small-${key}`).value = value;
    $(`value-${key}`).textContent = `${value}%`;
    const action = device.querySelector(`[data-care="${key}"]`);
    action.classList.toggle('cared-today', today.includes(key));
    action.title = today.includes(key) ? 'Cuidado hecho hoy. Puedes repetirlo.' : 'Cuenta como cuidado de hoy';
    action.setAttribute('aria-label', `${action.textContent.trim()}${today.includes(key) ? ', cuidado hecho hoy' : ''}`);
  }
  const done = today.length >= 2;
  const daily = $('daily');
  daily.textContent = done ? '✓ Día de cuidados completado' : `Hoy · ${today.length} de 2 cuidados distintos`;
  daily.classList.toggle('done', done);

  $('growth-count').textContent = `${total} / ${TARGET} días`;
  $('stages').innerHTML = stages.map(({ title, day }, index) => {
    const current = index === stage;
    const symbol = current ? 'paw' : index < stage ? 'check' : 'lock';
    const when = current ? 'Ahora' : day === 0 ? 'Inicio' : `Día ${day}`;
    return `<li${current ? ' class="current" aria-current="step"' : ''}>
      <span class="stage-dot">${icon(symbol)}</span><span>${title}</span><span class="stage-day">${when}</span>
    </li>`;
  }).join('');
  $('growth-hint').textContent = stage === stages.length - 1
    ? 'Nolan ya es adulto. Seguirá aquí contigo.'
    : 'Dos cuidados distintos hacen que el día cuente.';
  const count = state.photos.length;
  $('album-count').textContent = count ? `${count} ${count === 1 ? 'recuerdo' : 'recuerdos'}` : 'Guarda su primera foto';
}

function message(text, symbol = '', animation = 'react') {
  feedback.textContent = text;
  if (!symbol) return;
  effect.classList.remove('active');
  pet.classList.remove('react', 'resting');
  room.classList.remove('flash');
  void pet.offsetWidth;
  effect.textContent = symbol;
  effect.classList.add('active');
  pet.classList.add(animation);
}

function giveCare(key) {
  if (Date.now() - lastAction < 240) return;
  lastAction = Date.now();
  const before = progress(state);
  change((current) => care(current, key));
  const after = progress(state);
  const grown = after.stage > before.stage;
  if (grown) takePhoto(false);
  let text = needs[key].message;
  if (grown) text = `¡Nolan ha crecido! Etapa: ${stages[after.stage].title}.`;
  else if (after.total > before.total) text = '¡Ya cuenta el día de hoy! ♥';
  message(text, grown ? '✦' : needs[key].effect, key === 'rest' ? 'resting' : 'react');
}

function takePhoto(announce = true) {
  const time = Date.now();
  const id = globalThis.crypto?.randomUUID?.() ?? `${time}-${Math.random().toString(36).slice(2)}`;
  change((current) => ({
    ...current,
    photos: [{ id, time, stage: progress(current).stage }, ...current.photos].slice(0, 18)
  }));
  if (!announce) return;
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
  if (backdrop.complete && backdrop.naturalWidth) {
    context.drawImage(backdrop, edge, edge, w, h);
  } else {
    context.fillStyle = '#b890cc';
    context.fillRect(edge, edge, w, h);
  }
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 96;
  paintCat(sprite, photo.stage);
  context.imageSmoothingEnabled = false;
  const size = w * .26;
  context.drawImage(sprite, edge + (w - size) / 2, edge + h - size - h * .04, size, size);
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
    void spritesReady.then(() => drawPhoto(preview, photo));
    grid.append(card);
    card.querySelector('button').onclick = async () => {
      await spritesReady;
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
    change((current) => ({ ...current, drawing: sketch.toDataURL() }));
    status.textContent = storageAvailable ? 'Guardado' : 'Solo en esta sesión';
  };
  dialogContent.querySelector('[data-clear]').onclick = () => {
    changed = true;
    context.clearRect(0, 0, sketch.width, sketch.height);
    change((current) => ({ ...current, drawing: '' }));
    status.textContent = 'Lienzo limpio';
  };
  dialogContent.querySelector('[data-export]').onclick = () => download(sketch.toDataURL(), 'dibujo-de-tania.png');
}

function showArcade() {
  $('dialog-title').textContent = 'Arcade · Sigue la huella';
  dialogContent.innerHTML = `<p>Mira qué teclas se iluminan y repite la secuencia.</p>
    <p data-game-status role="status">Tu récord: ${state.arcadeBest}</p>
    <div class="arcade-grid">${arcadeKeys.map((key) => (
      `<button class="arcade-pad ${key}" aria-label="${needs[key].label}" type="button" disabled>${icon(needs[key].icon)}</button>`
    )).join('')}</div>
    <div class="dialog-actions"><button class="button primary" type="button" data-start>Empezar partida</button></div>`;
  const start = dialogContent.querySelector('[data-start]');
  const status = dialogContent.querySelector('[data-game-status]');
  const pads = [...dialogContent.querySelectorAll('.arcade-pad')];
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
    <p>Tu partida se guarda en el navegador o aplicación que uses en este dispositivo.</p>`;
}

function openDialog(kind) {
  const handlers = { album: showAlbum, drawing: showDrawing, arcade: showArcade };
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
  style.href = new URL('./styles.css', document.baseURI).href;
  floatingDocument.head.append(style);
  floatingDocument.body.className = 'pip-body';
  // Paths must keep the original origin when the node moves to about:blank.
  backdrop.src = new URL('./assets/cuarto.jpg', document.baseURI).href;
  floatingDocument.body.append(device);
  $('floating-placeholder').hidden = false;
  floatButton.setAttribute('aria-pressed', 'true');
  floatingWindow.addEventListener('pagehide', () => {
    $('device-home').prepend(device);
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
void spritesReady.then(render);

document.querySelectorAll('[data-care]').forEach((button) => {
  button.onclick = () => giveCare(button.dataset.care);
});
document.querySelectorAll('[data-dialog]').forEach((button) => {
  button.onclick = () => openDialog(button.dataset.dialog);
});
dialog.addEventListener('close', () => {
  arcadeSession += 1;
  dialogContent.replaceChildren();
});
$('camera').onclick = () => takePhoto();
floatButton.setAttribute('aria-label', 'Abrir ventana flotante');
floatButton.onclick = openFloat;
$('restore').onclick = $('return-window').onclick = () => floatingWindow?.close();
$('sound').onclick = async () => {
  let playing = false;
  try {
    playing = await toggleMusic();
  } catch {
    message('La música no está disponible en este navegador.');
  }
  $('sound').setAttribute('aria-pressed', String(playing));
  $('sound').setAttribute('aria-label', playing ? 'Pausar música' : 'Activar música');
  $('sound').firstElementChild.innerHTML = icon(playing ? 'sound' : 'muted');
};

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
  if (event.key !== SAVE_KEY) return;
  state = readSave(event.newValue);
  render();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) render();
});
setInterval(render, 30_000);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    installButton.title = 'Instalación sin conexión no disponible';
  });
}
