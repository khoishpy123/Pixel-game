// Thách Thức Sương Đêm (chế độ vô tận, raid.js + state.challenge)
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { S, newGame, step, entitiesOf, seedRandom, findNonFinite } from './helpers.mjs';
import { CHALLENGE, ZONE_MONSTERS, ENTITIES, RAID } from '../src/config.js';
import { challengeScale, inChallenge } from '../src/raid.js';
import { clockTime, nightFactor, nightMonsterDamageMul } from '../src/daynight.js';
import { hydrate } from '../src/storage.js';

let restoreRandom;
beforeEach(() => {
  restoreRandom = seedRandom(3);
});
afterEach(() => restoreRandom());

const tree = (s) => s.entities.find((e) => ENTITIES[e.type].unlocks);
function unlocked() {
  const s = newGame();
  tree(s).status = 'DEAD';
  return s;
}
const cmd = (s, type) => {
  s.commands.push({ type });
  return step(s);
};
const altarOf = (s) => s.entities.find((e) => e.type === 'altar');
const raidMonsters = (s) => s.entities.filter((e) => e.raid && e.status === 'ALIVE' && !e.raidRetreat);
// Bỏ qua giờ nghỉ, xuất hết quái của đợt
function startWave(s) {
  s.raid.timer = 0;
  step(s);
  while (s.raid.queue.length > 0) {
    s.raid.spawnTimer = 0;
    step(s);
  }
}
function killAll(s) {
  for (const m of raidMonsters(s)) Object.assign(m, { hp: 0, status: 'DEAD' });
  for (let i = 0; i < 3; i++) step(s);
}

test('chưa hạ Cổ Thụ thì không bắt đầu được', () => {
  const s = newGame();
  assert.equal(S.challengeUnlocked(s), false);
  const ev = cmd(s, 'START_CHALLENGE');
  assert.equal(s.challenge.active, false);
  assert.ok(ev.some((e) => e.type === 'challengeFailed' && e.reason === 'locked'));
});

test('không bắt đầu được khi Fog Raid thường đang báo động / diễn ra', () => {
  const s = unlocked();
  s.raid.pressure = 1;
  step(s);
  assert.equal(s.raid.phase, 'ALARM');
  const ev = cmd(s, 'START_CHALLENGE');
  assert.equal(s.challenge.active, false);
  assert.ok(ev.some((e) => e.type === 'challengeFailed' && e.reason === 'raid'));
});

test('bắt đầu → báo động đợt 1, quái cấp Vùng 3, số Fog Raid thường giữ nguyên', () => {
  const s = unlocked();
  s.raid.wave = 4;
  s.raid.pressure = 0.4;
  const ev = cmd(s, 'START_CHALLENGE');
  assert.ok(ev.some((e) => e.type === 'challengeStarted'));
  assert.ok(ev.some((e) => e.type === 'raidAlarm' && e.challenge && e.wave === 1));
  assert.equal(s.raid.phase, 'ALARM');
  assert.ok(Math.abs(s.raid.timer - CHALLENGE.firstAlarmSeconds) < 0.1);
  assert.equal(s.raid.gates.length, CHALLENGE.gatesByWave(1));
  // áp lực không tăng trong thử thách
  for (let i = 0; i < 60; i++) step(s);
  assert.equal(s.raid.pressure, 0.4);
  startWave(s);
  const n = CHALLENGE.waveMonsters(1);
  const ms = raidMonsters(s);
  assert.equal(ms.length, n.mossBeetle + n.beetleLord);
  const beetle = ms.find((e) => e.type === 'mossBeetle');
  assert.equal(beetle.level, CHALLENGE.level);
  assert.equal(beetle.maxHp, Math.round(ENTITIES.mossBeetle.maxHp * ZONE_MONSTERS[CHALLENGE.level].hpMul));
  assert.equal(s.raid.wave, 4);
});

test('thắng đợt → thưởng vào kho, nghỉ rồi sang đợt kế; quái mạnh dần theo đợt', () => {
  const s = unlocked();
  cmd(s, 'START_CHALLENGE');
  let amber = 0;
  for (let w = 1; w <= CHALLENGE.milestoneEvery; w++) {
    startWave(s);
    assert.equal(s.challenge.wave, w);
    assert.equal(s.raidActive, true);
    const lord = raidMonsters(s).find((e) => e.type === 'beetleLord');
    const k = challengeScale(w);
    assert.equal(lord.maxHp, Math.round(Math.round(ENTITIES.beetleLord.maxHp * ZONE_MONSTERS[CHALLENGE.level].hpMul) * k.hp));
    const crystals = s.items.reviveCrystal;
    killAll(s);
    amber += CHALLENGE.waveReward(w).amber;
    assert.equal(s.challenge.best, w);
    assert.equal(s.challenge.wave, w + 1);
    assert.equal(s.raid.phase, 'ALARM');
    assert.equal(s.raidActive, false); // nghỉ: hồi sinh / dựng rào được
    assert.ok(Math.abs(s.raid.timer - CHALLENGE.breakSeconds) < 0.1);
    if (w === CHALLENGE.milestoneEvery) assert.equal(s.items.reviveCrystal, crystals + CHALLENGE.milestoneItems.reviveCrystal);
  }
  assert.ok(s.storage.amber >= amber); // quái raid cũng rơi đồ vào kho
  assert.equal(s.raid.gates.length, CHALLENGE.gatesByWave(CHALLENGE.milestoneEvery + 1));
  assert.deepEqual(findNonFinite(s), []);
});

