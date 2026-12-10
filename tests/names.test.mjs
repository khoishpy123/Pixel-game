// Tên riêng dân / lính, trạng thái cho ngăn kéo Nhân lực, khám phá vùng (sau 1.3) + migrate save v11 → v12
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { S, newGame, step, run, entitiesOf, seedRandom } from './helpers.mjs';
import { serialize, hydrate } from '../src/storage.js';
import { ENTITIES, UNIT_NAMES, DISCOVERY, ZONES, GOLEM, SAVE } from '../src/config.js';

let restoreRandom;
beforeEach(() => {
  restoreRandom = seedRandom(5);
});
afterEach(() => restoreRandom());

const named = (s) => s.entities.filter((e) => UNIT_NAMES.kinds.includes(ENTITIES[e.type].kind));

test('ván mới: mọi dân / lính có tên riêng, không trùng, lấy từ danh sách', () => {
  const s = newGame();
  const list = named(s);
  assert.ok(list.length > 0);
  const names = list.map((e) => e.name);
  assert.equal(new Set(names).size, names.length);
  for (const n of names) assert.ok(UNIT_NAMES.pool.includes(n), n);
  // quái, công trình không có tên
  assert.ok(s.entities.filter((e) => !UNIT_NAMES.kinds.includes(ENTITIES[e.type].kind)).every((e) => e.name === undefined));
});

test('thêm thực thể lúc chơi tự có tên; hết danh sách thì đánh số', () => {
  const s = newGame();
  for (let i = 0; i < UNIT_NAMES.pool.length + 3; i++) S.addEntity(s, { id: S.newId(s, 'villager'), type: 'villager', x: 0, z: 5 });
  const names = named(s).map((e) => e.name);
  assert.equal(new Set(names).size, names.length);
  assert.ok(names.some((n) => / 2$/.test(n)), 'có tên đánh số khi hết danh sách');
});

test('dân được chiêu mộ thành lính giữ nguyên tên', () => {
  const s = newGame();
  Object.assign(s.storage, { wood: 500, stone: 500, food: 500 });
  const camp = S.addEntity(s, { id: 'camp-t', type: 'trainingCamp', x: 6, z: 6 });
  assert.ok(camp);
  const idle = named(s).filter((e) => ENTITIES[e.type].kind === 'villager');
  const before = new Set(idle.map((e) => e.name));
  s.commands.push({ type: 'RECRUIT', soldierType: 'archer' });
  step(s);
  const archer = entitiesOf(s, 'archer').at(-1);
  assert.ok(archer, 'đã chiêu mộ');
  assert.ok(before.has(archer.name), `lính mang tên dân cũ (${archer.name})`);
});

test('trạng thái Nhân lực: rảnh / khuân vác / vườn nấm / chờ chỗ ở / nghỉ / đội hình / trấn giữ / tuần tra / đã ngã', () => {
  const s = newGame();
  const v = entitiesOf(s, 'villager')[0];
  assert.equal(S.rosterStatus(s, v).key, 'idle');
  const garden = entitiesOf(s, 'mushroomGarden')[0];
  Object.assign(v, { job: 'HAUL', nodeId: garden.id });
  assert.deepEqual(S.rosterStatus(s, v), { key: 'garden', resource: 'food' });
  const tree = s.entities.find((e) => ENTITIES[e.type].kind === 'node' && e.resource === 'wood');
  v.nodeId = tree.id;
  assert.deepEqual(S.rosterStatus(s, v), { key: 'haul', resource: 'wood' });
  Object.assign(v, { job: 'WAITING', nodeId: null });
  assert.equal(S.rosterStatus(s, v).key, 'waiting');
  v.fleeing = true;
  assert.equal(S.rosterStatus(s, v).key, 'resting');
  const sw = S.addEntity(s, { id: S.newId(s, 'swordsman'), type: 'swordsman', x: 0, z: 6, squad: true });
  assert.equal(S.rosterStatus(s, sw).key, 'squad');
  s.squadStance = 'HOLD';
  assert.equal(S.rosterStatus(s, sw).key, 'hold');
  sw.squad = false;
  assert.equal(S.rosterStatus(s, sw).key, 'patrol');
  sw.status = 'DEAD';
  assert.equal(S.rosterStatus(s, sw).key, 'down');
});

