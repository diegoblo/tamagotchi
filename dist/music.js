let audio;
let musicTimer;
let bus;
let mood = 'day';
let purr;
let purrBuffer;
const tracks = {
  day: {
    interval: 285,
    lead: [72, 0, 76, 79, 74, 0, 76, 0, 71, 0, 74, 76, 72, 0, 69, 0,
      72, 0, 76, 81, 79, 0, 76, 0, 74, 0, 71, 74, 72, 0, 0, 0],
    bass: [48, 45, 50, 43]
  },
  dream: {
    interval: 465,
    lead: [76, 0, 79, 0, 83, 0, 79, 0, 72, 0, 76, 0, 79, 0, 76, 0,
      74, 0, 77, 0, 81, 0, 77, 0, 71, 0, 74, 0, 72, 0, 0, 0],
    bass: [48, 45, 50, 43],
    harmony: [55, 52, 57, 55]
  }
};

function note(midi, start, duration, level, wave = 'sine', attack = .035) {
  if (!midi || !bus) return;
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

function startPurr() {
  if (typeof audio.createBuffer !== 'function' || typeof audio.createBufferSource !== 'function') return;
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
  purr = audio.createBufferSource();
  purr.buffer = purrBuffer;
  purr.loop = true;
  const gain = audio.createGain();
  gain.gain.setValueAtTime(.032, audio.currentTime);
  purr.connect(gain).connect(bus);
  purr.start();
}

function stopTrack() {
  clearInterval(musicTimer);
  musicTimer = undefined;
  if (!bus) return;
  const fading = bus;
  const time = audio.currentTime;
  fading.gain.cancelScheduledValues(time);
  fading.gain.setTargetAtTime(0, time, .15);
  purr?.stop(time + .85);
  purr = undefined;
  setTimeout(() => fading.disconnect(), 850);
  bus = undefined;
}

function startTrack() {
  const track = tracks[mood];
  const dreaming = mood === 'dream';
  bus = audio.createGain();
  bus.gain.setValueAtTime(0, audio.currentTime);
  bus.gain.linearRampToValueAtTime(1, audio.currentTime + .42);
  bus.connect(audio.destination);
  if (dreaming) startPurr();
  let step = 0;
  const tick = () => {
    const time = audio.currentTime + .025;
    const chord = Math.floor(step / 8);
    note(track.lead[step], time, dreaming ? 1.48 : .45, dreaming ? .03 : .036,
      dreaming ? 'sine' : 'triangle', dreaming ? .12 : .035);
    if (step % 4 === 0 && !dreaming) note(track.bass[chord], time, .65, .025);
    if (step % 8 === 0 && dreaming) {
      note(track.bass[chord], time, 3.4, .024, 'sine', .7);
      note(track.harmony[chord], time + .18, 3, .013, 'triangle', .75);
    }
    step = (step + 1) % track.lead.length;
  };
  tick();
  musicTimer = setInterval(tick, track.interval);
}

export function setMusicMood(next) {
  if (next === mood) return;
  mood = next;
  if (!musicTimer) return;
  stopTrack();
  startTrack();
}

export async function toggleMusic() {
  if (musicTimer) {
    stopTrack();
    return false;
  }
  const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Audio) return false;
  audio ??= new Audio();
  await audio.resume();
  if (!musicTimer) startTrack();
  return true;
}
