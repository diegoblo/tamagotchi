export const ballFloor = { left: 9, right: 91, back: 57, front: 91 };
const GRAVITY = 128;
type Point = { x: number; y: number };
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function launchVelocity(samples: Array<Point & { time: number }>) {
  const end = samples.at(-1);
  if (!end) return { x: 0, y: 0 };
  const start = samples.find(({ time }) => end.time - time <= 120) ?? end;
  const seconds = Math.max(.035, (end.time - start.time) / 1000);
  const x = (end.x - start.x) / seconds;
  const y = (end.y - start.y) / seconds;
  const limit = Math.max(1, Math.hypot(x, y) / 149);
  return { x: x / limit, y: y / limit };
}

export function startBall(point: Point, velocity: Point) {
  const speed = Math.hypot(velocity.x, velocity.y);
  const { left, right, back, front } = ballFloor;
  return {
    x: clamp(point.x, left, right),
    y: clamp(point.y, back, front),
    z: clamp(2 + back - point.y, 2, 22),
    vx: velocity.x,
    vy: velocity.y * .72,
    vz: clamp(13 + .17 * speed, 13, 38),
    turn: 0,
    age: 0,
    bounces: 0,
    settled: false
  };
}

export function stepBall(previous: ReturnType<typeof startBall>, seconds: number) {
  const ball = { ...previous };
  const { left, right, back, front } = ballFloor;
  const duration = clamp(seconds, 0, .12);
  const steps = Math.max(1, Math.ceil(duration / .012));
  const dt = duration / steps;
  for (let i = 0; i < steps; i++) {
    const airborne = ball.z > 0 || ball.vz > 0;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.x < left || ball.x > right) {
      ball.x = clamp(ball.x, left, right);
      ball.vx *= -.67;
    }
    if (ball.y < back || ball.y > front) {
      ball.y = clamp(ball.y, back, front);
      ball.vy *= -.62;
    }

    if (airborne) {
      ball.vz -= GRAVITY * dt;
      ball.z += ball.vz * dt;
      if (ball.z < 0) {
        ball.z = 0;
        ball.bounces += 1;
        ball.vz = Math.abs(ball.vz) > 11 ? -ball.vz * .46 : 0;
        ball.vx *= .76;
        ball.vy *= .76;
      }
    }

    const drag = Math.exp(-(airborne ? 1.1 : 3.8) * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    ball.turn += (ball.vx + ball.vy * .38) * dt * 13;
  }
  ball.age += duration;
  ball.settled = ball.z === 0 && ball.vz === 0 && Math.hypot(ball.vx, ball.vy) < 3;
  return ball;
}
