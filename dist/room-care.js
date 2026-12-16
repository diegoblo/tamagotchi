import { icon } from './art.js?v=17';
import { launchVelocity, startBall, stepBall } from './ball-physics.js?v=17';

const foods = {
  salmon: { label: 'Salmón', icon: 'fish', color: '#ffc0aa', reaction: '¡El salmón le ha encantado a Nolan!' },
  chicken: { label: 'Pollo', icon: 'chicken', color: '#ffd796', reaction: 'Nolan se comió el pollo de un bocado.' },
  kibble: { label: 'Croquetas', icon: 'kibble', color: '#e8b183', reaction: 'Croc, croc… Nolan apuró las croquetas.' }
};
const tools = {
  food: { hint: 'Elige un bocado y llévaselo a Nolan.', target: 'Darle comida a Nolan' },
  play: { hint: 'Agarra la pelota, mueve y suelta para lanzarla.', target: 'Lanzar la pelota' },
  love: { hint: 'Desliza la mano sobre Nolan para acariciarlo.', target: 'Acariciar a Nolan' },
  brush: { hint: 'Desliza el cepillo sobre el pelaje de Nolan.', target: 'Cepillar a Nolan' },
  rest: { hint: 'Toca la cestita para acostar a Nolan.', target: 'Acostar a Nolan en su cestita' }
};
const between = (value, min, max) => Math.min(max, Math.max(min, value));

