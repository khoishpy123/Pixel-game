// Chế độ đội hình Bám sát / Trấn giữ (phím H): điểm neo, đánh trong 5 m quanh chốt, Tù Và / ngất về Bám sát, migrate save 6 → 7.
import test from 'node:test';
import assert from 'node:assert/strict';
import { S, newGame, addSoldiers, step, run } from './helpers.mjs';
import { SQUAD, SAVE_VERSION } from '../src/config.js';
import { serialize, hydrate } from '../src/storage.js';
import { isBlocked } from '../src/terrain.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const centroid = (list) => ({
  x: list.reduce((s, e) => s + e.x, 0) / list.length,
  z: list.reduce((s, e) => s + e.z, 0) / list.length,
});

function holdGame() {
  const state = newGame();
  // Dọn quái lang thang Vùng 0 cho khỏi lẫn vào phép thử
  for (const e of state.entities) if (e.campId === null && e.level === 0 && e.type === 'mossBeetle') e.status = 'DEAD';
  const squad = addSoldiers(state, ['guard', 'archer'], { x: 0, z: 9 });
  state.chief.x = 0;
  state.chief.z = 8;
  run(state, 2); // xếp đội hình sau lưng Trưởng làng
  return { state, squad };
}

test('H: Trấn giữ neo tại tâm đội hình, H lần nữa về Bám sát', () => {
  const { state, squad } = holdGame();
  const before = centroid(squad);
  state.commands.push({ type: 'SET_SQUAD_STANCE', stance: 'TOGGLE' });
  const ev = step(state);
  assert.equal(state.squadStance, 'HOLD');
  assert.ok(dist(state.holdAnchor, before) < 0.5);
  assert.ok(ev.some((e) => e.type === 'squadStance' && e.stance === 'HOLD'));
  state.commands.push({ type: 'SET_SQUAD_STANCE', stance: 'TOGGLE' });
  step(state);
  assert.equal(state.squadStance, 'FOLLOW');
  assert.equal(state.holdAnchor, null);
});

test('Trấn giữ: lính không theo Trưởng làng khi ông đi xa', () => {
  const { state, squad } = holdGame();
  state.commands.push({ type: 'SET_SQUAD_STANCE', stance: 'HOLD' });
  step(state);
  const anchor = { ...state.holdAnchor };
  // Trưởng làng đi về phía Tây 4 giây
  for (let i = 0; i < 240; i++) step(state, 1 / 60, { x: -1, y: 0 });
  assert.ok(dist(state.chief, anchor) > 10, 'Trưởng làng đã đi xa');
  for (const s of squad) assert.ok(dist(s, anchor) < 2.5, `${s.id} vẫn ở chốt`);
});

test('Bám sát (đối chứng): lính chạy theo Trưởng làng', () => {
  const { state, squad } = holdGame();
  for (let i = 0; i < 240; i++) step(state, 1 / 60, { x: -1, y: 0 });
  for (const s of squad) assert.ok(dist(s, state.chief) < 5, `${s.id} theo kịp`);
});

test('Trấn giữ: đánh quái vào 5 m quanh chốt, bỏ qua quái ngoài vùng rồi về chốt', () => {
  const { state, squad } = holdGame();
  state.commands.push({ type: 'SET_SQUAD_STANCE', stance: 'HOLD' });
  step(state);
  const a = state.holdAnchor;
  state.chief.x = -12; // Trưởng làng đứng xa, ngoài tầm đánh của ông
  state.chief.z = 8;
  const far = S.addEntity(state, { id: 'far-bug', type: 'mossBeetle', x: a.x + SQUAD.hold.engageRadius + 4, z: a.z, level: 0 }); // ngoài tầm phát hiện 7 m của bọ
  far.wander = 0;
  far.homeX = far.x;
  far.homeZ = far.z;
  step(state);
  for (const s of squad) assert.notEqual(s.targetId, far.id, 'không lao ra đánh quái ngoài 5 m');
  const near = S.addEntity(state, { id: 'near-bug', type: 'mossBeetle', x: a.x + 3, z: a.z + 1, level: 0 });
  step(state);
  assert.ok(squad.some((s) => s.targetId === near.id), 'lao ra đánh quái trong 5 m');
  run(state, 20, () => near.status === 'DEAD');
  assert.equal(near.status, 'DEAD');
  far.status = 'DEAD';
  run(state, 4);
  for (const s of squad) assert.ok(dist(s, a) < 2.5, `${s.id} quay về chốt`);
});