test('rút lui chỉ được lúc nghỉ; trả lại áp lực cũ, không bị phạt', () => {
  const s = unlocked();
  s.raid.pressure = 0.3;
  cmd(s, 'START_CHALLENGE');
  startWave(s);
  let ev = cmd(s, 'QUIT_CHALLENGE');
  assert.ok(ev.some((e) => e.type === 'challengeFailed' && e.reason === 'fighting'));
  assert.equal(inChallenge(s), true);
  killAll(s);
  ev = cmd(s, 'QUIT_CHALLENGE');
  const end = ev.find((e) => e.type === 'challengeEnded');
  assert.equal(end.reason, 'quit');
  assert.equal(end.cleared, 1);
  assert.equal(s.challenge.active, false);
  assert.equal(s.challenge.best, 1);
  assert.equal(s.raid.phase, 'CALM');
  assert.equal(s.raid.pressure, 0.3);
});

test('Đài về 0 HP: thử thách kết thúc, phạt như Soft-Fail (mất kho, tắt trụ), quái rút', () => {
  const s = unlocked();
  const p = entitiesOf(s, 'pedestal')[0];
  p.tower = 'LIT';
  s.storage.wood = 100;
  s.raid.wave = 5;
  cmd(s, 'START_CHALLENGE');
  startWave(s);
  altarOf(s).hp = 0;
  const ev = step(s);
  const end = ev.find((e) => e.type === 'challengeEnded');
  assert.equal(end.reason, 'lost');
  assert.equal(end.cleared, 0);
  assert.ok(!ev.some((e) => e.type === 'raidLost'));
  assert.equal(s.storage.wood, 100 - Math.floor(100 * RAID.softFailStorageLoss));
  assert.deepEqual(end.lost, { wood: Math.floor(100 * RAID.softFailStorageLoss) });
  assert.equal(p.tower, 'OFF');
  assert.equal(end.towerId, p.id);
  assert.equal(altarOf(s).hp, Math.round(S.maxHpOf(altarOf(s)) * RAID.softFailAltarHp));
  assert.equal(s.raid.wave, 5); // số đợt raid thường không tăng
  assert.equal(raidMonsters(s).length, 0);
  assert.equal(s.raidActive, false);
  // quái rút biến mất sau RAID.retreatSeconds
  for (let i = 0; i < (RAID.retreatSeconds + 1) * 60; i++) step(s);
  assert.equal(s.entities.filter((e) => e.raid).length, 0);
});

test('trong thử thách trời luôn là đêm (ánh sáng + sát thương quái), đồng hồ thật vẫn chạy', () => {
  const s = unlocked();
  s.time = 120; // giữa ngày
  assert.equal(nightFactor(clockTime(s)), 0);
  cmd(s, 'START_CHALLENGE');
  assert.equal(nightFactor(clockTime(s)), 1);
  assert.ok(Math.abs(nightMonsterDamageMul(clockTime(s)) - nightMonsterDamageMul((1 - 0.3) * 600)) < 1e-12);
  assert.ok(s.time > 120);
});

test('save giữa thử thách: lưu / tải giữ nguyên đợt, kỷ lục và quái đã mạnh lên; save v5 được bù challenge', () => {
  const s = unlocked();
  cmd(s, 'START_CHALLENGE');
  startWave(s);
  killAll(s);
  startWave(s);
  const { events, commands, ...rest } = s;
  const loaded = hydrate(JSON.parse(JSON.stringify(rest)));
  assert.deepEqual(loaded.challenge, s.challenge);
  const a = raidMonsters(s).map((e) => [e.id, e.maxHp, e.dmgMul]);
  const b = raidMonsters(loaded).map((e) => [e.id, e.maxHp, e.dmgMul]);
  assert.deepEqual(b, a);
  const old = JSON.parse(JSON.stringify(rest));
  delete old.challenge;
  old.saveVersion = 5;
  assert.deepEqual(hydrate(old).challenge, S.createChallengeState());
});
