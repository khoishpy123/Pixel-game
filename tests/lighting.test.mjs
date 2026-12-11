// Ánh sáng ban đêm (M6, đợt 6A): nguồn sáng khai báo bằng trường `light`, chọn nguồn gần nhất, đèn dùng chung chuyển mượt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ENTITIES, NIGHT_LIGHTS, WEAPON_TIERS } from '../src/config.js';
import { createNewGame, addEntity, newId } from '../src/state.js';
import { lightSources, nearestSources, updateSharedSlots, flicker, breathe, lightColor } from '../src/lighting.js';

function village() {
  const s = createNewGame();
  for (const [type, x, z] of [['house', -6, 6], ['forge', 6, -6], ['watchtower', 0, -10]]) {
    addEntity(s, { id: newId(s, type), type, x, z });
  }
  return s;
}

test('ban ngày không có nguồn sáng; ban đêm có Đài và công trình khai báo light', () => {
  const s = village();
  assert.deepEqual(lightSources(s, 0), []);
  const ids = lightSources(s, 1).map((l) => (l.id === s.chief.id ? s.chief : s.entities.find((e) => e.id === l.id)).type);
  for (const t of ['chief', 'altar', 'house', 'forge', 'watchtower']) assert.ok(ids.includes(t), t);
  assert.ok(!ids.includes('pedestal'), 'bệ chưa có trụ thì không sáng');
});

test('Trưởng làng mang quầng sáng ban đêm: luôn là nguồn gần nhất, đèn dùng chung lệch về phía camera (front)', () => {
  const s = village();
  s.chief.x = 40; s.chief.z = 40; // ngoài làng, không đèn nào khác gần
  const sources = lightSources(s, 1);
  const mine = sources.find((l) => l.id === s.chief.id);
  assert.ok(mine, 'Trưởng làng có nguồn sáng');
  assert.equal(mine.front, ENTITIES.chief.light.front);
  assert.ok(mine.front > 0);
  const near = nearestSources(sources, s.chief.x, s.chief.z, NIGHT_LIGHTS.shared.count, { maxDistance: NIGHT_LIGHTS.shared.distance * 2, skipOwn: true });
  assert.equal(near[0].id, s.chief.id);
  assert.deepEqual(lightSources(s, 0), [], 'ban ngày tắt');
});

test('Trụ Ánh Sáng chỉ sáng khi đang LIT (requires), trụ tắt sau Soft-Fail thì không', () => {
  const s = village();
  const pedestals = s.entities.filter((e) => e.type === 'pedestal');
  pedestals[0].tower = 'LIT';
  pedestals[1].tower = 'OFF';
  const ids = new Set(lightSources(s, 1).map((l) => l.id));
  assert.ok(ids.has(pedestals[0].id));
  assert.ok(!ids.has(pedestals[1].id));
});

test('độ sáng tỉ lệ theo lamp, nhấp nháy nằm trong [1 − flicker, 1]', () => {
  const s = village();
  const forge = s.entities.find((e) => e.type === 'forge');
  const amount = ENTITIES.forge.light.flicker;
  for (let t = 0; t < 5; t += 0.037) {
    const f = flicker(forge.id, t, amount);
    assert.ok(f >= 1 - amount - 1e-9 && f <= 1, `flicker ${f}`);
  }
  const at = (lamp) => lightSources(s, lamp, 1.234).find((l) => l.id === forge.id).strength;
  assert.ok(Math.abs(at(0.5) * 2 - at(1)) < 1e-9);
  assert.equal(flicker('x', 3, 0), 1);
});

test('màu Chòi Canh theo bậc lõi (tierColor); lõi Gỗ dùng màu mặc định', () => {
  const s = village();
  const tower = s.entities.find((e) => e.type === 'watchtower');
  const light = ENTITIES.watchtower.light;
  tower.coreTier = 1;
  assert.equal(lightColor(tower, light), light.color);
  tower.coreTier = 4;
  assert.equal(lightColor(tower, light), WEAPON_TIERS[3].emissive);
});

