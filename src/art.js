const paths = {
  cloud: '<path d="M5.5 18h13a3.8 3.8 0 0 0 .1-7.5 6.6 6.6 0 0 0-12.5 1A3.3 3.3 0 1 0 5.5 18Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3m-3-7-2 2M7 17l-2 2m0-14 2 2m10 10 2 2"/>',
  horizon: '<path d="M2 17h20M6 17a6 6 0 1 1 12 0M12 3v3M4 8l2 2m12 0 2-2M6 21h12"/>',
  paw: '<path fill="currentColor" stroke="none" d="M7.5 13c1.4-1.6 2.8-3 4.5-3s3.2 1.4 4.5 3c1.6 1.9 3.4 3.7 2.5 5.2-.8 1.5-3 1.4-5.3.8-1.1-.3-2.2-.3-3.4 0-2.3.6-4.5.7-5.3-.8-.9-1.5.9-3.3 2.5-5.2Z"/><ellipse fill="currentColor" stroke="none" cx="4.7" cy="9.5" rx="2" ry="2.6" transform="rotate(-25 4.7 9.5)"/><ellipse fill="currentColor" stroke="none" cx="9.4" cy="6" rx="2.1" ry="2.7"/><ellipse fill="currentColor" stroke="none" cx="14.7" cy="6" rx="2.1" ry="2.7"/><ellipse fill="currentColor" stroke="none" cx="19.3" cy="9.5" rx="2" ry="2.6" transform="rotate(25 19.3 9.5)"/>',
  hand: '<path fill="var(--hand-fill,#fff4fa)" d="M7.3 13.2 6 8.7c-.3-1 .9-1.6 1.5-.8L10 11V4.4c0-1.6 2.2-1.6 2.2 0V10 5.3c0-1.5 2.1-1.5 2.1 0V10 6.7c0-1.5 2-1.5 2 0v3.7-1.6c0-1.4 2-1.4 2 0v6.2c0 3.4-2 5.3-5.3 5.3-2.8 0-4.1-1.2-5.7-3l-2.5-3c-.9-1.1.4-2.4 1.5-1.8l1 .7Z"/>',
  chicken: '<path d="M8.2 13.9c-1.1-1.7-.5-4.7 2-7.3 2.7-2.7 6.3-3.3 8.2-1.4 1.9 1.9 1.3 5.6-1.4 8.3-2.5 2.5-5.6 3.1-7.3 2l-2.1 2.1c.3.8 0 1.8-.6 2.4-.8.8-2.1.8-2.9 0-.5-.5-.7-1.1-.6-1.7-.6.1-1.2-.1-1.7-.6-.8-.8-.8-2.1 0-2.9.6-.6 1.5-.9 2.4-.6l2.1-2.1"/>',
  kibble: '<path d="m3 13 4-2 3 4-3 3-4-1v-4Zm9-5 4-2 3 3-1 4h-5l-1-5Zm2 9 4-2 3 3-2 4-4-1-1-4Z"/>',
  ball: '<circle cx="12" cy="12" r="8.5"/><path d="M7.5 4.9C9 10 14 15 19.1 16.5M4.6 8.5c2.1-.1 4.1-1 5.4-3M19.4 15.5c-2.3.2-4.1 1-5.4 3.4"/>',
  fish: '<path d="M3 12c3.1-4.1 8.2-5.4 11.9-2.1L21 6.5v11l-6.1-3.4C11.2 17.4 6.1 16.1 3 12Z"/><circle cx="8" cy="11.5" r=".65" fill="currentColor"/>',
  lamp: '<path d="M7 4h10l3 10H4L7 4Zm5 10v6m-5 0h10m.5-6v3"/>',
  sparkle: '<path d="M12 2.5 14.2 9l6.3 3-6.3 2.5L12 21l-2.3-6.5L3.5 12l6.2-3L12 2.5Z"/>',
  heart: '<path d="M20.7 5.5a4.5 4.5 0 0 0-6.4 0L12 7.8 9.7 5.5a4.5 4.5 0 0 0-6.4 6.4L12 20l8.7-8.1a4.5 4.5 0 0 0 0-6.4Z"/>',
  bowl: '<path d="M3 11h18l-2.2 7H5.2L3 11Zm2-1c0-2 2-3 4-2a3.3 3.3 0 0 1 6 0c2-1 4 0 4 2M8 15h8"/>',
  game: '<path d="M7.5 7h9a4 4 0 0 1 3.8 3l1.2 4.8c.7 2.8-1.9 4.8-4 3l-2.6-2.3H9.1L6.5 18c-2.1 1.8-4.7-.2-4-3L3.7 10a4 4 0 0 1 3.8-3Z"/><path d="M8 9.6v4.8M5.6 12h4.8m5.4 0h.1m3-1.6h.1"/>',
  moon: '<path d="M20 15.1A8.4 8.4 0 0 1 8.9 4a8.6 8.6 0 1 0 11.1 11.1Z"/><path d="M16 4v5m-2.5-2.5h5"/>',
  scoop: '<path d="m14 10 5.2-6.1a1.4 1.4 0 1 1 2.1 1.8L16 12m-5-3 6 5-4 5a4 4 0 0 1-5.7.5L4 16.8 11 9Zm.2 4.2L9 16m4.5-1-2.2 2.7"/>',
  brush: '<path fill="var(--hand-fill,#fff4fa)" d="m15 9 4.4-4.4a1.4 1.4 0 1 1 2 2L17 11m-5-3 6 6-5 5a3 3 0 0 1-4.2 0L7 17a3 3 0 0 1 0-4.2L12 8Z"/><path d="m7 13-3-1m2 4-3 1m5 1-1 3m4-1 1 2"/>',
  vet: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m-4 3.5v6m-3-3h6"/>',
  camera: '<path d="M4.5 7.5h3l1.6-2.6h5.8l1.6 2.6h3A1.5 1.5 0 0 1 21 9v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18V9a1.5 1.5 0 0 1 1.5-1.5Z"/><circle cx="12" cy="13.5" r="3.3"/>',
  sprout: '<path d="M12 21v-9M12 13C5 13 3 9.1 3 5.5c5.8 0 9 2.6 9 7.5Zm0 1c0-6 3.3-9.4 9-9.4 0 5.6-3 9.4-9 9.4Z"/>',
  pip: '<rect x="3" y="5" width="18" height="14" rx="2"/><rect x="12" y="11" width="6" height="5" rx=".7"/>',
  download: '<path d="M12 3.5v11m-4-4 4 4 4-4M5 15v4.5h14V15"/>',
  muted: '<path d="M3.5 9v6H7l4 4V5L7 9H3.5Zm11.5.5 5 5m0-5-5 5"/>',
  sound: '<path d="M3.5 9v6H7l4 4V5L7 9H3.5Zm11-.3a4.7 4.7 0 0 1 0 6.6M17 6.2a8.2 8.2 0 0 1 0 11.6"/>',
  pencil: '<path d="m14.7 5.3 4 4M4 20l4.8-1 11-11a1.7 1.7 0 0 0 0-2.4l-1.4-1.4a1.7 1.7 0 0 0-2.4 0L5 15.2 4 20Z"/>',
  artwork: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m4 16 5-5 5 5 3-3 3 3"/><circle cx="15.5" cy="8.5" r="1"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  check: '<path d="m5 12 4 4 10-10"/>',
  lock: '<rect x="6" y="10" width="12" height="10" rx="2"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/>'
};

