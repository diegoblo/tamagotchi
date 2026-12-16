// Run from a fresh grading directory against the submitted modules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, readSave, mergeSaves } from './src/game.ts';
import { launchVelocity } from './src/ball-physics.ts';
import { isLit, levels } from './src/stars.ts';

test('sync', () => {
  const guest = newGame(100);
  delete guest.starLevel;
  const old = readSave(JSON.stringify(guest));
  assert.equal(old.starLevel, 0);
  for (let a = 0; a <= 6; a++) {
    for (let b = 0; b <= 6; b++) {
      const first = { ...old, starLevel: a, flightBest: 8 };
      const second = { ...old, starLevel: b, arcadeBest: 10 };
      const result = readSave(JSON.stringify(mergeSaves(first, second)));
      assert.equal(result.starLevel, Math.max(a, b));
      assert.equal(result.flightBest, 8);
      assert.equal(result.arcadeBest, 10);
    }
  }
});

test('throw', () => {
  const end = { time: 1000, x: 30, y: 50 };
  for (const age of [121, 160, 300, 5000]) {
    const samples = [
      { time: 1000 - age, x: 95, y: 0 },
      { time: 880, x: 24, y: 53 },
      { time: 950, x: 29, y: 50 },
      end
    ];
    const velocity = launchVelocity(samples);
    assert.ok(Math.abs(velocity.x - 50) < 1e-8);
    assert.ok(Math.abs(velocity.y + 25) < 1e-8);
  }
  assert.deepEqual(launchVelocity([end]), { x: 0, y: 0 });
});

test('sky', () => {
  // Explicit adjacency list, independent of the game's distance calculation.
  const neighbors = [
    [0,1,3], [0,1,2,4], [1,2,5],
    [0,3,4,6], [1,3,4,5,7], [2,4,5,8],
    [3,6,7], [4,6,7,8], [5,7,8]
  ];
  assert.equal(levels.length, 6);
  for (let mask = 0; mask < 512; mask++) {
    const remaining = new Set(neighbors.map((_, i) => i).filter(i => mask & (1 << i)));
    for (const [cell, adjacent] of neighbors.entries()) {
      const presses = adjacent.filter(i => remaining.has(i)).length;
      assert.equal(isLit(cell, remaining), presses % 2 === 0, `mask=${mask}, cell=${cell}`);
    }
  }
});