export function mountRoomCare(device, feedback, actor, onCare) {
  const scene = device.querySelector('#care-scene');
  const target = device.querySelector('#care-target');
  const pointer = device.querySelector('#care-pointer');
  const prop = device.querySelector('#care-prop');
  const shadow = device.querySelector('#ball-shadow');
  const tray = device.querySelector('#food-tray');
  const pet = device.querySelector('#pet-wrap');
  const basket = device.querySelector('#nap-basket');
  const room = device.querySelector('#room');
  const cancel = device.querySelector('#cancel-care');
  const buttons = [...device.querySelectorAll('[data-care]')];
  let active;
  let holding;
  let food;
  let samples = [];
  let lastStroke;
  let locked = false;
  let frame;
  let frameWindow;
  let sparkle;
  const grooming = () => active === 'love' || active === 'brush';

  tray.innerHTML = Object.entries(foods).map(([id, choice]) => `<button type="button" class="food-choice"
    data-food="${id}" style="--food-tone:${choice.color}" aria-pressed="false">
    <span>${icon(choice.icon)}</span>${choice.label}</button>`).join('');
  const choices = [...tray.querySelectorAll('[data-food]')];
  const hand = (item) => `<span class="hand-shape">${icon('hand')}</span>${item
    ? `<span class="carried-food" style="--treat:${item.color}">${icon(item.icon)}</span>` : ''}`;

  function place(el, point) {
    el.style.left = `${point.x}%`;
    el.style.top = `${point.y}%`;
  }

  function pointAt(event) {
    const rect = scene.getBoundingClientRect();
    return {
      x: 100 * (event.clientX - rect.left) / rect.width,
      y: 100 * (event.clientY - rect.top) / rect.height,
      time: event.timeStamp
    };
  }

  function overTarget(event) {
    const rect = target.getBoundingClientRect();
    return event.clientX >= rect.left && event.clientX <= rect.right &&
      event.clientY >= rect.top && event.clientY <= rect.bottom;
  }

  function focusPoint() {
    const box = scene.getBoundingClientRect();
    if (active === 'play') return { x: actor.snapshot().x < 50 ? 64 : 34, y: 84 };
    const sprite = (active === 'rest' ? basket : pet).getBoundingClientRect();
    const face = active === 'rest' ? .64 : ([.67, .6, .54, .52][Number(room.dataset.stage)] ?? .67);
    return {
      x: 100 * (sprite.left - box.left + .49 * sprite.width) / box.width,
      y: 100 * (sprite.top - box.top + face * sprite.height) / box.height
    };
  }

  function release() {
    const id = holding;
    holding = undefined;
    delete scene.dataset.grabbing;
    if (id !== undefined && scene.hasPointerCapture(id)) scene.releasePointerCapture(id);
  }

  function clearBall() {
    frameWindow?.cancelAnimationFrame(frame);
    frame = undefined;
    delete scene.dataset.flying;
    prop.hidden = shadow.hidden = true;
  }

  function stop(restoreFocus = false) {
    if (!active) return;
    const button = buttons.find(({ dataset }) => dataset.care === active);
    release();
    active = undefined;
    clearBall();
    sparkle?.cancel();
    actor.resume();
    locked = false;
    scene.hidden = pointer.hidden = tray.hidden = cancel.hidden = true;
    button.setAttribute('aria-pressed', 'false');
    if (restoreFocus) button.focus({ preventScroll: true });
  }

  function complete(details) {
    const key = active;
    const restoreFocus = device.contains(device.ownerDocument.activeElement);
    stop(restoreFocus);
    onCare(key, details);
  }

  function finishGrooming() {
    complete(active === 'brush' ? { message: 'Nolan ronronea con el cepillado. ¡Le encanta!' } : undefined);
  }

  function chooseFood(next, focus = false) {
    food = next;
    const item = foods[next];
    choices.forEach((choice) => choice.setAttribute('aria-pressed', String(choice.dataset.food === next)));
    pointer.innerHTML = hand(item);
    target.disabled = false;
    target.setAttribute('aria-label', `Darle ${item.label.toLowerCase()} a Nolan`);
    feedback.textContent = `Llévale ${item.label.toLowerCase()} a Nolan con la mano.`;
    if (focus) target.focus({ preventScroll: true });
  }

  function stroke(point) {
    const first = !lastStroke;
    const direction = lastStroke ? point.x - lastStroke.x : 0;
    lastStroke = point;
    actor.previewPetting(direction);
    prop.innerHTML = icon('heart');
    place(prop, point);
    prop.hidden = false;
    sparkle?.cancel();
    sparkle = prop.animate([
      { opacity: 1, translate: '0px 0px', scale: .85 },
      { opacity: 0, translate: '0px -24px', scale: 1.15 }
    ], { duration: 380, fill: 'forwards' });
    feedback.textContent = first && active === 'love' ? 'Se inclina hacia tu mano.' : '¡Está ronroneando!';
  }

  function showBall(ball) {
    prop.hidden = shadow.hidden = false;
    place(prop, { x: ball.x, y: ball.y - ball.z });
    place(shadow, ball);
    prop.style.setProperty('--ball-turn', `${ball.turn}deg`);
    shadow.style.opacity = String(between(.65 - ball.z * .021, .19, .65));
    shadow.style.scale = String(1 + ball.z * .012);
  }

  function readyBall(hint) {
    clearBall();
    locked = false;
    place(target, focusPoint());
    if (hint) feedback.textContent = hint;
  }

  function launch(point, velocity) {
    actor.hold();
    locked = true;
    pointer.hidden = true;
    scene.dataset.flying = 'true';
    prop.innerHTML = icon('ball');
    let ball = startBall(point, velocity);
    let time;
    let caught = false;
    showBall(ball);
    feedback.textContent = '¡Nolan va detrás de la pelota!';

    function tick(now) {
      const dt = time === undefined ? .016 : between((now - time) / 1000, .001, .045);
      time = now;
      ball = stepBall(ball, dt);
      showBall(ball);
      if (ball.age >= .12) caught = actor.followBall(ball, dt);
      const speed = Math.hypot(ball.vx, ball.vy);
      if (ball.age > .42 && caught && ball.z < 1.6 && (ball.settled || speed < 25)) {
        readyBall();
        onCare('play', { message: '¡La atrapó! Puedes volver a lanzársela.' });
        return;
      }
      frameWindow = scene.ownerDocument.defaultView;
      frame = frameWindow.requestAnimationFrame(tick);
    }

    frameWindow = scene.ownerDocument.defaultView;
    frame = frameWindow.requestAnimationFrame(tick);
  }

  function collect() {
    if (active === 'food' && food) {
      complete({ message: foods[food].reaction });
    } else if (grooming()) {
      finishGrooming();
    } else if (active === 'rest') {
      complete();
    }
  }

  function start(button) {
    const kind = button.dataset.care;
    if (kind === 'rest' && actor.wake()) {
      feedback.textContent = 'Nolan se despereza en su cestita.';
      return;
    }
    if (kind === active) {
      stop(true);
      feedback.textContent = 'Elige un cuidado cuando te apetezca.';
      return;
    }

    stop();
    actor.hold();
    active = kind;
    food = undefined;
    lastStroke = undefined;
    scene.dataset.tool = kind;
    scene.hidden = cancel.hidden = false;
    const selectingFood = kind === 'food';
    tray.hidden = !selectingFood;
    target.disabled = selectingFood;
    target.setAttribute('aria-label', tools[kind].target);
    target.innerHTML = kind === 'play' ? icon('ball') : '';
    pointer.innerHTML = kind === 'brush' ? `<span class="hand-shape">${icon('brush')}</span>` : hand();
    choices.forEach((choice) => choice.setAttribute('aria-pressed', 'false'));
    place(target, focusPoint());
    button.setAttribute('aria-pressed', 'true');
    feedback.textContent = tools[kind].hint;
    (selectingFood ? choices[0] : target).focus({ preventScroll: true });
  }

  scene.addEventListener('pointermove', (event) => {
    if (!active || active === 'rest' || locked) return;
    const point = pointAt(event);
    place(pointer, point);
    pointer.hidden = false;
    if (holding !== event.pointerId) return;
    if (active === 'play') {
      samples.push(point);
      if (samples.length > 35) samples.shift();
      showBall({ ...point, z: 2, turn: 0 });
    }
    if (grooming() && overTarget(event) &&
      (!lastStroke || Math.hypot(point.x - lastStroke.x, point.y - lastStroke.y) >= 3)) stroke(point);
  });

  scene.addEventListener('pointerdown', (event) => {
    if (!active || active === 'rest' || locked || holding !== undefined || event.button !== 0) return;
    const choice = event.target.closest('[data-food]');
    if (active === 'food' && choice) chooseFood(choice.dataset.food);
    if ((active === 'food' && !food) || (active === 'play' && !target.contains(event.target))) return;

    const point = pointAt(event);
    holding = event.pointerId;
    scene.setPointerCapture(holding);
    scene.dataset.grabbing = 'true';
    place(pointer, point);
    pointer.hidden = false;
    if (active === 'play') {
      target.focus({ preventScroll: true });
      prop.innerHTML = icon('ball');
      samples = [point];
      showBall({ ...point, z: 2, turn: 0 });
    }
    if (grooming() && overTarget(event)) stroke(point);
  });

  scene.addEventListener('pointerup', (event) => {
    if (holding !== event.pointerId) return;
    if (grooming()) {
      if (lastStroke || overTarget(event)) finishGrooming();
      else exit();
      return;
    }
    const point = pointAt(event);
    delete scene.dataset.grabbing;
    holding = undefined;
    pointer.hidden = event.pointerType !== 'mouse';
    if (locked) return;
    if (active === 'play') {
      const start = samples[0];
      const distance = Math.hypot(point.x - start.x, point.y - start.y);
      if (distance < 3) {
        clearBall();
        feedback.textContent = 'Arrastra la pelota y suéltala para lanzarla.';
        return;
      }
      const velocity = launchVelocity([...samples, point]);
      if (Math.hypot(velocity.x, velocity.y) < 10) {
        velocity.x = between((point.x - start.x) * .8, -38, 38);
        velocity.y = between((point.y - start.y) * .8, -32, 32);
      }
      launch(point, velocity);
    } else if (active === 'food' && overTarget(event)) {
      collect();
    } else if (active === 'food') {
      feedback.textContent = `Acerca ${foods[food].label.toLowerCase()} a la zona marcada.`;
    }
  });

  scene.addEventListener('lostpointercapture', (event) => {
    if (holding !== event.pointerId) return;
    holding = undefined;
    if (grooming()) {
      exit();
      return;
    }
    delete scene.dataset.grabbing;
    pointer.hidden = true;
    if (active === 'play') clearBall();
  });
  scene.addEventListener('pointerleave', () => { pointer.hidden = true; });
  target.addEventListener('click', (event) => {
    if (!active || locked) return;
    if (active === 'rest') {
      collect();
      return;
    }
    if (event.detail !== 0) return;
    if (active === 'play') {
      const point = focusPoint();
      launch(point, { x: point.x > 50 ? -68 : 68, y: -21 });
    } else collect();
  });
  choices.forEach((choice) => choice.addEventListener('click', (event) => {
    if (event.detail === 0) chooseFood(choice.dataset.food, true);
  }));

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
    if (active && !locked) place(target, focusPoint());
  });
  resize.observe(scene);

  return {
    cancel: stop,
    reconnect() {
      release();
      pointer.hidden = true;
      if (active === 'play' && locked) readyBall(tools.play.hint);
      if (active && !locked) place(target, focusPoint());
    }
  };
}
