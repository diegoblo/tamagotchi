let audio;
let timer;
let player;
let purrBuffer;
let drumNoise;
let mood = 'day';
let dayIndex = 0;
const ROTATION = 180;
const MIX_FADE = 7;

const dayTracks = [
  {
    bpm: 76, swing: .19, lead: [69, 0, 0, 72, 76, 0, 74, 0, 71, 0, 72, 0, 67, 0, 0, 0],
    bass: [41, 45, 38, 43],
    chords: [[53, 57, 60, 64], [55, 60, 64, 71], [53, 57, 60, 64], [53, 57, 59, 64]]
  },
  {
    bpm: 82, swing: .25, lead: [67, 0, 0, 0, 70, 0, 72, 75, 0, 72, 0, 70, 0, 65, 0, 0],
    bass: [48, 44, 41, 43],
    chords: [[55, 58, 62, 63], [55, 60, 63, 70], [53, 56, 60, 63], [53, 57, 60, 62]]
  },
  {
    bpm: 72, swing: .16, lead: [76, 0, 0, 0, 71, 0, 0, 74, 69, 0, 0, 0, 67, 0, 0, 0],
    bass: [40, 45, 38, 43],
    chords: [[52, 55, 59, 62], [55, 59, 60, 64], [52, 54, 57, 61], [53, 57, 60, 64]]
  },
  {
    bpm: 79, swing: .23, lead: [74, 0, 0, 76, 78, 0, 0, 0, 71, 0, 0, 69, 66, 0, 0, 0],
    bass: [38, 47, 40, 45],
    chords: [[54, 57, 61, 64], [54, 57, 61, 62], [52, 55, 59, 62], [55, 59, 61, 64]]
  }
];
const dreamTrack = {
  lead: [76, 0, 79, 0, 83, 0, 79, 0, 72, 0, 76, 0, 79, 0, 76, 0,
    74, 0, 77, 0, 81, 0, 77, 0, 71, 0, 74, 0, 72, 0, 0, 0],
  bass: [48, 45, 50, 43], harmony: [55, 52, 57, 55]
};

function note(bus, midi, start, duration, level, wave = 'sine', attack = .035) {
  if (!midi) return;
  const tone = audio.createOscillator();
  const volume = audio.createGain();
  tone.type = wave;
  tone.frequency.value = 440 * 2 ** ((midi - 69) / 12);
  volume.gain.setValueAtTime(.0001, start);
  volume.gain.exponentialRampToValueAtTime(level, start + attack);
  volume.gain.exponentialRampToValueAtTime(.0001, start + duration);
  tone.connect(volume).connect(bus);
  tone.start(start);
  tone.stop(start + duration);
}

function startPurr(bus, time) {
  if (typeof audio.createBuffer !== 'function') return;
  if (!purrBuffer) {
    const rate = audio.sampleRate;
    purrBuffer = audio.createBuffer(1, rate * 4, rate);
    const samples = purrBuffer.getChannelData(0);
    let softness = 0;
    for (let i = 0; i < samples.length; i++) {
      const t = i / rate;
      softness += (Math.random() * 2 - 1 - softness) * .026;
      const motor = Math.sin(2 * Math.PI * 27 * t) + .4 * Math.sin(2 * Math.PI * 54 * t);
      const pulse = .38 + .62 * Math.sin(Math.PI * 26 * t) ** 2;
      const envelope = .63 + .28 * Math.sin(2 * Math.PI * 1.75 * t);
      const edge = Math.min(1, i / (rate * .045), (samples.length - i) / (rate * .045));
      samples[i] = (motor * .25 + softness * .65) * pulse * envelope * edge;
    }
  }
  const purr = audio.createBufferSource();
  purr.buffer = purrBuffer;
  purr.loop = true;
  const gain = audio.createGain();
  gain.gain.setValueAtTime(.032, time);
  purr.connect(gain).connect(bus);
  purr.start(time);
  return purr;
}

function kick(bus, time, level) {
  const tone = audio.createOscillator();
  if (typeof tone.frequency.setValueAtTime !== 'function') return;
  const gain = audio.createGain();
  tone.frequency.setValueAtTime(112, time);
  tone.frequency.exponentialRampToValueAtTime(47, time + .1);
  gain.gain.setValueAtTime(.0001, time);
  gain.gain.exponentialRampToValueAtTime(level, time + .009);
  gain.gain.exponentialRampToValueAtTime(.0001, time + .24);
  tone.connect(gain).connect(bus);
  tone.start(time);
  tone.stop(time + .24);
}

function dust(bus, time, snare) {
  if (typeof audio.createBuffer !== 'function') return;
  if (!drumNoise) {
    drumNoise = audio.createBuffer(1, Math.ceil(audio.sampleRate * .19), audio.sampleRate);
    const samples = drumNoise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }
  const noise = audio.createBufferSource();
  const tone = audio.createBiquadFilter();
  const gain = audio.createGain();
  noise.buffer = drumNoise;
  tone.type = 'bandpass';
  tone.frequency.value = snare ? 1450 : 4900;
  tone.Q.value = snare ? .7 : 1.2;
  const duration = snare ? .15 : .065;
  gain.gain.setValueAtTime(snare ? .038 : .016, time);
  gain.gain.exponentialRampToValueAtTime(.0001, time + duration);
  noise.connect(tone).connect(gain).connect(bus);
  noise.start(time);
  noise.stop(time + duration);
}

