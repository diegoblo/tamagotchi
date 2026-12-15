import test from 'node:test';
import assert from 'node:assert/strict';
import { setMusicMood, toggleMusic } from './dist/music.js';

test('a nap starts a different tune when music is on and keeps silence when muted', async (context) => {
  const tones = [];
  class AudioContext {
    currentTime = 0;
    destination = {};

    resume() {}

    createGain() {
      return {
        gain: {
          cancelScheduledValues() {},
          setValueAtTime() {},
          setTargetAtTime() {},
          linearRampToValueAtTime() {},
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
  context.mock.method(globalThis, 'setInterval', () => 1);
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

    assert.equal(await toggleMusic(), false);
    const mutedAt = tones.length;
    setMusicMood('dream');
    assert.equal(tones.length, mutedAt);
  } finally {
    globalThis.AudioContext = original;
  }
});
