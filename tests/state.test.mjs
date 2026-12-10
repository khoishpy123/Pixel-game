import { test } from 'node:test';
import assert from 'node:assert/strict';
import { S, newGame, seedRandom, entitiesOf } from './helpers.mjs';
import { VILLAGE, COMMANDER_CLOAK, WEAPON_TIERS, ENTITIES, TRAINING, ZONES, MAP, NODES, HARVEST_HINT } from '../src/config.js';

test('ván mới: id không trùng, đủ thực thể khởi đầu', () => {
  const s = newGame();
  const ids = s.entities.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length, 'id trùng');
  assert.ok(!ids.includes('chief'), 'Trưởng làng không nằm trong entities');
  assert.equal(entitiesOf(s, 'villager').length, 2);
  assert.equal(s.entities.filter(S.isSoldier).length, 0);
  assert.equal(entitiesOf(s, 'altar').length, 1);
  assert.equal(entitiesOf(s, 'pedestal').length, 12);
  assert.equal(s.camps.length, 12);
  assert.equal(entitiesOf(s, 'stoneGolem').length, 1);
  assert.equal(entitiesOf(s, 'ancientTree').length, 1);
  assert.equal(S.populationOf(s), 2);
  assert.equal(S.capacityOf(s), VILLAGE.baseCapacity);
});

test('state ván mới là dữ liệu thuần (JSON giữ nguyên)', () => {
  const s = newGame();
  assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
});

test('trần dân số: Đài + 7 nhà = 30', () => {
  const s = newGame();
  for (let i = 0; i < VILLAGE.maxHouses; i++) S.addEntity(s, { id: S.newId(s, 'house'), type: 'house', x: i * 2, z: 10 });
  assert.equal(S.capacityOf(s), 30);
});

test('trần đội hình theo Áo Choàng, Lõi Cổ Thụ → 10', () => {
  const s = newGame();
  for (const [tier, cap] of Object.entries(COMMANDER_CLOAK.squadCapByTier)) {
    s.cloakTier = Number(tier);
    assert.equal(S.squadCap(s), cap);
  }
  s.cloakCore = true;
  assert.equal(S.squadCap(s), 10);
});

test('newId bỏ qua id đã có', () => {
  const s = newGame();
  s.nextId = 1;
  S.addEntity(s, { id: 'house-1', type: 'house', x: 0, z: 10 });
  assert.equal(S.newId(s, 'house'), 'house-2');
});

test('damageOf = gốc × Sao × bậc vũ khí', () => {
  const s = newGame();
  const g = S.addEntity(s, { id: 'guard-x', type: 'guard', x: 0, z: 5 });
  assert.equal(S.damageOf(s, g), ENTITIES.guard.damage);
  g.stars = 3;
  s.classWeaponTier.guard = 2;
  const expected = ENTITIES.guard.damage * (1 + 2 * TRAINING.statBonusPerStar) * WEAPON_TIERS[1].damageMul;
  assert.ok(Math.abs(S.damageOf(s, g) - expected) < 1e-9);
});

test('maxHpOf lính tăng theo Sao', () => {
  const s = newGame();
  const g = S.addEntity(s, { id: 'guard-x', type: 'guard', x: 0, z: 5 });
  g.stars = 5;
  assert.equal(S.maxHpOf(g), Math.round(ENTITIES.guard.maxHp * (1 + 4 * TRAINING.statBonusPerStar)));
});

test('rollLoot: số lượng trong [min, max], chance 0 không rơi', () => {
  const restore = seedRandom(42);
  try {
    for (let i = 0; i < 200; i++) {
      const { resources, items } = S.rollLoot([
        { resource: 'stone', min: 1, max: 3, chance: 1 },
        { item: 'reviveCrystal', min: 1, max: 1, chance: 0 },
      ]);
      assert.ok(resources.stone >= 1 && resources.stone <= 3);
      assert.equal(items.reviveCrystal, undefined);
    }
  } finally {
    restore();
  }
});

