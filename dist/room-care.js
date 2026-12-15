import { icon } from './art.js?v=6';

const tools = {
  food: { icon: 'fish', hint: 'Lleva el pescadito hasta Nolan.', target: 'Darle el pescadito a Nolan' },
  play: { icon: 'ball', hint: 'Lanza la pelota por el suelo.', target: 'Lanzar la pelota en el suelo' },
  love: { icon: 'brush', hint: 'Arrastra el cepillo sobre Nolan o tócalo varias veces.', target: 'Dar una pasada con el cepillo a Nolan' },
  rest: { icon: 'lamp', hint: 'Toca la lámpara para apagarla.', target: 'Apagar la lámpara' }
};

const between = (value, min, max) => Math.min(max, Math.max(min, value));

export function mountRoomCare(device, feedback, actor, onCare) {
  const scene = device.querySelector('#care-scene');
  const target = device.querySelector('#care-target');
  const pointer = device.querySelector('#care-pointer');
  const prop = device.querySelector('#care-prop');
  const pet = device.querySelector('#pet-wrap');
  const room = device.querySelector('#room');
  const cancel = device.querySelector('#cancel-care');
  const buttons = [...device.querySelectorAll('[data-care]')];
  let active;
  let holding;
  let lastStroke;
  let steps = 0;
  let locked = false;
  let timer;
  let roll;
  let sparkle;
  let sleepTimer;

  function position(el, point) {
    el.style.left = `${point.x}%`;
    el.style.top = `${point.y}%`;
  }

  function pointAt(event) {
    const rect = scene.getBoundingClientRect();
    return { x: 100 * (event.clientX - rect.left) / rect.width,
      y: 100 * (event.clientY - rect.top) / rect.height };
  }

  function hit(event) {
    const rect = target.getBoundingClientRect();
    return event.clientX >= rect.left && event.clientX <= rect.right &&
      event.clientY >= rect.top && event.clientY <= rect.bottom;
  }

  function focusPoint() {
    if (active === 'play') return { x: steps % 2 ? 24 : 75, y: 77 };
    if (active === 'rest') return { x: 77, y: 29 };
    const box = scene.getBoundingClientRect();
    const sprite = pet.getBoundingClientRect();
    const face = [.67, .6, .54, .52][Number(room.dataset.stage)] ?? .67;
    return {
      x: 100 * (sprite.left - box.left + .46 * sprite.width) / box.width,
      y: 100 * (sprite.top - box.top + face * sprite.height) / box.height
    };
  }

  function stop(restoreFocus = false) {
    if (!active) return;
    const button = buttons.find(({ dataset }) => dataset.care === active);
    if (holding !== undefined && scene.hasPointerCapture(holding)) scene.releasePointerCapture(holding);
    holding = undefined;
    active = undefined;
    clearTimeout(timer);
    actor.resume();
    roll?.cancel();
    sparkle?.cancel();
    locked = false;
    scene.hidden = pointer.hidden = prop.hidden = cancel.hidden = true;
    button.setAttribute('aria-pressed', 'false');
    if (restoreFocus) button.focus({ preventScroll: true });
  }

  function complete() {
    const key = active;
    const restoreFocus = device.contains(device.ownerDocument.activeElement);
    stop(restoreFocus);
    onCare(key);
  }

  function afterMotion(work, delay) {
    const reduced = scene.ownerDocument.defaultView.matchMedia('(prefers-reduced-motion: reduce)').matches;
    timer = setTimeout(work, reduced ? 80 : delay);
    return reduced;
  }

  function brush(point) {
    lastStroke = point;
    steps += 1;
    actor.previewBrush();
    prop.innerHTML = icon('sparkle');
    position(prop, point);
    prop.hidden = false;
    sparkle?.cancel();
    sparkle = prop.animate([
      { opacity: 1, translate: '0px 0px', scale: .8 },
      { opacity: 0, translate: '0px -24px', scale: 1.3 }
    ], { duration: 360, fill: 'forwards' });
    if (steps === 4) {
      locked = true;
      pointer.hidden = true;
      afterMotion(complete, 280);
      return;
    }
    feedback.textContent = steps === 1 ? 'Eso es. Dale alguna pasada más.' : '¡Le está encantando!';
  }

  function throwBall(point) {
    const box = scene.getBoundingClientRect();
    const x = between(point.x, 16, 84);
    const y = between(point.y, 62, 89);
    steps += 1;
    locked = true;
    pointer.hidden = true;
    prop.innerHTML = icon('ball');
    position(prop, { x, y });
    prop.hidden = false;
    feedback.textContent = '¡Nolan va detrás de la pelota!';

    const reduced = afterMotion(() => {
      prop.hidden = true;
      if (steps === 2) {
        complete();
        return;
      }
      locked = false;
      position(target, focusPoint());
      feedback.textContent = '¡La atrapó! Lánzasela una vez más.';
    }, 850);
    if (reduced) return;

    const dx = (x - 49) * box.width / 100;
    const dy = (y - 88) * box.height / 100;
    roll = prop.animate([
      { translate: `${-dx}px ${20 - dy}px`, rotate: '0deg' },
      { translate: '0px 0px', rotate: '340deg' }
    ], { duration: 400, easing: 'cubic-bezier(.15,.55,.35,1)' });
    actor.chase({ x, y });
  }

  function useTool(point) {
    if (locked) return;
    if (active === 'love') {
      brush(point);
      return;
    }
    if (active === 'play') {
      throwBall(point);
      return;
    }
    if (active === 'rest') {
      room.classList.add('sleeping');
      clearTimeout(sleepTimer);
      sleepTimer = setTimeout(() => room.classList.remove('sleeping'), 4600);
    }
    complete();
  }

  function start(button) {
    const kind = button.dataset.care;
    if (kind === active) {
      stop(true);
      feedback.textContent = 'Elige un cuidado cuando te apetezca.';
      return;
    }
    stop();
    actor.hold();
    active = kind;
    steps = 0;
    lastStroke = undefined;
    scene.dataset.tool = kind;
    scene.hidden = cancel.hidden = false;
    target.setAttribute('aria-label', tools[kind].target);
    target.innerHTML = icon(tools[kind].icon);
    pointer.innerHTML = icon(tools[kind].icon);
    position(target, focusPoint());
    button.setAttribute('aria-pressed', 'true');
    feedback.textContent = tools[kind].hint;
    target.focus({ preventScroll: true });
  }

  scene.addEventListener('pointermove', (event) => {
    if (!active || locked) return;
    const point = pointAt(event);
    position(pointer, point);
    pointer.hidden = false;
    if (active !== 'love' || holding !== event.pointerId || !hit(event)) return;
    const farEnough = !lastStroke || Math.hypot(point.x - lastStroke.x, point.y - lastStroke.y) >= 3;
    if (farEnough) brush(point);
  });
  scene.addEventListener('pointerdown', (event) => {
    if (!active || locked || holding !== undefined || event.button !== 0) return;
    holding = event.pointerId;
    scene.setPointerCapture(holding);
    const point = pointAt(event);
    position(pointer, point);
    pointer.hidden = false;
    if (active === 'love' && hit(event)) brush(point);
  });
  scene.addEventListener('pointerup', (event) => {
    if (holding !== event.pointerId) return;
    holding = undefined;
    pointer.hidden = event.pointerType !== 'mouse';
    if (!active || locked || active === 'love') return;
    const point = pointAt(event);
    if (active === 'play' ? point.y >= 53 && point.y <= 100 && point.x >= 0 && point.x <= 100 : hit(event)) {
      useTool(point);
    }
  });
  scene.addEventListener('lostpointercapture', () => { holding = undefined; });
  scene.addEventListener('pointerleave', () => { pointer.hidden = true; });
  target.addEventListener('click', (event) => {
    if (event.detail === 0 && active) useTool(focusPoint());
  });
  function exit() {
    stop(true);
    feedback.textContent = 'Elige un cuidado cuando te apetezca.';
  }
  device.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && active) {
      event.preventDefault();
      exit();
    }
  });
  cancel.addEventListener('click', exit);
  buttons.forEach((button) => button.addEventListener('click', () => start(button)));
  const resize = new ResizeObserver(() => {
    if (active && !locked) position(target, focusPoint());
  });
  resize.observe(scene);
}
