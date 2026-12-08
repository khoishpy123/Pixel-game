// Chu kỳ Ngày – Đêm: hàm thuần trong daynight.js + hiệu ứng gameplay ban đêm (Áp Lực Sương, sát thương quái).
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, run, entitiesOf, seedRandom } from './helpers.mjs';
import { DAY_NIGHT, RAID, ENTITIES } from '../src/config.js';
import {
  dayTime, dayNumber, phaseAt, secondsToNextPhase, dayLight, nightFactor, dayNightEvent, nightPressureMul,
} from '../src/daynight.js';
import { pressureRate } from '../src/raid.js';

let restoreRandom;
beforeEach(() => {
  restoreRandom = seedRandom(1);
});
afterEach(() => restoreRandom());

const C = DAY_NIGHT.cycleSeconds;
// Giây kể từ đầu ván để tới giờ trong ngày t (trong ngày đầu tiên hoặc ngày sau)
const timeAt = (t) => (((t - DAY_NIGHT.startAt + 1) % 1) * C);
const channels = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
const NUM = ['night', 'sunIntensity', 'hemiIntensity', 'glow', 'altarLight'];
const COL = ['sunColor', 'hemiSky', 'hemiGround', 'sky', 'fogTint'];

test('cấu hình mốc ánh sáng hợp lệ: tăng dần, 0 → 1, mốc đầu và cuối giống nhau', () => {
  const keys = DAY_NIGHT.keys;
  assert.equal(keys[0].at, 0);
  assert.equal(keys.at(-1).at, 1);
  for (let i = 1; i < keys.length; i++) assert.ok(keys[i].at > keys[i - 1].at, `mốc ${i}`);
  const { at: _a, ...first } = keys[0];
  const { at: _b, ...last } = keys.at(-1);
  assert.deepEqual(first, last);
  for (const k of keys) {
    assert.ok(k.night >= 0 && k.night <= 1);
    assert.ok(k.glow >= 1, 'ban đêm phát sáng mạnh hơn, không bao giờ yếu hơn ban ngày');
  }
});

test('ván mới bắt đầu ban ngày, Ngày 1, không có hiệu ứng đêm', () => {
  const s = newGame();
  assert.equal(phaseAt(s.time).id, 'day');
  assert.equal(dayNumber(s.time), 1);
  assert.equal(nightFactor(s.time), 0);
});

test('ánh sáng đổi liền mạch, kể cả lúc qua nửa đêm, không NaN', () => {
  const steps = 2000;
  let prev = dayLight(0);
  for (let i = 1; i <= steps * 2; i++) {
    const l = dayLight((i / steps) * C); // chạy 2 vòng để qua nửa đêm
    for (const key of NUM) {
      assert.ok(Number.isFinite(l[key]), key);
      assert.ok(Math.abs(l[key] - prev[key]) < 0.1, `${key} nhảy ở bước ${i}`);
    }
    for (const key of COL) {
      const a = channels(l[key]);
      const b = channels(prev[key]);
      for (let c = 0; c < 3; c++) assert.ok(Math.abs(a[c] - b[c]) <= 6, `${key} nhảy ở bước ${i}`);
    }
    prev = l;
  }
});

test('đêm hẳn tối hơn và phát sáng mạnh hơn ban ngày', () => {
  const noon = dayLight(timeAt(0.5));
  const midnight = dayLight(timeAt(0));
  assert.equal(noon.night, 0);
  assert.equal(midnight.night, 1);
  assert.ok(midnight.sunIntensity < noon.sunIntensity);
  assert.ok(midnight.hemiIntensity < noon.hemiIntensity);
  assert.ok(midnight.glow > noon.glow);
  assert.equal(noon.altarLight, 0);
  assert.ok(midnight.altarLight > 0);
});

test('tua từng buổi: ngày → hoàng hôn → đêm → bình minh → ngày, sang ngày mới lúc bình minh', () => {
  let t = 0;
  const seen = [phaseAt(t).id];
  const days = [dayNumber(t)];
  for (let i = 0; i < 4; i++) {
    t += secondsToNextPhase(t);
    seen.push(phaseAt(t).id);
    days.push(dayNumber(t));
  }
  assert.deepEqual(seen, ['day', 'dusk', 'night', 'dawn', 'day']);
  assert.deepEqual(days, [1, 1, 1, 2, 2]);
  assert.ok(Math.abs(dayTime(t) - 0.26) < 1e-5);
});

test('sự kiện đổi buổi: vào đêm và bình minh, không báo lúc nửa đêm', () => {
  const dusk = timeAt(0.84);
  assert.deepEqual(dayNightEvent(dusk - 0.01, dusk + 0.01), { type: 'nightfall', day: 1 });
  const dawn = timeAt(0.14); // bình minh đầu tiên sau khi bắt đầu
  assert.deepEqual(dayNightEvent(dawn - 0.01, dawn + 0.01), { type: 'daybreak', day: 2 });
  const midnight = timeAt(0);
  assert.equal(dayNightEvent(midnight - 0.01, midnight + 0.01), null);
  // qua step(): updateRaid đẩy sự kiện vào state.events
  const s = newGame();
  s.time = dusk - 0.005;
  assert.ok(step(s).some((e) => e.type === 'nightfall'));
});

test('ban đêm Áp Lực Sương đầy nhanh hơn theo nightPressureMul', () => {
  const s = newGame();
  entitiesOf(s, 'pedestal')[0].tower = 'LIT';
  const day = pressureRate(s);
  assert.ok(Math.abs(day - (1 + RAID.fillBonusPerTower) / RAID.baseFillSeconds) < 1e-12);
  s.time = timeAt(0);
  assert.equal(nightPressureMul(s.time), DAY_NIGHT.nightPressureMul);
  assert.ok(Math.abs(pressureRate(s) - day * DAY_NIGHT.nightPressureMul) < 1e-12);
});

// Bọ lang thang Vùng 0 cắn Trưởng làng: lần cắn đầu tiên, trả về sát thương thực nhận (sau Giáp)
function firstBite(time) {
  const s = newGame();
  s.time = time;
  const beetle = entitiesOf(s, 'mossBeetle')[0];
  s.chief.x = beetle.x + 0.8;
  s.chief.z = beetle.z;
  let bite = null;
  run(s, 10, (ev) => {
    bite = ev.find((e) => e.type === 'damage' && e.sourceId === beetle.id && e.targetId === s.chief.id) ?? null;
    return bite !== null;
  });
  assert.ok(bite, 'bọ phải cắn Trưởng làng');
  return bite.amount + bite.absorbed;
}

test('ban đêm quái gây thêm sát thương theo nightMonsterDamageMul', () => {
  const day = firstBite(timeAt(0.5));
  const night = firstBite(timeAt(0));
  // Giáp trừ thẳng nên chênh lệch đúng bằng phần cộng thêm của sát thương gốc
  const base = ENTITIES.mossBeetle.damage; // bọ lang thang Vùng 0: dmgMul 1
  assert.ok(Math.abs(night - day - base * (DAY_NIGHT.nightMonsterDamageMul - 1)) < 1e-9, `ngày ${day}, đêm ${night}`);
});
