// Chọn khung hình diễn hoạt (M6 đợt 6D) — hàm thuần, chỉ import config.js; không mesh, không state riêng.
// combat.js giữ bộ nhớ diễn hoạt của từng mesh (quãng đã đi, đồng hồ đánh / chết / ngất) trong userData và gọi pickFrame()
// mỗi frame; kết quả là tên bộ khung + chỉ số khung + nắm tay vũ khí + mức tan biến. Không ghi gì vào state.
import { ANIM, AUDIO } from './config.js';

const sum = (list) => list.reduce((a, b) => a + b, 0);

// Pha 0–1 cố định theo id (FNV-1a + trộn bit): đàn lính không thở / bước cùng nhịp.
export function phaseOf(id) {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193);
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

// Khung đi đổi theo quãng đường (m), không theo thời gian: đứng yên thì giữ khung, đi nhanh thì bước nhanh.
export function walkIndex(distance, stride = ANIM.strideMeters) {
  return Math.floor(Math.max(0, distance) / stride) % 4;
}

export function idleIndex(id, time) {
  return (time / ANIM.breatheSeconds + phaseOf(id)) % 1 < 0.5 ? 0 : 1;
}

// t giây kể từ sự kiện 'attack' → khung 0 / 1 / 2, hết thì −1.
export function attackIndex(t) {
  if (t == null || t < 0) return -1;
  let acc = 0;
  for (let i = 0; i < ANIM.attack.length; i++) {
    acc += ANIM.attack[i];
    if (t < acc) return i;
  }
  return -1;
}

export function attackSeconds() {
  return sum(ANIM.attack);
}

// t giây kể từ lúc chết → { index, dissolve 0–1, done }: khuỵu, ngã, nằm giữ holdSeconds rồi tan Bayer dissolveSeconds.
export function deathState(t) {
  const d = ANIM.death;
  const [f0, f1] = d.frameSeconds;
  if (t < f0) return { index: 0, dissolve: 0, done: false };
  if (t < f0 + f1) return { index: 1, dissolve: 0, done: false };
  const lying = t - f0 - f1;
  if (lying < d.holdSeconds) return { index: 2, dissolve: 0, done: false };
  const k = (lying - d.holdSeconds) / d.dissolveSeconds;
  return { index: 2, dissolve: Math.min(1, k), done: k >= 1 };
}

export function deathSeconds() {
  const d = ANIM.death;
  return sum(d.frameSeconds) + d.holdSeconds + d.dissolveSeconds;
}

// Trưởng làng ngất: khuỵu, ngã rồi nằm tới khi tỉnh.
export function faintIndex(t) {
  const [f0, f1] = ANIM.faint.frameSeconds;
  return t < f0 ? 0 : t < f0 + f1 ? 1 : 2;
}

// Dân khai thác: nhịp AUDIO.gatherTapSeconds dùng chung (fx.js phát tiếng chặt / đào ở đầu mỗi nhịp) → khung ra đòn
// đầu nhịp, rồi thu, rồi gồng chờ nhát sau.
export function workIndex(time) {
  const period = AUDIO.gatherTapSeconds;
  const f = (((time / period) % 1) + 1) % 1;
  const { strikeShare, raiseShare } = ANIM.work;
  if (f < strikeShare) return 1;
  if (f < strikeShare + raiseShare) return 2;
  return 0;
}

export function workTool(resource) {
  return ANIM.workTool[resource] ?? ANIM.workTool.default;
}

// Nắm tay vũ khí con ở khung đánh index: dời (dx, dy) px so với nắm tay gốc + góc xoay quanh nắm tay (rad).
export function gripOf(swing, index) {
  const sw = ANIM.swings[swing];
  if (!sw || index < 0) return { dx: 0, dy: 0, rot: 0 };
  const f = sw.frames[index];
  const [bx, by] = ANIM.baseFist;
  return sw.weaponFollowsFist ? { dx: f.fist[0] - bx, dy: f.fist[1] - by, rot: f.rot } : { dx: 0, dy: 0, rot: f.rot };
}

// e: thực thể (status, moving, job, phase, carryAmount, id); a: bộ nhớ diễn hoạt của mesh { walked, attackT, deathT,
// faintT }; ctx: { swing, windingUp, resource, hasWork }. Trả về { set, index, grip, dissolve, hideWeapon, done }.
export function pickFrame(e, a, time, ctx = {}) {
  const rest = { dx: 0, dy: 0, rot: 0 };
  if (a.deathT != null) {
    const d = deathState(a.deathT);
    return { set: 'death', index: d.index, grip: rest, dissolve: d.dissolve, hideWeapon: d.index >= 1, done: d.done };
  }
  if (e.status === 'FAINTED') {
    const index = faintIndex(a.faintT ?? 0);
    return { set: 'death', index, grip: rest, dissolve: 0, hideWeapon: index >= 1, done: false };
  }
  if (ctx.windingUp) return { set: 'attack', index: 0, grip: gripOf(ctx.swing, 0), dissolve: 0, hideWeapon: false, done: false };
  const ai = attackIndex(a.attackT);
  if (ai >= 0) return { set: 'attack', index: ai, grip: gripOf(ctx.swing, ai), dissolve: 0, hideWeapon: false, done: false };
  if (ctx.hasWork && e.job === 'HAUL' && e.phase === 'GATHER' && !e.moving) {
    return { set: `work_${workTool(ctx.resource)}`, index: workIndex(time), grip: rest, dissolve: 0, hideWeapon: false, done: false };
  }
  if (e.moving) {
    const carry = ctx.hasWork && (e.carryAmount ?? 0) > 0;
    const index = walkIndex(a.walked ?? 0, carry ? ANIM.carryStrideMeters : ANIM.strideMeters);
    return { set: carry ? 'carry' : 'walk', index, grip: rest, dissolve: 0, hideWeapon: false, done: false };
  }
  return { set: 'idle', index: idleIndex(e.id, time), grip: rest, dissolve: 0, hideWeapon: false, done: false };
}
