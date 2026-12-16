import { paintCat, spritesReady } from './art.js?v=31';
import { basketOpenings, floorLimit } from './room-geometry.js?v=31';

export const basketSpot = { x: 25, bottom: 8 };

const route = [
  { x: 69, bottom: 9 }, { x: 34, bottom: 13 }, { x: 17, bottom: 3 },
  { x: 45, bottom: 5 }, { x: 77, bottom: 9 }, { x: 51, bottom: 4 }
];
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function treeSpots(bounds, scene, basket, view = 'front', mirrored = false) {
  const at = (x, y) => ({
    x: clamp(100 * (bounds.left + bounds.width * (mirrored ? 1 - x : x) - scene.left) / scene.width, 7, 93),
    bottom: clamp(100 * (scene.bottom - bounds.top - bounds.height * y) / scene.height, 2, 78)
  });
  const opening = basketOpenings[view]?.[basket] ?? basketOpenings.front[basket];
  return { trunk: at(.45, .96), perch: at(opening.x, opening.y) };
}

export function mountPetMotion(room, wrap, canvas, announceNap) {
  let stage = 0;
  let pose = 'idle';
  let facing = 1;
  let paintedFacing = 1;
  let nap;
  let runTime = 0;
  let position = { x: 50, bottom: 3.4 };
  let held = false;
  let mood = 'well';
  let visit = 0;
  let timeout;
  let frame;
  let owner;
  let tree;
  let treeGround;
  let treeVisits = 0;
  let litterVisit;
  let sleepingCat;

  const view = () => room.ownerDocument.defaultView;
  const reduced = () => view().matchMedia('(prefers-reduced-motion: reduce)').matches;
  const bed = () => ({ x: Number(room.dataset.bedX ?? basketSpot.x), bottom: Number(room.dataset.bedBottom ?? basketSpot.bottom) });
  const draw = () => {
    paintCat(canvas, stage, { pose, facing });
    paintedFacing = facing;
  };
  void spritesReady.then(draw);

  function show(next, motion) {
    wrap.dataset.motion = motion;
    if (pose === next && facing === paintedFacing) return;
    pose = next;
    draw();
  }

  function place(next) {
    position = next;
    wrap.style.left = `${next.x}%`;
    wrap.style.bottom = `${next.bottom}%`;
  }

  function onFloor(point) {
    const bounds = room.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return point;
    const corner = room.dataset.scene === 'corner';
    const decorated = room.classList.contains('customized');
    const backdrop = room.querySelector(corner ? '.corner-backdrop' : decorated ? '.decor-backdrop' : '#backdrop');
    const image = { width: backdrop?.naturalWidth || 3, height: backdrop?.naturalHeight || 2 };
    const limit = floorLimit(point, bounds, image, { corner, decorated, foot: wrap.offsetHeight * .125 });
    return { x: point.x, bottom: Math.min(point.bottom, limit) };
  }

  function clearPlan() {
    owner?.clearTimeout(timeout);
    owner?.cancelAnimationFrame(frame);
    timeout = frame = undefined;
  }

  function later(delay, work) {
    owner = view();
    timeout = owner.setTimeout(work, delay);
  }

  function walk(to, duration, done, climbing = false) {
    const from = position;
    const dx = to.x - from.x;
    const dy = to.bottom - from.bottom;
    let start;
    owner = view();
    facing = dx < 0 ? -1 : 1;
    show(climbing ? 'climb-a' : 'step-a', climbing ? 'climbing' : 'walking');

    function stride(time) {
      start ??= time;
      const elapsed = time - start;
      const ratio = clamp(elapsed / duration, 0, 1);
      const ease = ratio * ratio * (3 - 2 * ratio);
      const stepPosition = { x: from.x + dx * ease, bottom: from.bottom + dy * ease };
      place(climbing ? stepPosition : onFloor(stepPosition));
      if (ratio === 1) {
        frame = undefined;
        done();
        return;
      }
      const step = Math.floor(elapsed / 125) % 2 ? 'b' : 'a';
      show(`${climbing ? 'climb' : 'step'}-${step}`, climbing ? 'climbing' : 'walking');
      frame = owner.requestAnimationFrame(stride);
    }

    frame = owner.requestAnimationFrame(stride);
  }

  function sequence(phases, after) {
    const [first, ...rest] = phases;
    const [nextPose, motion, duration] = first;
    show(nextPose, motion);
    later(duration, () => {
      if (rest.length) sequence(rest, after);
      else after();
    });
  }

  function schedule(delay = 4900) {
    if (held || nap || mood === 'sick' || reduced()) return;
    later(delay, () => {
      if (room.ownerDocument.hidden) {
        schedule(2300);
        return;
      }
      if (tree && (visit === 0 || visit % 3 === 0) && visitTree()) {
        visit += 1;
        return;
      }
      const next = route[visit % route.length];
      visit += 1;
      const duration = clamp(Math.abs(position.x - next.x) * 55, 950, 2750);
      walk(next, duration, () => {
        if (visit % 3 === 0) {
          sequence([['closed', 'dozing', 2700]], idle);
          return;
        }
        sequence([
          ['idle', 'alert', 570], ['groom', 'washing', 580], ['closed', 'calm', 270],
          ['groom', 'washing', 680]
        ], idle);
      });
    });
  }

  function idle(delay) {
    clearPlan();
    if (!treeGround) place(onFloor(position));
    facing = 1;
    show(mood === 'sick' ? 'closed' : 'idle', 'calm');
    draw();
    if (litterVisit && !held && !nap) {
      later(100, visitLitter);
      return;
    }
    schedule(delay);
  }

  function visitLitter() {
    const { box, done } = litterVisit;
    const bounds = box.getBoundingClientRect();
    const scene = room.getBoundingClientRect();
    const spot = { x: clamp(100 * (bounds.left + bounds.width / 2 - scene.left) / scene.width, 8, 92),
      bottom: clamp(100 * (scene.bottom - bounds.bottom) / scene.height - 1, 2, 36) };
    const squat = () => sequence([['closed', 'using-litter', 1350]], () => {
      litterVisit = undefined;
      done();
      idle();
    });
    if (reduced()) {
      place(spot);
      squat();
    } else walk(spot, 1150, squat);
  }

  function uncoverTreeNap() {
    sleepingCat?.remove();
    sleepingCat = undefined;
    delete wrap.dataset.inTreeBasket;
  }

  function leaveTree() {
    if (treeGround) place(onFloor(treeGround));
    treeGround = undefined;
    uncoverTreeNap();
    delete wrap.dataset.perched;
  }

  function paintInBasket(opening, element) {
    const treeImage = element.querySelector('canvas');
    const layer = room.ownerDocument.createElement('canvas');
    layer.className = 'tree-sleep-layer';
    layer.width = treeImage.width;
    layer.height = treeImage.height;
    const ctx = layer.getContext('2d');
    paintCat(canvas, stage, { pose: 'tree-sleep' });
    const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let left = canvas.width, top = canvas.height, right = 0, bottom = 0;
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        if (pixels[(y * canvas.width + x) * 4 + 3] < 100) continue;
        left = Math.min(left, x); right = Math.max(right, x);
        top = Math.min(top, y); bottom = Math.max(bottom, y);
      }
    }
    if (right <= left || bottom <= top) return;
    const x = opening.x * layer.width;
    const y = opening.rim * layer.height;
    const width = opening.width * layer.width;
    const depth = layer.height * .042;
    const catWidth = width * [.68, .75, .82, .88][stage];
    const catHeight = catWidth * (bottom - top + 1) / (right - left + 1) * .9;
    ctx.imageSmoothingEnabled = false;

    // Keep the wicker lip from the tree sprite visible in front of the sleeping cat.
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x - width * .47, y - depth * 2);
    ctx.lineTo(x + width * .47, y - depth * 2);
    ctx.lineTo(x + width * .47, y - depth * .24);
    ctx.quadraticCurveTo(x + width * .21, y + depth * 1.1, x, y + depth * .76);
    ctx.quadraticCurveTo(x - width * .21, y + depth * 1.1, x - width * .47, y - depth * .24);
    ctx.closePath();
    ctx.clip();
    ctx.beginPath();
    ctx.ellipse(x, y + depth * .28, catWidth * .53, depth * .32, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#572c2964';
    ctx.fill();
    ctx.drawImage(canvas, left, top, right - left + 1, bottom - top + 1,
      x - catWidth / 2, y + depth - catHeight, catWidth, catHeight);
    ctx.restore();
    sleepingCat = layer;
    element.append(layer);
    wrap.dataset.inTreeBasket = 'true';
  }

  function visitTree() {
    const bounds = tree.getBoundingClientRect();
    const scene = room.getBoundingClientRect();
    if (!bounds.width || !bounds.height || !scene.width || !scene.height) return false;
    const orientation = tree.dataset.view === 'default' ? 'front' : tree.dataset.view;
    const basket = treeVisits % 2;
    const feature = tree;
    const { trunk, perch } = treeSpots(bounds, scene, basket, orientation, tree.classList.contains('flipped'));
    const climb = treeVisits % 3 !== 2;
    treeVisits += 1;
    walk(trunk, 1150, () => {
      facing = 1;
      sequence([['groom', 'scratching', 1600]], () => {
        if (!climb) return idle();
        treeGround = onFloor(trunk);
        wrap.dataset.perched = 'true';
        walk(perch, 1250, () => {
          nap = { until: Date.now() + 18_000, source: 'tree' };
          announceNap('asleep', 'tree');
          show('tree-sleep', 'dreaming');
          paintInBasket((basketOpenings[orientation] ?? basketOpenings.front)[basket], feature);
          later(18_000, wake);
        }, true);
      });
    });
    return true;
  }

  function hold() {
    held = true;
    wake({ descend: false });
    leaveTree();
    idle();
  }

  function resume() {
    held = false;
    idle();
  }

  function followBall(point, seconds) {
    const scene = room.getBoundingClientRect();
    const footOffset = 11 * wrap.getBoundingClientRect().height / scene.height;
    const goal = onFloor({ x: clamp(point.x, 11, 89), bottom: clamp(100 - point.y - footOffset, 2, 27) });
    const dx = goal.x - position.x;
    const dy = goal.bottom - position.bottom;
    const distance = Math.hypot(dx, dy * 1.25);
    if (distance < 3) {
      facing = 1;
      show('idle', 'alert');
      return true;
    }
    const ratio = Math.min(1, seconds * 91 / distance);
    place(onFloor({ x: position.x + dx * ratio, bottom: position.bottom + dy * ratio }));
    if (Math.abs(dx) > 1) facing = dx < 0 ? -1 : 1;
    runTime += seconds;
    const stride = Math.floor(runTime / .105) % 2 ? 'step-b' : 'step-a';
    show(reduced() ? 'idle' : stride, 'walking');
    return distance < 7;
  }

  function wake({ descend = true } = {}) {
    if (!nap) return false;
    const { source } = nap;
    nap = undefined;
    clearPlan();
    if (source === 'tree' && descend && treeGround && !reduced()) {
      uncoverTreeNap();
      announceNap('awake', source);
      const ground = onFloor(treeGround);
      const branch = { x: ground.x, bottom: Math.max(ground.bottom, position.bottom - 5) };
      walk(branch, 360, () => walk(ground, 1150, () => {
        leaveTree();
        idle();
      }, true), true);
      return true;
    }
    leaveTree();
    announceNap('awake', source);
    idle();
    return true;
  }

  function settleNap() {
    place(bed());
    facing = 1;
    nap = { until: Date.now() + 22_000 };
    announceNap('asleep');
    show('sleep', 'dreaming');
    later(22_000, wake);
  }

  function startNap() {
    clearPlan();
    nap = { until: 0 };
    announceNap('settling');
    const destination = bed();
    const duration = clamp(Math.abs(position.x - destination.x) * 23, 390, 1420);
    if (reduced()) settleNap();
    else walk(destination, duration, settleNap);
  }

  function reconnect() {
    clearPlan();
    if (nap?.until) later(Math.max(0, nap.until - Date.now()), wake);
    else if (nap) startNap();
    else {
      leaveTree();
      idle(2600);
    }
  }

  function react(key) {
    if (key === 'rest') {
      startNap();
      return;
    }
    clearPlan();
    facing = 1;
    const reactions = {
      food: [['groom', 'eating', 370], ['closed', 'eating', 260], ['groom', 'eating', 440]],
      love: [['closed', 'purring', 1400]],
      play: [['closed', 'happy', 1100]]
    };
    sequence(reactions[key], idle);
  }

  function previewPetting(direction) {
    if (!held) return;
    wrap.style.setProperty('--pet-lean', `${clamp(direction * 1.24, -10, 10)}deg`);
    show('closed', 'purring');
  }

  idle(3200);
  return {
    hold, resume, followBall, react, previewPetting, wake, reconnect,
    useLitter(box, done) {
      litterVisit = { box, done };
      if (!held && !nap) {
        leaveTree();
        idle();
      }
    },
    setTree(next) {
      if (tree === next) return;
      const leaving = treeGround || nap?.source === 'tree';
      tree = next;
      visit = 0;
      if (leaving) {
        if (wake({ descend: false })) return;
        leaveTree();
      }
      if (!held && !nap) idle(4000);
    },
    setMood(next) {
      if (mood === next) return;
      mood = next;
      if (!held && !nap) idle();
    },
    setStage(next) {
      if (stage === next) return;
      stage = next;
      draw();
    },
    snapshot: () => ({ ...position, pose, facing })
  };
}