test('Chuột phải lên đất khi Trấn giữ: dời điểm neo trong 14 m, xa hơn thì báo', () => {
  const { state } = holdGame();
  state.commands.push({ type: 'SET_SQUAD_STANCE', stance: 'HOLD' });
  step(state);
  state.commands.push({ type: 'SET_HOLD_ANCHOR', x: 6, z: 12 });
  step(state);
  assert.ok(dist(state.holdAnchor, { x: 6, z: 12 }) < 1e-6);
  // Hàng trước quay ra xa Đài
  assert.ok(Math.abs(state.holdAnchor.heading - Math.atan2(6, 12)) < 1e-6);
  state.commands.push({ type: 'SET_HOLD_ANCHOR', x: 0, z: 8 + SQUAD.priorityClickRange + 1 });
  const ev = step(state);
  assert.ok(ev.some((e) => e.type === 'holdTooFar'));
  assert.ok(dist(state.holdAnchor, { x: 6, z: 12 }) < 1e-6, 'giữ chốt cũ');
});

test('Điểm neo trong vành đá bị đẩy ra chỗ trống', () => {
  const { state } = holdGame();
  state.chief.x = 0;
  state.chief.z = 15;
  state.commands.push({ type: 'SET_SQUAD_STANCE', stance: 'HOLD' });
  step(state);
  // Vành đá ở 23.5–26.5 m; điểm (10, 22) lệch khỏi cửa Nam nên là đá
  state.commands.push({ type: 'SET_HOLD_ANCHOR', x: 10, z: 22.5 });
  step(state);
  assert.ok(isBlocked(10, 22.5), 'điểm bấm nằm trong đá');
  assert.ok(!isBlocked(state.holdAnchor.x, state.holdAnchor.z), 'điểm neo đã ra chỗ trống');
});

test('Tù Và và Trưởng làng ngất đều hủy Trấn giữ', () => {
  const { state } = holdGame();
  state.commands.push({ type: 'SET_SQUAD_STANCE', stance: 'HOLD' });
  step(state);
  state.commands.push({ type: 'HORN' });
  const ev = step(state);
  assert.equal(state.squadStance, 'FOLLOW');
  assert.ok(ev.some((e) => e.type === 'squadStance' && e.reason === 'horn'));
  state.commands.push({ type: 'SET_SQUAD_STANCE', stance: 'HOLD' });
  step(state);
  assert.equal(state.squadStance, 'HOLD');
  state.chief.x = -12; // đứng xa đội đang giữ chốt
  state.chief.hp = 1;
  S.addEntity(state, { id: 'biter', type: 'beetleLord', x: -12.8, z: state.chief.z, level: 3 });
  run(state, 10, () => state.chief.status === 'FAINTED');
  assert.equal(state.chief.status, 'FAINTED');
  assert.equal(state.squadStance, 'FOLLOW');
});

test('Không có lính trong đội thì không Trấn giữ được', () => {
  const state = newGame();
  state.commands.push({ type: 'SET_SQUAD_STANCE', stance: 'HOLD' });
  const ev = step(state);
  assert.equal(state.squadStance, 'FOLLOW');
  assert.ok(ev.some((e) => e.type === 'stanceFailed' && e.reason === 'noSquad'));
});

test('Save: lưu / tải giữ chế độ; save bản 6 vào ở Bám sát; điểm neo hỏng → Bám sát', () => {
  const { state } = holdGame();
  state.commands.push({ type: 'SET_SQUAD_STANCE', stance: 'HOLD' });
  step(state);
  const back = hydrate(serialize(state));
  assert.equal(back.squadStance, 'HOLD');
  assert.deepEqual(back.holdAnchor, state.holdAnchor);
  assert.equal(SAVE_VERSION, 7);
  const old = serialize(newGame());
  old.saveVersion = 6;
  delete old.squadStance;
  delete old.holdAnchor;
  const up = hydrate(old);
  assert.equal(up.squadStance, 'FOLLOW');
  assert.equal(up.holdAnchor, null);
  const bad = serialize(state);
  bad.holdAnchor = { x: 'a', z: 1 };
  assert.equal(hydrate(bad).squadStance, 'FOLLOW');
});
