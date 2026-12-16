import test from 'node:test';
import assert from 'node:assert/strict';
import { care, dayKey, growthMood, hangOnDesk, litterContents, litterStatus, mergeSaves, meter, newGame, progress, readSave, saveDrawing, saveRoomStyle, scoopLitter, startLitter, visitVet } from './dist/game.js';
import { roomTime } from './dist/lighting.js';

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

test('different devices merge care, photos and high scores without reviving an erased drawing', () => {
  const local = {
    ...care(newGame(date(0).getTime()), 'food', date(2)),
    photos: [{ id: 'a', time: date(2).getTime(), stage: 0 }],
    drawing: 'old', drawingUpdated: 80, arcadeBest: 3
  };
  const remote = {
    ...care(newGame(date(1).getTime()), 'love', date(2)),
    photos: [{ id: 'b', time: date(3).getTime(), stage: 0 }],
    drawing: '', drawingUpdated: 90, flightBest: 7
  };
  const merged = mergeSaves(local, remote);
  assert.deepEqual(mergeSaves(remote, local), merged);
  assert.equal(merged.started, local.started);
  assert.equal(progress(merged, date(2)).total, 1);
  assert.deepEqual(merged.photos.map(({ id }) => id), ['b', 'a']);
  assert.equal(merged.drawing, '');
  assert.equal(merged.arcadeBest, 3);
  assert.equal(merged.flightBest, 7);
});

const hour = (offset) => date(0).getTime() + offset * 3_600_000;

test('the scoop removes one specific drop, and only finishing the box counts as care', () => {
  const game = newGame(hour(0));
  const date = new Date(hour(6));
  const { drops } = litterContents(game, date.getTime());
  const partlyClean = scoopLitter(game, drops[1], date);
  assert.deepEqual(litterContents(partlyClean, hour(6)).drops, [drops[0], drops[2]]);
  assert.equal(scoopLitter(partlyClean, drops[1], date), partlyClean);
  assert.equal(partlyClean.lastCare.clean, undefined);
  const otherDevice = scoopLitter(game, drops[2], date);
  const merged = readSave(JSON.stringify(mergeSaves(partlyClean, otherDevice)));
  assert.deepEqual(litterContents(merged, hour(6)).drops, [drops[0]]);
  const clean = scoopLitter(merged, drops[0], date);
  assert.equal(litterStatus(clean, hour(6)).waste, 0);
  assert.equal(clean.lastCare.clean, hour(6));
});

test('furniture views and sizes survive saving alongside layouts created before views existed', () => {
  const game = newGame(hour(0));
  const piece = { id: 'my-chair', type: 'chair', x: 54, y: 82, scale: 1.37, flip: false };
  const oldStudio = saveRoomStyle(game, [piece], hour(1));
  const corner = saveRoomStyle(game, [{ ...piece, view: 'angle', layer: -4 }], hour(2), 'corner', { x: 48, y: 89 });
  const loaded = readSave(JSON.stringify(mergeSaves(oldStudio, corner)));
  assert.equal(loaded.roomStyle.pieces[0].view, undefined);
  assert.equal(loaded.cornerStyle.pieces[0].view, 'angle');
  assert.equal(loaded.cornerStyle.pieces[0].scale, 1.37);
  assert.equal(loaded.cornerStyle.pieces[0].layer, -4);
  assert.deepEqual(loaded.cornerStyle.bed, { x: 48, y: 89 });
});

test('a dirty litter box affects mood and cleaning counts only when the box has been used', () => {
  const game = newGame(hour(0));
  assert.equal(care(game, 'clean', new Date(hour(1))), game);
  assert.deepEqual(litterStatus(game, hour(2)), { waste: 1, mood: 'well' });
  assert.deepEqual(litterStatus(game, hour(8)), { waste: 3, mood: 'sad' });
  const cleaned = care(care(game, 'food', new Date(hour(8))), 'clean', new Date(hour(8)));
  assert.deepEqual(litterStatus(cleaned, hour(8)), { waste: 0, mood: 'well' });
  assert.equal(progress(cleaned, new Date(hour(8))).total, 1);
  assert.equal(care(cleaned, 'clean', new Date(hour(9))), cleaned);
});

