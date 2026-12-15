import test from 'node:test';
import assert from 'node:assert/strict';
import { ballFloor, launchVelocity, startBall, stepBall } from './dist/ball-physics.js';

test('recent drag direction and speed determine the release impulse', () => {
  const end = { x: 45, y: 71, time: 160 };
  const slow = launchVelocity([{ x: 42, y: 70, time: 65 }, end]);
  const quick = launchVelocity([{ x: 42, y: 70, time: 132 }, end]);
  assert.ok(quick.x > slow.x);
  assert.ok(quick.y > slow.y);
  const inward = launchVelocity([{ x: 85, y: 97, time: 152 }, end]);
  assert.ok(inward.x < 0 && inward.y < 0);
  assert.ok(Math.hypot(inward.x, inward.y) <= 149.0001);
});

test('the ball reflects at the walls, bounces and eventually settles', () => {
  const initial = startBall({ x: ballFloor.right - 1, y: 70 }, { x: 100, y: 0 });
  let ball = stepBall(initial, .06);
  assert.ok(ball.vx < 0);
  assert.ok(ball.z > initial.z);
  for (let frame = 0; frame < 360 && !ball.settled; frame++) {
    ball = stepBall(ball, 1 / 120);
    assert.ok(ball.x >= ballFloor.left && ball.x <= ballFloor.right);
    assert.ok(ball.y >= ballFloor.back && ball.y <= ballFloor.front);
    assert.ok(ball.z >= 0);
  }
  assert.ok(ball.bounces > 0);
  assert.equal(ball.settled, true);
});

test('a fast release rolls farther than a soft release on the same line', () => {
  const stop = (vx) => {
    let ball = startBall({ x: 20, y: 70 }, { x: vx, y: 0 });
    for (let frame = 0; frame < 360 && !ball.settled; frame++) ball = stepBall(ball, 1 / 120);
    return ball.x;
  };
  assert.ok(stop(42) > stop(14) + 10);
});
