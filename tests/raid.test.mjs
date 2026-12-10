import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { S, newGame, step, startRaidNow, run, entitiesOf, seedRandom, addSoldiers } from './helpers.mjs';
import { RAID, ZONE_MONSTERS, ENTITIES, FENCE, CHALLENGE } from '../src/config.js';
import { pressureRate } from '../src/raid.js';

// Mọi test trong file chạy với RNG có seed để kết quả lặp lại được
let restoreRandom;
beforeEach(() => {
  restoreRandom = seedRandom(1);
});
afterEach(() => restoreRandom());

const lit = (s, zone) => {
  const p = entitiesOf(s, 'pedestal').find((e) => e.zone === zone && e.tower !== 'LIT');
  p.tower = 'LIT';
  return p;
};

const total = (m) => Object.values(m).reduce((a, n) => a + n, 0);

test('số quái mỗi đợt có trần 16 bọ + 4 Bọ Chúa (quái mới thay bọ thường, không cộng thêm)', () => {
  assert.deepEqual(RAID.waveMonsters(1), { mossBeetle: 4, beetleLord: 0 });
  for (const level of [1, 2, 3]) {
    const m = RAID.waveMonsters(50, level);
    assert.equal(total(m) - m.beetleLord, 16, `cấp ${level}`);
    assert.equal(m.beetleLord, Math.min(4, RAID.lordCapByLevel[level] ?? 4));
  }
});

test('quái mới mở theo cấp raid: Vùng 1 chỉ có Nhện, Vùng 3 có Sát Thủ + tối đa 2 Pháp Sư từ đợt 3', () => {
  assert.deepEqual(Object.keys(RAID.waveMonsters(2, 1)).sort(), ['beetleLord', 'mossBeetle', 'webSpitter']);
  assert.equal(RAID.waveMonsters(1, 3).webSpitter, undefined); // đợt 1 chưa có quái mới
  assert.equal(RAID.waveMonsters(2, 3).mistShaman, undefined);
  const v3 = RAID.waveMonsters(8, 3);
  assert.ok(v3.mistStalker > 0 && v3.mistShaman > 0 && v3.mistShaman <= 2);
  assert.equal(RAID.waveMonsters(8, 2).mistStalker, undefined);
  for (const wave of [1, 4, 8]) assert.equal(total(CHALLENGE.waveMonsters(wave)) <= 20, true);
});

test('raid cấp Vùng 3: tối đa RAID.lordCapByLevel[3] Bọ Chúa, cấp thấp hơn giữ nguyên', () => {
  assert.equal(RAID.waveMonsters(8, 2).beetleLord, 4);
  assert.equal(RAID.waveMonsters(8, 3).beetleLord, RAID.lordCapByLevel[3]);
  assert.equal(RAID.waveMonsters(4, 3).beetleLord, 2); // dưới trần thì không đổi
  const s = newGame();
  lit(s, 3);
  lit(s, 3);
  assert.equal(S.raidLevel(s), 3);
  startRaidNow(s, 8);
  const lords = s.raid.queue.filter((q) => q.type === 'beetleLord').length
    + entitiesOf(s, 'beetleLord').filter((e) => e.raid).length;
  assert.equal(lords, RAID.lordCapByLevel[3]);
});

test('áp lực đứng yên khi chưa thắp trụ, tăng thêm 12% mỗi trụ', () => {
  const s = newGame();
  assert.equal(pressureRate(s), 0);
  lit(s, 1);
  assert.ok(Math.abs(pressureRate(s) - (1 + RAID.fillBonusPerTower) / RAID.baseFillSeconds) < 1e-12);
  lit(s, 1);
  assert.ok(Math.abs(pressureRate(s) - (1 + 2 * RAID.fillBonusPerTower) / RAID.baseFillSeconds) < 1e-12);
});

