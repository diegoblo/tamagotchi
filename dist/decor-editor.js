import { DECOR_LIMIT } from './game.js?v=31';
import { decorCatalog, decorDepth, decorThumbnail, decorWidth, starterCorner, starterDecor } from './decor-art.js?v=31';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const position = (x, y) => ({ x: Math.round(clamp(x, 3, 97) * 10) / 10, y: Math.round(clamp(y, 9, 97) * 10) / 10 });

function christmas(date = new Date()) {
  return date.getMonth() === 11 || (date.getMonth() === 0 && date.getDate() <= 6);
}

export function mountDecorEditor(device, { activeRoom, read, readFixture, previewFixture, save, beforeOpen, afterClose }) {
  const document = device.ownerDocument;
  const get = (id) => device.querySelector(`#${id}`);
  const room = get('room');
  const layer = get('decor-layer');
  const trigger = get('decorate');
  const editor = get('decor-editor');
  const catalog = get('decor-catalog');
  const selection = get('decor-selection');
  const status = get('decor-status');
  const undo = get('decor-undo');
  const smaller = get('decor-smaller');
  const larger = get('decor-larger');
  const view = get('decor-view');
  const nodes = new Map();
  const fixtures = new Map([['bed', 'Cama de Nolan'], ['litterBox', 'Arenero']].map(([id, label]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'decor-object decor-bed';
    if (id === 'litterBox') button.classList.add('decor-litter-box');
    button.dataset.piece = id;
    button.setAttribute('aria-label', label);
    layer.append(button);
    return [id, button];
  }));
  const history = [];
  let editing = false;
  let editingRoom;
  let group = 'furniture';
  let draft = null;
  let fixturePositions;
  let selected;
  let dragging;
  let catalogDrag;
  let serial = 0;
  const selectedPiece = () => fixturePositions?.[selected] ?? draft?.find(({ id }) => id === selected);

  function showFixture(piece) {
    previewFixture(piece.id, piece);
    const button = fixtures.get(piece.id);
    button.style.left = `${piece.x}%`;
    button.style.top = `${piece.y}%`;
  }

  function applyPosition(button, piece) {
    button.style.left = `${piece.x}%`;
    button.style.top = `${piece.y}%`;
    button.style.width = `${decorWidth(piece)}%`;
    button.style.zIndex = decorDepth(piece);
    button.classList.toggle('flipped', piece.flip);
  }

  function focusPiece() {
    (fixtures.get(selected) ?? nodes.get(selected))?.focus({ preventScroll: true });
  }

  function render() {
    const scene = editingRoom ?? activeRoom();
    const pieces = (editing ? draft : read(scene)) ?? (scene === 'corner' ? starterCorner : null);
    room.dataset.scene = scene;
    get('room-choice').value = scene;
    for (const [id, button] of fixtures) {
      button.hidden = !editing;
      button.setAttribute('aria-pressed', String(editing && selected === id));
      showFixture(editing ? fixturePositions[id] : { id, ...readFixture(scene, id) });
    }
    room.classList.toggle('customized', pieces !== null);
    for (const [id, button] of nodes) {
      if (pieces?.some((piece) => piece.id === id)) continue;
      button.remove();
      nodes.delete(id);
    }
    for (const piece of pieces ?? []) {
      const item = decorCatalog[piece.type];
      if (!item) continue;
      let button = nodes.get(piece.id);
      if (!button) {
        button = document.createElement('button');
        button.className = 'decor-object';
        button.type = 'button';
        button.dataset.piece = piece.id;
        button.dataset.decorObject = piece.type;
        button.setAttribute('aria-label', item.label);
        const handle = document.createElement('span');
        handle.className = 'decor-resize';
        handle.setAttribute('aria-hidden', 'true');
        const angles = document.createElement('span');
        angles.className = 'decor-piece-angles';
        angles.setAttribute('aria-hidden', 'true');
        for (const [direction, glyph, name] of [
          ['rotate', '↻', 'Girar mueble'], ['flip', '⇆', 'Invertir mueble'],
          ['bring-front', '↑', 'Traer al frente'], ['send-back', '↓', 'Enviar al fondo']
        ]) {
          const control = document.createElement('span');
          control.dataset.pieceView = direction;
          control.title = name;
          control.textContent = glyph;
          angles.append(control);
        }
        button.append(handle, angles);
        nodes.set(piece.id, button);
        layer.append(button);
      }
      const spriteKey = piece.view ?? 'default';
      if (button.dataset.view !== spriteKey) {
        button.querySelector('canvas')?.remove();
        button.prepend(decorThumbnail(document, piece.type, piece.view));
        button.dataset.view = spriteKey;
      }
      button.disabled = !editing;
      button.setAttribute('aria-pressed', String(editing && piece.id === selected));
      button.querySelector('[data-piece-view="flip"]').classList.toggle('current', piece.flip);
      applyPosition(button, piece);
    }
    if (!editing) return;
    const piece = selectedPiece();
    selection.hidden = !piece;
    if (piece) {
      get('decor-selected-name').textContent = fixtures.get(selected)?.getAttribute('aria-label') ?? decorCatalog[piece.type]?.label ?? '';
      selection.classList.toggle('bed-selected', fixtures.has(selected));
      smaller.disabled = piece.scale <= .55;
      larger.disabled = piece.scale >= 1.65;
      view.value = piece.flip ? 'flip' : piece.view ?? (piece.type === 'stool' ? 'rear' : 'front');
    }
    undo.disabled = !history.length;
  }

  function remember() {
    history.push({ draft, selected, fixturePositions });
    if (history.length > 30) history.shift();
  }

  function replacePiece(piece) {
    if (fixtures.has(piece.id)) fixturePositions = { ...fixturePositions, [piece.id]: { id: piece.id, x: clamp(piece.x, 14, 86), y: clamp(piece.y, 62, 97) } };
    else draft = draft.map((item) => item.id === piece.id ? piece : item);
    render();
  }

  function adjust(changes) {
    const piece = selectedPiece();
    if (!piece) return;
    remember();
    replacePiece({ ...piece, ...changes(piece) });
  }

  function removePiece() {
    if (!draft?.some(({ id }) => id === selected)) return;
    remember();
    const index = draft.findIndex(({ id }) => id === selected);
    status.textContent = `${decorCatalog[draft[index].type].label} retirado del cuarto.`;
    draft = draft.filter(({ id }) => id !== selected);
    selected = draft[Math.min(index, draft.length - 1)]?.id;
    render();
    if (selected) focusPiece();
    else catalog.querySelector('button')?.focus();
  }

  function chooseGroup(next) {
    group = next;
    editor.querySelectorAll('[data-decor-group]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.decorGroup === group));
    });
    get('decor-season').hidden = group !== 'winter' || !christmas();
    catalog.replaceChildren(...Object.entries(decorCatalog).filter(([, item]) => item.group === group)
      .map(([type, item]) => {
        const button = document.createElement('button');
        button.className = 'decor-tile';
        button.type = 'button';
        button.dataset.decorType = type;
        const label = document.createElement('span');
        label.textContent = item.label;
        button.append(decorThumbnail(document, type), label);
        return button;
      }));
  }

  function add(type, placement) {
    if ((draft?.length ?? 0) >= DECOR_LIMIT) {
      status.textContent = `El cuarto admite hasta ${DECOR_LIMIT} piezas. Quita una para añadir otra.`;
      return;
    }
    remember();
    const item = decorCatalog[type];
    const count = draft?.length ?? 0;
    const y = ['wreath', 'lights', 'stocking', 'garland', 'painting', 'shelf', 'oval-mirror'].includes(type) ? 41 : 78;
    const id = globalThis.crypto?.randomUUID?.() ?? `decor-${Date.now()}-${serial++}`;
    draft = [...(draft ?? []), { id, type, ...(placement ?? { x: 50 + (count % 3 - 1) * 8, y }), scale: 1, flip: false }];
    selected = id;
    status.textContent = `${item.label} en el cuarto.`;
    render();
    focusPiece();
  }

  function begin() {
    beforeOpen();
    editing = true;
    editingRoom = activeRoom();
    fixturePositions = Object.fromEntries([...fixtures.keys()].map((id) => [id, { id, ...readFixture(editingRoom, id) }]));
    get('room-choice').disabled = true;
    draft = read(editingRoom) ?? (editingRoom === 'corner' ? starterCorner : starterDecor);
    history.length = 0;
    selected = undefined;
    status.textContent = '';
    device.classList.add('decorating');
    trigger.setAttribute('aria-expanded', 'true');
    editor.hidden = false;
    chooseGroup(editingRoom === 'corner' ? 'corner' : group === 'corner' ? 'furniture' : group);
    render();
  }

  function finish(commit) {
    if (!editing) return;
    if (dragging) endDrag(false);
    if (catalogDrag) endCatalogDrag(false);
    const scene = editingRoom;
    editingRoom = undefined;
    editing = false;
    get('room-choice').disabled = false;
    trigger.setAttribute('aria-expanded', 'false');
    device.classList.remove('decorating');
    editor.hidden = true;
    afterClose();
    if (commit) save(draft, scene, fixturePositions);
    render();
    trigger.focus({ preventScroll: true });
  }

  function endDrag(commit) {
    const { piece, button, pointer, moved } = dragging;
    dragging = undefined;
    layer.classList.remove('dragging');
    if (button.hasPointerCapture(pointer)) button.releasePointerCapture(pointer);
    if (moved && commit) {
      remember();
      replacePiece(moved);
    } else if (fixtures.has(piece.id)) showFixture(piece);
    else applyPosition(button, piece);
  }

  trigger.classList.toggle('season-active', christmas());
  trigger.onclick = () => editing ? finish(false) : begin();
  get('decor-cancel').onclick = () => finish(false);
  get('decor-save').onclick = () => finish(true);
  editor.querySelectorAll('[data-decor-group]').forEach((button) => {
    button.onclick = () => chooseGroup(button.dataset.decorGroup);
  });
  catalog.onclick = (event) => {
    const tile = event.target.closest('[data-decor-type]');
    if (tile && event.detail === 0) add(tile.dataset.decorType);
  };
  function endCatalogDrag(commit) {
    const { tile, pointer, ghost, x, y, frame } = catalogDrag;
    catalogDrag = undefined;
    document.defaultView.cancelAnimationFrame(frame);
    if (tile.hasPointerCapture(pointer)) tile.releasePointerCapture(pointer);
    ghost?.remove();
    const bounds = layer.getBoundingClientRect();
    if (commit && ghost && x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom) {
      add(tile.dataset.decorType, position(100 * (x - bounds.left) / bounds.width, 100 * (y - bounds.top) / bounds.height));
    }
  }
  function scrollDuringDrag() {
    if (!catalogDrag?.ghost) return;
    const window = document.defaultView;
    const y = catalogDrag.y;
    if (y < 65) window.scrollBy(0, -8);
    else if (y > window.innerHeight - 65) window.scrollBy(0, 8);
    catalogDrag.frame = window.requestAnimationFrame(scrollDuringDrag);
  }
  catalog.onpointerdown = (event) => {
    const tile = event.target.closest('[data-decor-type]');
    if (!tile || event.button !== 0 || catalogDrag) return;
    catalogDrag = { tile, pointer: event.pointerId, x: event.clientX, y: event.clientY };
    tile.setPointerCapture(event.pointerId);
  };
  catalog.onpointermove = (event) => {
    if (catalogDrag?.pointer !== event.pointerId) return;
    if (!catalogDrag.ghost) {
      if (Math.hypot(event.clientX - catalogDrag.x, event.clientY - catalogDrag.y) < 5) return;
      const ghost = decorThumbnail(document, catalogDrag.tile.dataset.decorType);
      ghost.className = 'decor-drag-preview';
      document.body.append(ghost);
      catalogDrag.ghost = ghost;
      scrollDuringDrag();
    }
    catalogDrag.x = event.clientX;
    catalogDrag.y = event.clientY;
    catalogDrag.ghost.style.left = `${event.clientX}px`;
    catalogDrag.ghost.style.top = `${event.clientY}px`;
  };
  catalog.onpointerup = (event) => {
    if (catalogDrag?.pointer !== event.pointerId) return;
    catalogDrag.x = event.clientX;
    catalogDrag.y = event.clientY;
    endCatalogDrag(true);
  };
  catalog.onlostpointercapture = (event) => {
    if (catalogDrag?.pointer === event.pointerId) endCatalogDrag(false);
  };
  smaller.onclick = () => adjust((piece) => ({ scale: Math.max(.55, piece.scale - .15) }));
  larger.onclick = () => adjust((piece) => ({ scale: Math.min(1.65, piece.scale + .15) }));
  function setView(direction) {
    adjust((piece) => direction === 'flip'
      ? { flip: !piece.flip }
      : { view: direction, flip: false });
  }
  function rotatePiece() {
    const piece = selectedPiece();
    const views = ['front', 'angle', 'rear'];
    const current = piece.view ?? (piece.type === 'stool' ? 'rear' : 'front');
    setView(views[(views.indexOf(current) + 1) % views.length]);
  }
  function reorderPiece(front) {
    if (fixtures.has(selected) || !selectedPiece()) return;
    const depths = draft.filter(({ id }) => id !== selected).map(decorDepth);
    const depth = front ? Math.max(100, ...depths) + 1 : Math.min(0, ...depths) - 1;
    adjust(() => ({ layer: depth }));
    status.textContent = front ? 'Pieza al frente.' : 'Pieza al fondo.';
  }
  view.onchange = () => setView(view.value);
  get('decor-bring-front').onclick = () => reorderPiece(true);
  get('decor-send-back').onclick = () => reorderPiece(false);
  get('decor-remove').onclick = removePiece;
  function replaceRoom(pieces, text) {
    remember();
    draft = pieces;
    selected = undefined;
    status.textContent = text;
    render();
  }
  get('decor-empty').onclick = () => replaceRoom([], 'Cuarto despejado.');
  get('decor-original').onclick = () => replaceRoom(editingRoom === 'corner' ? starterCorner : null, 'Decoración original en vista previa.');
  undo.onclick = () => {
    const previous = history.pop();
    if (!previous) return;
    ({ draft, selected, fixturePositions } = previous);
    status.textContent = 'Cambio deshecho.';
    render();
  };

  layer.addEventListener('pointerdown', (event) => {
    if (!editing || event.button !== 0 || dragging || event.target.closest('[data-piece-view]')) return;
    const button = event.target.closest('[data-piece]');
    if (!button) return;
    const piece = fixturePositions?.[button.dataset.piece] ?? draft?.find(({ id }) => id === button.dataset.piece);
    if (!piece) return;
    selected = piece.id;
    dragging = { piece, button, pointer: event.pointerId, x: event.clientX, y: event.clientY,
      resizing: event.target.matches('.decor-resize'), width: button.offsetWidth, height: button.offsetHeight };
    button.setPointerCapture(event.pointerId);
    render();
  });

  layer.addEventListener('pointermove', (event) => {
    if (dragging?.pointer !== event.pointerId) return;
    const { piece, button, x, y, resizing, width, height } = dragging;
    if (!dragging.moved && Math.hypot(event.clientX - x, event.clientY - y) < 3) return;
    const bounds = layer.getBoundingClientRect();
    layer.classList.add('dragging');
    const dx = event.clientX - x;
    const dy = event.clientY - y;
    if (resizing) {
      const factor = 1 + (dx * width / 2 - dy * height) / ((width / 2) ** 2 + height ** 2);
      dragging.moved = { ...piece, scale: clamp(piece.scale * factor, .55, 1.65) };
    } else dragging.moved = { ...piece, ...position(piece.x + 100 * dx / bounds.width, piece.y + 100 * dy / bounds.height) };
    if (fixtures.has(piece.id)) {
      dragging.moved.x = clamp(dragging.moved.x, 14, 86);
      dragging.moved.y = clamp(dragging.moved.y, 62, 97);
      showFixture(dragging.moved);
    } else applyPosition(button, dragging.moved);
  });
  layer.addEventListener('pointerup', (event) => {
    if (dragging?.pointer === event.pointerId) endDrag(true);
  });
  layer.addEventListener('lostpointercapture', (event) => {
    if (dragging?.pointer === event.pointerId) endDrag(false);
  });

  layer.onclick = (event) => {
    if (!editing) return;
    const button = event.target.closest('[data-piece]');
    if (button) {
      selected = button.dataset.piece;
      const control = event.target.closest('[data-piece-view]');
      if (control?.dataset.pieceView === 'rotate') rotatePiece();
      else if (control?.dataset.pieceView === 'bring-front') reorderPiece(true);
      else if (control?.dataset.pieceView === 'send-back') reorderPiece(false);
      else if (control) setView(control.dataset.pieceView);
      else render();
      return;
    }
    if (event.target !== layer) return;
    const bounds = layer.getBoundingClientRect();
    adjust(() => position(100 * (event.clientX - bounds.left) / bounds.width, 100 * (event.clientY - bounds.top) / bounds.height));
  };

  device.addEventListener('keydown', (event) => {
    if (!editing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      finish(false);
      return;
    }
    const button = event.target.closest('[data-piece]');
    if (!button) return;
    const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!direction && !['Delete', 'Backspace'].includes(event.key)) return;
    event.preventDefault();
    selected = button.dataset.piece;
    if (!direction) return removePiece();
    const step = event.shiftKey ? 5 : 1.5;
    adjust((piece) => position(piece.x + direction[0] * step, piece.y + direction[1] * step));
  });

  return { render, cancel: () => finish(false) };
}
