import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { S, newGame, step, run, entitiesOf, seedRandom } from './helpers.mjs';
import { placementBlockReason, snapToGrid } from '../src/economy.js';
import { BUILD, FORGE, TRAINING, RING } from '../src/config.js';

// Mọi test trong file chạy với RNG có seed để kết quả lặp lại được
let restoreRandom;
beforeEach(() => {
  restoreRandom = seedRandom(1);
});
afterEach(() => restoreRandom());

const rich = (s) => Object.assign(s.storage, { wood: 500, stone: 500, food: 500, copper: 500 });
const place = (s, type, x, z) => {
  const p = snapToGrid(type, x, z);
  return placementBlockReason(s, type, p.x, p.z);
};

test('đặt công trình: chỗ trống hợp lệ, cấm Đài / vành đá / sương / thiếu tiền', () => {
  const s = newGame();
  rich(s);
  assert.equal(place(s, 'house', 6, 8), null);
  assert.equal(place(s, 'house', 0, 0), 'blocked');
  assert.equal(place(s, 'house', 14.6, -4.5), 'stream'); // suối (sau 1.3)
  assert.equal(place(s, 'house', 0, -37), 'fog');
  // Vành đá nằm sát ranh Vùng 1: thắp hết trụ Vùng 1 để lý do chặn là đá chứ không phải sương
  for (const p of entitiesOf(s, 'pedestal')) if (p.zone === 1) p.tower = 'LIT';
  const a = Math.PI / 4;
  assert.equal(place(s, 'house', Math.cos(a) * RING.radius, Math.sin(a) * RING.radius), 'ring');
  s.storage.wood = 0;
  assert.equal(place(s, 'house', 6, 8), 'resources');
});

test('xây: trừ đúng chi phí; thiếu tiền thì báo lỗi, không trừ', () => {
  const s = newGame();
  rich(s);
  const before = { ...s.storage };
  s.commands.push({ type: 'BUILD', building: 'house', x: 6, z: 8 });
  const ev = step(s);
  assert.ok(ev.some((e) => e.type === 'built'));
  for (const [k, n] of Object.entries(BUILD.buildings.house.cost)) assert.equal(s.storage[k], before[k] - n);

  s.storage.wood = 0;
  const stone = s.storage.stone;
  s.commands.push({ type: 'BUILD', building: 'house', x: -8, z: 12 });
  const ev2 = step(s);
  assert.ok(ev2.some((e) => e.type === 'buildFailed' && e.reason === 'resources'));
  assert.equal(s.storage.stone, stone);
  assert.equal(s.storage.wood, 0);
});

test('giới hạn số lượng: chỉ 1 Lò Rèn', () => {
  const s = newGame();
  rich(s);
  s.commands.push({ type: 'BUILD', building: 'forge', x: 6, z: 8 });
  step(s);
  assert.equal(place(s, 'forge', -10, 10), 'max');
});

test('rèn vũ khí: cần Lò Rèn, trừ chi phí bậc 2, đổi bậc cả binh chủng', () => {
  const s = newGame();
  rich(s);
  s.commands.push({ type: 'FORGE_WEAPON', weaponClass: 'guard' });
  assert.ok(step(s).some((e) => e.type === 'forgeFailed' && e.reason === 'noForge'));

  s.commands.push({ type: 'BUILD', building: 'forge', x: 6, z: 8 });
  step(s);
  const before = { ...s.storage };
  s.commands.push({ type: 'FORGE_WEAPON', weaponClass: 'guard' });
  assert.ok(step(s).some((e) => e.type === 'forged'));
  assert.equal(s.classWeaponTier.guard, 2);
  for (const [k, n] of Object.entries(FORGE.weaponCost[2])) assert.equal(s.storage[k], before[k] - n);
});

test('rèn bậc 3 cần Mảnh Bản Vẽ', () => {
  const s = newGame();
  rich(s);
  Object.assign(s.storage, { bluestone: 99 });
  s.commands.push({ type: 'BUILD', building: 'forge', x: 6, z: 8 });
  step(s);
  s.classWeaponTier.guard = 2;
  s.items.blueprint = 0;
  s.commands.push({ type: 'FORGE_WEAPON', weaponClass: 'guard' });
  assert.ok(step(s).some((e) => e.type === 'forgeFailed'));
  assert.equal(s.classWeaponTier.guard, 2);
});

test('biên chế: dân nhàn rỗi thành lính, dân số giữ nguyên, trừ Lương thực', () => {
  const s = newGame();
  rich(s);
  s.commands.push({ type: 'BUILD', building: 'trainingCamp', x: 6, z: 8 });
  step(s);
  const pop = S.populationOf(s);
  const food = s.storage.food;
  s.commands.push({ type: 'RECRUIT', soldierType: 'archer' });
  assert.ok(step(s).some((e) => e.type === 'recruited'));
  assert.equal(entitiesOf(s, 'archer').length, 1);
  assert.equal(entitiesOf(s, 'villager').length, 1);
  assert.equal(S.populationOf(s), pop);
  assert.equal(s.storage.food, food - TRAINING.recruitCost.food);
});

test('rút dân đang mang hàng: nộp nốt mẻ đó vào kho rồi mới nhàn rỗi', () => {
  const s = newGame();
  const node = s.entities.find((e) => e.id === 'wood-1');
  const v = entitiesOf(s, 'villager')[0];
  Object.assign(v, { job: 'HAUL', nodeId: node.id, phase: 'TO_DROP', carryRes: 'wood', carryAmount: 3, x: node.x, z: node.z });
  const before = s.storage.wood;
  s.commands.push({ type: 'UNASSIGN_WORKER', id: node.id });
  step(s);
  assert.equal(v.job, 'DELIVER');
  assert.equal(v.carryAmount, 3);
  run(s, 30, () => v.job === null);
  assert.equal(v.job, null);
  assert.equal(v.carryAmount, 0);
  assert.equal(s.storage.wood, before + 3);
});
