import { DECOR_LIMIT } from './game.js?v=17';
import { decorCatalog, decorDepth, decorThumbnail, decorWidth, starterDecor } from './decor-art.js?v=17';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const position = (x, y) => ({ x: Math.round(clamp(x, 3, 97) * 10) / 10, y: Math.round(clamp(y, 9, 97) * 10) / 10 });

function christmas(date = new Date()) {
  return date.getMonth() === 11 || (date.getMonth() === 0 && date.getDate() <= 6);
}

export function mountDecorEditor(device, { read, save, beforeOpen }) {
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
  const nodes = new Map();
  const history = [];
  let editing = false;
  let group = 'furniture';
  let draft = null;
  let selected;
  let dragging;
  let serial = 0;

  function applyPosition(button, piece) {
    button.style.left = `${piece.x}%`;
    button.style.top = `${piece.y}%`;
    button.style.width = `${decorWidth(piece)}%`;
    button.style.zIndex = decorDepth(piece);
    button.classList.toggle('flipped', piece.flip);
  }

  function focusPiece() {
    nodes.get(selected)?.focus({ preventScroll: true });
  }

  function render() {
    const pieces = editing ? draft : read();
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
        button.setAttribute('aria-label', item.label);
        button.append(decorThumbnail(document, piece.type));
        nodes.set(piece.id, button);
        layer.append(button);
      }
      button.disabled = !editing;
      button.setAttribute('aria-pressed', String(editing && piece.id === selected));
      applyPosition(button, piece);
    }
    if (!editing) return;
    const piece = draft?.find(({ id }) => id === selected);
    selection.hidden = !piece;
    if (piece) {
      get('decor-selected-name').textContent = decorCatalog[piece.type]?.label ?? '';
      smaller.disabled = piece.scale <= .55;
      larger.disabled = piece.scale >= 1.65;
    }
    undo.disabled = !history.length;
  }

  function remember() {
    history.push({ draft, selected });
    if (history.length > 30) history.shift();
  }

  function replacePiece(piece) {
    draft = draft.map((item) => item.id === piece.id ? piece : item);
    render();
  }

  function adjust(changes) {
    const piece = draft?.find(({ id }) => id === selected);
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

  function add(type) {
    if ((draft?.length ?? 0) >= DECOR_LIMIT) {
      status.textContent = `El cuarto admite hasta ${DECOR_LIMIT} piezas. Quita una para añadir otra.`;
      return;
    }
    remember();
    const item = decorCatalog[type];
    const count = draft?.length ?? 0;
    const y = ['wreath', 'lights', 'stocking', 'garland', 'painting', 'shelf'].includes(type) ? 41 : 78;
    const id = globalThis.crypto?.randomUUID?.() ?? `decor-${Date.now()}-${serial++}`;
    draft = [...(draft ?? []), { id, type, x: 50 + (count % 3 - 1) * 8, y, scale: 1, flip: false }];
    selected = id;
    status.textContent = `${item.label} en el cuarto.`;
    render();
    focusPiece();
  }

  function begin() {
    beforeOpen();
    editing = true;
    draft = read() ?? starterDecor;
    history.length = 0;
    selected = undefined;
    status.textContent = '';
    device.classList.add('decorating');
    trigger.setAttribute('aria-expanded', 'true');
    editor.hidden = false;
    chooseGroup(group);
    render();
  }

  function finish(commit) {
    if (!editing) return;
    if (dragging) endDrag(false);
    editing = false;
    trigger.setAttribute('aria-expanded', 'false');
    device.classList.remove('decorating');
    editor.hidden = true;
    if (commit) save(draft);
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
    } else applyPosition(button, piece);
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
    if (tile) add(tile.dataset.decorType);
  };
  smaller.onclick = () => adjust((piece) => ({ scale: Math.max(.55, piece.scale - .15) }));
  larger.onclick = () => adjust((piece) => ({ scale: Math.min(1.65, piece.scale + .15) }));
  get('decor-flip').onclick = () => adjust((piece) => ({ flip: !piece.flip }));
  get('decor-remove').onclick = removePiece;
  function replaceRoom(pieces, text) {
    remember();
    draft = pieces;
    selected = undefined;
    status.textContent = text;
    render();
  }
  get('decor-empty').onclick = () => replaceRoom([], 'Cuarto despejado.');
  get('decor-original').onclick = () => replaceRoom(null, 'Cuarto original en vista previa.');
  undo.onclick = () => {
    const previous = history.pop();
    if (!previous) return;
    ({ draft, selected } = previous);
    status.textContent = 'Cambio deshecho.';
    render();
  };

  layer.addEventListener('pointerdown', (event) => {
    if (!editing || event.button !== 0 || dragging) return;
    const button = event.target.closest('[data-piece]');
    if (!button) return;
    const piece = draft?.find(({ id }) => id === button.dataset.piece);
    if (!piece) return;
    selected = piece.id;
    dragging = { piece, button, pointer: event.pointerId, x: event.clientX, y: event.clientY };
    button.setPointerCapture(event.pointerId);
    render();
  });

  layer.addEventListener('pointermove', (event) => {
    if (dragging?.pointer !== event.pointerId) return;
    const { piece, button, x, y } = dragging;
    if (!dragging.moved && Math.hypot(event.clientX - x, event.clientY - y) < 3) return;
    const bounds = layer.getBoundingClientRect();
    layer.classList.add('dragging');
    dragging.moved = { ...piece, ...position(piece.x + 100 * (event.clientX - x) / bounds.width,
      piece.y + 100 * (event.clientY - y) / bounds.height) };
    applyPosition(button, dragging.moved);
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
      render();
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
