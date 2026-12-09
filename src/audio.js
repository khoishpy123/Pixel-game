// Âm thanh tổng hợp bằng Web Audio API — không cần file mp3/wav.
// Trình duyệt chỉ cho phát âm sau thao tác đầu tiên của người chơi, nên AudioContext được mở ở phím/chuột đầu tiên.
// Nhạc nền: bộ trình tự nhỏ lên lịch nốt trước (AUDIO.music.lookahead) theo đồng hồ AudioContext; main.js gọi updateMusic() mỗi frame.
// Chọn bài bằng musicMood(state) — hàm thuần, test được trong Node.
import { AUDIO, ENTITIES } from './config.js';
import { nightFactor } from './daynight.js';
import { zoneWeights } from './atmosphere.js';

let ctx = null;
let master = null;
let sfxBus = null;
let musicBus = null;
let noiseBuffer = null;
const lastPlayed = new Map(); // tên âm → thời điểm phát gần nhất (ms)
let mode = readSavedMode(); // 'all' | 'sfx' | 'off'
let volumes = readSavedVolumes(); // { master, music, sfx } hệ số 0–1 từ thanh trượt Cài đặt

function readSavedMode() {
  try {
    const m = globalThis.localStorage?.getItem(AUDIO.modeStorageKey);
    return AUDIO.modes.includes(m) ? m : AUDIO.modes[0];
  } catch {
    return AUDIO.modes[0];
  }
}

function readSavedVolumes() {
  const out = { ...AUDIO.defaultVolumes };
  try {
    const saved = JSON.parse(globalThis.localStorage?.getItem(AUDIO.volumeStorageKey) ?? 'null');
    for (const k of Object.keys(out)) if (Number.isFinite(saved?.[k])) out[k] = clamp01(saved[k]);
  } catch {
    // hỏng / bị chặn: dùng mặc định
  }
  return out;
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));

// Độ lớn thật của từng bus theo chế độ phím M và thanh trượt
function busGains() {
  return {
    master: mode === 'off' ? 0 : AUDIO.masterVolume * volumes.master,
    music: mode === 'all' ? AUDIO.musicVolume * volumes.music : 0,
    sfx: AUDIO.sfxVolume * volumes.sfx,
  };
}

function applyMode() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const g = busGains();
  master.gain.setTargetAtTime(g.master, t, 0.05);
  musicBus.gain.setTargetAtTime(g.music, t, 0.05);
  sfxBus.gain.setTargetAtTime(g.sfx, t, 0.05);
}

export function getVolumes() {
  return { ...volumes };
}

// Thanh trượt Cài đặt: kind = 'master' | 'music' | 'sfx', value 0–1. persist = true khi thả thanh trượt
// (ghi localStorage 1 lần, không ghi liên tục lúc kéo, không trong vòng lặp).
export function setVolume(kind, value, persist = false) {
  if (!(kind in volumes) || !Number.isFinite(value)) return;
  volumes[kind] = clamp01(value);
  applyMode();
  if (!persist) return;
  try {
    globalThis.localStorage?.setItem(AUDIO.volumeStorageKey, JSON.stringify(volumes));
  } catch {
    // bị chặn: chỉ nhớ trong phiên
  }
}

export function getAudioMode() {
  return mode;
}

// Phím M: xoay vòng chế độ, ghi nhớ cho lần mở sau (1 lần ghi mỗi lần bấm, không ở vòng lặp mô phỏng)
export function cycleAudioMode() {
  mode = AUDIO.modes[(AUDIO.modes.indexOf(mode) + 1) % AUDIO.modes.length];
  try {
    globalThis.localStorage?.setItem(AUDIO.modeStorageKey, mode);
  } catch {
    // chế độ riêng tư / bị chặn: chỉ nhớ trong phiên
  }
  applyMode();
  return mode;
}

