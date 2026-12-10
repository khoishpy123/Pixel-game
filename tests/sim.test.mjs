// Mô phỏng chiến đấu không render (combat + economy + raid), RNG có seed → kết quả lặp lại được.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  S, newGame, addSoldiers, step, run, startRaidNow, seedRandom, findNonFinite, hashState, entitiesOf,
} from './helpers.mjs';

const raidEnded = (ev) => ev.some((e) => e.type === 'raidWon' || e.type === 'raidLost');

function raidScenario(seed, { wave, soldiers, stars = 1 }) {
  const restore = seedRandom(seed);
  try {
    const s = newGame();
    s.cloakTier = 4;
    s.cloakCore = true;
    addSoldiers(s, soldiers, { stars });
    startRaidNow(s, wave);
    const { seconds, events } = run(s, 240, raidEnded);
    const result = events.some((e) => e.type === 'raidWon') ? 'WIN' : events.some((e) => e.type === 'raidLost') ? 'LOST' : 'TIMEOUT';
    return { s, seconds, result };
  } finally {
    restore();
  }
}

test('cùng seed → cùng trạng thái cuối (mô phỏng tất định)', () => {
  // đợt 2 có Nhện Phun Tơ (bắn xa hơn tầm Trưởng làng đứng yên) → cần đủ lính để raid kết thúc
  const a = raidScenario(11, { wave: 2, soldiers: ['guard', 'swordsman', 'archer'] });
  const b = raidScenario(11, { wave: 2, soldiers: ['guard', 'swordsman', 'archer'] });
  assert.notEqual(a.result, 'TIMEOUT', 'raid phải kết thúc thì mới so được');
  assert.equal(a.result, b.result);
  assert.equal(hashState(a.s), hashState(b.s));
  assert.equal(a.seconds, b.seconds);
});

test('đợt 1: Vệ Binh + Kiếm Sĩ 1★ giữ được Đài (3 seed)', () => {
  for (const seed of [1, 2, 3]) {
    const { result } = raidScenario(seed, { wave: 1, soldiers: ['guard', 'swordsman'] });
    assert.equal(result, 'WIN', `seed ${seed}`);
  }
});

test('raid đợt 4 với 4 lính 3★: không sinh NaN / Infinity trong state', () => {
  const { s, result } = raidScenario(5, { wave: 4, soldiers: ['guard', 'swordsman', 'archer', 'mage'], stars: 3 });
  assert.notEqual(result, 'TIMEOUT');
  assert.deepEqual(findNonFinite(s), []);
});

test('2 phút làng yên bình (dân khuân vác, bọ lang thang): không NaN, thực thể không chồng id', () => {
  const restore = seedRandom(9);
  try {
    const s = newGame();
    addSoldiers(s, ['guard', 'archer'], { squad: false }); // lính tuần tra
    for (let i = 0; i < 2; i++) s.commands.push({ type: 'ASSIGN_WORKER', id: 'wood-1' });
    run(s, 120);
    assert.ok(s.storage.wood > 0, 'dân phải khuân được Gỗ về kho');
    assert.deepEqual(findNonFinite(s), []);
    const ids = s.entities.map((e) => e.id);
    assert.equal(new Set(ids).size, ids.length);
  } finally {
    restore();
  }
});

test('Hàng Rào vỡ (DEAD) được gỡ khỏi state ở frame kế tiếp', () => {
  const s = newGame();
  Object.assign(s.storage, { wood: 100, stone: 100 });
  s.commands.push({ type: 'BUILD', building: 'fence', x: 0, z: -25 });
  step(s);
  const fence = entitiesOf(s, 'fence')[0];
  assert.ok(fence, 'không dựng được rào ở cửa Bắc');
  fence.status = 'DEAD';
  step(s);
  assert.equal(entitiesOf(s, 'fence').length, 0);
});

test('mô phỏng không gọi tới mesh (sprites.js giả ném lỗi nếu bị gọi)', () => {
  // Nếu updateCombat/handleCommand gọi createSpriteMesh, các test trên đã ném lỗi; ở đây chạy thêm Tù Và cho chắc.
  const s = newGame();
  addSoldiers(s, ['guard']);
  s.commands.push({ type: 'HORN' });
  let events = [];
  assert.doesNotThrow(() => ({ events } = run(s, 2)));
  assert.ok(events.some((e) => e.type === 'horn'), 'Tù Và phải kích hoạt');
  assert.ok(entitiesOf(s, 'guard')[0].shield > 0, 'Vệ Binh phải nhận khiên');
});

