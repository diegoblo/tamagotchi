const paths = {
  paw: '<path fill="currentColor" stroke="none" d="M7.5 13c1.4-1.6 2.8-3 4.5-3s3.2 1.4 4.5 3c1.6 1.9 3.4 3.7 2.5 5.2-.8 1.5-3 1.4-5.3.8-1.1-.3-2.2-.3-3.4 0-2.3.6-4.5.7-5.3-.8-.9-1.5.9-3.3 2.5-5.2Z"/><ellipse fill="currentColor" stroke="none" cx="4.7" cy="9.5" rx="2" ry="2.6" transform="rotate(-25 4.7 9.5)"/><ellipse fill="currentColor" stroke="none" cx="9.4" cy="6" rx="2.1" ry="2.7"/><ellipse fill="currentColor" stroke="none" cx="14.7" cy="6" rx="2.1" ry="2.7"/><ellipse fill="currentColor" stroke="none" cx="19.3" cy="9.5" rx="2" ry="2.6" transform="rotate(25 19.3 9.5)"/>',
  brush: '<path d="M4 13h10a3 3 0 0 1 3 3v1H4a2 2 0 0 1-2-2v-.2A2 2 0 0 1 4 13Zm13 3 3.8-3.8a1.8 1.8 0 0 0-2.5-2.5l-3.5 3.5M5 17v3m3-3v3m3-3v3m3-3v3"/>',
  ball: '<circle cx="12" cy="12" r="8.5"/><path d="M7.5 4.9C9 10 14 15 19.1 16.5M4.6 8.5c2.1-.1 4.1-1 5.4-3M19.4 15.5c-2.3.2-4.1 1-5.4 3.4"/>',
  fish: '<path d="M3 12c3.1-4.1 8.2-5.4 11.9-2.1L21 6.5v11l-6.1-3.4C11.2 17.4 6.1 16.1 3 12Z"/><circle cx="8" cy="11.5" r=".65" fill="currentColor"/>',
  lamp: '<path d="M7 4h10l3 10H4L7 4Zm5 10v6m-5 0h10m.5-6v3"/>',
  sparkle: '<path d="M12 2.5 14.2 9l6.3 3-6.3 2.5L12 21l-2.3-6.5L3.5 12l6.2-3L12 2.5Z"/>',
  heart: '<path d="M20.7 5.5a4.5 4.5 0 0 0-6.4 0L12 7.8 9.7 5.5a4.5 4.5 0 0 0-6.4 6.4L12 20l8.7-8.1a4.5 4.5 0 0 0 0-6.4Z"/>',
  bowl: '<path d="M3 11h18l-2.2 7H5.2L3 11Zm2-1c0-2 2-3 4-2a3.3 3.3 0 0 1 6 0c2-1 4 0 4 2M8 15h8"/>',
  game: '<path d="M7.5 7h9a4 4 0 0 1 3.8 3l1.2 4.8c.7 2.8-1.9 4.8-4 3l-2.6-2.3H9.1L6.5 18c-2.1 1.8-4.7-.2-4-3L3.7 10a4 4 0 0 1 3.8-3Z"/><path d="M8 9.6v4.8M5.6 12h4.8m5.4 0h.1m3-1.6h.1"/>',
  moon: '<path d="M20 15.1A8.4 8.4 0 0 1 8.9 4a8.6 8.6 0 1 0 11.1 11.1Z"/><path d="M16 4v5m-2.5-2.5h5"/>',
  camera: '<path d="M4.5 7.5h3l1.6-2.6h5.8l1.6 2.6h3A1.5 1.5 0 0 1 21 9v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18V9a1.5 1.5 0 0 1 1.5-1.5Z"/><circle cx="12" cy="13.5" r="3.3"/>',
  sprout: '<path d="M12 21v-9M12 13C5 13 3 9.1 3 5.5c5.8 0 9 2.6 9 7.5Zm0 1c0-6 3.3-9.4 9-9.4 0 5.6-3 9.4-9 9.4Z"/>',
  pip: '<rect x="3" y="5" width="18" height="14" rx="2"/><rect x="12" y="11" width="6" height="5" rx=".7"/>',
  download: '<path d="M12 3.5v11m-4-4 4 4 4-4M5 15v4.5h14V15"/>',
  muted: '<path d="M3.5 9v6H7l4 4V5L7 9H3.5Zm11.5.5 5 5m0-5-5 5"/>',
  sound: '<path d="M3.5 9v6H7l4 4V5L7 9H3.5Zm11-.3a4.7 4.7 0 0 1 0 6.6M17 6.2a8.2 8.2 0 0 1 0 11.6"/>',
  pencil: '<path d="m14.7 5.3 4 4M4 20l4.8-1 11-11a1.7 1.7 0 0 0 0-2.4l-1.4-1.4a1.7 1.7 0 0 0-2.4 0L5 15.2 4 20Z"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  check: '<path d="m5 12 4 4 10-10"/>',
  lock: '<rect x="6" y="10" width="12" height="10" rx="2"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/>'
};

export const icon = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] ?? ''}</svg>`;

const sprites = new Image();
sprites.src = new URL('./assets/nolan.png', import.meta.url).href;
const motion = new Image();
motion.src = new URL('./assets/nolan-movimiento.png', import.meta.url).href;
export const spritesReady = Promise.allSettled([sprites.decode(), motion.decode()]);
const CELL = 144;
const motionColumns = { 'step-a': 0, 'step-b': 1, groom: 2, closed: 3 };

export function paintCat(canvas, stage, { pose = 'idle', facing = 1 } = {}) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const column = motionColumns[pose];
  const animated = Number.isInteger(column) && motion.naturalWidth;
  const image = animated ? motion : sprites;
  if (!image.naturalWidth) return;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (facing === -1) {
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(image, (animated ? column : stage) * CELL, animated ? stage * CELL : 0,
    CELL, CELL, 0, 0, canvas.width, canvas.height);
  ctx.restore();
}

let audio;
let musicTimer;
let step = 0;
const melody = [
  72, 0, 76, 79, 74, 0, 76, 0, 71, 0, 74, 76, 72, 0, 69, 0,
  72, 0, 76, 81, 79, 0, 76, 0, 74, 0, 71, 74, 72, 0, 0, 0
];
const chords = [48, 45, 50, 43];

function note(midi, start, duration, level, wave = 'sine') {
  if (!midi || !audio) return;
  const tone = audio.createOscillator();
  const volume = audio.createGain();
  tone.type = wave;
  tone.frequency.value = 440 * 2 ** ((midi - 69) / 12);
  volume.gain.setValueAtTime(.0001, start);
  volume.gain.exponentialRampToValueAtTime(level, start + .035);
  volume.gain.exponentialRampToValueAtTime(.0001, start + duration);
  tone.connect(volume).connect(audio.destination);
  tone.start(start);
  tone.stop(start + duration);
}

export async function toggleMusic() {
  if (musicTimer) {
    clearInterval(musicTimer);
    musicTimer = undefined;
    return false;
  }
  const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Audio) return false;
  audio ??= new Audio();
  await audio.resume();
  if (musicTimer) return true;
  step = 0;
  const tick = () => {
    const time = audio.currentTime + .025;
    note(melody[step], time, .45, .036, 'triangle');
    if (step % 4 === 0) note(chords[Math.floor(step / 8)], time, .65, .025);
    step = (step + 1) % melody.length;
  };
  tick();
  musicTimer = setInterval(tick, 285);
  return true;
}
