// Nhạc nền: chọn bài theo trạng thái (musicMood) + giữ nhạc chiến đấu (nextMood) — hàm thuần, không cần AudioContext.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, entitiesOf, startRaidNow } from './helpers.mjs';
import { AUDIO, DAY_NIGHT, ENTITIES, KEYBINDS } from '../src/config.js';
import { musicMood, nextMood, getVolumes, setVolume } from '../src/audio.js';
import { nightFactor } from '../src/daynight.js';

const M = AUDIO.music;
const timeAt = (t) => ((t - DAY_NIGHT.startAt + 1) % 1) * DAY_NIGHT.cycleSeconds;

// Đặt mọi quái ngủ yên để chỉ thử 1 con
function quiet(state) {
  for (const e of state.entities) if (ENTITIES[e.type].kind === 'monster') Object.assign(e, { targetId: null, asleep: true });
}

test('cấu hình bài nhạc hợp lệ: đủ 5 bài, bước trong 0–15, âm lượng dương', () => {
  assert.deepEqual(Object.keys(M.moods).sort(), ['alarm', 'battle', 'boss', 'day', 'night']);
  for (const [name, song] of Object.entries(M.moods)) {
    assert.ok(song.bpm > 0 && song.chords.length > 0 && song.scale.length > 0, name);
    for (const layer of ['pad', 'bass', 'lead', 'kick', 'snare', 'hat']) {
      const l = song[layer];
      if (!l) continue;
      assert.ok(l.volume > 0 && l.volume <= 1, `${name}.${layer}.volume`);
      for (const s of l.steps ?? []) assert.ok(Number.isInteger(s) && s >= 0 && s < 16, `${name}.${layer} bước ${s}`);
    }
  }
  assert.ok(AUDIO.modes.includes('all') && AUDIO.modes.includes('off'));
  assert.ok(KEYBINDS.audio.length > 0);
});

test('làng yên: nhạc ngày ban ngày, nhạc đêm ban đêm', () => {
  const state = newGame();
  quiet(state);
  state.time = timeAt(0.5);
  assert.equal(musicMood(state), 'day');
  state.time = timeAt(0.95);
  assert.ok(nightFactor(state.time) >= M.nightThreshold);
  assert.equal(musicMood(state), 'night');
});

test('báo động raid → alarm; raid đang diễn ra → battle', () => {
  const state = newGame();
  quiet(state);
  state.raid.phase = 'ALARM';
  assert.equal(musicMood(state), 'alarm');
  startRaidNow(state, 1);
  assert.equal(state.raid.phase, 'RAID');
  assert.equal(musicMood(state), 'battle');
});

test('quái đang nhắm phe ta gần Trưởng làng → battle; xa hoặc ngủ đông → không', () => {
  const state = newGame();
  quiet(state);
  state.time = timeAt(0.5);
  const m = state.entities.find((e) => ENTITIES[e.type].kind === 'monster' && !ENTITIES[e.type].boss);
  Object.assign(m, { asleep: false, targetId: 'chief', x: state.chief.x + M.battleRange - 1, z: state.chief.z });
  assert.equal(musicMood(state), 'battle');
  m.x = state.chief.x + M.battleRange + 5;
  assert.equal(musicMood(state), 'day');
  m.x = state.chief.x + 2;
  m.asleep = true;
  assert.equal(musicMood(state), 'day');
});

test('Boss giao chiến trong tầm → boss (ưu tiên hơn raid)', () => {
  const state = newGame();
  quiet(state);
  const boss = state.entities.find((e) => ENTITIES[e.type].boss);
  startRaidNow(state, 1);
  Object.assign(boss, { asleep: false, targetId: null, slamWindup: 1, beamWindup: 0, x: state.chief.x + 5, z: state.chief.z });
  assert.equal(musicMood(state), 'boss');
  boss.slamWindup = 0;
  assert.equal(musicMood(state), 'battle'); // Boss không còn đánh → về nhạc raid
});

test('hết giao tranh vẫn giữ nhạc chiến đấu battleHoldSeconds rồi mới về bài yên', () => {
  const hold = { mood: 'day', timer: 0 };
  assert.equal(nextMood(hold, 'battle', 0.1), 'battle');
  let t = 0;
  while (t < M.battleHoldSeconds - 0.5) {
    assert.equal(nextMood(hold, 'day', 0.5), 'battle');
    t += 0.5;
  }
  nextMood(hold, 'day', 1); // hết giờ giữ
  assert.equal(nextMood(hold, 'night', 0.1), 'night');
  // boss → battle đổi ngay (cùng hạng chiến đấu), alarm không cần giữ
  assert.equal(nextMood(hold, 'boss', 0.1), 'boss');
  assert.equal(nextMood(hold, 'battle', 0.1), 'battle');
  assert.equal(nextMood({ mood: 'alarm', timer: 0 }, 'day', 0.1), 'day');
});

test('thanh trượt âm lượng: kẹp 0–1, bỏ giá trị lạ, chỉ ghi nhớ khi thả (persist)', () => {
  const store = new Map();
  const prev = globalThis.localStorage;
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  try {
    assert.deepEqual(Object.keys(getVolumes()).sort(), ['master', 'music', 'sfx']);
    setVolume('music', 0.4);
    assert.equal(getVolumes().music, 0.4);
    assert.equal(store.size, 0, 'đang kéo: chưa ghi');
    setVolume('sfx', 1.7, true);
    assert.equal(getVolumes().sfx, 1);
    assert.deepEqual(JSON.parse(store.get(AUDIO.volumeStorageKey)), { ...getVolumes() });
    setVolume('master', NaN);
    setVolume('bogus', 0.2);
    assert.equal(getVolumes().master, AUDIO.defaultVolumes.master);
    assert.ok(!('bogus' in getVolumes()));
  } finally {
    for (const [k, v] of Object.entries(AUDIO.defaultVolumes)) setVolume(k, v);
    globalThis.localStorage = prev;
  }
});
