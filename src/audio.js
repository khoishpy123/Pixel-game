// Âm thanh tổng hợp bằng Web Audio API — không cần file mp3/wav.
// Trình duyệt chỉ cho phát âm sau thao tác đầu tiên của người chơi, nên AudioContext được mở ở phím/chuột đầu tiên.
import { AUDIO } from './config.js';

let ctx = null;
let master = null;
let noiseBuffer = null;
const lastPlayed = new Map(); // tên âm → thời điểm phát gần nhất (ms)

export function initAudio() {
  const unlock = () => {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = AUDIO.masterVolume;
      master.connect(ctx.destination);
      noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
  };
  window.addEventListener('keydown', unlock);
  window.addEventListener('pointerdown', unlock);
}

export function isAudioReady() {
  return ctx !== null && ctx.state === 'running';
}

// ---------- Khối dựng âm ----------

function throttled(name) {
  const now = performance.now();
  if (now - (lastPlayed.get(name) ?? -Infinity) < AUDIO.minIntervalMs) return true;
  lastPlayed.set(name, now);
  return false;
}

function envelope(gainNode, t0, attack, peak, release) {
  const g = gainNode.gain;
  g.setValueAtTime(0.0001, t0);
  g.exponentialRampToValueAtTime(peak, t0 + attack);
  g.exponentialRampToValueAtTime(0.0001, t0 + attack + release);
}

function tone({ type = 'sine', from, to = from, duration, peak = 0.5, attack = 0.005, delay = 0, filter = null }) {
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t0);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t0 + duration);
  envelope(gain, t0, attack, peak, duration);
  let node = osc;
  if (filter) {
    const f = ctx.createBiquadFilter();
    f.type = filter.type;
    f.frequency.value = filter.frequency;
    osc.connect(f);
    node = f;
  }
  node.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + attack + duration + 0.02);
}

function noise({ duration, peak = 0.4, filterType = 'bandpass', from = 2000, to = from, q = 1, delay = 0 }) {
  const t0 = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, t0);
  if (to !== from) filter.frequency.exponentialRampToValueAtTime(to, t0 + duration);
  const gain = ctx.createGain();
  envelope(gain, t0, 0.004, peak, duration);
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
  src.stop(t0 + duration + 0.05);
}

// ---------- Âm thanh trong game ----------

