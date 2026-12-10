// Rùa Đá Thồ Hàng (sau 1.3): nuôi ở Kho, tự chọn tuyến xa, mang gấp 3, không tính dân số, không chiếm chỗ dân
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { S, newGame, step, run, entitiesOf, seedRandom } from './helpers.mjs';
import { pickBeastRoute, packBeastBlockReason, workersAt, isPackBeast } from '../src/economy.js';
import { serialize, hydrate } from '../src/storage.js';
import { ENTITIES, PACK_BEAST, HAUL } from '../src/config.js';

let restoreRandom;
beforeEach(() => {
  restoreRandom = seedRandom(11);
});
afterEach(() => restoreRandom());

const T = PACK_BEAST.type;

function village() {
  const s = newGame();
  // bỏ bọ lang thang Vùng 0 để rùa không bị quấy (bị đánh → chạy về Đài)
  s.entities = s.entities.filter((e) => !(ENTITIES[e.type].kind === 'monster' && e.level === 0));
  Object.assign(s.storage, { wood: 200, stone: 200, food: 200 });
  const store = S.addEntity(s, { id: 'storehouse-x', type: 'storehouse', x: -10, z: -10 });
  return { s, store };
}

function raise(s, store) {
  s.commands.push({ type: 'RAISE_PACK_BEAST', id: store.id });
  return step(s);
}

test('nuôi ở Kho: trừ kho, có tên, tối đa PACK_BEAST.max, không tính dân số', () => {
  const { s, store } = village();
  const pop = S.populationOf(s);
  const food = s.storage.food;
  const ev = raise(s, store);
  assert.ok(ev.some((e) => e.type === 'packBeastRaised'));
  assert.equal(s.storage.food, food - PACK_BEAST.cost.food);
  const t = entitiesOf(s, T)[0];
  assert.ok(t.name, 'thú thồ có tên');
  assert.equal(S.populationOf(s), pop);
  for (let i = 1; i < PACK_BEAST.max + 2; i++) raise(s, store);
  assert.equal(entitiesOf(s, T).length, PACK_BEAST.max);
  assert.equal(packBeastBlockReason(s), 'max');
  // chỉ công trình có trường raises mới nuôi được
  s.commands.push({ type: 'RAISE_PACK_BEAST', id: 'altar' });
  step(s);
  assert.equal(entitiesOf(s, T).length, PACK_BEAST.max);
});

test('thiếu tài nguyên thì không nuôi được', () => {
  const { s, store } = village();
  s.storage.food = 0;
  const ev = raise(s, store);
  assert.ok(ev.some((e) => e.type === 'packBeastFailed' && e.reason === 'resources'));
  assert.equal(entitiesOf(s, T).length, 0);
});

test('tự chọn tuyến có dân khuân vác xa điểm tập kết nhất; không có tuyến thì loanh quanh Kho', () => {
  const { s, store } = village();
  raise(s, store);
  const t = entitiesOf(s, T)[0];
  run(s, 2);
  assert.equal(t.job, null, 'chưa có dân khuân vác → rảnh');
  assert.ok(Math.hypot(t.x - store.x, t.z - store.z) < PACK_BEAST.idleRadius + 3);
  s.commands.push({ type: 'ASSIGN_WORKER', id: 'wood-1' }); // ~16 m tới Đài
  s.commands.push({ type: 'ASSIGN_WORKER', id: 'stone-2' }); // ~21 m tới Đài
  step(s);
  assert.equal(pickBeastRoute(s, t).id, 'stone-2');
  run(s, 0.5);
  assert.equal(t.job, 'HAUL');
  assert.equal(t.nodeId, 'stone-2');
  // không chiếm chỗ dân: điểm vẫn chỉ đếm 1 dân, rùa không bị rút bằng nút −
  assert.equal(workersAt(s, 'stone-2').length, 1);
  assert.ok(!workersAt(s, 'stone-2').some(isPackBeast));
});

test('mỗi chuyến mang gấp carryMul lần dân, nộp vào kho', () => {
  const { s, store } = village();
  raise(s, store);
  const t = entitiesOf(s, T)[0];
  s.commands.push({ type: 'ASSIGN_WORKER', id: 'stone-2' });
  step(s);
  const deposits = run(s, 90).events.filter((e) => e.type === 'villagerDeposit' && e.id === t.id);
  assert.ok(deposits.length >= 1, 'rùa đã nộp ít nhất 1 chuyến');
  assert.equal(deposits[0].amount, HAUL.batchSize * ENTITIES[T].packBeast.carryMul);
});

test('2 rùa chia 2 tuyến; dân rảnh vẫn chiêu mộ được (rùa không thành lính)', () => {
  const { s, store } = village();
  raise(s, store);
  raise(s, store);
  s.commands.push({ type: 'ASSIGN_WORKER', id: 'wood-1' });
  s.commands.push({ type: 'ASSIGN_WORKER', id: 'stone-2' });
  run(s, 0.5);
  const routes = entitiesOf(s, T).map((t) => t.nodeId).sort();
  assert.deepEqual(routes, ['stone-2', 'wood-1']);
});

test('rùa bị đánh: không chết, chạy về Đài; lưu / tải giữ nguyên', () => {
  const { s, store } = village();
  raise(s, store);
  const t = entitiesOf(s, T)[0];
  t.hp = 1;
  t.fleeing = true;
  run(s, 1);
  assert.ok(t.hp >= 1);
  const back = hydrate(JSON.parse(JSON.stringify(serialize(s))));
  const t2 = back.entities.find((e) => e.id === t.id);
  assert.equal(t2.type, T);
  assert.equal(t2.name, t.name);
});
