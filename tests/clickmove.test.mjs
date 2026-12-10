// Đi bằng chuột trái (song song WASD): tới đích thì dừng, WASD / Q / ngất / kênh hủy đích, đi vòng qua cửa ngõ,
// kẹt thì bỏ, giữ chuột thì không bỏ đích, bấm mỏ / nút bệ ở xa thì tự đi tới rồi làm. Đích không vào save.
import test from 'node:test';
import assert from 'node:assert/strict';
import { S, newGame, step, run } from './helpers.mjs';
import { CHIEF, NODES, RING } from '../src/config.js';
import { serialize } from '../src/storage.js';
import { isBlocked, freeSpotOnSide } from '../src/terrain.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Ván sạch quái lang thang, Trưởng làng ở chỗ trống gần Đài
function calmGame() {
  const s = newGame();
  for (const e of s.entities.filter((x) => x.campId === null && x.level === 0 && x.type === 'mossBeetle')) S.removeEntity(s, e.id);
  s.chief.x = 0;
  s.chief.z = 8;
  return s;
}

test('Bấm đất trống: Trưởng làng đi tới, dừng trong arriveRadius rồi bỏ đích', () => {
  const s = calmGame();
  const goal = { x: 6, z: 12 };
  s.chiefMoveTarget = S.moveTarget(goal.x, goal.z);
  let sawMoving = false;
  const { seconds } = run(s, 5, (_ev, st) => {
    sawMoving ||= st.chief.moving;
    return st.chiefMoveTarget === null;
  });
  assert.ok(sawMoving, 'đang đi phải bật moving (khung đi, ngắt kênh)');
  assert.ok(dist(s.chief, goal) <= CHIEF.clickMove.arriveRadius + 1e-3);
  assert.ok(seconds < (Math.hypot(6, 4) / CHIEF.moveSpeed) * 1.3, `đi tốc độ chuẩn (${seconds.toFixed(2)} s)`);
  step(s);
  assert.equal(s.chief.moving, false);
});

test('WASD hủy đích ngay', () => {
  const s = calmGame();
  s.chiefMoveTarget = S.moveTarget(10, 10);
  step(s);
  step(s, 1 / 60, { x: 1, y: 0 });
  assert.equal(s.chiefMoveTarget, null);
});

test('Lướt Q và ngất đều hủy đích', () => {
  const s = calmGame();
  s.relics.dash = true;
  s.chiefMoveTarget = S.moveTarget(10, 10);
  step(s);
  s.commands.push({ type: 'DASH' });
  step(s);
  step(s);
  assert.equal(s.chiefMoveTarget, null);
  s.chiefMoveTarget = S.moveTarget(-10, 10);
  s.chief.hp = 0.1;
  s.chief.dashTimer = 0;
  s.chief.immuneTimer = 0;
  // Ngất qua sát thương thật thì phức tạp → gọi thẳng đường ngất: Trưởng làng hết máu khi bị đánh
  const m = S.addEntity(s, { id: S.newId(s, 'mossBeetle'), type: 'mossBeetle', x: s.chief.x + 1, z: s.chief.z });
  run(s, 5, (_ev, st) => st.chief.status === 'FAINTED');
  assert.equal(s.chief.status, 'FAINTED');
  assert.equal(s.chiefMoveTarget, null);
  S.removeEntity(s, m.id);
});

test('Đích ngoài vành đá: đi vòng qua cửa ngõ, không đứng ì ở vách', () => {
  const s = calmGame();
  // Chéo Đông Nam bên ngoài vành đá (giữa 2 cửa): đường thẳng cắt tường
  const goal = { x: 24, z: 24 };
  assert.ok(Math.hypot(goal.x, goal.z) > RING.bandOuter);
  s.chiefMoveTarget = S.moveTarget(goal.x, goal.z);
  run(s, 30, (_ev, st) => st.chiefMoveTarget === null);
  assert.ok(dist(s.chief, goal) <= CHIEF.clickMove.arriveRadius + 1e-3, `tới (${s.chief.x.toFixed(1)}, ${s.chief.z.toFixed(1)})`);
});