test('sương: Vùng 0 luôn sáng, khu sương bị che tới khi thắp trụ', () => {
  const s = newGame();
  s.chief.x = 0;
  s.chief.z = 0;
  assert.equal(S.isFogged(s, 5, 5), false);
  const ped = entitiesOf(s, 'pedestal').find((p) => p.zone === 1);
  const r = (ZONES[1].inner + ZONES[1].outer) / 2;
  const far = S.sectorCenter(1, ped.quadrant);
  assert.ok(Math.hypot(far.x, far.z) > r - 1);
  assert.equal(S.isFogged(s, far.x, far.z), true);
  ped.tower = 'LIT';
  assert.equal(S.isFogged(s, far.x, far.z), false);
  ped.tower = 'OFF';
  assert.equal(S.isFogged(s, far.x, far.z), true, 'trụ Tắt sau Soft-Fail thì sương phủ lại');
});

test('sương: tầm sóng thắp trụ phủ hết khu (cả góc vuông bản đồ), không thừa quá xa', () => {
  const restore = seedRandom(7);
  for (let zone = 1; zone < ZONES.length; zone++) {
    for (let q = 0; q < 4; q++) {
      const c = S.sectorCenter(zone, q);
      const reach = S.sectorReach(zone, q);
      let far = 0;
      for (let i = 0; i < 4000; i++) {
        // Lấy mẫu theo góc + bán kính trong khu (vùng ngoài cùng tới tận góc vuông bản đồ), rồi kiểm lại bằng sectorOf
        const a = (q + Math.random()) * (Math.PI / 2);
        const r = ZONES[zone].inner + Math.random() * (MAP.halfSize * Math.SQRT2 - ZONES[zone].inner);
        const x = Math.cos(a) * r;
        const z = -Math.sin(a) * r;
        if (Math.abs(x) > MAP.halfSize || Math.abs(z) > MAP.halfSize) continue;
        const s = S.sectorOf(x, z);
        if (!s || s.zone !== zone || s.quadrant !== q) continue;
        far = Math.max(far, Math.hypot(x - c.x, z - c.z));
      }
      assert.ok(far <= reach + 1e-6, `khu ${zone}-${q}: điểm cách bệ ${far.toFixed(1)} m vượt tầm ${reach.toFixed(1)} m`);
      assert.ok(reach - far < 2, `khu ${zone}-${q}: tầm ${reach.toFixed(1)} m thừa xa so với ${far.toFixed(1)} m`);
    }
  }
  assert.ok(S.sectorReach(1, 0, 3.5) >= S.sectorReach(1, 0), 'nới mép trong không làm tầm ngắn lại');
  restore();
});

test('làm nổi bật điểm thu hoạch: chỉ điểm còn hàng, khai thác được, Trưởng làng ở gần', () => {
  const s = newGame();
  const wood = s.entities.find((e) => e.type === 'woodNode');
  const put = (d) => Object.assign(s.chief, { x: wood.x + d, z: wood.z });
  put(NODES.harvestRange - 0.1);
  assert.equal(S.harvestHint(s, wood), 'reach');
  put(HARVEST_HINT.range - 0.1);
  assert.equal(S.harvestHint(s, wood), 'near');
  put(HARVEST_HINT.range + 0.1);
  assert.equal(S.harvestHint(s, wood), 0);
  put(1);
  wood.stock = 0;
  assert.equal(S.harvestHint(s, wood), 0, 'cạn hàng');
  wood.stock = 5;
  s.chief.status = 'FAINTED';
  assert.equal(S.harvestHint(s, wood), 0, 'Trưởng làng ngất');
  s.chief.status = 'ALIVE';
  assert.equal(S.harvestHint(s, entitiesOf(s, 'altar')[0]), 0, 'không phải điểm khai thác');
  // Mỏ trong khu chưa thắp trụ: không hiện; thắp xong thì hiện
  const mine = s.entities.find((e) => e.type === 'copperMine');
  Object.assign(s.chief, { x: mine.x + 1, z: mine.z });
  assert.equal(S.harvestHint(s, mine), 0);
  s.entities.find((e) => e.type === 'pedestal' && e.sectorId === mine.sectorId).tower = 'LIT';
  assert.equal(S.harvestHint(s, mine), 'reach');
});
