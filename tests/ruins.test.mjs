// Phế tích tái thiết (sau 1.3): chỗ đặt, lý do chặn, lệnh RESTORE_RUIN, migrate save v9 → v10
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { S, newGame, step, run, entitiesOf, seedRandom } from './helpers.mjs';
import { placementBlockReason, snapToGrid, ruinBlockReason, ruinCost } from '../src/economy.js';
import { serialize, hydrate } from '../src/storage.js';
import { BUILD, ENTITIES, RUINS, ZONES } from '../src/config.js';

let restoreRandom;
beforeEach(() => {
  restoreRandom = seedRandom(3);
});
afterEach(() => restoreRandom());

const rich = (s) => Object.assign(s.storage, { wood: 500, stone: 500 });
const ruins = (s) => s.entities.filter((e) => ENTITIES[e.type].kind === 'ruin');
const litAll = (s) => entitiesOf(s, 'pedestal').forEach((p) => { p.tower = 'LIT'; });
// Trưởng làng đứng cạnh phế tích (trong tầm tái thiết), trại quái khu đó đã dọn
function standBy(s, ruin) {
  const r = Math.hypot(ruin.x, ruin.z);
  Object.assign(s.chief, { x: ruin.x - (ruin.x / r) * 2.5, z: ruin.z - (ruin.z / r) * 2.5 });
  for (const m of s.entities) if (m.campId === `camp-${ruin.sectorId}` && ENTITIES[m.type].kind === 'monster') m.status = 'DEAD';
}

test('ván mới: 4 phế tích ở Vùng 1, mỗi khu 1 cái, dựng lại thành công trình có trong bảng xây', () => {
  const s = newGame();
  const list = ruins(s);
  assert.equal(list.length, 4);
  assert.deepEqual(list.map((r) => r.sectorId).sort(), ['z1-s0', 'z1-s1', 'z1-s2', 'z1-s3']);
  for (const r of list) {
    assert.equal(r.id, `ruin-${r.sectorId}`);
    const radius = Math.hypot(r.x, r.z);
    assert.ok(radius > ZONES[1].inner && radius < ZONES[1].outer, `${r.id} nằm trong Vùng 1`);
    assert.ok(BUILD.buildings[ENTITIES[r.type].restores]?.inMenu, `${r.type} dựng lại thành công trình xây được`);
  }
});

test('chỗ đặt phế tích bám lưới và hợp lệ cho công trình sẽ dựng lại (khu đã thắp, đủ kho)', () => {
  const s = newGame();
  litAll(s);
  rich(s);
  for (const r of ruins(s)) {
    const type = ENTITIES[r.type].restores;
    assert.deepEqual(snapToGrid(type, r.x, r.z), { x: r.x, z: r.z }, `${r.id} bám lưới`);
    S.removeEntity(s, r.id); // bỏ chính phế tích này rồi xét như xây mới
    assert.equal(placementBlockReason(s, type, r.x, r.z), null, `${r.id}: không đè suối / đường / bệ / mỏ / lồng / rương`);
    S.addEntity(s, r);
  }
});

test('phế tích chặn xây đè lên nền móng của nó', () => {
  const s = newGame();
  litAll(s);
  rich(s);
  const forge = ruins(s).find((r) => r.type === 'ruinForge');
  assert.equal(placementBlockReason(s, 'house', forge.x + 1, forge.z + 1), 'blocked');
});

test('lý do chặn tái thiết: sương → giới hạn → kho → xa', () => {
  const s = newGame();
  rich(s);
  const forge = ruins(s).find((r) => r.type === 'ruinForge');
  standBy(s, forge);
  assert.equal(ruinBlockReason(s, forge), 'fog');
  litAll(s);
  assert.equal(ruinBlockReason(s, forge), null);
  S.addEntity(s, { id: 'forge-x', type: 'forge', x: 6, z: 8 });
  assert.equal(ruinBlockReason(s, forge), 'max', 'Lò Rèn tối đa 1');
  S.removeEntity(s, 'forge-x');
  s.storage.stone = 23;
  assert.equal(ruinBlockReason(s, forge), 'resources');
  s.storage.stone = 500;
  Object.assign(s.chief, { x: 0, z: 0 });
  assert.equal(ruinBlockReason(s, forge), 'far');
});

