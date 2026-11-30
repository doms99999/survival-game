// Emberwild — sound, synthesized live with WebAudio. No audio files, no network.
// One clear job: every chop, pickup, bite, craft and crackle the game makes.
let ctx = null;
let fireGain = null;

function audio() {
  if (ctx) return ctx;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    ctx = null;
  }
  return ctx;
}

function tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null) {
  const c = audio();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, c.currentTime);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
  g.gain.setValueAtTime(vol, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  o.connect(g);
  g.connect(c.destination);
  o.start();
  o.stop(c.currentTime + dur);
}

function noise(dur, vol = 0.1, low = 400) {
  const c = audio();
  if (!c) return;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = low;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(filter);
  filter.connect(g);
  g.connect(c.destination);
  src.start();
}

export function unlockAudio() {
  const c = audio();
  if (c && c.state === 'suspended') c.resume();
}

export const sfx = {
  chop() {
    noise(0.08, 0.16, 900);
    tone(140, 0.07, 'triangle', 0.1, 70);
  },
  pickup() {
    tone(660, 0.09, 'sine', 0.09, 990);
  },
  hit() {
    noise(0.12, 0.2, 500);
    tone(90, 0.14, 'sawtooth', 0.1, 55);
  },
  hurt() {
    tone(220, 0.22, 'sawtooth', 0.12, 110);
  },
  craft() {
    tone(520, 0.08, 'triangle', 0.1);
    setTimeout(() => tone(780, 0.1, 'triangle', 0.1), 70);
  },
  eat() {
    tone(300, 0.08, 'sine', 0.1, 420);
  },
  win() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.12), i * 140));
  },
  lose() {
    [330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.1), i * 180));
  },
};

// A soft looping crackle while a campfire is on screen. Call each frame.
export function fireAmbience(on) {
  const c = audio();
  if (!c) return;
  if (on && !fireGain) {
    const len = c.sampleRate * 2;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * 0.25;
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 500;
    fireGain = c.createGain();
    fireGain.gain.value = 0.05;
    src.connect(filter);
    filter.connect(fireGain);
    fireGain.connect(c.destination);
    src.start();
  } else if (!on && fireGain) {
    fireGain.disconnect();
    fireGain = null;
  }
}
