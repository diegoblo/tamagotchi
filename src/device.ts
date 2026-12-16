import { keys, care, chooseRoom, litterContents, litterStatus, needs, progress, saveRoomStyle, scoopLitter, stages, visitVet } from './game.ts';
import { icon, litterPilePositions, paintBasket, paintCat, paintLitter, spritesReady } from './art.js';
import { setMusicMood, toggleMusic } from './music.js';
import { mountRoomCare } from './room-care.js';
import { basketSpot, mountPetMotion } from './pet-motion.js';
import { roomTime } from './lighting.ts';
import { makePolaroid } from './polaroid.js';
import { mountDecorEditor } from './decor-editor.js';
import { starterCorner } from './decor-art.js';
import { change, getSnapshot, subscribe } from './store.ts';
import { keepsakeId } from './photos.js';

import type { Care, Save, Room, Photo, Drawing, Piece, Position } from './game.ts';
import type { Panel } from './Dialog.tsx';

type CareDetails = { symbol?: string; message?: string; drop?: number };
type Fixture = "bed" | "litterBox";
interface InstallEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}
declare global {
  interface Window {
    documentPictureInPicture?: { requestWindow(options: { width: number; height: number }): Promise<Window> };
  }
}

let controller: { giveCare(key: Care): void; message(text: string): void };
export function rewardPlay() { controller.giveCare("play"); }
export function describePin(pinned: boolean) {
  controller.message(pinned ? 'Ya está colgado sobre el escritorio.' : 'Recuerdo descolgado.');
}