const SOUNDS = {
  // Chém cận chiến: tiếng gió rít
  swing: () => noise({ duration: 0.09, peak: 0.35, from: 3200, to: 900, q: 1.5 }),
  // Bắn tia (gậy, cung, phép)
  bolt: () => tone({ type: 'square', from: 900, to: 1500, duration: 0.09, peak: 0.12, filter: { type: 'lowpass', frequency: 2500 } }),
  // Trúng quái: tiếng thụp
  hit: () => {
    tone({ type: 'sine', from: 180, to: 60, duration: 0.11, peak: 0.6 });
    noise({ duration: 0.03, peak: 0.25, from: 1800, q: 0.8 });
  },
  // Phe ta trúng đòn: thấp và "đau" hơn
  hurt: () => tone({ type: 'square', from: 220, to: 120, duration: 0.12, peak: 0.15, filter: { type: 'lowpass', frequency: 1200 } }),
  // Quái chết
  death: () => {
    noise({ duration: 0.22, peak: 0.35, filterType: 'lowpass', from: 1800, to: 200 });
    tone({ type: 'sawtooth', from: 320, to: 70, duration: 0.25, peak: 0.12, filter: { type: 'lowpass', frequency: 900 } });
  },
  // Nhặt đồ
  pickup: () => {
    tone({ type: 'sine', from: 880, duration: 0.06, peak: 0.18 });
    tone({ type: 'sine', from: 1320, duration: 0.08, peak: 0.18, delay: 0.05 });
  },
  // Cất đồ vào kho
  deposit: () => [660, 880, 1100].forEach((f, i) => tone({ type: 'triangle', from: f, duration: 0.09, peak: 0.2, delay: i * 0.06 })),
  // Rèn ở Lò Rèn: tiếng búa gõ đe
  anvil: () => {
    tone({ type: 'triangle', from: 1760, to: 1650, duration: 0.25, peak: 0.2 });
    tone({ type: 'square', from: 2640, duration: 0.06, peak: 0.06, filter: { type: 'lowpass', frequency: 4000 } });
    noise({ duration: 0.05, peak: 0.25, from: 5000, to: 2000, q: 1 });
  },
  // Chỉ định mục tiêu ưu tiên
  tick: () => tone({ type: 'square', from: 1200, duration: 0.04, peak: 0.08 }),
  // Trưởng làng ngất
  faint: () => tone({ type: 'square', from: 420, to: 90, duration: 0.55, peak: 0.15, filter: { type: 'lowpass', frequency: 1400 } }),
  // Hồi sinh / tỉnh lại
  revive: () => [523, 659, 784, 1047].forEach((f, i) => tone({ type: 'sine', from: f, duration: 0.14, peak: 0.2, delay: i * 0.07 })),
  // Báo động Fog Raid: kèn trầm thổi 3 hồi
  alarm: () => {
    for (let i = 0; i < 3; i++) {
      for (const f of [98, 147]) {
        tone({ type: 'sawtooth', from: f * 0.9, to: f, duration: 0.7, peak: 0.24, attack: 0.08, delay: i * 0.85, filter: { type: 'lowpass', frequency: 600 } });
      }
    }
  },
  // Chòi Canh bắn tia: tiếng "vút" tinh thể cao, nhẹ
  beam: () => tone({ type: 'sine', from: 1800, to: 2600, duration: 0.07, peak: 0.07 }),
  // Quái đập Hàng Rào: tiếng gỗ bị nện
  bash: () => {
    tone({ type: 'triangle', from: 140, to: 90, duration: 0.09, peak: 0.35 });
    noise({ duration: 0.05, peak: 0.2, from: 900, to: 300, q: 1 });
  },
  // Hàng Rào vỡ: gỗ gãy vụn
  crash: () => {
    noise({ duration: 0.4, peak: 0.45, filterType: 'lowpass', from: 2400, to: 150 });
    tone({ type: 'triangle', from: 160, to: 50, duration: 0.35, peak: 0.3 });
  },
  // Golem gồng đập đất: tiếng đá rền trầm
  rumble: () => {
    tone({ type: 'sawtooth', from: 55, to: 75, duration: 1.2, peak: 0.22, attack: 0.3, filter: { type: 'lowpass', frequency: 260 } });
    noise({ duration: 1.1, peak: 0.12, filterType: 'lowpass', from: 400, to: 160 });
  },
  // Golem đập đất: tiếng nện nặng + đá vụn
  slam: () => {
    tone({ type: 'sine', from: 110, to: 32, duration: 0.5, peak: 0.6 });
    noise({ duration: 0.45, peak: 0.45, filterType: 'lowpass', from: 1600, to: 120 });
  },
  // Cổ Thụ quét tia: tiếng xé gió tím, cao dần rồi tắt
  beamSweep: () => {
    tone({ type: 'sawtooth', from: 180, to: 520, duration: 0.35, peak: 0.18, filter: { type: 'lowpass', frequency: 1800 } });
    noise({ duration: 0.3, peak: 0.2, from: 3000, to: 800, q: 1 });
  },
  // Tù Và Triệu Tập: kèn trầm hai bè
  horn: () => {
    for (const f of [147, 220]) {
      tone({ type: 'sawtooth', from: f * 0.94, to: f, duration: 0.9, peak: 0.22, attack: 0.06, filter: { type: 'lowpass', frequency: 700 } });
    }
  },
};

export function playSound(name) {
  if (!isAudioReady() || !SOUNDS[name] || throttled(name)) return;
  SOUNDS[name]();
}
