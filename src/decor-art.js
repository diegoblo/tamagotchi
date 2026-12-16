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
const corner = [
  ['cat-tree', 'Rascador de ramas', 28], ['rubber-plant', 'Ficus de hojas oscuras', 19], ['corner-monstera', 'Monstera del rincón', 22],
  ['pine-stool', 'Taburete de pino', 14], ['jute-rug', 'Alfombra de yute', 40], ['oval-mirror', 'Espejo ovalado', 16],
  ['blanket-basket', 'Cesta con manta', 15], ['sisal-log', 'Tronco de sisal', 16], ['wicker-nest', 'Nido de mimbre', 18]
];

export const decorCatalog = Object.fromEntries([...furniture, ...winter].map(([type, label, width], index) => {
  const isWinter = index >= furniture.length;
  return [type, {
    label, width, group: isWinter ? 'winter' : index < 8 ? 'furniture' : 'accents',
    atlas: type === 'stool' ? 'deskChair' : isWinter ? 'winter' : 'furniture',
    cell: type === 'stool' ? 0 : isWinter ? index - furniture.length : index
  }];
}));
for (const [cell, [type, label, width]] of corner.entries()) {
  decorCatalog[type] = { label, width, group: 'corner', atlas: 'corner', cell };
}

export const starterDecor = [
  ['rug', 50, 93, 1.15], ['bookcase', 12, 72, .9], ['desk', 79, 74, 1.1],
  ['stool', 73, 82, 1], ['painting', 86, 33, 1.02], ['shelf', 70, 28, .9],
  ['hortensia', 33, 45, .8], ['lamp', 58, 72, .9]
].map(([type, x, y, scale]) => ({ id: `base-${type}`, type, x, y, scale, flip: false }));

/** @type {Array<[string, number, number, number]>} */
const cornerLayout = [
  ['jute-rug', 48, 96, 1.15], ['oval-mirror', 29, 49, .9], ['cat-tree', 62, 82, 1.05],
  ['blanket-basket', 76, 85, .91], ['rubber-plant', 40, 88, 1], ['pine-stool', 56, 95, .88],
  ['corner-monstera', 56, 68, .87]
];
export const starterCorner = cornerLayout.map(([type, x, y, scale]) => ({ id: `corner-${type}`, type, x, y, scale, flip: false }));

const atlases = {
  furniture: { path: './assets/decor-muebles.png', columns: 4 },
  deskChair: { path: './assets/silla-escritorio.png', columns: 1 },
  corner: { path: './assets/decor-rincon-tania.png', columns: 3, rows: [0, .365, .69, 1] },
  winter: { path: './assets/decor-navidad.png', columns: 3 }
};
const frames = new Map();
const loading = new Map();
const views = ['front', 'rear', 'angle'];
for (const [family, file, columns] of [['furniture', 'muebles', 4], ['winter', 'navidad', 3], ['corner', 'rincon-tania', 3]]) {
  for (const view of views.slice(1)) atlases[`${family}-${view}`] = { path: `./assets/decor-${file}-${view}.png`, columns };
}

function sprite(type, view) {
  const item = decorCatalog[type];
  if (!item) return null;
  if (type === 'stool' && (!view || view === 'rear')) return { atlas: 'deskChair', cell: 0 };
  const atlas = type === 'stool' ? 'furniture' : item.atlas;
  return { atlas: view && view !== 'front' ? `${atlas}-${view}` : atlas, cell: type === 'stool' ? 6 : item.cell };
}

function frameFor(type, view) {
  const ref = sprite(type, view);
  return ref && frames.get(`${ref.atlas}:${ref.cell}`);
}

async function loadAtlas(name) {
  const { path, columns, rows } = atlases[name];
  const image = new Image();
  image.src = new URL(path, document.baseURI).href;
  await image.decode();
  const scratch = document.createElement('canvas');
  scratch.width = image.naturalWidth;
  scratch.height = image.naturalHeight;
  const ctx = scratch.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const rgba = ctx.getImageData(0, 0, scratch.width, scratch.height);
  const { data: pixels } = rgba;
  const variant = name.endsWith('-rear') || name.endsWith('-angle');
  if (variant) {
    for (let alpha = 3; alpha < pixels.length; alpha += 4) {
      if (pixels[alpha] < 105) pixels[alpha] = 0;
    }
    ctx.putImageData(rgba, 0, 0);
  }
  for (let cell = 0; cell < columns * columns; cell++) {
    const column = cell % columns;
    const row = Math.floor(cell / columns);
    const x0 = Math.round(column * scratch.width / columns);
    const x1 = Math.round((column + 1) * scratch.width / columns);
    const y0 = Math.round((rows?.[row] ?? row / columns) * scratch.height);
    const y1 = Math.round((rows?.[row + 1] ?? (row + 1) / columns) * scratch.height);
    let left = x1, right = x0, top = y1, bottom = y0;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (pixels[(y * scratch.width + x) * 4 + 3] < 32) continue;
        left = Math.min(left, x); right = Math.max(right, x);
        top = Math.min(top, y); bottom = Math.max(bottom, y);
      }
    }
    if (right < left || bottom < top) continue;
    frames.set(`${name}:${cell}`, { image: variant ? scratch : image, left, top, width: right - left + 1, height: bottom - top + 1 });
  }
}

function prepareAtlas(name) {
  if (!loading.has(name)) loading.set(name, loadAtlas(name).catch(() => {
    loading.delete(name);
  }));
  return loading.get(name);
}

export async function prepareDecor(pieces) {
  const names = new Set(pieces.map(({ type, view }) => sprite(type, view)?.atlas).filter(Boolean));
  await Promise.all([...names].map(prepareAtlas));
}

export function decorWidth(piece) {
  return (decorCatalog[piece.type]?.width ?? 10) * piece.scale;
}

export function decorDepth(piece) {
  if (Number.isSafeInteger(piece.layer)) return piece.layer;
  if (piece.type.endsWith('rug')) return 0;
  return Math.round(piece.y) + (piece.id === 'corner-corner-monstera' ? 29 : 0);
}

export function decorThumbnail(document, type, view) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const ref = sprite(type, view);
  void prepareAtlas(ref.atlas).then(() => {
    const frame = frameFor(type, view);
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
    const frame = frameFor(piece.type, piece.view);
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