function playDay(bus, track, step, time) {
  const phrase = Math.floor(step / 64);
  const bar = Math.floor(step / 16) % 4;
  const beat = step % 16;
  const quarter = 60 / track.bpm;
  const variation = [0, 4, 0, 8][phrase];
  const lead = track.lead[(beat + variation + (bar % 2 ? 4 : 0)) % 16];
  if (lead && (phrase !== 2 || bar % 2 === 0)) {
    note(bus, lead, time, quarter * .92, phrase === 3 ? .025 : .033, 'triangle', .025);
    note(bus, lead, time + quarter * .75, quarter * .58, .007);
  }
  if (beat === 0 || beat === 9) note(bus, track.bass[bar], time, quarter * 1.45, .05);
  if (beat === 0 || beat === 11) {
    track.chords[bar].forEach((pitch, index) => {
      note(bus, pitch, time + index * .014, quarter * (beat ? 1.1 : 2.4), beat ? .011 : .019, 'triangle', .055);
    });
  }
  if (beat === 0 || beat === 8 || (beat === 10 && (bar + phrase) % 2)) kick(bus, time, beat ? .07 : .105);
  if (beat === 4 || beat === 12 || beat % 2 === 0) dust(bus, time, beat === 4 || beat === 12);
}

function playDream(bus, step, time) {
  const chord = Math.floor(step / 8);
  note(bus, dreamTrack.lead[step], time, 1.48, .03, 'sine', .12);
  if (step % 8 === 0) {
    note(bus, dreamTrack.bass[chord], time, 3.4, .024, 'sine', .7);
    note(bus, dreamTrack.harmony[chord], time + .18, 3, .013, 'triangle', .75);
  }
}

function fadeGain(gain, time, duration) {
  if (typeof gain.cancelAndHoldAtTime === 'function') {
    gain.cancelAndHoldAtTime(time);
    gain.linearRampToValueAtTime(0, time + duration);
  } else {
    gain.cancelScheduledValues(time);
    gain.setTargetAtTime(0, time, duration / 5);
  }
}

function switchTrack(time, duration) {
  if (player.current) {
    const old = player.current;
    old.end = time + duration;
    fadeGain(old.bus.gain, time, duration);
    old.purr?.stop(old.end);
  }
  const dream = mood === 'dream';
  const track = dayTracks[dayIndex];
  const bus = audio.createGain();
  bus.gain.setValueAtTime(0, time);
  bus.gain.linearRampToValueAtTime(1, time + duration);
  bus.connect(player.output);
  const voice = { bus, dream, track, step: 0, next: time, end: Infinity, purr: dream ? startPurr(bus, time) : null };
  player.current = voice;
  player.voices.push(voice);
  player.rotateAt = dream ? Infinity : time + ROTATION;
}

function tick() {
  const now = audio.currentTime;
  const horizon = now + .18;
  if (player.rotateAt <= horizon) {
    const transition = Math.max(now + .01, player.rotateAt);
    dayIndex = (dayIndex + 1) % dayTracks.length;
    switchTrack(transition, MIX_FADE);
  }
  player.voices = player.voices.filter((voice) => {
    if (voice.end <= now) {
      voice.bus.disconnect();
      return false;
    }
    if (voice.next < now) voice.next = now + .01;
    while (voice.next < Math.min(horizon, voice.end)) {
      if (voice.dream) playDream(voice.bus, voice.step, voice.next);
      else playDay(voice.bus, voice.track, voice.step, voice.next);
      voice.next += voice.dream ? .465 : 15 / voice.track.bpm * (1 + (voice.step % 2 ? -1 : 1) * voice.track.swing);
      voice.step = (voice.step + 1) % (voice.dream ? dreamTrack.lead.length : 256);
    }
    return true;
  });
}

function startMusic() {
  const output = audio.createGain();
  output.connect(audio.destination);
  player = { output, current: null, voices: [] };
  switchTrack(audio.currentTime + .025, .48);
  tick();
  timer = setInterval(tick, 35);
}

function stopMusic() {
  clearInterval(timer);
  const old = player;
  player = undefined;
  const time = audio.currentTime;
  fadeGain(old.output.gain, time, .22);
  old.current.purr?.stop(time + .24);
  setTimeout(() => old.output.disconnect(), 260);
}

export function setMusicMood(next) {
  if (next === mood) return;
  mood = next;
  if (!player) return;
  switchTrack(audio.currentTime + .025, .85);
  tick();
}

export async function toggleMusic() {
  if (player) {
    stopMusic();
    return false;
  }
  const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Audio) return false;
  audio ??= new Audio();
  await audio.resume();
  if (!player) startMusic();
  return true;
}