test('nearestSources: gần trước, giới hạn số lượng và khoảng cách, bỏ nguồn có đèn riêng khi cần', () => {
  const src = [
    { id: 'a', x: 0, z: 0, radius: 5, ownLight: true },
    { id: 'b', x: 3, z: 0, radius: 2 },
    { id: 'c', x: 10, z: 0, radius: 2 },
    { id: 'd', x: 50, z: 0, radius: 2 },
  ];
  assert.deepEqual(nearestSources(src, 0, 0, 3).map((s) => s.id), ['a', 'b', 'c']);
  assert.deepEqual(nearestSources(src, 0, 0, 9, { skipOwn: true }).map((s) => s.id), ['b', 'c', 'd']);
  assert.deepEqual(nearestSources(src, 0, 0, 9, { maxDistance: 20 }).map((s) => s.id), ['a', 'b', 'c']);
});

test('đèn dùng chung: nguồn mới sáng dần, nguồn bị thay tắt dần rồi mới nhường chỗ (không chớp)', () => {
  const slots = [{ id: null, level: 0 }, { id: null, level: 0 }];
  updateSharedSlots(slots, ['a', 'b'], 0, 1);
  assert.deepEqual(slots.map((s) => s.id), ['a', 'b']);
  assert.ok(slots.every((s) => s.level === 0));
  updateSharedSlots(slots, ['a', 'b'], 0.5, 1);
  assert.ok(slots.every((s) => Math.abs(s.level - 0.5) < 1e-9));
  // 'c' gần hơn 'b': b phải tắt dần trước, c chưa được vào khi chưa có chỗ trống
  updateSharedSlots(slots, ['a', 'c'], 0.25, 1);
  assert.equal(slots[1].id, 'b');
  assert.ok(Math.abs(slots[1].level - 0.25) < 1e-9);
  updateSharedSlots(slots, ['a', 'c'], 0.25, 1); // b về 0 → nhường chỗ, c vào ngay ở mức 0
  assert.equal(slots[1].id, 'c');
  assert.equal(slots[1].level, 0);
  assert.equal(slots[0].level, 1);
});

test('tinh thể "thở": ban ngày đứng yên, ban đêm dao động trong ±amount, lệch pha theo id', () => {
  const { amount } = NIGHT_LIGHTS.breathe;
  for (let t = 0; t < 10; t += 0.1) {
    assert.equal(breathe('tower-1', t, 0), 1);
    const b = breathe('tower-1', t, 1);
    assert.ok(b >= 1 - amount - 1e-9 && b <= 1 + amount + 1e-9);
  }
  const series = (id) => Array.from({ length: 40 }, (_, i) => breathe(id, i * 0.2, 1)).join();
  const ids = ['tower-1', 'tower-2', 'tower-3', 'watchtower-1', 'pedestal-2-1'];
  assert.ok(new Set(ids.map(series)).size >= 3, 'các vật phải thở lệch pha nhau');
});

test('trường light / glows hợp lệ và sprite đèn có trong sprites.js', () => {
  const sprites = readFileSync(new URL('../src/sprites.js', import.meta.url), 'utf8');
  for (const [type, d] of Object.entries(ENTITIES)) {
    if (d.light) {
      assert.ok(Number.isInteger(d.light.color) && d.light.radius > 0, `${type}.light`);
      if (d.light.flicker) assert.ok(d.light.flicker > 0 && d.light.flicker < 1, `${type}.light.flicker`);
    }
    for (const g of d.glows ?? []) {
      for (const name of [g.sprite, g.glow].filter(Boolean)) assert.match(sprites, new RegExp(`\\n  ${name}: \\{`), `${type}: sprite ${name}`);
      assert.ok(Number.isFinite(g.x) && Number.isFinite(g.y), `${type}.glows`);
    }
  }
  const glowCount = Object.values(ENTITIES).filter((d) => d.glows).length;
  assert.ok(glowCount >= 5);
});

test('lighting.js không rẽ nhánh theo tên loại thực thể', () => {
  const src = readFileSync(new URL('../src/lighting.js', import.meta.url), 'utf8');
  for (const type of Object.keys(ENTITIES)) assert.ok(!src.includes(`'${type}'`), `lighting.js nhắc tới '${type}'`);
});