test('Đích trong đá: đi tới sát vách rồi kẹt quá stuckSeconds thì bỏ đích; đang giữ chuột (follow) thì không bỏ', () => {
  const s = calmGame();
  // Điểm giữa vành đá, phía Đông Bắc (không phải cửa): không bao giờ tới được
  const a = Math.PI / 4;
  const goal = { x: Math.cos(a) * RING.radius, z: -Math.sin(a) * RING.radius };
  assert.ok(isBlocked(goal.x, goal.z));
  s.chief.x = Math.cos(a) * 20;
  s.chief.z = -Math.sin(a) * 20;
  s.chiefMoveTarget = S.moveTarget(goal.x, goal.z, { follow: true });
  run(s, 20);
  assert.notEqual(s.chiefMoveTarget, null, 'giữ chuột: vẫn đứng chờ');
  assert.equal(s.chief.moving, false, 'đứng yên ở vách, không giật qua lại');
  s.chiefMoveTarget.follow = false; // thả chuột
  const { seconds } = run(s, 3, (_ev, st) => st.chiefMoveTarget === null);
  assert.equal(s.chiefMoveTarget, null);
  assert.ok(seconds <= CHIEF.clickMove.stuckSeconds + 0.1, `${seconds} s`);
  assert.ok(!isBlocked(s.chief.x, s.chief.z), 'không lọt vào đá');
});

test('Giữ chuột (follow): tới đích thì đứng chờ, không bỏ đích; đổi đích thì đi tiếp', () => {
  const s = calmGame();
  s.chiefMoveTarget = S.moveTarget(2, 8, { follow: true });
  run(s, 2);
  assert.notEqual(s.chiefMoveTarget, null);
  assert.equal(s.chief.moving, false);
  s.chiefMoveTarget.x = -3;
  run(s, 2);
  assert.ok(Math.abs(s.chief.x + 3) <= CHIEF.clickMove.arriveRadius + 1e-3);
});

test('Bấm mỏ ở xa: tự đi tới rồi khai thác; bắt đầu kênh thì bỏ đích', () => {
  const s = calmGame();
  const node = s.entities.find((e) => e.id === 'wood-1');
  assert.ok(dist(s.chief, node) > NODES.harvestRange);
  s.commands.push({ type: 'HARVEST', id: node.id });
  const first = step(s);
  assert.ok(!first.some((e) => e.type === 'harvestTooFar'), 'không báo "lại gần hơn" nữa');
  assert.ok(s.chiefMoveTarget?.act?.type === 'HARVEST');
  const { events } = run(s, 6, (ev) => ev.some((e) => e.type === 'channelStart'));
  assert.ok(events.some((e) => e.type === 'channelStart' && e.kind === 'harvest' && e.id === node.id));
  assert.equal(s.chiefMoveTarget, null);
  assert.ok(dist(s.chief, node) <= NODES.harvestRange);
  // Kênh không bị chính bước đi ngắt
  const rest = run(s, NODES.harvestSeconds + 0.5, (ev) => ev.some((e) => e.type === 'harvested'));
  assert.ok(rest.events.some((e) => e.type === 'harvested'));
  assert.ok(!rest.events.some((e) => e.type === 'channelCancelled'));
});

test('Bấm mỏ gần khi đang đi bằng chuột: dừng lại để kênh', () => {
  const s = calmGame();
  const node = s.entities.find((e) => e.id === 'wood-1');
  s.chief.x = node.x + 2;
  s.chief.z = node.z;
  s.chiefMoveTarget = S.moveTarget(10, 10);
  step(s);
  s.commands.push({ type: 'HARVEST', id: node.id });
  step(s);
  assert.equal(s.chiefMoveTarget, null);
  const { events } = run(s, 1);
  assert.ok(!events.some((e) => e.type === 'channelCancelled'));
});

