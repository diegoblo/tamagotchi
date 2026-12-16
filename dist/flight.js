import { paintCat, spritesReady } from './art.js?v=31';

const W = 360;
const H = 214;
const CAT_X = 82;
const RADIUS = 10;
const CLOUD_W = 42;

export function beginFlight() {
  return { y: H / 2, velocity: -123, score: 0, distance: 0, clouds: [], ended: false };
}

export function advanceFlight(flight, seconds, random = Math.random) {
  const dt = Math.min(.035, Math.max(0, seconds));
  flight.velocity += 440 * dt;
  flight.y += flight.velocity * dt;
  const speed = 88 + Math.min(flight.score * 3, 42);
  flight.distance += speed * dt;
  if (flight.clouds.length === 0 || flight.clouds.at(-1).x < W - 131) {
    const gap = Math.max(77, 104 - flight.score);
    flight.clouds.push({ x: W + 16, y: 65 + random() * 84, gap, cleared: false });
  }
  for (const cloud of flight.clouds) {
    cloud.x -= speed * dt;
    const crosses = CAT_X + RADIUS > cloud.x && CAT_X - RADIUS < cloud.x + CLOUD_W;
    const outside = flight.y - RADIUS < cloud.y - cloud.gap / 2 || flight.y + RADIUS > cloud.y + cloud.gap / 2;
    if (crosses && outside) flight.ended = true;
    if (!cloud.cleared && cloud.x + CLOUD_W < CAT_X - RADIUS) {
      cloud.cleared = true;
      flight.score += 1;
    }
  }
  if (flight.clouds[0]?.x < -CLOUD_W) flight.clouds.shift();
  if (flight.y + RADIUS > H - 11 || flight.y - RADIUS < 0) flight.ended = true;
  return flight;
}

function pixelCloud(ctx, x, y, w, h, flip) {
  ctx.fillStyle = '#9b7ac4';
  ctx.fillRect(x + 2, y, w - 4, h);
  const lip = flip ? y : y + h - 9;
  ctx.fillStyle = '#e3caef';
  ctx.fillRect(x, lip, w, 9);
  ctx.fillRect(x + 7, lip + (flip ? -5 : 6), w - 14, 8);
  ctx.fillStyle = '#cfafe7';
  ctx.fillRect(x + 5, y + (flip ? 13 : 2), w - 10, Math.max(0, h - 15));
}

export function mountFlight(screen, stage, best, finish) {
  screen.innerHTML = `
    <div class="flight-info"><strong>Nolan entre nubes</strong><span data-flight-score>0 · Récord ${best}</span></div>
    <button class="flight-area" type="button" aria-label="Saltar con Nolan">
      <canvas width="${W}" height="${H}" aria-hidden="true"></canvas>
      <span class="flight-overlay">Toca para saltar</span>
    </button>
    <p class="arcade-help" data-flight-status role="status">Toca la pantalla o pulsa Espacio para esquivar las nubes.</p>`;
  const button = screen.querySelector('.flight-area');
  const overlay = screen.querySelector('.flight-overlay');
  const status = screen.querySelector('[data-flight-status]');
  const score = screen.querySelector('[data-flight-score]');
  const context = screen.querySelector('canvas').getContext('2d');
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 96;
  let flight;
  let frame;
  let time;
  let live = true;
  let record = best;
  let scored = -1;
  let phase = 'ready';

  const gradient = context.createLinearGradient(0, 0, 0, H);
  gradient.addColorStop(0, '#302857');
  gradient.addColorStop(.59, '#805ba9');
  gradient.addColorStop(1, '#e58d9a');

  function draw() {
    context.fillStyle = gradient;
    context.fillRect(0, 0, W, H);
    context.fillStyle = '#fdd8c5';
    context.fillRect(279, 29, 18, 18);
    context.fillStyle = '#ffe3d286';
    for (let i = 0; i < 13; i++) {
      const x = (18 + i * 57 - (flight?.distance ?? 0) * .15 % W + W) % W;
      context.fillRect(x, 15 + i * 17 % 128, i % 4 === 1 ? 3 : 2, 2);
    }
    context.fillStyle = '#51406f';
    for (let i = 0; i < 16; i++) {
      const x = (i * 27 - (flight?.distance ?? 0) * .45 % W + W) % W;
      const roof = 165 + i * 11 % 28;
      context.fillRect(x, roof + 5, 23, H - roof);
      context.fillRect(x + 4, roof, 15, 5);
      context.fillStyle = '#f1aa8891';
      context.fillRect(x + 6, roof + 9, 3, 5);
      context.fillStyle = '#51406f';
    }
    for (const cloud of flight?.clouds ?? []) {
      const top = cloud.y - cloud.gap / 2;
      const bottom = cloud.y + cloud.gap / 2;
      pixelCloud(context, cloud.x, 0, CLOUD_W, top, false);
      pixelCloud(context, cloud.x, bottom, CLOUD_W, H - bottom, true);
    }
    context.fillStyle = '#302348';
    context.fillRect(0, H - 11, W, 11);
    context.imageSmoothingEnabled = false;
    context.save();
    context.translate(CAT_X, flight?.y ?? H / 2);
    context.rotate(Math.max(-.24, Math.min(.33, (flight?.velocity ?? 0) / 650)));
    context.fillStyle = '#ffe394';
    context.fillRect(-18, 1, 7, 3);
    context.fillRect(-25, 4, 4, 2);
    context.drawImage(sprite, -28, -29, 56, 49);
    context.restore();
  }

  function tick(now) {
    if (!live || phase !== 'flying') return;
    const dt = time === undefined ? .016 : (now - time) / 1000;
    time = now;
    advanceFlight(flight, dt);
    if (flight.score !== scored) {
      scored = flight.score;
      score.textContent = `${scored} · Récord ${Math.max(record, scored)}`;
    }
    draw();
    if (flight.ended) {
      phase = 'ended';
      record = Math.max(record, flight.score);
      finish(flight.score);
      overlay.textContent = 'Volver a volar';
      overlay.hidden = false;
      status.textContent = `Nubes esquivadas: ${flight.score}. Récord: ${record}.`;
      return;
    }
    frame = requestAnimationFrame(tick);
  }

  function jump() {
    if (phase === 'flying') {
      flight.velocity = -136;
      return;
    }
    flight = beginFlight();
    time = undefined;
    phase = 'flying';
    scored = -1;
    overlay.hidden = true;
    status.textContent = 'Un toque, un salto.';
    frame = requestAnimationFrame(tick);
  }

  function onKey(event) {
    if (event.key !== ' ' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    if (!event.repeat) jump();
  }

  button.addEventListener('click', jump);
  const cabinet = screen.closest('.handheld');
  cabinet.querySelector('[data-handheld-jump]').onclick = () => { jump(); button.focus(); };
  cabinet.addEventListener('keydown', onKey);
  draw();
  void spritesReady.then(() => {
    paintCat(sprite, stage, { pose: 'step-a' });
    if (live) draw();
  });
  return () => {
    live = false;
    cancelAnimationFrame(frame);
    cabinet.removeEventListener('keydown', onKey);
    cabinet.querySelector('[data-handheld-jump]').onclick = null;
  };
}
