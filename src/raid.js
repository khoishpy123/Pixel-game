// Áp Lực Sương & Fog Raid: áp lực tăng theo số Trụ Ánh Sáng → báo động (Mũi Tên Đỏ ở cửa) → quái tràn vào qua cửa →
// thắng (Rương Sương Mù) hoặc Soft-Fail (Đài về 50%, mất 20% kho, tắt trụ gần cửa nhất).
// Thách Thức Sương Đêm (chế độ vô tận, state.challenge) chạy trên cùng máy pha: ALARM = nghỉ giữa đợt, RAID = đang đánh.
// Không chạm DOM, không giữ mesh: chỉ cập nhật state và đẩy state.events. AI quái raid nằm ở combat.js.
import { RAID, RESOURCES, FENCE, CHALLENGE, ITEMS, ENTITIES } from './config.js';
import {
  addEntity, removeEntity, newId, createRaidState, createChallengeState, maxHpOf, raidLevel, fenceMaxHp, challengeUnlocked,
} from './state.js';
import { GATES, gatePoint } from './terrain.js';
import { nightPressureMul, dayNightEvent } from './daynight.js';

function getAltar(state) {
  return state.entities.find((e) => e.type === 'altar');
}

export function litTowerCount(state) {
  return state.entities.filter((e) => e.type === 'pedestal' && e.tower === 'LIT').length;
}

// Tốc độ tăng áp lực (phần của 100% mỗi giây): 0 khi chưa thắp trụ nào; ban đêm nhanh hơn (DAY_NIGHT.nightPressureMul)
export function pressureRate(state) {
  const lit = litTowerCount(state);
  if (lit < 1) return 0;
  return (1 / RAID.baseFillSeconds) * (1 + RAID.fillBonusPerTower * lit) * nightPressureMul(state.time);
}

export function raidGateNames(state) {
  return state.raid.gates.map((i) => GATES[i].name);
}

// Quái raid còn đang đánh (chưa chết, chưa rút)
export function raidMonstersLeft(state) {
  return state.entities.filter((e) => e.raid && e.status === 'ALIVE' && !e.raidRetreat).length + state.raid.queue.length;
}