export const icon = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] ?? ''}</svg>`;

const sprites = new Image();
sprites.src = new URL('./assets/nolan.png', document.baseURI).href;
const basket = new Image();
basket.src = new URL('./assets/nolan-cestita.png', document.baseURI).href;
const motion = new Image();
motion.src = new URL('./assets/nolan-movimiento.png', document.baseURI).href;
const special = new Image();
special.src = new URL('./assets/nolan-rascador.png', document.baseURI).href;
export const spritesReady = Promise.allSettled([sprites.decode(), motion.decode(), basket.decode(), special.decode()]);
const CELL = 144;
const motionColumns = { 'step-a': 0, 'step-b': 1, groom: 2, closed: 3 };

function frame(canvas, image, column, row = 0, facing = 1) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!image.naturalWidth) return;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (facing === -1) {
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(image, column * CELL, row * CELL, CELL, CELL, 0, 0, canvas.width, canvas.height);
  ctx.restore();
}

export function paintBasket(canvas) {
  frame(canvas, basket, 0);
}

export const litterPilePositions = [[20, 10], [31, 11], [11, 11]];

export function paintLitter(canvas, slots) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const fill = (color, x, y, width, height) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
  };
  fill('#35224180', 5, 21, 39, 3);
  fill('#312643', 3, 5, 42, 16);
  fill('#312643', 6, 3, 36, 20);
  fill('#6d5994', 6, 8, 36, 13);
  fill('#aa94d1', 4, 6, 40, 11);
  fill('#c4afe2', 7, 4, 34, 3);
  fill('#554263', 7, 7, 34, 8);
  fill('#d4a980', 8, 9, 32, 6);
  fill('#e9c79d', 9, 11, 30, 4);
  for (const [x, y] of [[11, 11], [17, 12], [23, 10], [29, 13], [36, 11]]) {
    fill('#be916d', x, y, 2, 1);
  }
  for (const index of slots) {
    const [x, y] = litterPilePositions[index];
    fill('#67402f', x, y + 2, 6, 2);
    fill('#67402f', x + 1, y + 1, 4, 2);
    fill('#a56945', x + 2, y, 2, 2);
  }
  fill('#c4afe2', 5, 15, 38, 2);
  fill('#9076ba', 7, 17, 34, 3);
  fill('#c4afe2', 20, 18, 8, 1);
}

export function paintCat(canvas, stage, { pose = 'idle', facing = 1 } = {}) {
  const specialRow = { 'climb-a': 0, 'climb-b': 1, 'tree-sleep': 2, 'carrier-reach': 3 }[pose];
  if (specialRow !== undefined && special.naturalWidth) {
    const size = special.naturalWidth / 4;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (facing === -1) { ctx.translate(canvas.width, 0); ctx.scale(-1, 1); }
    const offset = pose === 'tree-sleep' ? Math.round(canvas.height * .13) : 0;
    ctx.drawImage(special, size * stage, size * specialRow, size, size, 0, offset, canvas.width, canvas.height);
    ctx.restore();
    return;
  }
  const column = motionColumns[pose];
  if (pose === 'sleep' && basket.naturalWidth) frame(canvas, basket, stage + 1);
  else if (Number.isInteger(column) && motion.naturalWidth) frame(canvas, motion, column, stage, facing);
  else frame(canvas, sprites, stage, 0, facing);
}
