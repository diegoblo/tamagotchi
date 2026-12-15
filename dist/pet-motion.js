import { paintCat, spritesReady } from './art.js?v=6';

const route = [
  { x: 69, bottom: 9 }, { x: 34, bottom: 13 }, { x: 20, bottom: 4 },
  { x: 45, bottom: 5 }, { x: 77, bottom: 9 }, { x: 51, bottom: 4 }
];
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function mountPetMotion(room, wrap, canvas) {
  let stage = 0;
  let pose = 'idle';
  let facing = 1;
  let position = { x: 50, bottom: 3.4 };
  let held = false;
  let visit = 0;
  let timeout;
  let frame;
  let owner;

  const view = () => room.ownerDocument.defaultView;
  const reduced = () => view().matchMedia('(prefers-reduced-motion: reduce)').matches;
  const draw = () => paintCat(canvas, stage, { pose, facing });
  void spritesReady.then(draw);

  function show(next, motion) {
    wrap.dataset.motion = motion;
    if (pose === next) return;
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

  function walk(to, duration, done) {
    const from = position;
    const dx = to.x - from.x;
    const dy = to.bottom - from.bottom;
    let start;
    owner = view();
    facing = dx < 0 ? -1 : 1;
    show('step-a', 'walking');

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
      show(Math.floor(elapsed / 125) % 2 ? 'step-b' : 'step-a', 'walking');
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
    if (held || reduced()) return;
    later(delay, () => {
      if (room.ownerDocument.hidden) {
        schedule(2300);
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
    show('idle', 'calm');
    draw();
    schedule(delay);
  }

  function hold() {
    held = true;
    idle();
  }

  function resume() {
    held = false;
    idle();
  }

  function chase(point) {
    if (reduced()) return;
    clearPlan();
    const origin = position;
    const scene = room.getBoundingClientRect();
    const sprite = wrap.getBoundingClientRect();
    const footOffset = 11 * sprite.height / scene.height;
    const catchAt = { x: clamp(point.x, 16, 84), bottom: clamp(100 - point.y - footOffset, 2, 20) };
    walk(catchAt, 350, () => {
      show('closed', 'alert');
      later(75, () => walk(origin, 350, () => idle()));
    });
  }

  function react(key) {
    clearPlan();
    facing = 1;
    const reactions = {
      food: [['groom', 'eating', 370], ['closed', 'eating', 260], ['groom', 'eating', 440]],
      love: [['closed', 'purring', 1400]],
      play: [['closed', 'happy', 1100]],
      rest: [['closed', 'dozing', 4300]]
    };
    sequence(reactions[key], idle);
  }

  function previewBrush() {
    if (held) show('closed', 'purring');
  }

  idle(3200);
  return {
    hold, resume, chase, react, previewBrush, reconnect: () => idle(2600),
    setStage(next) {
      if (stage === next) return;
      stage = next;
      draw();
    },
    snapshot: () => ({ ...position, pose, facing })
  };
}