test('cleaning after illness still requires a vet visit, including after reload and sync', () => {
  const game = newGame(hour(0));
  assert.equal(litterStatus(game, hour(25)).mood, 'sad');
  assert.equal(visitVet(game, hour(25)), game);
  assert.equal(litterStatus(game, hour(26)).mood, 'sick');
  const cleaned = care(game, 'clean', new Date(hour(26)));
  const reloaded = readSave(JSON.stringify(cleaned));
  assert.deepEqual(litterStatus(reloaded, hour(27)), { waste: 0, mood: 'sick' });
  const treated = visitVet(reloaded, hour(27));
  const merged = mergeSaves(cleaned, treated);
  assert.deepEqual(mergeSaves(treated, cleaned), merged);
  assert.deepEqual(litterStatus(merged, hour(27)), { waste: 0, mood: 'well' });
  assert.deepEqual(litterStatus(merged, hour(29)), { waste: 1, mood: 'well' });
});

test('older saves start with a clean litter box and concurrent cleanups merge by time', () => {
  const legacy = { ...newGame(hour(-100)), litter: undefined };
  const loaded = readSave(JSON.stringify(legacy));
  const game = startLitter(loaded, hour(0));
  assert.equal(game.started, hour(-100));
  assert.deepEqual(litterStatus(game, hour(0)), { waste: 0, mood: 'well' });
  const early = care(game, 'clean', new Date(hour(2)));
  const late = care(game, 'clean', new Date(hour(3)));
  const merged = mergeSaves(early, late);
  assert.deepEqual(mergeSaves(late, early), merged);
  assert.deepEqual(litterStatus(merged, hour(4)), { waste: 1, mood: 'well' });
  assert.deepEqual(mergeSaves(merged, loaded), merged);
});

test('saved drawings and pinned Polaroids survive reload and merge without reviving an unpinned item', () => {
  const game = newGame(hour(0));
  const photo = { id: 'photo', time: hour(1), offset: -60, stage: 1 };
  const drawing = { id: 'drawing', time: hour(2), image: 'data:image/png;base64,AAAA' };
  const first = hangOnDesk(game, 'photo', photo, hour(2));
  const second = hangOnDesk(saveDrawing(game, drawing), 'drawing', drawing, hour(3));
  const merged = readSave(JSON.stringify(mergeSaves(first, second)));
  assert.deepEqual(merged.drawings, [drawing]);
  assert.deepEqual(merged.desk.photo.item, photo);
  assert.deepEqual(merged.desk.drawing.item, drawing);
  const removed = hangOnDesk(merged, 'photo', null, hour(4));
  assert.equal(mergeSaves(removed, first).desk.photo.item, null);
  assert.equal(mergeSaves(first, removed).desk.photo.item, null);
});

test('only the five newest drawings stay in the collection while a hung drawing remains on the desk', () => {
  let game = newGame(hour(0));
  const original = { id: 'original', time: hour(0), image: 'data:image/png;base64,AAAA' };
  game = hangOnDesk(saveDrawing(game, original), 'drawing', original, hour(0));
  for (let index = 1; index <= 6; index++) {
    game = saveDrawing(game, { ...original, id: String(index), time: hour(index) });
  }
  const loaded = readSave(JSON.stringify(game));
  assert.deepEqual(loaded.drawings.map(({ id }) => id), ['6', '5', '4', '3', '2']);
  assert.deepEqual(loaded.desk.drawing.item, original);
});

test('the local 24-hour clock distinguishes late morning from late evening', () => {
  const local = (hour, minute = 0) => new Date(2026, 11, 15, hour, minute);
  assert.deepEqual([roomTime(local(11, 28)).time, roomTime(local(11, 28)).phase], ['11:28', 'day']);
  assert.deepEqual([roomTime(local(23, 28)).time, roomTime(local(23, 28)).phase], ['23:28', 'night']);
  assert.equal(roomTime(local(6)).phase, 'dawn');
  assert.equal(roomTime(local(18)).phase, 'dusk');
});
