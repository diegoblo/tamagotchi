import test from 'node:test';
import assert from 'node:assert/strict';
import { care, dayKey, growthMood, meter, newGame, progress, readSave } from './dist/game.js';

const date = (offset) => new Date(2026, 11, 15 + offset, 13);

test('four stages unlock after 0, 7, 14 and 21 days of care', () => {
  let game = newGame(date(0).getTime());
  assert.equal(progress(game, date(0)).stage, 0);
  for (let day = 0; day < 23; day += 1) {
    game = care(game, 'food', date(day));
    game = care(game, 'love', date(day));
    const total = day + 1;
    const stage = Math.min(3, Math.floor(total / 7));
    assert.deepEqual(progress(game, date(day)), { total: Math.min(total, 21), stage, today: ['food', 'love'] });
  }
});

test('repeating a care does not finish a day and pauses do not erase progress', () => {
  let game = newGame(date(0).getTime());
  game = care(care(game, 'food', date(0)), 'food', date(0));
  assert.equal(progress(game, date(0)).total, 0);
  game = care(game, 'rest', date(0));
  assert.equal(progress(game, date(0)).total, 1);
  assert.deepEqual(progress(game, date(8)), { total: 1, stage: 0, today: [] });
  assert.equal(meter(game, 'food', date(8).getTime()), 22);
  assert.equal(meter(care(game, 'food', date(8)), 'food', date(8).getTime()), 100);
});

test('stale or invalid saves cannot inflate a date or break the game', () => {
  const game = newGame(date(0).getTime());
  game.days = { [dayKey(date(0))]: ['rest', 'rest', 'invalid'], [dayKey(date(2))]: ['rest', 'love'] };
  const saved = readSave(JSON.stringify(game));
  assert.deepEqual(progress(saved, date(0)), { total: 0, stage: 0, today: ['rest'] });
  assert.equal(progress(saved, date(2)).total, 1);
  assert.equal(progress(readSave('{bad')).stage, 0);
});

test('growth feedback responds to care and pauses without revealing dates', () => {
  let game = newGame(date(0).getTime());
  assert.equal(growthMood(game, date(0)), 'settling');
  game = care(game, 'food', date(0));
  assert.equal(growthMood(game, date(0)), 'together');
  game = care(game, 'rest', date(0));
  assert.equal(growthMood(game, date(0)), 'thriving');
  assert.equal(growthMood(game, date(1)), 'thriving');
  assert.equal(growthMood(game, date(5)), 'returning');
});

test('old Polaroids and new Polaroids with a pose keep their saved data', () => {
  const time = date(3).getTime();
  const oldPhoto = { id: 'old', time, stage: 0 };
  const posedPhoto = {
    id: 'posed', time, stage: 0, look: { x: 69, bottom: 9, pose: 'groom', facing: 1 }
  };
  const game = { ...newGame(time), photos: [posedPhoto, oldPhoto] };
  assert.deepEqual(readSave(JSON.stringify(game)).photos, [posedPhoto, oldPhoto]);
});
