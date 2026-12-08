// Không khí từng vùng (M6, đợt 6B): trọng số vùng, màu theo vùng, sương sát đất theo giờ, gió chung.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ZONES, ZONE_ATMOSPHERE, ENTITIES, DAY_NIGHT } from '../src/config.js';
import { zoneWeights, zoneGrade, groundMistLevel, wind } from '../src/atmosphere.js';
import { dayLight } from '../src/daynight.js';

const timeAt = (dayT) => ((((dayT - DAY_NIGHT.startAt) % 1) + 1) % 1) * DAY_NIGHT.cycleSeconds;

test('mỗi vùng của ZONES có đúng 1 bảng không khí, Thung Lũng giữ nguyên màu', () => {
  assert.equal(ZONE_ATMOSPHERE.zones.length, ZONES.length);
  const z0 = ZONE_ATMOSPHERE.zones[0];
  for (const k of ['sky', 'sun', 'hemiSky', 'hemiGround']) assert.equal(z0[k], 0xffffff, k);
  assert.equal(z0.fogDistance, 1);
  const l = dayLight(timeAt(0.5));
  const g = zoneGrade(l, 3, -4);
  for (const k of ['sky', 'sunColor', 'hemiSky', 'hemiGround']) assert.equal(g[k], l[k], k);
});

test('trọng số vùng: tổng 1, đúng vùng ở giữa, chuyển liền mạch qua ranh giới', () => {
  for (let r = 0; r <= 140; r += 0.25) {
    const w = zoneWeights(r);
    assert.ok(Math.abs(w.reduce((a, b) => a + b, 0) - 1) < 1e-9, `r=${r}`);
    assert.ok(w.every((x) => x >= -1e-12));
  }
  ZONES.forEach((z, i) => {
    const mid = i === ZONES.length - 1 ? z.inner + 15 : (z.inner + z.outer) / 2;
    assert.equal(zoneWeights(mid)[i], 1, `giữa vùng ${i}`);
  });
  // không nhảy bậc: bước 0.05 m đổi trọng số ít
  for (let r = 0; r < 120; r += 0.05) {
    const a = zoneWeights(r);
    const b = zoneWeights(r + 0.05);
    for (let i = 0; i < 4; i++) assert.ok(Math.abs(a[i] - b[i]) < 0.02, `r=${r}`);
  }
});

test('sương chân trời gần hơn ở rừng sâu, màu Lõi Rừng khác Thung Lũng', () => {
  const l = dayLight(timeAt(0.5));
  assert.ok(zoneGrade(l, 0, -90).fogDistance < zoneGrade(l, 0, 0).fogDistance);
  assert.notEqual(zoneGrade(l, 0, -90).sky, l.sky);
});

test('sương sát đất: dày nhất lúc bình minh, tắt giữa trưa, có mỏng ban đêm', () => {
  const [, peak] = ZONE_ATMOSPHERE.groundMist.dawn;
  assert.ok(Math.abs(groundMistLevel(timeAt(peak)) - 1) < 1e-6);
  assert.equal(groundMistLevel(timeAt(0.5)), 0);
  const night = groundMistLevel(timeAt(0.95));
  assert.ok(night > 0 && night <= ZONE_ATMOSPHERE.groundMist.night + 1e-9);
  for (let t = 0; t < 1; t += 0.001) {
    const v = groundMistLevel(timeAt(t));
    assert.ok(v >= 0 && v <= 1);
  }
});

test('gió: cơn gió 0–1, tốc độ trong [base, gust], đổi liên tục theo thời gian', () => {
  const w = ZONE_ATMOSPHERE.wind;
  let prev = wind(0);
  for (let t = 0.05; t < 60; t += 0.05) {
    const cur = wind(t);
    const speed = Math.hypot(cur.x, cur.z);
    assert.ok(cur.gust >= 0 && cur.gust <= 1);
    assert.ok(speed >= w.base - 1e-9 && speed <= w.gust + 1e-9);
    assert.ok(Math.abs(Math.hypot(prev.x, prev.z) - speed) < 0.05, `t=${t}`);
    prev = cur;
  }
});

test('khai báo hạt bay / khói hợp lệ', () => {
  const kinds = new Set(['leaf', 'dust', 'spore']);
  for (const z of ZONE_ATMOSPHERE.zones) if (z.motes) assert.ok(kinds.has(z.motes), z.motes);
  assert.equal(ZONE_ATMOSPHERE.motes.density.length, ZONES.length);
  for (const [type, d] of Object.entries(ENTITIES)) {
    for (const k of ['smoke', 'embers']) if (d[k]) assert.ok(Number.isFinite(d[k].x) && Number.isFinite(d[k].y), `${type}.${k}`);
  }
  const emitters = Object.values(ENTITIES).filter((d) => d.smoke || d.embers).length;
  assert.ok(emitters >= 2);
});
