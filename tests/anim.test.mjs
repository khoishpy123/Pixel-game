// Khung hình diễn hoạt (M6 đợt 6D): anim.js là hàm thuần — chọn bộ khung / chỉ số khung từ thực thể + bộ nhớ diễn hoạt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ANIM, AUDIO, ENTITIES } from '../src/config.js';
import {
  phaseOf, walkIndex, idleIndex, attackIndex, attackSeconds, deathState, deathSeconds, faintIndex, workIndex, workTool, gripOf,
  pickFrame,
} from '../src/anim.js';

const unit = (over = {}) => ({ id: 'swordsman-1', type: 'swordsman', status: 'ALIVE', moving: false, ...over });

test('khung đi đổi theo quãng đường, không theo thời gian', () => {
  const s = ANIM.strideMeters;
  assert.deepEqual([0, 0.5, 1.5, 2.5, 3.5, 4.5].map((k) => walkIndex(k * s)), [0, 0, 1, 2, 3, 0]);
  const a = { walked: 1.6 * s };
  const e = unit({ moving: true });
  // cùng quãng đường → cùng khung, dù thời gian khác nhau
  assert.equal(pickFrame(e, a, 1).index, pickFrame(e, a, 7.3).index);
  assert.equal(pickFrame(e, a, 1).set, 'walk');
});

test('đánh: 3 khung theo thời gian rồi về khung đứng', () => {
  const [a0, a1, a2] = ANIM.attack;
  assert.equal(attackIndex(0), 0);
  assert.equal(attackIndex(a0 + 0.001), 1);
  assert.equal(attackIndex(a0 + a1 + 0.001), 2);
  assert.equal(attackIndex(a0 + a1 + a2 + 0.001), -1);
  assert.equal(attackIndex(null), -1);
  const e = unit();
  assert.equal(pickFrame(e, { attackT: a0 + 0.01 }, 0, { swing: 'slash' }).set, 'attack');
  assert.equal(pickFrame(e, { attackT: attackSeconds() + 0.01 }, 0, { swing: 'slash' }).set, 'idle');
});

test('chết: khuỵu → ngã → nằm, rồi tan Bayer hết đúng thời gian thì xong', () => {
  const [f0, f1] = ANIM.death.frameSeconds;
  assert.equal(deathState(0).index, 0);
  assert.equal(deathState(f0 + 0.001).index, 1);
  assert.equal(deathState(f0 + f1 + 0.001).index, 2);
  assert.equal(deathState(f0 + f1 + ANIM.death.holdSeconds - 0.001).dissolve, 0);
  const mid = deathState(deathSeconds() - ANIM.death.dissolveSeconds / 2);
  assert.ok(mid.dissolve > 0.4 && mid.dissolve < 0.6 && !mid.done);
  assert.equal(deathState(deathSeconds() + 0.001).done, true);
  assert.equal(deathState(deathSeconds() + 0.001).dissolve, 1);
  // vũ khí rơi khỏi tay từ khung ngã
  const r = pickFrame(unit({ status: 'DEAD' }), { deathT: f0 + 0.01 }, 0);
  assert.equal(r.set, 'death');
  assert.equal(r.hideWeapon, true);
});

test('Trưởng làng ngất dùng khung nằm, không tan', () => {
  const chief = { id: 'chief', type: 'chief', status: 'FAINTED' };
  assert.equal(faintIndex(0), 0);
  const r = pickFrame(chief, { faintT: 5 }, 0, { swing: 'raise' });
  assert.deepEqual([r.set, r.index, r.dissolve, r.done], ['death', 2, 0, false]);
});

test('đứng thở: 2 khung, lệch pha theo id', () => {
  const ids = ['guard-1', 'guard-2', 'guard-3', 'archer-1', 'mage-1', 'villager-2'];
  const phases = new Set(ids.map((id) => phaseOf(id).toFixed(2)));
  assert.ok(phases.size >= 5, 'pha thở phải khác nhau giữa các đơn vị');
  for (const id of ids) assert.ok(phaseOf(id) >= 0 && phaseOf(id) < 1);
  // trong một chu kỳ thở mỗi đơn vị đi qua đủ 2 khung
  const seen = new Set();
  for (let t = 0; t < ANIM.breatheSeconds; t += 0.05) seen.add(idleIndex('guard-1', t));
  assert.deepEqual([...seen].sort(), [0, 1]);
});

test('dân làng: khung làm việc theo dụng cụ của điểm khai thác, ra đòn ở đầu nhịp tiếng chặt / đào', () => {
  assert.equal(workTool('wood'), 'axe');
  assert.equal(workTool('food'), 'sickle');
  assert.equal(workTool('stone'), 'pick');
  assert.equal(workIndex(0), 1);
  assert.equal(workIndex(AUDIO.gatherTapSeconds * 3 + 0.01), 1);
  assert.equal(workIndex(AUDIO.gatherTapSeconds * 0.99), 0);
  const v = { id: 'villager-1', type: 'villager', status: 'ALIVE', job: 'HAUL', phase: 'GATHER', moving: false };
  assert.equal(pickFrame(v, {}, 0, { hasWork: true, resource: 'wood' }).set, 'work_axe');
  const carrying = { ...v, phase: 'TO_DROP', moving: true, carryAmount: 3 };
  assert.equal(pickFrame(carrying, { walked: 0 }, 0, { hasWork: true }).set, 'carry');
});

test('nắm tay vũ khí: cung đứng yên khi kéo dây, kiếm xoay theo tay; mọi kiểu ra đòn có đủ 3 khung', () => {
  for (const [name, sw] of Object.entries(ANIM.swings)) assert.equal(sw.frames.length, 3, name);
  assert.deepEqual(gripOf('draw', 1), { dx: 0, dy: 0, rot: 0 });
  const g = gripOf('slash', 0);
  assert.ok(g.dy < 0 && g.rot > 0, 'gồng: tay giơ cao, kiếm ngả ra sau');
  assert.deepEqual(gripOf(undefined, 1), { dx: 0, dy: 0, rot: 0 });
});

test('mọi đơn vị cầm vũ khí khai báo kiểu ra đòn có trong ANIM.swings', () => {
  for (const [type, def] of Object.entries(ENTITIES)) {
    if (!def.weapon) continue;
    assert.ok(ANIM.swings[def.swing], `${type} thiếu swing hợp lệ`);
  }
});