function shuffled(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function inChallenge(state) {
  return !!state.challenge?.active;
}

// Đợt đang báo động / đang đánh: đợt Fog Raid thường hoặc đợt của Thách Thức Sương Đêm
export function currentWave(state) {
  return inChallenge(state) ? state.challenge.wave : state.raid.wave;
}

// Giây báo động của pha ALARM hiện tại (để UI vẽ thanh đếm ngược)
export function alarmDuration(state) {
  if (!inChallenge(state)) return RAID.alarmSeconds;
  return state.challenge.wave <= 1 ? CHALLENGE.firstAlarmSeconds : CHALLENGE.breakSeconds;
}

function startAlarm(state) {
  const r = state.raid;
  const wave = currentWave(state);
  const gateCount = inChallenge(state) ? CHALLENGE.gatesByWave(wave) : RAID.gatesByWave(wave);
  r.phase = 'ALARM';
  r.timer = alarmDuration(state);
  r.gates = shuffled(GATES.map((g) => g.index)).slice(0, gateCount);
  const leader = inChallenge(state) && hasChallengeLeader(wave) ? ENTITIES[CHALLENGE.leader.type].name : null;
  state.events.push({ type: 'raidAlarm', wave, gates: raidGateNames(state), seconds: r.timer, challenge: inChallenge(state), leader });
}

// Hệ số máu / sát thương thêm của quái Thách Thức Sương Đêm theo đợt (nhân trên chỉ số Vùng CHALLENGE.level)
export function challengeScale(wave) {
  return { hp: 1 + CHALLENGE.hpPerWave * (wave - 1), dmg: 1 + CHALLENGE.dmgPerWave * (wave - 1) };
}

// Lý do không bắt đầu được Thách Thức Sương Đêm (null = được)
export function challengeBlockReason(state) {
  if (!challengeUnlocked(state)) return 'locked';
  if (inChallenge(state)) return 'active';
  if (state.raid.phase !== 'CALM') return 'raid';
  return null;
}

// Lý do không bỏ cuộc được (chỉ bỏ được lúc nghỉ giữa đợt, khi không còn quái trên sân)
export function quitBlockReason(state) {
  if (!inChallenge(state)) return 'inactive';
  if (state.raid.phase !== 'ALARM') return 'fighting';
  return null;
}

export function startChallenge(state) {
  const reason = challengeBlockReason(state);
  if (reason) {
    state.events.push({ type: 'challengeFailed', reason });
    return false;
  }
  state.challenge ??= createChallengeState();
  Object.assign(state.challenge, { active: true, wave: 1, savedPressure: state.raid.pressure });
  state.events.push({ type: 'challengeStarted', best: state.challenge.best });
  startAlarm(state);
  return true;
}

function endChallenge(state, reason, extra = {}) {
  const c = state.challenge;
  const r = state.raid;
  const cleared = c.wave - 1; // đợt đang dở (hoặc đang nghỉ chờ) không tính
  const newRecord = cleared > c.best;
  c.best = Math.max(c.best, cleared);
  const altar = getAltar(state);
  state.events.push({ type: 'challengeEnded', reason, cleared, best: c.best, newRecord, x: altar.x, z: altar.z, ...extra });
  Object.assign(r, { phase: 'CALM', pressure: c.savedPressure, timer: 0, gates: [], queue: [], counts: {}, spawnTimer: 0 });
  Object.assign(c, { active: false, wave: 0, savedPressure: 0 });
  state.raidActive = false;
}

export function quitChallenge(state) {
  const reason = quitBlockReason(state);
  if (reason) {
    state.events.push({ type: 'challengeFailed', reason });
    return false;
  }
  endChallenge(state, 'quit');
  return true;
}

// Lệnh của người chơi (ui.js đẩy vào state.commands); economy.js chuyển tới đây
export function handleRaidCommand(state, cmd) {
  if (cmd.type === 'START_CHALLENGE') startChallenge(state);
  else if (cmd.type === 'QUIT_CHALLENGE') quitChallenge(state);
}

// Hàng chờ xuất quái: chia đều các cửa theo vòng (cửa đầu tiên nhận phần dư → đông quái nhất); Bọ Chúa ra sau cùng.
function startRaid(state) {
  const r = state.raid;
  r.phase = 'RAID';
  state.raidActive = true;
  r.queue = [];
  r.counts = {};
  const types = [];
  const challenge = inChallenge(state);
  const monsters = challenge ? challengeWaveMonsters(state.challenge.wave) : RAID.waveMonsters(r.wave, raidLevel(state));
  const leader = challenge && hasChallengeLeader(state.challenge.wave) ? CHALLENGE.leader : null;
  for (const [type, n] of Object.entries(monsters)) for (let i = 0; i < n; i++) types.push(type);
  // Tiểu Boss dẫn đầu ra trước tiên ở cửa đầu (cửa đông quái nhất); không tính vào phần chia đều các cửa
  if (leader) {
    r.queue.push({ type: leader.type, gate: r.gates[0] });
    r.counts[r.gates[0]] = 1;
  }
  types.forEach((type, i) => {
    const gate = r.gates[i % r.gates.length];
    r.queue.push({ type, gate });
    r.counts[gate] = (r.counts[gate] ?? 0) + 1;
  });
  r.spawnTimer = 0;
  if (state.channel?.kind === 'tower') {
    // đang thắp trụ thì dừng (Fog Raid chặn thắp trụ)
    state.events.push({ type: 'channelCancelled', kind: 'tower', id: state.channel.targetId, reason: 'raid' });
    state.channel = null;
  }
  state.events.push({
    type: 'raidStart', wave: currentWave(state), total: r.queue.length, gates: raidGateNames(state), challenge: inChallenge(state),
    leader: leader ? ENTITIES[leader.type].name : null,
  });
}

// Đợt mốc của Thách Thức Sương Đêm có Tiểu Boss dẫn đầu (CHALLENGE.leader)
export function hasChallengeLeader(wave) {
  return !!CHALLENGE.leader && wave > 0 && wave % CHALLENGE.milestoneEvery === 0;
}

// Quái một đợt thử thách; đợt có Tiểu Boss thì bớt bọ cho tổng (Boss chiếm leader.slots chỗ) không vượt trần
export function challengeWaveMonsters(wave) {
  const monsters = { ...CHALLENGE.waveMonsters(wave) };
  if (!hasChallengeLeader(wave)) return monsters;
  const { slots, replaces, maxMonsters } = CHALLENGE.leader;
  const total = Object.values(monsters).reduce((a, n) => a + n, 0);
  const over = total + slots - maxMonsters;
  if (over > 0) monsters[replaces] = Math.max(0, (monsters[replaces] ?? 0) - over);
  return monsters;
}

function spawnMonster(state, type, gateIndex) {
  const p = gatePoint(GATES[gateIndex], RAID.spawnRadius, (Math.random() * 2 - 1) * RAID.spawnLateral);
  const challenge = inChallenge(state);
  const leader = challenge && CHALLENGE.leader?.type === type ? CHALLENGE.leader : null;
  const level = leader ? leader.level : challenge ? CHALLENGE.level : raidLevel(state);
  const e = addEntity(state, { id: newId(state, type), type, x: p.x, z: p.z, level, wander: 0, respawn: false });
  if (challenge) {
    // Quái mạnh dần mãi theo đợt (lưu thẳng vào maxHp / dmgMul của thực thể → lưu / tải giữa đợt vẫn đúng)
    const k = challengeScale(state.challenge.wave);
    e.maxHp = Math.round(e.maxHp * k.hp);
    e.hp = e.maxHp;
    e.dmgMul = (e.dmgMul ?? 1) * k.dmg;
  }
  e.raid = true; // quái Fog Raid: combat.js điều khiển riêng, không ngủ đông
  e.gate = gateIndex;
}

function updateSpawns(state, dt) {
  const r = state.raid;
  r.spawnTimer -= dt;
  if (r.spawnTimer > 0 || r.queue.length === 0) return;
  r.spawnTimer = RAID.spawnInterval;
  for (const gate of r.gates) {
    const i = r.queue.findIndex((q) => q.gate === gate);
    if (i < 0) continue;
    const [q] = r.queue.splice(i, 1);
    spawnMonster(state, q.type, q.gate);
  }
}

// Gỡ quái raid đã chết / đã rút ra ngoài — trễ 1 frame để fx/ui còn đọc được thực thể trong sự kiện 'died'.
function sweepRaidMonsters(state, dt) {
  const r = state.raid;
  if (r.retreatTimer > 0) r.retreatTimer = Math.max(0, r.retreatTimer - dt);
  const gone = state.entities.filter((e) => {
    if (!e.raid) return false;
    const done = e.status === 'DEAD' || (e.raidRetreat && (e.raidGone || r.retreatTimer <= 0));
    if (!done) return false;
    if (e.sweep) return true;
    e.sweep = true;
    return false;
  });
  for (const e of gone) removeEntity(state, e.id);
}

function endRaid(state) {
  const r = state.raid;
  Object.assign(r, { phase: 'CALM', pressure: 0, timer: 0, wave: r.wave + 1, gates: [], queue: [], counts: {}, spawnTimer: 0 });
  state.raidActive = false;
}

// Thắng 1 đợt Thách Thức Sương Đêm: thưởng vào thẳng kho / túi, nghỉ rồi sang đợt kế (không có Rương Sương Mù)
function winChallengeWave(state) {
  const c = state.challenge;
  const r = state.raid;
  const resources = CHALLENGE.waveReward(c.wave);
  const items = c.wave % CHALLENGE.milestoneEvery === 0 ? { ...CHALLENGE.milestoneItems } : {};
  for (const [k, n] of Object.entries(resources)) state.storage[k] = (state.storage[k] ?? 0) + n;
  for (const [k, n] of Object.entries(items)) if (ITEMS[k]) state.items[k] = (state.items[k] ?? 0) + n;
  const newRecord = c.wave > c.best;
  c.best = Math.max(c.best, c.wave);
  const altar = getAltar(state);
  state.events.push({ type: 'challengeWaveWon', wave: c.wave, resources, items, best: c.best, newRecord, x: altar.x, z: altar.z });
  Object.assign(r, { queue: [], counts: {}, spawnTimer: 0 });
  state.raidActive = false;
  c.wave += 1;
  startAlarm(state);
}

// Đài về 0 HP trong Thách Thức Sương Đêm: chịu phạt đúng như Soft-Fail (đã chốt 2026-12-08) rồi kết thúc thử thách
function loseChallenge(state) {
  const { lost, tower } = softFailPenalty(state);
  endChallenge(state, 'lost', { lost, towerId: tower?.id ?? null });
}

function win(state) {
  if (inChallenge(state)) return winChallengeWave(state);
  const r = state.raid;
  const altar = getAltar(state);
  const chests = state.entities.filter((e) => e.type === 'fogChest').length;
  const a = RAID.chestStartAngle + chests * RAID.chestAngleStep; // nhiều rương chưa mở thì xếp vòng quanh Đài
  const chest = addEntity(state, {
    id: newId(state, 'fogChest'), type: 'fogChest',
    x: altar.x + Math.cos(a) * RAID.chestOffset, z: altar.z + Math.sin(a) * RAID.chestOffset,
  });
  state.events.push({ type: 'raidWon', wave: r.wave, chestId: chest.id, x: chest.x, z: chest.z });
  endRaid(state);
}

// Đài về 0 HP: raid kết thúc, quái rút; Đài hồi 50%; mất 20% kho; tắt Trụ Ánh Sáng đang sáng gần cửa đông quái nhất.
function softFail(state) {
  if (inChallenge(state)) return loseChallenge(state);
  const r = state.raid;
  const altar = getAltar(state);
  const { lost, tower } = softFailPenalty(state);
  state.events.push({ type: 'raidLost', wave: r.wave, towerId: tower?.id ?? null, lost, x: altar.x, z: altar.z });
  endRaid(state);
}

// Phạt Soft-Fail (dùng chung cho Fog Raid thường và Thách Thức Sương Đêm): Đài hồi 50%, mất 20% kho,
// tắt trụ đang sáng gần cửa đông quái nhất, mọi quái raid rút lui.
function softFailPenalty(state) {
  const r = state.raid;
  const altar = getAltar(state);
  altar.hp = Math.round(maxHpOf(altar) * RAID.softFailAltarHp);
  const lost = {};
  for (const res of Object.keys(RESOURCES)) {
    const n = Math.floor((state.storage[res] ?? 0) * RAID.softFailStorageLoss);
    if (n > 0) {
      state.storage[res] -= n;
      lost[res] = n;
    }
  }
  const mainGate = [...r.gates].sort((a, b) => (r.counts[b] ?? 0) - (r.counts[a] ?? 0))[0];
  const from = GATES[mainGate].outer;
  let tower = null;
  for (const p of state.entities) {
    if (p.type !== 'pedestal' || p.tower !== 'LIT') continue;
    if (!tower || Math.hypot(p.x - from.x, p.z - from.z) < Math.hypot(tower.x - from.x, tower.z - from.z)) tower = p;
  }
  if (tower) tower.tower = 'OFF'; // sương phủ lại khu; dân ở mỏ khu đó tự thôi việc (economy.js)
  for (const e of state.entities) {
    if (!e.raid || e.status !== 'ALIVE') continue;
    e.raidRetreat = true;
    e.targetId = null;
    e.tauntTimer = 0;
  }
  r.retreatTimer = RAID.retreatSeconds;
  return { lost, tower };
}

export function updateRaid(state, dt) {
  state.raid ??= createRaidState();
  state.challenge ??= createChallengeState();
  const r = state.raid;
  const altar = getAltar(state);
  // Đổi buổi (vào đêm / bình minh) → báo UI. state.time đã cộng dt ở đầu bước (main.js).
  // Trong Thách Thức Sương Đêm trời luôn là đêm (clockTime) → không báo đổi buổi.
  const dayEvent = inChallenge(state) ? null : dayNightEvent(state.time - dt, state.time);
  if (dayEvent) state.events.push(dayEvent);
  sweepRaidMonsters(state, dt);
  // MaxHP Hàng Rào theo cấp quái raid (đổi khi thắp / tắt trụ; trong raid không đổi vì không thắp được trụ)
  const fenceMax = fenceMaxHp(state);
  for (const f of state.entities) {
    if (f.type !== 'fence' || f.maxHp === fenceMax) continue;
    f.maxHp = fenceMax;
    f.hp = Math.min(f.hp, fenceMax);
  }
  if (r.phase !== 'RAID') {
    // Ngoài lúc raid: Đài và Hàng Rào tự hồi
    altar.hp = Math.min(maxHpOf(altar), altar.hp + maxHpOf(altar) * RAID.altarRegenPerSecond * dt);
    for (const f of state.entities) {
      if (f.type === 'fence') f.hp = Math.min(maxHpOf(f), f.hp + maxHpOf(f) * FENCE.regenPerSecond * dt);
    }
  }
  if (r.phase === 'CALM') {
    r.pressure = Math.min(1, r.pressure + pressureRate(state) * dt);
    if (r.pressure >= 1) startAlarm(state);
  } else if (r.phase === 'ALARM') {
    r.timer = Math.max(0, r.timer - dt);
    if (r.timer <= 0) startRaid(state);
  } else if (r.phase === 'RAID') {
    updateSpawns(state, dt);
    if (altar.hp <= 0) softFail(state);
    else if (raidMonstersLeft(state) === 0) win(state);
  }
}
