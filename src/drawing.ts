import { change, getSnapshot } from './store.ts';
import { downloadPng, keepsakeId } from './photos.ts';
import { DRAWING_LIMIT, saveDrawing, hangOnDesk } from './game.ts';
function snapshotDrawing(sketch: HTMLCanvasElement) {
  const image = sketch.toDataURL('image/png');
  if (image.length <= DRAWING_LIMIT) return image;
  const paper = document.createElement('canvas');
  paper.width = sketch.width;
  paper.height = sketch.height;
  const context = paper.getContext('2d')!;
  context.fillStyle = '#fffafa';
  context.fillRect(0, 0, paper.width, paper.height);
  context.drawImage(sketch, 0, 0);
  const compressed = paper.toDataURL('image/webp', .82);
  if (compressed.length <= DRAWING_LIMIT) return compressed;
  const reduced = document.createElement('canvas');
  reduced.width = 480;
  reduced.height = Math.round(paper.height * reduced.width / paper.width);
  reduced.getContext('2d')!.drawImage(paper, 0, 0, reduced.width, reduced.height);
  return reduced.toDataURL('image/webp', .72);
}


export function mountDrawing(dialogContent: HTMLElement) {
  const { save: state } = getSnapshot();
  const sketch = dialogContent.querySelector<HTMLCanvasElement>('#sketch')!;
  const context = sketch.getContext('2d')!;
  const palette = dialogContent.querySelector<HTMLElement>('.palette')!;
  const status = dialogContent.querySelector<HTMLElement>('[data-sketch-feedback]')!;
  const saveButton = dialogContent.querySelector<HTMLButtonElement>('[data-save-drawing]')!;
  const hangButton = dialogContent.querySelector<HTMLButtonElement>('[data-hang-drawing]')!;
  const clearButton = dialogContent.querySelector<HTMLButtonElement>('[data-clear]')!;
  let stroke = '#64459d';
  let active: number | undefined;
  type Point = [number, number];
  let previous: Point;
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

  function point(event: PointerEvent): Point {
    const rect = sketch.getBoundingClientRect();
    return [(event.clientX - rect.left) * sketch.width / rect.width,
      (event.clientY - rect.top) * sketch.height / rect.height];
  }

  function draw(from: Point, to: Point, pressure: number) {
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
    status.textContent = getSnapshot().storageAvailable ? 'Guardado' : 'Solo en esta sesión';
  };
  clearButton.onclick = () => {
    context.clearRect(0, 0, sketch.width, sketch.height);
    saveButton.disabled = hangButton.disabled = true;
    change((current) => ({ ...current, drawing: '', drawingUpdated: Date.now() }));
    status.textContent = 'Lienzo limpio';
  };
  function archiveDrawing(hang: boolean) {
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
  dialogContent.querySelector<HTMLButtonElement>('[data-export]')!.onclick = () => downloadPng(sketch, 'dibujo-de-tania.png');
}