// Canvas, pointer events and the floating window share one device for the lifetime of the page.
export function mountDevice(openDialog: (panel: Panel) => void) {
  if (controller) return;
  controller = { giveCare, message };
  let floatingWindow: Window | undefined;
  function $(id: string) {
    const element = document.getElementById(id) ?? floatingWindow?.document.getElementById(id);
    if (!element) throw new Error("Missing device element: " + id);
    return element;
  }

  const pet = $('pet');
  const room = $('room');
  const actor = mountPetMotion(room, $('pet-wrap'), pet, updateNap);
  const effect = $('pet-effect');
  const feedback = $('pet-message');

  const litterBox = $('litter-box');
  const litterDrops = $('litter-drops');
  const dropSlots: (number | null)[] = [null, null, null];
  let lastLitterCheck = 0;
  let arrivingDrop: number | undefined;
  let cleaning = false;
  const litterLabel = $('litter-status');
  const cleanButton = $('clean');
  const vetButton = $('vet');
  const carrier = $('decor-carrier');
  const carrierCat = $('carrier-cat');
  const carrierReaching = $('carrier-reaching');
  const themeButton = $('theme');
  const device = $('device');

  const installButton = $('install');
  const floatButton = $('float');
  const deskGallery = $('desk-gallery');
  let deskItems: string[] = [];

  const themeKey = 'nolan-de-bolsillo.theme';
  const systemTheme = matchMedia('(prefers-color-scheme: dark)');
  let chosenTheme: string | null = null;
  try { chosenTheme = localStorage.getItem(themeKey); } catch { /* Use the system theme. */ }

  let state = getSnapshot().save;
  let installPrompt: InstallEvent | undefined;
  let musicPlaying = false;
  let dreaming = false;
  const musicButtons = [$('sound'), $('floating-sound')];

  function renderTheme() {
    const dark = chosenTheme ? chosenTheme === 'dark' : systemTheme.matches;
    const theme = dark ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;
    if (floatingWindow) floatingWindow.document.documentElement.dataset.theme = theme;
    themeButton.setAttribute('aria-pressed', String(dark));
    themeButton.firstElementChild!.innerHTML = icon(dark ? 'sun' : 'moon');
    document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = dark ? '#181323' : '#f5f0ff';
  }

  function render() {
    state = getSnapshot().save;
    const { stage, today } = progress(state);
    actor.setStage(stage);
    if (!carrier.hidden) paintCarrier(stage);
    renderLitter(today.includes('clean'));
    renderDesk();
    decorEditor.render();
    actor.setTree(room.dataset.scene === 'corner' ? room.querySelector('[data-decor-object="cat-tree"]') : null);

    for (const key of keys) {
      const action = device.querySelector<HTMLButtonElement>("[data-care=" + key + "]")!;
      action.classList.toggle('cared-today', today.includes(key));
      if (key === 'rest' && $('rest-label').textContent === 'Despertar') {
        action.title = 'Despertar a Nolan';
        action.setAttribute('aria-label', 'Despertar a Nolan');
      } else {
        action.title = today.includes(key) ? 'Cuidado hecho hoy. Puedes repetirlo.' : 'Elegir este cuidado';
        action.setAttribute('aria-label', `${action.textContent!.trim()}${today.includes(key) ? ', cuidado hecho hoy' : ''}`);
      }
    }

  }
  function renderLitter(cleanedToday: boolean) {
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

    const previous = dropSlots.join(',');
    dropSlots.forEach((drop, index) => { if (drop !== null && !visible.includes(drop)) dropSlots[index] = null; });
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

  function message(text: string, symbol = '') {
    feedback.textContent = text;
    if (!symbol) return;
    effect.classList.remove('active');
    room.classList.remove('flash');
    void pet.offsetWidth;
    effect.textContent = symbol;
    effect.classList.add('active');
  }

  function addPhoto(state: Save, date: Date, look?: Photo['look']) {
    const photo: Photo = {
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

  function giveCare(key: Care | 'brush', details?: CareDetails) {
    if (key === 'rest') {
      actor.react(key);
      message('Nolan va hacia su cestita.');
      return;
    }
    recordCare(key === 'brush' ? 'love' : key, details);
  }

  function recordCare(key: Care, details: CareDetails = {}, animate = true) {
    const date = new Date();
    let effect = details.symbol ?? (key === 'clean' ? '✦' : needs[key].effect);
    let text = details.message ?? (key === 'clean' ? '¡Arenero limpio!' : needs[key].message);
    change((current) => {
      const next = key === 'clean' ? scoopLitter(current, details.drop!, date) : care(current, key, date);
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

  function setCleaning(active: boolean) {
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
      button.firstElementChild!.innerHTML = icon(musicPlaying ? 'sound' : 'muted');
    }
  }

  function updateNap(phase: string, source = 'bed') {
    if (source === 'tree') {
      $('rest-label').textContent = phase === 'asleep' ? 'Despertar' : 'Siesta';
      device.querySelector('[data-care=rest]')!.setAttribute('aria-pressed', String(phase === 'asleep'));
      if (phase === 'asleep') message('Nolan se ha acurrucado en una cestita del rascador.');
      else render();
      return;
    }
    dreaming = phase === 'asleep';
    room.classList.toggle('sleeping', dreaming);
    room.dataset.napPlace = dreaming ? source : '';
    $('rest-label').textContent = phase === 'awake' ? 'Siesta' : 'Despertar';
    device.querySelector('[data-care=rest]')!.setAttribute('aria-pressed', String(phase !== 'awake'));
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

  function keepsakePreview(item: Photo | Drawing) {
    if (!('image' in item)) {
      const { canvas, ready } = makePolaroid(document, item);
      return { element: canvas, ready };
    }
    const image = document.createElement('img');
    image.src = item.image;
    image.alt = 'Dibujo de Tania';
    return { element: image, ready: image.decode() };
  }

  function renderDesk() {
    const items = Object.entries(state.desk).flatMap(([kind, slot]) =>
      slot?.item ? [[kind, slot.item] as const] : []);
    const ids = items.map(([kind, item]) => `${kind}:${item.id}`);
    if (ids.length === deskItems.length && ids.every((id, index) => id === deskItems[index])) return;
    deskItems = ids;
    deskGallery.hidden = !items.length;
    deskGallery.replaceChildren(...items.map(([kind, item]) => {
      const preview = keepsakePreview(item);
      void preview.ready.catch(() => undefined);
      const frame = document.createElement('span');
      frame.className = 'desk-paper';
      frame.dataset.kind = kind;
      frame.setAttribute('aria-hidden', 'true');
      frame.append(preview.element);
      return frame;
    }));
  }

  async function openFloat() {
    decorEditor.cancel();
    if (floatingWindow && !floatingWindow.closed) {
      floatingWindow.focus();
      return;
    }
    if (!window.documentPictureInPicture) {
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
    for (const sheet of document.querySelectorAll('link[rel=stylesheet], style')) {
      floatingDocument.head.append(sheet.cloneNode(true));
    }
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

  function paintCarrier(stage: number) {
    paintCat(carrierCat, stage);
    paintCat(carrierReaching, stage, { pose: 'carrier-reach' });
  }

  const decorEditor = mountDecorEditor(device, {
    activeRoom: () => state.activeRoom?.id ?? 'studio',
    read: (scene: Room) => (scene === 'corner' ? state.cornerStyle : state.roomStyle)?.pieces ?? null,
    readFixture: (scene: Room, id: Fixture) => (scene === 'corner' ? state.cornerStyle : state.roomStyle)?.[id] ?? (
      id === 'bed' ? { x: basketSpot.x, y: 100 - basketSpot.bottom } : { x: 85, y: 83 }
    ),
    previewFixture: (id: Fixture, { x, y }: Position) => {
      const element = id === 'bed' ? $('nap-basket') : litterBox;
      if (id === 'bed') {
        room.dataset.bedX = String(x);
        room.dataset.bedBottom = String(100 - y);
      }
      element.style.left = `${x}%`;
      element.style.bottom = `${100 - y}%`;
    },
    save: (pieces: Piece[] | null, scene: Room, { bed, litterBox }: Record<Fixture, Position>) => {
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

  renderTheme();
  systemTheme.addEventListener('change', renderTheme);
  themeButton.onclick = () => {
    chosenTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(themeKey, chosenTheme); } catch { /* Keep this choice in memory. */ }
    renderTheme();
  };
  subscribe(render);
  render();
  void spritesReady.then(() => {
    paintBasket($('nap-basket'));
    render();
  });

  const roomCare = mountRoomCare(device, feedback, actor, giveCare);
  $('room-choice').onchange = (event) => {
    roomCare.cancel();
    if (cleaning) setCleaning(false);
    const scene = (event.target as HTMLSelectElement).value === 'corner' ? 'corner' : 'studio';
    change((current) => chooseRoom(current, scene));
    message(scene === 'corner' ? 'Nolan está en el rincón de Tania.' : 'Nolan está en su estudio.');
  };
  cleanButton.onclick = cleanRoomLitter;
  device.addEventListener('click', (event) => {
    if (cleaning && (event.target as Element).closest('[data-care]')) setCleaning(false);
  }, true);
  device.addEventListener('keydown', (event) => {
    if (cleaning && event.key === 'Escape') {
      setCleaning(false);
      cleanButton.focus();
    }
  });
  vetButton.onclick = takeNolanToVet;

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
  if (matchMedia('(display-mode: standalone)').matches || ('standalone' in navigator && navigator.standalone)) installed();
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt = event as InstallEvent;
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

  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      installButton.title = 'Instalación sin conexión no disponible';
    });
  }
}