test('N3: Hàng Rào vỡ giữa frame thì quái xét sau trong cùng frame không vung đòn vào nó nữa', () => {
  const restore = seedRandom(2);
  try {
    const s = newGame();
    Object.assign(s.storage, { wood: 500, stone: 500 });
    for (const [x, z] of [[0, -25], [25, 0], [0, 25], [-25, 0]]) s.commands.push({ type: 'BUILD', building: 'fence', x, z });
    step(s);
    assert.equal(entitiesOf(s, 'fence').length, 4, 'bịt đủ 4 cửa để quái phải đập rào');
    for (const p of entitiesOf(s, 'pedestal')) p.tower = 'LIT';
    startRaidNow(s, 8);
    // Chờ tới khi ≥ 2 quái cùng đứng đập một rào
    let bashers = [];
    run(s, 90, (_, st) => {
      for (const f of entitiesOf(st, 'fence')) f.hp = f.maxHp; // rào không vỡ cho tới khi test chủ động hạ
      const byFence = new Map();
      for (const m of st.entities) {
        if (!m.raid || m.status !== 'ALIVE' || !m.bashFenceId || m.moving) continue;
        byFence.set(m.bashFenceId, [...(byFence.get(m.bashFenceId) ?? []), m]);
      }
      bashers = [...byFence.values()].find((list) => list.length >= 2) ?? [];
      return bashers.length >= 2;
    });
    assert.ok(bashers.length >= 2, 'phải có 2 quái cùng đập một rào');
    const fence = S.findEntity(s, bashers[0].bashFenceId);
    fence.hp = 1; // đòn đầu tiên trong frame làm vỡ rào
    for (const m of bashers) m.cooldown = 0; // mọi quái đều sẵn đòn ngay frame này
    const ev = step(s);
    const iBroken = ev.findIndex((e) => e.type === 'fenceBroken' && e.id === fence.id);
    assert.ok(iBroken >= 0, 'rào phải vỡ trong frame này');
    const after = ev.slice(iBroken + 1).filter((e) => e.type === 'attack' && e.targetId === fence.id);
    assert.deepEqual(after, []);
    step(s);
    assert.equal(S.findEntity(s, fence.id), null, 'rào vỡ được gỡ ở frame sau');
  } finally {
    restore();
  }
});

test('N4: choáng hủy tia quét đang gồng của Cổ Thụ → sự kiện beamCancelled (không phải slamCancelled)', () => {
  const restore = seedRandom(4);
  try {
    const s = newGame();
    const tree = entitiesOf(s, 'ancientTree')[0];
    s.chief.x = tree.x;
    s.chief.z = tree.z - 7;
    const [guard] = addSoldiers(s, ['guard'], { stars: 3, x: tree.x + 2, z: tree.z - 2 });
    guard.hitCount = 3; // đòn kế tiếp là đòn thứ 4: Húc Khiên gây choáng
    const { events } = run(s, 6, (ev) => {
      if (tree.beamWindup <= 0 && !ev.some((e) => e.type === 'beamCancelled')) tree.beamWindup = 5; // giữ Boss đang gồng
      return ev.some((e) => e.type === 'beamCancelled' || e.type === 'slamCancelled');
    });
    const types = events.map((e) => e.type);
    assert.ok(types.includes('beamCancelled'));
    assert.ok(!types.includes('slamCancelled'));
    assert.equal(tree.beamWindup, 0);
  } finally {
    restore();
  }
});

test('N5: Pháp Sư 5★ chỉ phát Sóng Hồi Phục khi có đồng minh cần hồi', () => {
  const scenario = (chiefHp) => {
    const restore = seedRandom(6);
    try {
      const s = newGame();
      const [mage] = addSoldiers(s, ['mage'], { stars: 5, x: 0, z: 4 });
      const dummy = S.addEntity(s, { id: 'dummy', type: 'mossBeetle', x: 0, z: 8, level: 1, respawn: false });
      dummy.hp = dummy.maxHp = 9999;
      dummy.stunTimer = 999; // bia đứng yên, không đánh trả
      if (chiefHp !== undefined) s.chief.hp = chiefHp;
      const { events } = run(s, 8);
      return { hits: mage.hitCount, waves: events.filter((e) => e.type === 'healWave').length };
    } finally {
      restore();
    }
  };
  const full = scenario();
  assert.ok(full.hits >= 3, 'Pháp Sư phải đánh đủ 3 đòn');
  assert.equal(full.waves, 0);
  assert.ok(scenario(40).waves >= 1, 'Trưởng làng mất máu thì phải có sóng hồi');
});