test('Lệnh tới nơi mà vẫn xa (kẹt): báo lỗi như cũ, không đi vòng mãi', () => {
  const s = calmGame();
  const node = s.entities.find((e) => e.id === 'wood-1');
  s.commands.push({ type: 'HARVEST', id: node.id, approached: true });
  const ev = step(s);
  assert.ok(ev.some((e) => e.type === 'harvestTooFar'));
  assert.equal(s.chiefMoveTarget, null);
});

test('Nút lồng ở xa (chỉ thiếu tầm) cũng tự đi tới rồi kênh; Trưởng làng ngất thì báo xa như cũ', () => {
  const s = calmGame();
  const cage = s.entities.find((e) => e.type === 'cage');
  for (const m of s.entities.filter((e) => e.campId === cage.campId && ['beetleLord', 'mossBeetle'].includes(e.type))) m.status = 'DEAD';
  assert.ok(S.campCleared(s, cage.campId));
  s.commands.push({ type: 'OPEN_CAGE', id: cage.id });
  step(s);
  assert.equal(s.chiefMoveTarget?.act?.type, 'OPEN_CAGE');
  const { events } = run(s, 20, (ev) => ev.some((e) => e.type === 'channelStart' || e.type === 'cageFailed'));
  assert.ok(events.some((e) => e.type === 'channelStart' && e.kind === 'cage'), 'tới nơi (qua cửa ngõ) rồi kênh');

  const s2 = calmGame();
  const cage2 = s2.entities.find((e) => e.type === 'cage');
  for (const m of s2.entities.filter((e) => e.campId === cage2.campId && ['beetleLord', 'mossBeetle'].includes(e.type))) m.status = 'DEAD';
  s2.chief.status = 'FAINTED';
  s2.chief.faintTimer = 99;
  s2.commands.push({ type: 'OPEN_CAGE', id: cage2.id });
  assert.ok(step(s2).some((e) => e.type === 'cageFailed' && e.reason === 'far'));
  assert.equal(s2.chiefMoveTarget, null);
});

test('Đích đi bằng chuột không vào save', () => {
  const s = calmGame();
  s.chiefMoveTarget = S.moveTarget(5, 5);
  const data = JSON.parse(JSON.stringify(serialize(s)));
  assert.equal('chiefMoveTarget' in (data.state ?? data), false);
});

test('Tốc độ đi bằng chuột = tốc độ WASD', () => {
  const s = calmGame();
  s.chiefMoveTarget = S.moveTarget(0, 20);
  run(s, 1);
  const byMouse = s.chief.z - 8;
  const s2 = calmGame();
  run(s2, 1); // đứng yên 1 giây cho cùng điều kiện
  for (let i = 0; i < 60; i++) step(s2, 1 / 60, { x: 0, y: -1 }); // yaw 0: xuống màn hình = +z
  const byKeys = s2.chief.z - 8;
  assert.ok(Math.abs(byMouse - byKeys) < 0.2, `chuột ${byMouse.toFixed(2)} m, phím ${byKeys.toFixed(2)} m`);
});

test('Bấm trúng vách đá: đích lùi về phía Trưởng làng, không đi vòng qua cửa', () => {
  const a = Math.PI / 4;
  const rock = { x: Math.cos(a) * RING.radius, z: -Math.sin(a) * RING.radius };
  const inSide = freeSpotOnSide(rock.x, rock.z, true);
  const outSide = freeSpotOnSide(rock.x, rock.z, false);
  assert.ok(!isBlocked(inSide.x, inSide.z) && Math.hypot(inSide.x, inSide.z) < RING.radius);
  assert.ok(!isBlocked(outSide.x, outSide.z) && Math.hypot(outSide.x, outSide.z) > RING.radius);
  assert.deepEqual(freeSpotOnSide(3, 4, true), { x: 3, z: 4 });
  const s = calmGame();
  s.chief.x = Math.cos(a) * 18;
  s.chief.z = -Math.sin(a) * 18;
  s.chiefMoveTarget = S.moveTarget(inSide.x, inSide.z);
  run(s, 4, (_ev, st) => st.chiefMoveTarget === null);
  assert.ok(dist(s.chief, inSide) <= CHIEF.clickMove.arriveRadius + 1e-3);
});