test('đầy áp lực → báo động → raid, hàng chờ đủ quái của đợt', () => {
  const s = newGame();
  s.raid.wave = 3;
  s.raid.pressure = 1;
  step(s);
  assert.equal(s.raid.phase, 'ALARM');
  assert.equal(s.raid.gates.length, RAID.gatesByWave(3));
  s.raid.timer = 0;
  step(s);
  assert.equal(s.raid.phase, 'RAID');
  const n = RAID.waveMonsters(3);
  assert.equal(s.raid.queue.length + s.entities.filter((e) => e.raid).length, total(n));
});

// D6: cấp quái = vùng cao nhất có ≥ RAID.levelMinLitTowers (2) trụ sáng
for (const [zones, level] of [[[], RAID.minLevel], [[1], 1], [[1, 2], 1], [[2, 2], 2], [[2, 2, 3], 2], [[2, 3, 3], 3]]) {
  test(`cấp quái raid theo vùng có ≥2 trụ sáng: ${zones.join('+') || 'không trụ'} → ${level}`, () => {
    const s = newGame();
    for (const z of zones) lit(s, z);
    startRaidNow(s, 1);
    run(s, 2, (_, st) => st.entities.some((e) => e.raid));
    const m = s.entities.find((e) => e.raid);
    assert.ok(m, 'chưa có quái raid xuất hiện');
    assert.equal(m.level, level);
    assert.equal(m.maxHp, Math.round(ENTITIES[m.type].maxHp * ZONE_MONSTERS[level].hpMul));
  });
}

test('trụ Tắt sau Soft-Fail không tính vào cấp quái (2 trụ V3, 1 Tắt → về V1)', () => {
  const s = newGame();
  lit(s, 1);
  lit(s, 3);
  lit(s, 3).tower = 'OFF';
  assert.equal(S.raidLevel(s), 1);
  startRaidNow(s, 1);
  run(s, 2, (_, st) => st.entities.some((e) => e.raid));
  assert.equal(s.entities.find((e) => e.raid).level, 1);
});

test('D6: MaxHP Hàng Rào theo cấp quái raid — dựng đầy máu, lên cấp thì hồi dần, xuống cấp thì cắt', () => {
  const s = newGame();
  Object.assign(s.storage, { wood: 500, stone: 500 });
  s.commands.push({ type: 'BUILD', building: 'fence', x: 0, z: -25 });
  step(s);
  const f = entitiesOf(s, 'fence')[0];
  assert.equal(f.maxHp, FENCE.maxHp);
  assert.equal(f.hp, FENCE.maxHp);
  const v3 = [lit(s, 3), lit(s, 3)];
  step(s);
  const max3 = Math.round(FENCE.maxHp * ZONE_MONSTERS[3].hpMul);
  assert.equal(f.maxHp, max3);
  assert.ok(f.hp > FENCE.maxHp && f.hp < max3, 'lên cấp: máu hồi dần chứ không nhảy đầy');
  run(s, 60);
  assert.equal(f.hp, max3, 'ngoài raid hồi đầy theo MaxHP mới');
  v3[0].tower = 'OFF';
  step(s);
  assert.equal(f.maxHp, FENCE.maxHp);
  assert.equal(f.hp, FENCE.maxHp, 'xuống cấp: cắt về MaxHP mới');
  s.commands.push({ type: 'BUILD', building: 'fence', x: 25, z: 0 });
  v3[0].tower = 'LIT';
  step(s);
  const f2 = entitiesOf(s, 'fence').find((e) => e !== f);
  assert.equal(f2.hp, max3, 'rào dựng khi đã ở cấp V3 thì đầy máu V3');
});