test('khám phá: bước vào Vùng 1 lần đầu báo 1 lần, quay lại không báo nữa', () => {
  const s = newGame();
  const r = (ZONES[1].inner + ZONES[1].outer) / 2;
  Object.assign(s.chief, { x: r, z: 0 });
  const events = run(s, 0.2).events.filter((ev) => ev.type === 'areaDiscovered');
  assert.deepEqual(events.map((ev) => ev.id), ['zone-1']);
  assert.deepEqual(s.discovered, ['zone-1']);
  Object.assign(s.chief, { x: 0, z: 0 });
  run(s, 0.1);
  Object.assign(s.chief, { x: r, z: 0 });
  assert.equal(run(s, 0.2).events.filter((ev) => ev.type === 'areaDiscovered').length, 0);
});

test('khám phá: vào thẳng vùng sâu thì các vùng bên trong lần lượt được báo; hang Golem có dải riêng', () => {
  const s = newGame();
  Object.assign(s.chief, { x: GOLEM.lair.x + 4, z: GOLEM.lair.z });
  const ids = run(s, 0.3).events.filter((ev) => ev.type === 'areaDiscovered').map((ev) => ev.id);
  assert.deepEqual(ids, ['lair-golem', 'zone-1', 'zone-2']);
  // Trưởng làng ngất không khám phá
  s.chief.status = 'FAINTED';
  Object.assign(s.chief, { x: 0, z: 90 });
  assert.equal(run(s, 0.1).events.filter((ev) => ev.type === 'areaDiscovered').length, 0);
});

test('migrate save v11 → v12: đặt tên cho dân / lính cũ, suy ra vùng đã khám phá từ tiến trình', () => {
  const s = newGame();
  S.addEntity(s, { id: S.newId(s, 'guard'), type: 'guard', x: 0, z: 6, squad: true });
  const d = JSON.parse(JSON.stringify(serialize(s)));
  d.saveVersion = 11;
  delete d.discovered;
  for (const e of d.entities) delete e.name;
  // đã thắp 1 trụ Vùng 2, đã hạ Golem 1 lần, Trưởng làng đang ở làng
  d.entities.find((e) => e.type === 'pedestal' && e.zone === 2).tower = 'LIT';
  d.entities.find((e) => e.id === GOLEM.id).kills = 1;
  const back = hydrate(d);
  const list = named(back);
  assert.ok(list.every((e) => typeof e.name === 'string' && e.name.length > 0));
  assert.equal(new Set(list.map((e) => e.name)).size, list.length);
  assert.deepEqual(back.discovered.sort(), ['lair-golem', 'zone-1', 'zone-2']);
  // save cũ chưa đi đâu: chưa khám phá gì
  const d2 = JSON.parse(JSON.stringify(serialize(newGame())));
  d2.saveVersion = 11;
  delete d2.discovered;
  assert.deepEqual(hydrate(d2).discovered, []);
});

test('nạp save: tên quá dài bị cắt, tên rỗng / hỏng được đặt lại, discovered hỏng thì suy lại', () => {
  const s = newGame();
  const d = JSON.parse(JSON.stringify(serialize(s)));
  const vs = d.entities.filter((e) => e.type === 'villager');
  vs[0].name = 'x'.repeat(100);
  vs[1].name = '   ';
  d.discovered = 'hỏng';
  const back = hydrate(d);
  const [a, b] = back.entities.filter((e) => e.type === 'villager');
  assert.equal(a.name.length, SAVE.maxNameLength);
  assert.ok(UNIT_NAMES.pool.some((n) => b.name.startsWith(n)));
  assert.deepEqual(back.discovered, []);
  // lưu → nạp giữ nguyên tên
  const again = hydrate(JSON.parse(JSON.stringify(serialize(back))));
  assert.deepEqual(named(again).map((e) => e.name), named(back).map((e) => e.name));
  assert.ok(DISCOVERY.areas.length >= 5);
});
