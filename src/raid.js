// Áp Lực Sương & Fog Raid: áp lực tăng theo số Trụ Ánh Sáng → báo động (Mũi Tên Đỏ ở cửa) → quái tràn vào qua cửa →
// thắng (Rương Sương Mù) hoặc Soft-Fail (Đài về 50%, mất 20% kho, tắt trụ gần cửa nhất).
// Không chạm DOM, không giữ mesh: chỉ cập nhật state và đẩy state.events. AI quái raid nằm ở combat.js.
import { RAID, RESOURCES, FENCE } from './config.js';
import { addEntity, removeEntity, newId, createRaidState, maxHpOf, raidLevel, fenceMaxHp } from './state.js';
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

function startAlarm(state) {
  const r = state.raid;
  r.phase = 'ALARM';
  r.timer = RAID.alarmSeconds;
  r.gates = shuffled(GATES.map((g) => g.index)).slice(0, RAID.gatesByWave(r.wave));
  state.events.push({ type: 'raidAlarm', wave: r.wave, gates: raidGateNames(state), seconds: RAID.alarmSeconds });
}

// Hàng chờ xuất quái: chia đều các cửa theo vòng (cửa đầu tiên nhận phần dư → đông quái nhất); Bọ Chúa ra sau cùng.
function startRaid(state) {
  const r = state.raid;
  r.phase = 'RAID';
  state.raidActive = true;
  r.queue = [];
  r.counts = {};
  const types = [];
  for (const [type, n] of Object.entries(RAID.waveMonsters(r.wave, raidLevel(state)))) for (let i = 0; i < n; i++) types.push(type);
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
  state.events.push({ type: 'raidStart', wave: r.wave, total: r.queue.length, gates: raidGateNames(state) });
}

function spawnMonster(state, type, gateIndex) {
  const p = gatePoint(GATES[gateIndex], RAID.spawnRadius, (Math.random() * 2 - 1) * RAID.spawnLateral);
  const e = addEntity(state, {
    id: newId(state, type), type, x: p.x, z: p.z, level: raidLevel(state), wander: 0, respawn: false,
  });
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

function win(state) {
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
  state.events.push({ type: 'raidLost', wave: r.wave, towerId: tower?.id ?? null, lost, x: altar.x, z: altar.z });
  endRaid(state);
}

export function updateRaid(state, dt) {
  state.raid ??= createRaidState();
  const r = state.raid;
  const altar = getAltar(state);
  // Đổi buổi (vào đêm / bình minh) → báo UI. state.time đã cộng dt ở đầu bước (main.js).
  const dayEvent = dayNightEvent(state.time - dt, state.time);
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
