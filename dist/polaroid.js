import { paintBasket, paintCat, spritesReady } from './art.js?v=27';
import { roomFrame } from './lighting.js?v=27';
import { basketSpot } from './pet-motion.js?v=27';
import { paintDecor, prepareDecor } from './decor-art.js?v=27';

const marker = {
  '0': 'M5 1C2 1 1 5 1 9s1 6 4 6 4-4 4-8-1-6-4-6Z',
  '1': 'm2 5 4-4-1 14',
  '2': 'M1 4c2-4 8-4 8 0 0 3-5 7-8 11l8-1',
  '3': 'M1 3c5-4 11-2 6 2L4 7c7-1 6 7 0 8l-3-1',
  '4': 'M7 1 1 10l9-1M7 5l-1 10',
  '5': 'm9 1-7 1-1 6c5-3 9-1 8 3-1 4-5 5-8 3',
  '6': 'M8 1C4 1 1 6 1 11c0 5 7 6 8 0 1-4-5-5-8-1',
  '7': 'm1 2 9-1c-4 5-6 10-7 14',
  '8': 'M5 8C-1 5 2 1 6 1c6 0 3 6-1 7-7 3-4 8 1 7 6-1 4-5-1-7Z',
  '9': 'M8 8C4 11 0 8 1 4c1-5 9-4 8 2-1 5-3 9-7 9',
  '/': 'M8 1 1 15',
  ':': 'M5 5h.2M4.6 11h.2'
};

export function photoDate(photo) {
  const local = Number.isInteger(photo.offset) && Math.abs(photo.offset) <= 14 * 60;
  const date = new Date(photo.time - (local ? photo.offset * 60_000 : 0));
  const read = (part) => date[`get${local ? 'UTC' : ''}${part}`]();
  const pad = (value) => String(value).padStart(2, '0');
  return `${pad(read('Date'))}/${pad(read('Month') + 1)}/${read('FullYear')}  ${pad(read('Hours'))}:${pad(read('Minutes'))}`;
}

function writeMarker(ctx, text) {
  ctx.save();
  ctx.translate(39, 615);
  ctx.rotate(-.021);
  ctx.scale(2.55, 2.55);
  ctx.strokeStyle = '#342440';
  ctx.lineWidth = 1.65;
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const [index, letter] of [...text].entries()) {
    if (marker[letter]) {
      ctx.save();
      ctx.translate(0, [0, .6, -.35, .3][index % 4]);
      ctx.rotate([.02, -.04, 0, .055][index % 4]);
      ctx.stroke(new Path2D(marker[letter]));
      ctx.restore();
    }
    ctx.translate(letter === ' ' || letter === ':' ? 7 : 12, 0);
  }
  ctx.restore();
}

function paintPhoto(canvas, photo, background) {
  const ctx = canvas.getContext('2d');
  const margin = 26;
  const size = 548;
  const x = Number.isFinite(photo.look?.x) ? Math.min(84, Math.max(16, photo.look.x)) / 100 : .5;
  const bottom = Number.isFinite(photo.look?.bottom) ? Math.min(20, Math.max(2, photo.look.bottom)) / 100 : .04;
  const aspect = background.naturalWidth ? background.naturalWidth / background.naturalHeight : 1.5;
  const crop = Math.min(1, 1 / aspect);
  const left = Math.max(0, Math.min(1 - crop, x - crop / 2));
  const spriteSize = size * .29;

  ctx.fillStyle = '#fff8ed';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.beginPath();
  ctx.rect(margin, margin, size, size);
  ctx.clip();
  if (background.naturalWidth) {
    if (photo.decor && photo.light === 'night') ctx.filter = 'brightness(.59) saturate(.72) hue-rotate(15deg)';
    const height = Math.min(background.naturalHeight, background.naturalWidth);
    ctx.drawImage(background, left * background.naturalWidth, background.naturalHeight - height,
      crop * background.naturalWidth, height, margin, margin, size, size);
    ctx.filter = 'none';
  } else {
    ctx.fillStyle = '#b890cc';
    ctx.fillRect(margin, margin, size, size);
  }

  function stamp(image, position, level) {
    ctx.drawImage(image, margin + size * (position - left) / crop - spriteSize / 2,
      margin + size * (1 - level) - spriteSize, spriteSize, spriteSize);
  }
  const sprite = canvas.ownerDocument.createElement('canvas');
  sprite.width = sprite.height = 144;
  ctx.imageSmoothingEnabled = false;
  if (Array.isArray(photo.decor)) paintDecor(ctx, photo.decor, { margin, size, crop, left });
  if (photo.look?.pose !== 'sleep') {
    paintBasket(sprite);
    const bed = photo.bed ?? { x: basketSpot.x, y: 100 - basketSpot.bottom };
    stamp(sprite, bed.x / 100, 1 - bed.y / 100);
  }
  paintCat(sprite, photo.stage, photo.look ?? {});
  stamp(sprite, x, bottom);
  if (photo.look?.pose === 'sleep') {
    ctx.fillStyle = '#21104149';
    ctx.fillRect(margin, margin, size, size);
  }
  ctx.restore();
  writeMarker(ctx, photoDate(photo));
}

export function makePolaroid(document, photo) {
  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 682;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `Polaroid de Nolan del ${photoDate(photo).replace(/  /, ' a las ')}`);
  const background = roomFrame(photo.light, Array.isArray(photo.decor), photo.room);
  paintPhoto(canvas, photo, background);
  const ready = Promise.allSettled([spritesReady, background.decode(), prepareDecor(Array.isArray(photo.decor) ? photo.decor : [])])
    .then(() => paintPhoto(canvas, photo, background));
  return { canvas, ready };
}