export function initAudio() {
  const unlock = () => {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.connect(ctx.destination);
      sfxBus = ctx.createGain();
      sfxBus.connect(master);
      musicBus = ctx.createGain();
      musicBus.connect(master);
      const g = busGains();
      master.gain.value = g.master;
      musicBus.gain.value = g.music;
      sfxBus.gain.value = g.sfx;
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

function tone({ type = 'sine', from, to = from, duration, peak = 0.5, attack = 0.005, delay = 0, filter = null, at = null, out = sfxBus }) {
  const t0 = (at ?? ctx.currentTime) + delay;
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
  node.connect(gain).connect(out);
  osc.start(t0);
  osc.stop(t0 + attack + duration + 0.02);
}

function noise({ duration, peak = 0.4, filterType = 'bandpass', from = 2000, to = from, q = 1, delay = 0, at = null, out = sfxBus }) {
  const t0 = (at ?? ctx.currentTime) + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, t0);
  if (to !== from) filter.frequency.exponentialRampToValueAtTime(to, t0 + duration);
  const gain = ctx.createGain();
  envelope(gain, t0, 0.004, peak, duration);
  src.connect(filter).connect(gain).connect(out);
  src.start(t0);
  src.stop(t0 + duration + 0.05);
}

// ---------- Âm thanh trong game ----------

const SOUNDS = {
  // Chém cận chiến: tiếng gió rít
  swing: () => noise({ duration: 0.09, peak: 0.35, from: 3200, to: 900, q: 1.5 }),
  // Gậy tinh thể Trưởng làng bắn tia
  bolt: () => tone({ type: 'square', from: 900, to: 1500, duration: 0.09, peak: 0.12, filter: { type: 'lowpass', frequency: 2500 } }),
  // Cung thủ: dây cung bật + mũi tên xé gió
  arrow: () => {
    tone({ type: 'triangle', from: 330, to: 180, duration: 0.07, peak: 0.25 });
    noise({ duration: 0.12, peak: 0.18, filterType: 'highpass', from: 4000, to: 2500, q: 0.7, delay: 0.02 });
  },
  // Pháp sư: quả cầu phép ngân hai bè, rung nhẹ
  orb: () => {
    tone({ type: 'sine', from: 520, to: 1040, duration: 0.18, peak: 0.12 });
    tone({ type: 'sine', from: 780, to: 1560, duration: 0.16, peak: 0.07, delay: 0.02 });
    noise({ duration: 0.1, peak: 0.06, from: 6000, q: 3 });
  },
  // Cuốc vào đá / quặng: tiếng "cạch" kim loại
  mine: () => {
    tone({ type: 'square', from: 1900, to: 1500, duration: 0.05, peak: 0.08, filter: { type: 'bandpass', frequency: 2200 } });
    tone({ type: 'triangle', from: 300, to: 160, duration: 0.07, peak: 0.2 });
    noise({ duration: 0.06, peak: 0.22, from: 3500, to: 1500, q: 2 });
  },
  // Rìu bổ gỗ: tiếng "cốc" ấm
  chop: () => {
    tone({ type: 'triangle', from: 420, to: 220, duration: 0.08, peak: 0.3 });
    noise({ duration: 0.05, peak: 0.18, from: 1400, to: 600, q: 1.2 });
  },
  // Tiếng khai thác của dân ở gần: nhỏ hơn
  mineSoft: () => {
    tone({ type: 'square', from: 1800, to: 1450, duration: 0.04, peak: 0.03, filter: { type: 'bandpass', frequency: 2100 } });
    noise({ duration: 0.05, peak: 0.08, from: 3200, to: 1500, q: 2 });
  },
  chopSoft: () => {
    tone({ type: 'triangle', from: 400, to: 220, duration: 0.07, peak: 0.1 });
    noise({ duration: 0.04, peak: 0.06, from: 1300, to: 600, q: 1.2 });
  },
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
  // Giày Lướt: tiếng gió vút ngắn + ánh tinh thể
  dash: () => {
    noise({ duration: 0.16, peak: 0.3, from: 900, to: 4200, q: 2 });
    tone({ type: 'sine', from: 1400, to: 2400, duration: 0.1, peak: 0.07 });
  },
  // Cắm Cọc Tiêu: tiếng gõ cọc xuống đất + hợp âm tinh thể ngân
  totem: () => {
    tone({ type: 'triangle', from: 180, to: 110, duration: 0.12, peak: 0.3 });
    [784, 988, 1175].forEach((f, i) => tone({ type: 'sine', from: f, duration: 0.4, peak: 0.1, delay: 0.06 + i * 0.05 }));
  },
  // Xung hồi máu của Cọc Tiêu: tiếng chuông nhỏ, nhẹ
  totemPulse: () => tone({ type: 'sine', from: 1320, to: 1480, duration: 0.18, peak: 0.06 }),
  // Né đòn nhờ miễn nhiễm khi lướt
  dodge: () => tone({ type: 'square', from: 1600, to: 2200, duration: 0.05, peak: 0.05, filter: { type: 'lowpass', frequency: 3000 } }),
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
  // Quái mới (sau 1.3): Dơi lướt rít, Bọ Nổ gồng xì xì, Pháp Sư Sương Mù phát sóng (trầm, khác tiếng hồi máu phe ta)
  shriek: () => tone({ type: 'square', from: 2400, to: 1300, duration: 0.12, peak: 0.07, filter: { type: 'lowpass', frequency: 3500 } }),
  fuse: () => noise({ duration: 0.6, peak: 0.12, from: 5200, to: 2200, q: 2 }),
  ward: () => [392, 311].forEach((f, i) => tone({ type: 'triangle', from: f, to: f * 0.92, duration: 0.22, peak: 0.12, delay: i * 0.09 })),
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

// ---------- Nhạc nền ----------

const MOOD_RANK = { day: 0, night: 0, alarm: 1, battle: 2, boss: 3 };

function near(a, b, range) {
  return Math.hypot(a.x - b.x, a.z - b.z) <= range;
}

// Bài nên phát lúc này (chưa tính giữ nhạc chiến đấu): boss > battle (raid / giao tranh gần Trưởng làng) > alarm > night/day
export function musicMood(state) {
  const M = AUDIO.music;
  const chief = state.chief;
  let battle = state.raid?.phase === 'RAID';
  for (const e of state.entities) {
    if (e.status !== 'ALIVE') continue;
    const def = ENTITIES[e.type];
    if (def.kind !== 'monster' || e.asleep) continue;
    const engaged = e.targetId != null || (e.slamWindup ?? 0) > 0 || (e.beamWindup ?? 0) > 0;
    if (!engaged) continue;
    if (def.boss && near(e, chief, M.bossRange)) return 'boss';
    if (near(e, chief, M.battleRange)) battle = true;
  }
  if (battle) return 'battle';
  if (state.raid?.phase === 'ALARM') return 'alarm';
  return nightFactor(state.time) >= M.nightThreshold ? 'night' : 'day';
}

// Giữ nhạc chiến đấu thêm một lúc sau giao tranh. hold: { mood, timer } — trạng thái tạm của module, không vào save.
export function nextMood(hold, target, dt) {
  if (MOOD_RANK[target] >= MOOD_RANK.battle) {
    hold.timer = AUDIO.music.battleHoldSeconds;
    hold.mood = target;
    return target;
  }
  if (MOOD_RANK[hold.mood] >= MOOD_RANK.battle && hold.timer > 0) {
    hold.timer -= dt;
    return hold.mood;
  }
  hold.mood = target;
  return target;
}

// Nốt ngẫu nhiên nhưng cố định theo (ô nhịp, bước) → giai điệu lặp lại theo vòng 4 ô nhịp, đổi biến tấu mỗi 2 vòng
function hash(a, b) {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function midiHz(m) {
  return 440 * 2 ** ((m - 69) / 12);
}

const music = {
  mood: null, // bài đang phát
  bus: null, // gain riêng của bài đang phát (để chuyển bài chồng mờ)
  step: 0,
  nextTime: 0,
  hold: { mood: 'day', timer: 0 },
};

function startMood(name) {
  const t = ctx.currentTime;
  if (music.bus) {
    const old = music.bus;
    old.gain.cancelScheduledValues(t);
    old.gain.setValueAtTime(old.gain.value, t);
    old.gain.linearRampToValueAtTime(0, t + AUDIO.music.fadeSeconds);
    setTimeout(() => old.disconnect(), (AUDIO.music.fadeSeconds + AUDIO.music.lookahead + 2) * 1000);
  }
  const bus = ctx.createGain();
  bus.gain.setValueAtTime(0, t);
  bus.gain.linearRampToValueAtTime(1, t + AUDIO.music.fadeSeconds);
  bus.connect(musicBus);
  music.bus = bus;
  music.mood = name;
  music.step = 0;
  music.nextTime = t + 0.05;
}

function scheduleStep(song, step, t, stepDur) {
  const out = music.bus;
  const bar = Math.floor(step / 16);
  const s = step % 16;
  const chord = song.chords[bar % song.chords.length];
  const variation = Math.floor(bar / (song.chords.length * 2)) % 2;
  const barDur = stepDur * 16;

  if (song.pad && s === 0) {
    for (const n of chord) {
      tone({
        type: song.pad.wave, from: midiHz(song.root + 12 + n), duration: barDur * 0.95, peak: song.pad.volume, attack: barDur * 0.15,
        filter: { type: 'lowpass', frequency: song.pad.cutoff }, at: t, out,
      });
    }
  }
  if (song.bass?.steps.includes(s)) {
    const n = s !== 0 && song.bass.steps.length <= 3 ? chord[2] - 12 : chord[0]; // bè trầm thưa: nốt sau là quãng 5 cho đỡ đơn điệu
    tone({
      type: song.bass.wave, from: midiHz(song.root + n), duration: stepDur * 1.8, peak: song.bass.volume, attack: 0.01,
      filter: song.bass.cutoff ? { type: 'lowpass', frequency: song.bass.cutoff } : null, at: t, out,
    });
  }
  const lead = song.lead;
  if (lead?.steps.includes(s)) {
    let n = null;
    if (lead.arp) {
      n = chord[s % chord.length] + (s >= 8 ? 12 : 0);
    } else if (hash(bar % song.chords.length + variation * 97, s) < lead.density) {
      const deg = Math.floor(hash(s + 13, bar % song.chords.length + variation * 31) * song.scale.length * 1.5);
      n = song.scale[deg % song.scale.length] + 12 * Math.floor(deg / song.scale.length);
    }
    if (n !== null) {
      tone({
        type: lead.wave, from: midiHz(song.root + lead.octave + n), duration: lead.release, peak: lead.volume, attack: 0.005,
        filter: lead.cutoff ? { type: 'lowpass', frequency: lead.cutoff } : null, at: t, out,
      });
    }
  }
  if (song.kick?.steps.includes(s)) tone({ type: 'sine', from: 130, to: 42, duration: 0.16, peak: song.kick.volume, at: t, out });
  if (song.snare?.steps.includes(s)) noise({ duration: 0.12, peak: song.snare.volume, from: 1900, q: 0.8, at: t, out });
  if (song.hat?.steps.includes(s)) noise({ duration: 0.03, peak: song.hat.volume, filterType: 'highpass', from: 7000, at: t, out });
}

// ---------- Âm nền theo vùng (sau 1.1) ----------

const AMBIENCE_KEYS = ['q', 'gain', 'gustHz', 'gust', 'drone', 'droneHz'];

// Thông số âm nền nên có lúc này (hàm thuần, test được trong Node): trộn theo trọng số vùng Trưởng làng đứng (tần số lọc
// trộn theo thang log), nhỏ lại khi nhạc là báo động / chiến đấu / Boss và về đêm.
export function ambienceTarget(state, mood) {
  const A = AUDIO.ambience;
  const w = zoneWeights(Math.hypot(state.chief.x, state.chief.z));
  const out = { freq: 0 };
  for (const k of AMBIENCE_KEYS) out[k] = 0;
  let logFreq = 0;
  w.forEach((wi, i) => {
    const z = A.zones[i];
    logFreq += wi * Math.log(z.freq);
    for (const k of AMBIENCE_KEYS) out[k] += wi * z[k];
  });
  out.freq = Math.exp(logFreq);
  const level = (MOOD_RANK[mood] >= MOOD_RANK.alarm ? A.duck : 1) * (1 + (A.nightMul - 1) * nightFactor(state.time));
  out.gain *= level;
  out.drone *= level;
  return out;
}

// Đồ thị âm nền (tạo 1 lần khi AudioContext mở): tiếng ồn hồng lặp → lọc dải → gain (cơn gió: dao động LFO cộng vào gain)
// → bus hiệu ứng; nốt trầm sine → gain riêng → bus hiệu ứng. Mỗi frame chỉ đặt đích mới cho các tham số (trượt dần).
let ambience = null;

function createAmbience() {
  const len = ctx.sampleRate * 4;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // tiếng ồn hồng (bộ lọc Paul Kellet rút gọn): êm như gió nhưng vẫn đủ năng lượng ở dải cao cho tiếng lá xào xạc
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + white * 0.099046;
    b1 = 0.963 * b1 + white * 0.2965164;
    b2 = 0.57 * b2 + white * 1.0526913;
    data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.25;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  const amp = ctx.createGain();
  amp.gain.value = 0;
  const lfo = ctx.createOscillator();
  const lfoDepth = ctx.createGain();
  lfoDepth.gain.value = 0;
  lfo.connect(lfoDepth).connect(amp.gain);
  src.connect(filter).connect(amp).connect(sfxBus);
  const drone = ctx.createOscillator();
  const droneAmp = ctx.createGain();
  droneAmp.gain.value = 0;
  drone.connect(droneAmp).connect(sfxBus);
  src.start();
  lfo.start();
  drone.start();
  return { filter, amp, lfo, lfoDepth, drone, droneAmp };
}

function updateAmbience(state, mood) {
  if (!ambience) ambience = createAmbience();
  const a = ambienceTarget(state, mood);
  const t = ctx.currentTime;
  const tc = AUDIO.ambience.glideSeconds / 3;
  const set = (param, value) => param.setTargetAtTime(value, t, tc);
  set(ambience.filter.frequency, a.freq);
  set(ambience.filter.Q, a.q);
  set(ambience.amp.gain, a.gain * (1 - a.gust / 2)); // cộng LFO ±gain·gust/2 → dao động trong [gain·(1 − gust), gain]
  set(ambience.lfoDepth.gain, (a.gain * a.gust) / 2);
  set(ambience.lfo.frequency, a.gustHz);
  set(ambience.droneAmp.gain, a.drone);
  set(ambience.drone.frequency, a.droneHz);
}

// Gọi mỗi frame từ main.js (sau mô phỏng). dt: giây thật. Cập nhật cả âm nền theo vùng (đi qua bus hiệu ứng nên vẫn
// nghe khi tắt nhạc bằng phím M, tắt khi "tắt hết").
export function updateMusic(state, dt) {
  if (!isAudioReady()) return;
  const mood = nextMood(music.hold, musicMood(state), dt);
  updateAmbience(state, mood);
  if (mode !== 'all') {
    music.mood = null; // bật lại nhạc thì vào bài mới từ đầu
    return;
  }
  if (mood !== music.mood) startMood(mood);
  const song = AUDIO.music.moods[mood];
  const stepDur = 60 / song.bpm / 4;
  if (music.nextTime < ctx.currentTime - 0.1) music.nextTime = ctx.currentTime + 0.05; // tab vừa quay lại: bỏ các nốt đã lỡ
  while (music.nextTime < ctx.currentTime + AUDIO.music.lookahead) {
    scheduleStep(song, music.step, music.nextTime, stepDur);
    music.nextTime += stepDur;
    music.step++;
  }
}
