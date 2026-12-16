import { paintCat, spritesReady } from './art.js?v=27';

export const basketSpot = { x: 25, bottom: 8 };

const route = [
  { x: 69, bottom: 9 }, { x: 34, bottom: 13 }, { x: 17, bottom: 3 },
  { x: 45, bottom: 5 }, { x: 77, bottom: 9 }, { x: 51, bottom: 4 }
];
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function treeSpots(bounds, scene, basket, mirrored = false) {
  const at = (x, y) => ({
    x: clamp(100 * (bounds.left + bounds.width * (mirrored ? 1 - x : x) - scene.left) / scene.width, 7, 93),
    bottom: clamp(100 * (scene.bottom - bounds.top - bounds.height * y) / scene.height, 2, 78)
  });
  return { trunk: at(.45, .87), perch: at(basket ? .67 : .32, basket ? .32 : .22) };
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
      place({ x: from.x + dx * ease, bottom: from.bottom + dy * ease });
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

  function leaveTree() {
    if (treeGround) place(treeGround);
    treeGround = undefined;
    delete wrap.dataset.perched;
  }

  function visitTree() {
    const bounds = tree.getBoundingClientRect();
    const scene = room.getBoundingClientRect();
    if (!bounds.width || !bounds.height || !scene.width || !scene.height) return false;
    const fromRear = tree.dataset.view === 'rear';
    const { trunk, perch } = treeSpots(bounds, scene, treeVisits % 2, fromRear !== tree.classList.contains('flipped'));
    const climb = treeVisits % 3 !== 2;
    treeVisits += 1;
    walk(trunk, 1150, () => {
      facing = 1;
      sequence([['groom', 'scratching', 1600]], () => {
        if (!climb) return idle();
        treeGround = trunk;
        wrap.dataset.perched = 'true';
        walk(perch, 1250, () => {
          nap = { until: Date.now() + 18_000, source: 'tree' };
          announceNap('asleep', 'tree');
          show('tree-sleep', 'dreaming');
          later(18_000, wake);
        }, true);
      });
    });
    return true;
  }

  function hold() {
    held = true;
    wake();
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
    const goal = { x: clamp(point.x, 11, 89), bottom: clamp(100 - point.y - footOffset, 2, 27) };
    const dx = goal.x - position.x;
    const dy = goal.bottom - position.bottom;
    const distance = Math.hypot(dx, dy * 1.25);
    if (distance < 3) {
      facing = 1;
      show('idle', 'alert');
      return true;
    }
    const ratio = Math.min(1, seconds * 91 / distance);
    place({ x: position.x + dx * ratio, bottom: position.bottom + dy * ratio });
    if (Math.abs(dx) > 1) facing = dx < 0 ? -1 : 1;
    runTime += seconds;
    const stride = Math.floor(runTime / .105) % 2 ? 'step-b' : 'step-a';
    show(reduced() ? 'idle' : stride, 'walking');
    return distance < 7;
  }

  function wake() {
    if (!nap) return false;
    const { source } = nap;
    nap = undefined;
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
        if (wake()) return;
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