test('chi phí tái thiết = 60% giá xây mới, làm tròn', () => {
  const s = newGame();
  const cost = Object.fromEntries(ruins(s).map((r) => [r.type, ruinCost(r)]));
  assert.equal(RUINS.costMul, 0.6);
  assert.deepEqual(cost.ruinForge, { wood: 24, stone: 24 });
  assert.deepEqual(cost.ruinTower, { wood: 18, stone: 15 });
  assert.deepEqual(cost.ruinStorehouse, { wood: 18, stone: 12 });
  assert.deepEqual(cost.ruinHouse, { wood: 12, stone: 6 });
});

test('RESTORE_RUIN: trừ kho, phế tích thành công trình ngay tại chỗ, thẻ chuyển sang công trình mới', () => {
  const s = newGame();
  litAll(s);
  rich(s);
  const tower = ruins(s).find((r) => r.type === 'ruinTower');
  standBy(s, tower);
  s.selectedEntityId = tower.id;
  const ev = step(s, 1 / 60);
  assert.deepEqual(ev.filter((e) => e.type === 'ruinFailed'), []);
  s.commands.push({ type: 'RESTORE_RUIN', id: tower.id });
  const events = step(s);
  const built = events.find((e) => e.type === 'built');
  assert.ok(built?.restored, 'sự kiện built kèm restored');
  assert.equal(built.ruin, 'ruinTower');
  assert.ok(!S.findEntity(s, tower.id), 'phế tích đã gỡ');
  const wt = S.findEntity(s, built.id);
  assert.equal(wt.type, 'watchtower');
  assert.deepEqual([wt.x, wt.z], [tower.x, tower.z]);
  assert.equal(wt.coreTier, 1);
  assert.deepEqual([s.storage.wood, s.storage.stone], [500 - 18, 500 - 15]);
  assert.equal(s.selectedEntityId, wt.id);
});

test('RESTORE_RUIN ở xa: Trưởng làng tự đi tới rồi dựng; khu chưa thắp thì báo lỗi, không trừ kho', () => {
  const s = newGame();
  rich(s);
  const house = ruins(s).find((r) => r.type === 'ruinHouse');
  standBy(s, house);
  s.commands.push({ type: 'RESTORE_RUIN', id: house.id });
  const failed = step(s).find((e) => e.type === 'ruinFailed');
  assert.equal(failed?.reason, 'fog');
  assert.equal(s.storage.wood, 500);

  litAll(s);
  const r = Math.hypot(house.x, house.z);
  Object.assign(s.chief, { x: house.x - (house.x / r) * 10, z: house.z - (house.z / r) * 10 });
  s.commands.push({ type: 'RESTORE_RUIN', id: house.id });
  step(s);
  assert.equal(s.chiefMoveTarget?.act?.type, 'RESTORE_RUIN', 'đặt đích đi kèm lệnh');
  const { events } = run(s, 15, (ev) => ev.some((e) => e.type === 'built' || e.type === 'ruinFailed'));
  assert.ok(events.some((e) => e.type === 'built' && e.restored && e.building === 'house'), 'tới nơi rồi dựng Nhà Gỗ');
});

test('migrate save v9 → v10: thêm phế tích, bỏ qua chỗ đã có công trình đè lên', () => {
  const s = newGame();
  const d = JSON.parse(JSON.stringify(serialize(s)));
  d.saveVersion = 9;
  d.entities = d.entities.filter((e) => ENTITIES[e.type].kind !== 'ruin');
  const site = RUINS.sites.find((x) => x.type === 'ruinStorehouse');
  d.entities.push({ ...S.createEntity({ id: 'house-1', type: 'house', x: site.x + 1, z: site.z - 1 }) });
  const back = hydrate(d);
  const got = back.entities.filter((e) => ENTITIES[e.type].kind === 'ruin').map((e) => e.type).sort();
  assert.deepEqual(got, ['ruinForge', 'ruinHouse', 'ruinTower']);
  // save bản mới đã tái thiết hết thì không thêm lại
  const d2 = JSON.parse(JSON.stringify(serialize(s)));
  d2.entities = d2.entities.filter((e) => ENTITIES[e.type].kind !== 'ruin');
  assert.equal(hydrate(d2).entities.filter((e) => ENTITIES[e.type].kind === 'ruin').length, 0);
});