test('D6: quái raid bỏ đuổi thì phớt lờ phe ta RAID.reaggroDelay giây, đi thẳng về Đài', () => {
  const s = newGame();
  startRaidNow(s, 1);
  run(s, 3, (_, st) => st.entities.some((e) => e.raid));
  const m = s.entities.find((e) => e.raid);
  // Trưởng làng đứng sát quái → quái nhắm Trưởng làng
  s.chief.x = m.x + 1;
  s.chief.z = m.z;
  step(s);
  assert.equal(m.targetId, 'chief');
  // Trưởng làng "chạy" ra xa quá chaseRadius → quái bỏ đuổi
  s.chief.x = m.x + RAID.chaseRadius + 2;
  step(s);
  assert.equal(m.targetId, entitiesOf(s, 'altar')[0].id);
  assert.ok(m.reaggroTimer > RAID.reaggroDelay - 0.1);
  // Quay lại sát quái ngay: vẫn phớt lờ tới khi hết giờ (kiểm ngay bước đầu, không chỉ cuối khoảng)
  s.chief.x = m.x + 1;
  s.chief.z = m.z;
  step(s);
  assert.notEqual(m.targetId, 'chief', 'vừa bỏ đuổi đã quay lại nhắm Trưởng làng');
  run(s, RAID.reaggroDelay - 0.5);
  assert.notEqual(m.targetId, 'chief');
  s.chief.x = m.x + 1;
  s.chief.z = m.z;
  run(s, 1);
  assert.equal(m.targetId, 'chief', 'hết giờ phớt lờ thì phát hiện lại');
});

test('D6: đang phớt lờ vẫn bị Vệ Binh khiêu khích kéo sang', () => {
  const s = newGame();
  startRaidNow(s, 1);
  run(s, 3, (_, st) => st.entities.some((e) => e.raid));
  const m = s.entities.find((e) => e.raid);
  const [guard] = addSoldiers(s, ['guard'], { squad: false, x: m.x + 3, z: m.z });
  m.reaggroTimer = RAID.reaggroDelay;
  m.tauntId = guard.id;
  m.tauntTimer = 2;
  step(s);
  assert.ok(m.reaggroTimer > 0, 'vẫn trong thời gian phớt lờ');
  assert.equal(m.targetId, guard.id, 'khiêu khích phải thắng thời gian phớt lờ');
});

test('Soft-Fail: Đài về 50%, mất 20% kho, tắt 1 trụ, sang đợt sau, quái rút', () => {
  const restore = seedRandom(3);
  try {
    const s = newGame();
    lit(s, 1);
    lit(s, 2);
    Object.assign(s.storage, { wood: 100, stone: 55 });
    startRaidNow(s, 2);
    run(s, 3, (_, st) => st.entities.some((e) => e.raid));
    const altar = entitiesOf(s, 'altar')[0];
    altar.hp = 0;
    const ev = step(s);
    const lost = ev.find((e) => e.type === 'raidLost');
    assert.ok(lost, 'không có sự kiện raidLost');
    assert.equal(altar.hp, Math.round(S.maxHpOf(altar) * RAID.softFailAltarHp));
    assert.equal(s.storage.wood, 80);
    assert.equal(s.storage.stone, 44);
    assert.equal(entitiesOf(s, 'pedestal').filter((p) => p.tower === 'OFF').length, 1);
    assert.equal(s.raid.phase, 'CALM');
    assert.equal(s.raid.wave, 3, 'thua vẫn tăng số đợt (đã chốt)');
    assert.ok(s.entities.filter((e) => e.raid && e.status === 'ALIVE').every((e) => e.raidRetreat));
  } finally {
    restore();
  }
});

test('thắng: hết quái thì có Rương Sương Mù cạnh Đài', () => {
  const s = newGame();
  lit(s, 1);
  startRaidNow(s, 1);
  s.raid.queue = [];
  for (const e of s.entities) if (e.raid) e.status = 'DEAD';
  const { events } = run(s, 1, (ev) => ev.some((e) => e.type === 'raidWon'));
  assert.ok(events.some((e) => e.type === 'raidWon'));
  const chest = entitiesOf(s, 'fogChest')[0];
  assert.ok(chest);
  assert.ok(Math.abs(Math.hypot(chest.x, chest.z) - RAID.chestOffset) < 1e-6);
  assert.equal(s.raid.wave, 2);
});
