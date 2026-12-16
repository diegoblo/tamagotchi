export const decorGroups = {
  furniture: 'Muebles', accents: 'Detalles', winter: 'Navidad'
};

const furniture = [
  ['desk', 'Escritorio de madera', 33], ['chair', 'Sillón lila', 18],
  ['bookcase', 'Librería', 16], ['sideboard', 'Cómoda rosa', 21],
  ['rug', 'Alfombra lavanda', 40], ['pouf', 'Puf de menta', 14],
  ['stool', 'Silla de escritorio', 12], ['mirror', 'Espejo de pie', 11],
  ['monstera', 'Monstera', 13], ['hortensia', 'Hortensias', 13],
  ['lamp', 'Lámpara de pie', 10], ['books', 'Pila de libros', 10],
  ['painting', 'Cuadro del atardecer', 13], ['shelf', 'Estante con libros', 19],
  ['record-player', 'Tocadiscos', 14], ['nightlight', 'Luz de estrella', 10]
];
const winter = [
  ['fir', 'Árbol con luces', 23], ['gifts', 'Regalos', 17], ['wreath', 'Corona de Navidad', 14],
  ['lights', 'Tira de luces', 26], ['stocking', 'Calcetín navideño', 9], ['snowman', 'Muñeco de nieve', 12],
  ['garland', 'Guirnalda de abeto', 24], ['gingerbread', 'Casita de jengibre', 12], ['candles', 'Velas con acebo', 12]
];

export const decorCatalog = Object.fromEntries([...furniture, ...winter].map(([type, label, width], index) => {
  const isWinter = index >= furniture.length;
  return [type, {
    label, width, group: isWinter ? 'winter' : index < 8 ? 'furniture' : 'accents',
    atlas: type === 'stool' ? 'deskChair' : isWinter ? 'winter' : 'furniture',
    cell: type === 'stool' ? 0 : isWinter ? index - furniture.length : index
  }];
}));

export const starterDecor = [
  ['rug', 50, 93, 1.15], ['bookcase', 12, 72, .9], ['desk', 79, 74, 1.1],
  ['stool', 73, 82, 1], ['painting', 86, 33, 1.02], ['shelf', 70, 28, .9],
  ['hortensia', 33, 45, .8], ['lamp', 58, 72, .9]
].map(([type, x, y, scale]) => ({ id: `base-${type}`, type, x, y, scale, flip: false }));

const atlases = {
  furniture: { path: './assets/decor-muebles.png', columns: 4 },
  deskChair: { path: './assets/silla-escritorio.png', columns: 1 },
  winter: { path: './assets/decor-navidad.png', columns: 3 }
};
const frames = new Map();
const loading = new Map();

async function loadAtlas(name) {
  const { path, columns } = atlases[name];
  const image = new Image();
  image.src = new URL(path, import.meta.url).href;
  await image.decode();
  const scratch = document.createElement('canvas');
  scratch.width = image.naturalWidth;
  scratch.height = image.naturalHeight;
  const ctx = scratch.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, scratch.width, scratch.height).data;
  for (const [type, item] of Object.entries(decorCatalog)) {
    if (item.atlas !== name) continue;
    const column = item.cell % columns;
    const row = Math.floor(item.cell / columns);
    const x0 = Math.round(column * scratch.width / columns);
    const x1 = Math.round((column + 1) * scratch.width / columns);
    const y0 = Math.round(row * scratch.height / columns);
    const y1 = Math.round((row + 1) * scratch.height / columns);
    let left = x1, right = x0, top = y1, bottom = y0;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (pixels[(y * scratch.width + x) * 4 + 3] < 32) continue;
        left = Math.min(left, x); right = Math.max(right, x);
        top = Math.min(top, y); bottom = Math.max(bottom, y);
      }
    }
    if (right < left || bottom < top) continue;
    frames.set(type, { image, left, top, width: right - left + 1, height: bottom - top + 1 });
  }
}

function prepareAtlas(name) {
  if (!loading.has(name)) loading.set(name, loadAtlas(name).catch(() => {
    loading.delete(name);
  }));
  return loading.get(name);
}

export async function prepareDecor(pieces) {
  const names = new Set(pieces.map(({ type }) => decorCatalog[type]?.atlas).filter(Boolean));
  await Promise.all([...names].map(prepareAtlas));
}

export function decorWidth(piece) {
  return (decorCatalog[piece.type]?.width ?? 10) * piece.scale;
}

export function decorDepth(piece) {
  return piece.type === 'rug' ? 0 : Math.round(piece.y);
}

export function decorThumbnail(document, type) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  void prepareAtlas(decorCatalog[type].atlas).then(() => {
    const frame = frames.get(type);
    if (!frame) return;
    canvas.width = frame.width;
    canvas.height = frame.height;
    canvas.getContext('2d').drawImage(frame.image, frame.left, frame.top, frame.width, frame.height,
      0, 0, frame.width, frame.height);
  });
  return canvas;
}

export function paintDecor(ctx, pieces, { margin, size, crop, left }) {
  for (const piece of [...pieces].sort((a, b) => decorDepth(a) - decorDepth(b))) {
    const frame = frames.get(piece.type);
    if (!frame) continue;
    const width = size * decorWidth(piece) / 100 / crop;
    const height = width * frame.height / frame.width;
    ctx.save();
    ctx.translate(margin + (piece.x / 100 - left) * size / crop, margin + piece.y / 100 * size);
    if (piece.flip) ctx.scale(-1, 1);
    ctx.drawImage(frame.image, frame.left, frame.top, frame.width, frame.height,
      -width / 2, -height, width, height);
    ctx.restore();
  }
}
