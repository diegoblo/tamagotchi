import test from 'node:test';
import assert from 'node:assert/strict';
import { setMusicMood, toggleMusic } from './dist/music.js';

test('music crossfades every three minutes, switches for naps and stays muted', async (context) => {
  const tones = [];
  const fades = [];
  let audio;
  let tick;
  class AudioContext {
    currentTime = 0;
    destination = {};

    constructor() { audio = this; }

    resume() {}

    createGain() {
      return {
        gain: {
          cancelScheduledValues() {},
          setValueAtTime() {},
          cancelAndHoldAtTime() {},
          linearRampToValueAtTime(value, time) { fades.push({ value, time }); },
          exponentialRampToValueAtTime() {}
        },
        connect() {},
        disconnect() {}
      };
    }

    createOscillator() {
      return {
        frequency: {},
        connect(target) { return target; },
        start() { tones.push({ wave: this.type, frequency: this.frequency.value }); },
        stop() {}
      };
    }
  }

  context.mock.method(globalThis, 'setTimeout', () => 0);
  context.mock.method(globalThis, 'setInterval', (callback) => { tick = callback; return 1; });
  context.mock.method(globalThis, 'clearInterval', () => {});
  const original = globalThis.AudioContext;
  globalThis.AudioContext = AudioContext;
  try {
    setMusicMood('dream');
    assert.deepEqual(tones, []);
    assert.equal(await toggleMusic(), true);
    assert.equal(tones[0].wave, 'sine');
    assert.ok(tones[0].frequency > 650);

    const changeAt = tones.length;
    setMusicMood('day');
    assert.equal(tones[changeAt].wave, 'triangle');
    assert.ok(tones[changeAt].frequency < 550);

    audio.currentTime = 179;
    tick();
    assert.equal(fades.some(({ time }) => time > 180), false);
    audio.currentTime = 180;
    tick();
    assert.deepEqual(fades.slice(-2).map(({ value }) => value), [0, 1]);
    assert.ok(fades.slice(-2).every(({ time }) => time > 187 && time < 187.1));
    assert.ok(tones.some(({ wave, frequency }) => wave === 'triangle' && Math.abs(frequency - 392) < 1));

    assert.equal(await toggleMusic(), false);
    const mutedAt = tones.length;
    setMusicMood('dream');
    assert.equal(tones.length, mutedAt);
  } finally {
    globalThis.AudioContext = original;
  }
});
