// Kinh tế làng: khai thác điểm tài nguyên, kênh năng lượng (khai thác, thắp trụ, phá Lồng Giam, mở rương),
// xây công trình bám lưới, dân làng (nhàn rỗi, khuân vác, bỏ chạy khi bị đánh), Lò Rèn, Trại Huấn Luyện.
// Không chạm DOM — báo ra ngoài bằng state.events.
import {
  ENTITIES, NODES, TOWER, BUILD, VILLAGE, MAP, HAUL, CAGE, CHEST, LOOT, FORGE, ITEMS, WEAPON_CLASSES, WEAPON_TIERS,
  TRAINING, COMMANDER_CLOAK, FENCE, WATCHTOWER, RING, RELICS, CHIEF, RUINS, PACK_BEAST,
} from './config.js';
import {
  findEntity, campCleared, addEntity, removeEntity, sectorOf, isSectorLit, nodeMaxStock, nodeRegenSeconds,
  populationOf, capacityOf, isNodeWorkable, maxHpOf, newId, rollLoot, isSoldier, squadCap, squadCount, fillSquad, fenceMaxHp,
  moveTarget, undiscoveredAreaAt,
} from './state.js';
import { stepToward, isRingCellAt, GATES, gatePoint } from './terrain.js';
import { rectHitsStream } from './decor.js';
import { handleRaidCommand } from './raid.js';

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function hasResources(storage, cost) {
  return Object.entries(cost).every(([res, n]) => (storage[res] ?? 0) >= n);
}

// Chi phí có thể gồm cả tài nguyên (trừ từ kho) lẫn vật phẩm như Mảnh Bản Vẽ (trừ từ túi vật phẩm).
function costBag(state, key) {
  return key in ITEMS ? state.items : state.storage;
}

export function canAfford(state, cost) {
  return Object.entries(cost).every(([k, n]) => (costBag(state, k)[k] ?? 0) >= n);
}

function payCost(state, cost) {
  for (const [k, n] of Object.entries(cost)) costBag(state, k)[k] -= n;
}

export function towerCost(pedestal) {
  return pedestal.tower === 'OFF' ? TOWER.relightCost : TOWER.buildCost;
}

// Lý do không xây/thắp được trụ ở bệ này (null = được). UI dùng để hiện nút và chú thích.
export function towerBlockReason(state, pedestal) {
  if (pedestal.tower === 'LIT') return 'lit';
  if (state.raidActive) return 'raid'; // thắp/thắp lại chỉ sau khi Fog Raid kết thúc
  if (!campCleared(state, pedestal.campId)) return 'camp';
  if (!hasResources(state.storage, towerCost(pedestal))) return 'resources';
  if (state.chief.status !== 'ALIVE' || dist(state.chief, pedestal) > TOWER.interactRange) return 'far';
  return null;
}

// Lý do chưa phá được Lồng Giam (null = được).
export function cageBlockReason(state, cage) {
  if (!campCleared(state, cage.campId)) return 'camp';
  if (state.chief.status !== 'ALIVE' || dist(state.chief, cage) > CAGE.interactRange) return 'far';
  return null;
}

// Lý do chưa mở được Rương Chiến Lợi Phẩm (null = được).
// Rương Sương Mù (thắng Fog Raid) không gắn trại quái — mở ngay được.
function chestCampCleared(state, chest) {
  return ENTITIES[chest.type].noCamp || campCleared(state, chest.campId);
}

export function chestBlockReason(state, chest) {
  if (!chestCampCleared(state, chest)) return 'camp';
  if (state.chief.status !== 'ALIVE' || dist(state.chief, chest) > CHEST.interactRange) return 'far';
  return null;
}

// ---------- Kênh năng lượng (khai thác, thắp trụ, phá lồng, mở rương) ----------
// Bị ngắt (reset về 0) nếu Trưởng làng di chuyển, ngất, hoặc mất HP thật (khiên đỡ hết thì vẫn kênh tiếp).

function startChannel(state, kind, target, duration) {
  if (state.channel) return false;
  state.chiefMoveTarget = null; // đang đi bằng chuột thì dừng lại để kênh (đi tiếp sẽ ngắt kênh)
  state.channel = { kind, targetId: target.id, t: 0, duration, hp: state.chief.hp };
  state.events.push({ type: 'channelStart', kind, id: target.id });
  return true;
}

function cancelChannel(state, reason) {
  const ch = state.channel;
  state.channel = null;
  state.events.push({ type: 'channelCancelled', kind: ch.kind, id: ch.targetId, reason });
}

function finishChannel(state) {
  const ch = state.channel;
  state.channel = null;
  const target = findEntity(state, ch.targetId);
  if (!target) return;
  if (ch.kind === 'harvest') {
    const amount = Math.min(NODES.harvestAmount, target.stock);
    if (amount <= 0) return;
    target.stock -= amount;
    state.chief.carried[target.resource] += amount;
    state.events.push({ type: 'harvested', id: target.id, resource: target.resource, amount, x: target.x, z: target.z });
  } else if (ch.kind === 'tower') {
    // Trừ tài nguyên chỉ khi kênh hoàn tất 100% (docs/gameplay.md › Trụ Ánh Sáng, khai thác & hồi máu); kiểm tra lại phòng khi kho đã đổi
    const cost = towerCost(target);
    if (!campCleared(state, target.campId) || !hasResources(state.storage, cost) || state.raidActive) {
      state.events.push({ type: 'towerFailed', id: target.id, reason: 'resources' });
      return;
    }
    for (const [res, n] of Object.entries(cost)) state.storage[res] -= n;
    const relit = target.tower === 'OFF';
    target.tower = 'LIT';
    state.events.push({ type: 'towerLit', id: target.id, relit, x: target.x, z: target.z });
  } else if (ch.kind === 'cage') {
    if (!campCleared(state, target.campId)) return;
    rescueFromCage(state, target);
  } else if (ch.kind === 'chest') {
    if (!chestCampCleared(state, target)) return;
    openChest(state, target);
  }
}

// Rương mở: vật phẩm vào thẳng túi (không mất khi ngất), quặng vào đồ mang theo như đồ quái rơi. Rương biến mất.
function openChest(state, chest) {
  removeEntity(state, chest.id);
  const rows = chest.type === 'fogChest' ? LOOT.fogRaidChest : [...(LOOT.chestByZone[chest.zone] ?? []), ...LOOT.chestBonus];
  const { resources, items } = rollLoot(rows);
  for (const [res, n] of Object.entries(resources)) state.chief.carried[res] += n;
  for (const [item, n] of Object.entries(items)) state.items[item] += n;
  state.events.push({ type: 'chestOpened', id: chest.id, resources, items, x: chest.x, z: chest.z });
}

// Lồng vỡ: dân được cứu tự đi về Đài; dân số đầy thì đứng chờ ở Đài (WAITING) đến khi có thêm Nhà Gỗ.
function rescueFromCage(state, cage) {
  removeEntity(state, cage.id);
  let pop = populationOf(state);
  const cap = capacityOf(state);
  let waiting = 0;
  for (let i = 0; i < CAGE.villagers; i++) {
    const a = (i / CAGE.villagers) * Math.PI * 2;
    const job = pop < cap ? null : 'WAITING';
    if (job) waiting++;
    else pop++;
    addEntity(state, {
      id: newId(state, 'villager'), type: 'villager', job,
      x: cage.x + Math.cos(a) * CAGE.rescueSpread, z: cage.z + Math.sin(a) * CAGE.rescueSpread,
    });
  }
  state.events.push({ type: 'cageOpened', id: cage.id, rescued: CAGE.villagers, waiting, x: cage.x, z: cage.z });
}

function updateChannel(state, dt) {
  const ch = state.channel;
  if (!ch) return;
  const c = state.chief;
  if (c.status !== 'ALIVE') return cancelChannel(state, 'faint');
  if (c.moving) return cancelChannel(state, 'moved');
  if (c.hp < ch.hp) return cancelChannel(state, 'hurt');
  ch.hp = c.hp; // hồi máu trong lúc kênh không sao
  ch.t += dt;
  if (ch.t >= ch.duration) finishChannel(state);
}

// ---------- Xây dựng bám lưới ----------

// Nền móng (m). Hàng Rào (gate) nằm dọc cửa: cells khai báo theo cửa Bắc/Nam, cửa Đông/Tây xoay 90° — truyền (x, z).
export function footprintOf(type, x = 0, z = 0) {
  const b = BUILD.buildings[type];
  const [cw, ch] = b.gate && Math.abs(x) > Math.abs(z) ? [b.cells[1], b.cells[0]] : b.cells;
  return { w: cw * BUILD.gridSize, h: ch * BUILD.gridSize };
}

// Cửa có tâm gần (x, z) nhất trong FENCE.snapRadius (null nếu không có)
function gateNear(x, z) {
  let best = null;
  for (const g of GATES) {
    const d = Math.hypot(g.center.x - x, g.center.z - z);
    if (d <= FENCE.snapRadius && (!best || d < best.d)) best = { g, d };
  }
  return best?.g ?? null;
}

// Hàng Rào đang bịt cửa có chỉ số gateIndex
export function fenceAtGate(state, gateIndex) {
  return state.entities.find((e) => e.type === 'fence' && e.gate === gateIndex) ?? null;
}

// Tâm công trình bám lưới: số ô lẻ → tâm giữa ô; số ô chẵn → tâm ở giao điểm lưới.
// Hàng Rào bám vào tâm cửa gần con trỏ (không có cửa gần thì vẫn bám lưới để hiện bóng đỏ).
export function snapToGrid(type, x, z) {
  if (BUILD.buildings[type].gate) {
    const g = gateNear(x, z);
    if (g) return gatePoint(g, RING.radius);
  }
  const { w, h } = footprintOf(type, x, z);
  const g = BUILD.gridSize;
  const snap = (v, size) => ((size / g) % 2 === 1 ? (Math.floor(v / g) + 0.5) * g : Math.round(v / g) * g);
  return { x: snap(x, w), z: snap(z, h) };
}

export function buildingCount(state, type) {
  return state.entities.filter((e) => e.type === type).length;
}

function circleHitsRect(cx, cz, r, x0, x1, z0, z1) {
  const nx = Math.max(x0, Math.min(cx, x1));
  const nz = Math.max(z0, Math.min(cz, z1));
  return Math.hypot(cx - nx, cz - nz) < r;
}

// Hàng Rào: chỉ ở cửa ngõ, mỗi cửa 1 rào, không dựng trong lúc Fog Raid
function fenceBlockReason(state, x, z) {
  const b = BUILD.buildings.fence;
  if (state.raidActive) return 'raid';
  if (buildingCount(state, 'fence') >= b.max) return 'max';
  const g = gateNear(x, z);
  if (!g || Math.hypot(g.center.x - x, g.center.z - z) > 0.01) return 'gate';
  if (fenceAtGate(state, g.index)) return 'gateTaken';
  if (!hasResources(state.storage, b.cost)) return 'resources';
  return null;
}

// Lý do không đặt được công trình tại (x, z) đã bám lưới (null = được).
export function placementBlockReason(state, type, x, z) {
  const b = BUILD.buildings[type];
  if (b.gate) return fenceBlockReason(state, x, z);
  if (b.max !== undefined && buildingCount(state, type) >= b.max) return 'max';
  if (!hasResources(state.storage, b.cost)) return 'resources';
  const { w, h } = footprintOf(type, x, z);
  const x0 = x - w / 2;
  const x1 = x + w / 2;
  const z0 = z - h / 2;
  const z1 = z + h / 2;
  const limit = MAP.halfSize - MAP.walkMargin;
  if (x0 < -limit || x1 > limit || z0 < -limit || z1 > limit) return 'bounds';
  // Chỉ xây trên đất đã quang sương: Vùng 0 hoặc khu đã thắp trụ (xét 4 góc + tâm)
  for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [x, z]]) {
    const s = sectorOf(px, pz);
    if (s && !isSectorLit(state, s.id)) return 'fog';
  }
  // Không xây lên vành đá hay chặn cửa ngõ (xét tâm từng ô của nền móng)
  for (let cx = x0 + BUILD.gridSize / 2; cx < x1; cx += BUILD.gridSize) {
    for (let cz = z0 + BUILD.gridSize / 2; cz < z1; cz += BUILD.gridSize) if (isRingCellAt(cx, cz)) return 'ring';
  }
  if (rectHitsStream(x0, x1, z0, z1)) return 'stream'; // suối & bờ suối (sau 1.3)
  for (const e of state.entities) {
    const kind = ENTITIES[e.type].kind;
    // Phế tích chiếm đúng nền móng của công trình sẽ dựng lại
    const fp = kind === 'building' ? e.type : kind === 'ruin' ? ENTITIES[e.type].restores : null;
    if (fp) {
      const o = footprintOf(fp, e.x, e.z);
      if (x0 < e.x + o.w / 2 && x1 > e.x - o.w / 2 && z0 < e.z + o.h / 2 && z1 > e.z - o.h / 2) return 'blocked';
    } else {
      const r = e.type === 'altar' ? BUILD.blockRadius.altar : BUILD.blockRadius[kind];
      if (r && circleHitsRect(e.x, e.z, r, x0, x1, z0, z1)) return 'blocked';
    }
  }
  return null;
}

// main.js gọi mỗi frame khi đang đặt công trình, với điểm mặt đất dưới con trỏ chuột.
export function updateBuildPreview(state, groundX, groundZ) {
  const bm = state.buildMode;
  if (!bm) return;
  if (groundX === null) {
    bm.x = null;
    bm.z = null;
    bm.reason = 'bounds';
    return;
  }
  const p = snapToGrid(bm.type, groundX, groundZ);
  bm.x = p.x;
  bm.z = p.z;
  bm.reason = placementBlockReason(state, bm.type, p.x, p.z);
}

// Dựng công trình mới (xây mới hoặc tái thiết phế tích) — không kiểm tra, không trừ kho
function createBuilding(state, type, x, z) {
  const e = addEntity(state, { id: newId(state, type), type, x, z });
  if (ENTITIES[type].kind === 'node') e.stock = 0; // Vườn Nấm mới xây: nấm mọc dần
  if (type === 'fence') Object.assign(e, { gate: gateNear(x, z).index, maxHp: fenceMaxHp(state), hp: fenceMaxHp(state) });
  if (type === 'watchtower') Object.assign(e, { coreTier: 1, cooldown: 0 });
  return e;
}

function placeBuilding(state, type, x, z) {
  const reason = placementBlockReason(state, type, x, z);
  if (reason) {
    state.events.push({ type: 'buildFailed', building: type, reason });
    return;
  }
  for (const [res, n] of Object.entries(BUILD.buildings[type].cost)) state.storage[res] -= n;
  const e = createBuilding(state, type, x, z);
  state.buildMode = null;
  state.events.push({ type: 'built', id: e.id, building: type, x, z });
}

// ---------- Phế tích tái thiết (sau 1.3) ----------

// Chi phí tái thiết: RUINS.costMul × giá xây mới của công trình sẽ dựng, làm tròn từng loại
export function ruinCost(ruin) {
  const def = ENTITIES[ruin.type];
  if (def.restoreCost) return { ...def.restoreCost }; // Đền: giá cố định
  const cost = BUILD.buildings[def.restores].cost;
  return Object.fromEntries(Object.entries(cost).map(([k, n]) => [k, Math.round(n * RUINS.costMul)]));
}

// Lý do chưa tái thiết được (null = được): khu chưa thắp trụ / đã đủ số công trình loại này / thiếu kho / ở xa
export function ruinBlockReason(state, ruin) {
  const type = ENTITIES[ruin.type].restores;
  const b = BUILD.buildings[type];
  if (!isSectorLit(state, ruin.sectorId)) return 'fog';
  if (b.max !== undefined && buildingCount(state, type) >= b.max) return 'max';
  if (!hasResources(state.storage, ruinCost(ruin))) return 'resources';
  if (state.chief.status !== 'ALIVE' || dist(state.chief, ruin) > RUINS.interactRange) return 'far';
  return null;
}

function restoreRuin(state, ruin) {
  const type = ENTITIES[ruin.type].restores;
  payCost(state, ruinCost(ruin));
  const selected = state.selectedEntityId === ruin.id;
  removeEntity(state, ruin.id);
  const e = createBuilding(state, type, ruin.x, ruin.z);
  if (selected) state.selectedEntityId = e.id; // thẻ thông tin chuyển sang công trình vừa dựng
  state.events.push({ type: 'built', id: e.id, building: type, x: e.x, z: e.z, restored: true, ruin: ruin.type });
}

// ---------- Công trình tự sinh vật phẩm (trường produces, vd. Đền Tinh Thạch) ----------

function updateProducers(state, dt) {
  for (const e of state.entities) {
    const p = ENTITIES[e.type].produces;
    if (!p || e.stored >= p.cap) continue;
    e.produceTimer += dt;
    if (e.produceTimer < p.seconds) continue;
    e.produceTimer -= p.seconds;
    e.stored += 1;
    if (e.stored >= p.cap) e.produceTimer = 0; // đầy thì ngừng tích
    state.events.push({ type: 'produced', id: e.id, item: p.item, stored: e.stored, cap: p.cap });
  }
}

function collectProduce(state, e) {
  const p = ENTITIES[e.type].produces;
  if (!p || e.stored <= 0) return;
  const n = e.stored;
  state.items[p.item] = (state.items[p.item] ?? 0) + n;
  e.stored = 0;
  state.events.push({ type: 'produceCollected', id: e.id, items: { [p.item]: n }, x: e.x, z: e.z });
}

// ---------- Dân làng: nhàn rỗi, khuân vác, bỏ chạy ----------

// Dân làng và thú thồ (cùng kind 'villager', chung luồng khuân vác / bỏ chạy / trú ẩn)
function isVillager(e) {
  return ENTITIES[e.type].kind === 'villager';
}

// Thú thồ (ENTITIES.packBeast): tự chọn tuyến, không giao bằng nút +/−, không chiêu mộ thành lính
export function isPackBeast(e) {
  return !!ENTITIES[e.type].packBeast;
}

const speedOf = (v) => ENTITIES[v.type].moveSpeed;

function getAltar(state) {
  return state.entities.find((e) => e.type === 'altar');
}

// facing theo màn hình (giống combat.js): dấu của hướng đi chiếu lên trục phải của camera.
function face(state, v, dx, dz) {
  const yaw = state.camera.yaw;
  const dot = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  if (Math.abs(dot) > 1e-4) v.facing = Math.sign(dot);
}

// Đi về (tx, tz), tránh vành đá (đi vòng qua cửa); tới trong bán kính reach thì dừng và trả về true.
// Dùng bán kính chứ không đòi đúng điểm, vì lực tách đơn vị (separate) luôn đẩy dân khỏi chỗ đông.
function walkTo(state, v, tx, tz, speed, dt, reach) {
  const step = stepToward(v, tx, tz, speed * dt, reach);
  if (!step) {
    v.moving = false;
    return true;
  }
  v.moving = step.moved;
  face(state, v, step.dx, step.dz);
  return false;
}

export function workersAt(state, nodeId) {
  return state.entities.filter((e) => isVillager(e) && !isPackBeast(e) && e.job === 'HAUL' && e.nodeId === nodeId);
}

function idleVillagers(state) {
  return state.entities.filter((e) => isVillager(e) && !isPackBeast(e) && e.job === null && !e.fleeing);
}

// Lý do không giao thêm dân cho điểm này (null = được). UI dùng để bật/tắt nút "+".
export function assignBlockReason(state, node) {
  if (!isNodeWorkable(state, node)) return 'locked';
  if (workersAt(state, node.id).length >= HAUL.maxWorkersPerNode) return 'full';
  if (idleVillagers(state).length === 0) return 'noIdle';
  return null;
}

function assignWorker(state, node) {
  const reason = assignBlockReason(state, node);
  if (reason) {
    state.events.push({ type: 'assignFailed', id: node.id, reason });
    return;
  }
  let best = null;
  for (const v of idleVillagers(state)) if (!best || dist(v, node) < dist(best, node)) best = v;
  Object.assign(best, { job: 'HAUL', nodeId: node.id, phase: 'TO_NODE', timer: 0, targetX: null, targetZ: null, wanderWait: 0 });
  state.events.push({ type: 'workerAssigned', id: best.id, nodeId: node.id });
}

// Thôi việc: về nhàn rỗi, bỏ mẻ đang mang dở (nếu có — vd. điểm khai thác bị sương phủ lại).
function stopWork(v) {
  Object.assign(v, { job: null, nodeId: null, phase: null, timer: 0, dropId: null, carryRes: null, carryAmount: 0 });
}

function unassignWorker(state, node) {
  const workers = workersAt(state, node.id);
  if (workers.length === 0) return;
  // Ưu tiên rút người chưa mang hàng; người đang mang hàng thì nộp nốt chuyến đó rồi mới nghỉ (không mất mẻ)
  const v = workers.find((w) => w.carryAmount === 0) ?? workers[workers.length - 1];
  if (v.carryAmount > 0) Object.assign(v, { job: 'DELIVER', nodeId: null, phase: 'TO_DROP', timer: 0 });
  else stopWork(v);
  state.events.push({ type: 'workerUnassigned', id: v.id, nodeId: node.id });
}

function nearestDropOff(state, from) {
  let best = null;
  for (const e of state.entities) {
    if (!HAUL.dropOffTypes.includes(e.type)) continue;
    if (!best || dist(e, from) < dist(best, from)) best = e;
  }
  return best;
}

function updateHaul(state, v, node, dt) {
  const speed = speedOf(v);
  if (v.phase === 'TO_NODE') {
    if (walkTo(state, v, node.x, node.z, speed, dt, HAUL.nodeReach)) {
      v.phase = 'GATHER';
      v.timer = HAUL.gatherSeconds;
    }
    return;
  }
  if (v.phase === 'GATHER') {
    v.moving = false;
    v.timer -= dt;
    if (v.timer > 0) return;
    const amount = Math.min(HAUL.batchSize * (ENTITIES[v.type].packBeast?.carryMul ?? 1), node.stock);
    if (amount <= 0) {
      v.timer = HAUL.emptyRetrySeconds; // điểm cạn: đứng chờ tái sinh
      return;
    }
    node.stock -= amount;
    v.carryRes = node.resource;
    v.carryAmount = amount;
    v.phase = 'TO_DROP';
    v.dropId = nearestDropOff(state, v)?.id ?? null;
    return;
  }
  if (!deliverCarried(state, v, dt)) return;
  v.phase = 'TO_NODE';
  if (isPackBeast(v)) {
    // Thú thồ xét lại tuyến sau mỗi chuyến: hết tuyến thì thôi việc (về loanh quanh Kho)
    const next = pickBeastRoute(state, v);
    if (next) v.nodeId = next.id;
    else stopWork(v);
  }
}

// Mang mẻ hàng về điểm tập kết gần nhất; true khi đã nộp xong.
// Điểm tập kết bị mất (sau này phá công trình) thì tìm cái gần nhất khác.
function deliverCarried(state, v, dt) {
  let drop = findEntity(state, v.dropId);
  if (!drop) {
    drop = nearestDropOff(state, v);
    v.dropId = drop?.id ?? null;
    if (!drop) return false;
  }
  if (!walkTo(state, v, drop.x, drop.z, speedOf(v), dt, HAUL.dropReach[drop.type])) return false;
  state.storage[v.carryRes] += v.carryAmount;
  state.events.push({ type: 'villagerDeposit', id: v.id, resource: v.carryRes, amount: v.carryAmount, x: v.x, z: v.z });
  v.carryRes = null;
  v.carryAmount = 0;
  v.dropId = null;
  return true;
}

// Bị quái đánh (combat.js bật fleeing): chạy về Đài, nghỉ hồi đầy máu rồi quay lại việc cũ.
function updateFlee(state, v, dt) {
  const altar = getAltar(state);
  const speed = speedOf(v) * VILLAGE.fleeSpeedRatio;
  if (!walkTo(state, v, altar.x, altar.z, speed, dt, VILLAGE.restRadius)) return;
  const maxHp = maxHpOf(v);
  v.hp = Math.min(maxHp, v.hp + maxHp * VILLAGE.restHealPerSecond * dt);
  if (v.hp < maxHp) return;
  v.fleeing = false;
  v.targetX = null;
  v.targetZ = null;
  if (v.job === 'HAUL' && v.phase === 'GATHER') v.phase = 'TO_NODE'; // đang làm dở thì đi lại từ đầu
  state.events.push({ type: 'villagerRecovered', id: v.id });
}

// Nhàn rỗi / chờ chỗ ở: đi loanh quanh gần Đài. Ở xa (vừa được cứu) thì đi nhanh về.
function updateIdle(state, v, dt) {
  if (v.wanderWait > 0) {
    v.wanderWait -= dt;
    v.moving = false;
    return;
  }
  // Thú thồ rảnh thì loanh quanh Kho gần nhất (không còn Kho thì quanh Đài như dân)
  const beast = isPackBeast(v);
  const altar = (beast && nearestOfType(state, v, raiserTypes())) || getAltar(state);
  if (v.targetX === null) {
    const a = Math.random() * Math.PI * 2;
    const r = beast
      ? PACK_BEAST.idleRadius * (0.6 + Math.random() * 0.4)
      : VILLAGE.idleMinRadius + Math.random() * (VILLAGE.idleMaxRadius - VILLAGE.idleMinRadius);
    v.targetX = altar.x + Math.cos(a) * r;
    v.targetZ = altar.z + Math.sin(a) * r;
  }
  const far = dist(v, altar) > VILLAGE.farFromAltar;
  const speed = speedOf(v) * (far ? 1 : VILLAGE.idleWalkRatio);
  if (!walkTo(state, v, v.targetX, v.targetZ, speed, dt, VILLAGE.idleArriveRadius)) return;
  v.targetX = null;
  v.targetZ = null;
  v.wanderWait = VILLAGE.idlePauseMin + Math.random() * (VILLAGE.idlePauseMax - VILLAGE.idlePauseMin);
}

// Fog Raid: mọi dân bỏ việc dở, trú quanh Đài (giữ nguyên việc được giao để làm tiếp khi raid kết thúc).
function updateShelter(state, v, dt) {
  const altar = getAltar(state);
  if (!v.sheltering) {
    v.sheltering = true;
    v.targetX = null;
    v.targetZ = null;
    v.wanderWait = 0;
    if (v.job === 'HAUL' && v.phase === 'GATHER') v.phase = 'TO_NODE'; // đang khai thác dở thì làm lại từ đầu
  }
  if (dist(v, altar) > VILLAGE.restRadius) {
    walkTo(state, v, altar.x, altar.z, speedOf(v) * VILLAGE.fleeSpeedRatio, dt, VILLAGE.restRadius);
    return;
  }
  const maxHp = maxHpOf(v);
  v.hp = Math.min(maxHp, v.hp + maxHp * VILLAGE.restHealPerSecond * dt);
  v.fleeing = false;
  v.moving = false;
}

function updateVillagers(state, dt) {
  const capacity = capacityOf(state);
  let pop = populationOf(state);
  for (const v of state.entities) {
    if (!isVillager(v)) continue;
    if (state.raidActive) {
      updateShelter(state, v, dt);
      continue;
    }
    v.sheltering = false;
    // Dân đang chờ chỗ ở: có chỗ trống thì nhập làng
    if (v.job === 'WAITING' && pop < capacity) {
      v.job = null;
      pop++;
      state.events.push({ type: 'villagerSettled', id: v.id });
    }
    if (v.fleeing) {
      updateFlee(state, v, dt);
      continue;
    }
    if (v.job === 'DELIVER') {
      // Bị rút khỏi điểm khai thác khi đang mang hàng: nộp nốt rồi nhàn rỗi
      if (deliverCarried(state, v, dt)) stopWork(v);
      continue;
    }
    if (v.job === 'HAUL') {
      const node = findEntity(state, v.nodeId);
      if (!node || !isNodeWorkable(state, node)) {
        // Điểm mất hoặc khu bị sương phủ lại (Soft-Fail, M4) → thôi việc
        stopWork(v);
        state.events.push({ type: 'workerStopped', id: v.id });
      } else {
        updateHaul(state, v, node, dt);
        continue;
      }
    }
    if (isPackBeast(v) && v.job === null) {
      const route = pickBeastRoute(state, v);
      if (route) {
        Object.assign(v, { job: 'HAUL', nodeId: route.id, phase: 'TO_NODE', timer: 0, targetX: null, targetZ: null, wanderWait: 0 });
        continue;
      }
    }
    updateIdle(state, v, dt);
  }
}

// ---------- Thú thồ (PACK_BEAST) ----------

// Loại công trình nuôi được thú thồ (trường raises trong ENTITIES)
function raiserTypes() {
  return Object.keys(ENTITIES).filter((t) => ENTITIES[t].raises);
}

function nearestOfType(state, from, types) {
  let best = null;
  for (const e of state.entities) if (types.includes(e.type) && (!best || dist(e, from) < dist(best, from))) best = e;
  return best;
}

// Tuyến cho thú thồ: điểm khai thác còn làm được, đang có dân khuân vác, xa điểm tập kết nhất. Ưu tiên tuyến chưa có
// thú thồ khác (2 con chia 2 tuyến); tuyến đang đi của chính nó không tính là "đã có".
export function pickBeastRoute(state, beast) {
  let best = null;
  let bestScore = -Infinity;
  for (const node of state.entities) {
    if (ENTITIES[node.type].kind !== 'node' || !isNodeWorkable(state, node)) continue;
    if (workersAt(state, node.id).length === 0) continue;
    const drop = nearestDropOff(state, node);
    if (!drop) continue;
    const taken = state.entities.some((o) => o !== beast && isPackBeast(o) && o.job === 'HAUL' && o.nodeId === node.id);
    const score = dist(node, drop) - (taken ? 1000 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = node;
    }
  }
  return best;
}

export function packBeastCount(state) {
  return state.entities.filter(isPackBeast).length;
}

// Lý do chưa nuôi được (null = được): 'max' | 'resources'
export function packBeastBlockReason(state) {
  if (packBeastCount(state) >= PACK_BEAST.max) return 'max';
  if (!canAfford(state, PACK_BEAST.cost)) return 'resources';
  return null;
}

function raisePackBeast(state, home) {
  const type = ENTITIES[home.type].raises;
  if (!type) return;
  const reason = packBeastBlockReason(state);
  if (reason) {
    state.events.push({ type: 'packBeastFailed', reason });
    return;
  }
  payCost(state, PACK_BEAST.cost);
  const e = addEntity(state, { id: newId(state, type), type, x: home.x, z: home.z + PACK_BEAST.spawnOffset });
  state.events.push({ type: 'packBeastRaised', id: e.id, x: e.x, z: e.z });
}

// ---------- Lò Rèn ----------
// Rèn từ xa được (không cần đứng gần), nhưng làng phải có Lò Rèn.

function hasForge(state) {
  return buildingCount(state, 'forge') > 0;
}

// Chi phí rèn vũ khí của binh chủng lên bậc kế tiếp (null nếu đã tối đa).
export function nextWeaponCost(state, weaponClass) {
  return FORGE.weaponCost[state.classWeaponTier[weaponClass] + 1] ?? null;
}

// Lý do chưa rèn được (null = được): 'noForge' | 'max' | 'blueprint' (thiếu Mảnh Bản Vẽ) | 'resources'
function costBlockReason(state, cost) {
  if (!canAfford(state, cost)) {
    const missingBlueprint = (cost.blueprint ?? 0) > (state.items.blueprint ?? 0);
    return missingBlueprint ? 'blueprint' : 'resources';
  }
  return null;
}

export function forgeWeaponBlockReason(state, weaponClass) {
  if (!hasForge(state)) return 'noForge';
  const cost = nextWeaponCost(state, weaponClass);
  if (!cost) return 'max';
  return costBlockReason(state, cost);
}

export function craftBlockReason(state, recipe) {
  if (!hasForge(state)) return 'noForge';
  return costBlockReason(state, recipe.cost);
}

function forgeWeapon(state, weaponClass) {
  if (!WEAPON_CLASSES.includes(weaponClass)) return;
  const reason = forgeWeaponBlockReason(state, weaponClass);
  if (reason) {
    state.events.push({ type: 'forgeFailed', weaponClass, reason });
    return;
  }
  payCost(state, nextWeaponCost(state, weaponClass));
  const tier = ++state.classWeaponTier[weaponClass];
  state.events.push({ type: 'forged', weaponClass, tier, name: WEAPON_TIERS[tier - 1].name });
}

// ---------- Chòi Canh: nâng lõi riêng từng chòi (bấm từ xa được, không cần Lò Rèn) ----------

export function coreTierOf(tower) {
  return tower.coreTier ?? 1;
}

// Chi phí nâng lõi chòi lên bậc kế tiếp (null nếu đã tối đa).
export function nextCoreCost(tower) {
  return WATCHTOWER.coreCost[coreTierOf(tower) + 1] ?? null;
}

export function coreUpgradeBlockReason(state, tower) {
  const cost = nextCoreCost(tower);
  if (!cost) return 'max';
  return costBlockReason(state, cost);
}

function upgradeCore(state, tower) {
  const reason = coreUpgradeBlockReason(state, tower);
  if (reason) {
    state.events.push({ type: 'coreFailed', id: tower.id, reason });
    return;
  }
  payCost(state, nextCoreCost(tower));
  tower.coreTier = coreTierOf(tower) + 1;
  state.events.push({ type: 'coreUpgraded', id: tower.id, tier: tower.coreTier, name: WEAPON_TIERS[tower.coreTier - 1].name, x: tower.x, z: tower.z });
}

// Chi phí nâng Áo Choàng lên bậc kế tiếp (null nếu đã tối đa).
export function nextCloakCost(state) {
  return FORGE.cloakCost[state.cloakTier + 1] ?? null;
}

export function forgeCloakBlockReason(state) {
  if (!hasForge(state)) return 'noForge';
  const cost = nextCloakCost(state);
  if (!cost) return 'max';
  return costBlockReason(state, cost);
}

function forgeCloak(state) {
  const reason = forgeCloakBlockReason(state);
  if (reason) {
    state.events.push({ type: 'forgeFailed', reason });
    return;
  }
  payCost(state, nextCloakCost(state));
  state.cloakTier = Math.min(COMMANDER_CLOAK.maxTier, state.cloakTier + 1);
  fillSquad(state); // lính tuần tra tuyển sớm nhất tự vào chỗ mới
  state.events.push({ type: 'cloakForged', tier: state.cloakTier, cap: squadCap(state) });
}

// Khảm Lõi Cổ Thụ vào Áo Choàng: cần Lò Rèn + Áo Choàng bậc 4 + 1 Lõi Cổ Thụ → đội hình tối đa 10 lính
export function socketCoreBlockReason(state) {
  if (state.cloakCore) return 'socketed';
  if (!hasForge(state)) return 'noForge';
  if (state.cloakTier < COMMANDER_CLOAK.maxTier) return 'cloakTier';
  if ((state.items.ancientCore ?? 0) < 1) return 'noCore';
  return null;
}

function socketCore(state) {
  const reason = socketCoreBlockReason(state);
  if (reason) {
    state.events.push({ type: 'forgeFailed', reason });
    return;
  }
  state.items.ancientCore -= 1;
  state.cloakCore = true;
  fillSquad(state); // lính tuần tra tuyển sớm nhất tự vào chỗ mới
  state.events.push({ type: 'coreSocketed', cap: squadCap(state) });
}

// Cổ Vật Tinh Thạch: rèn 1 lần là vĩnh viễn (state.relics) → mở kỹ năng Q / E của Trưởng làng
export function forgeRelicBlockReason(state, relic) {
  if (state.relics[relic]) return 'relicOwned';
  if (!hasForge(state)) return 'noForge';
  return costBlockReason(state, RELICS[relic].cost);
}

function forgeRelic(state, relic) {
  if (!RELICS.order.includes(relic)) return;
  const reason = forgeRelicBlockReason(state, relic);
  if (reason) {
    state.events.push({ type: 'forgeFailed', reason });
    return;
  }
  payCost(state, RELICS[relic].cost);
  state.relics[relic] = true;
  state.events.push({ type: 'relicForged', relic, name: RELICS[relic].name, key: RELICS[relic].key });
}

function craft(state, recipeId) {
  const recipe = FORGE.recipes.find((r) => r.id === recipeId);
  if (!recipe) return;
  const reason = craftBlockReason(state, recipe);
  if (reason) {
    state.events.push({ type: 'forgeFailed', recipe: recipe.id, reason });
    return;
  }
  payCost(state, recipe.cost);
  state.items[recipe.item] += recipe.amount;
  state.events.push({ type: 'crafted', recipe: recipe.id, item: recipe.item, amount: recipe.amount });
}

// ---------- Trại Huấn Luyện ----------
// Bấm từ xa được, nhưng làng phải có Trại Huấn Luyện.

function hasTrainingCamp(state) {
  return buildingCount(state, 'trainingCamp') > 0;
}

// Lý do chưa biên chế được (null = được): 'noCamp' | 'resources' | 'noIdle'
export function recruitBlockReason(state) {
  if (!hasTrainingCamp(state)) return 'noCamp';
  if (!canAfford(state, TRAINING.recruitCost)) return 'resources';
  if (idleVillagers(state).length === 0) return 'noIdle';
  return null;
}

// Dân nhàn rỗi gần Trại nhất thành lính tại chỗ (dân số không đổi). Còn chỗ trong đội thì vào đội, không thì tuần tra.
function recruit(state, soldierType) {
  if (!TRAINING.recruitClasses.includes(soldierType)) return;
  const reason = recruitBlockReason(state);
  if (reason) {
    state.events.push({ type: 'recruitFailed', reason });
    return;
  }
  const camp = state.entities.find((e) => e.type === 'trainingCamp');
  let v = null;
  for (const c of idleVillagers(state)) if (!v || dist(c, camp) < dist(v, camp)) v = c;
  payCost(state, TRAINING.recruitCost);
  removeEntity(state, v.id);
  const squad = squadCount(state) < squadCap(state);
  const s = addEntity(state, { id: newId(state, soldierType), type: soldierType, x: v.x, z: v.z, squad, name: v.name }); // giữ tên dân
  state.events.push({ type: 'recruited', id: s.id, soldierType, squad, x: s.x, z: s.z });
}

// Chi phí nâng lính lên Sao kế tiếp (null nếu đã tối đa).
export function nextStarCost(unit) {
  return TRAINING.starCost[unit.stars + 1] ?? null;
}

// 'noCamp' | 'max' | 'dead' | 'blueprint' | 'resources' | null
export function starBlockReason(state, unit) {
  if (!hasTrainingCamp(state)) return 'noCamp';
  const cost = nextStarCost(unit);
  if (!cost) return 'max';
  if (unit.status !== 'ALIVE') return 'dead';
  return costBlockReason(state, cost);
}

function upgradeStar(state, unit) {
  const reason = starBlockReason(state, unit);
  if (reason) {
    state.events.push({ type: 'starFailed', id: unit.id, reason });
    return;
  }
  payCost(state, nextStarCost(unit));
  const before = maxHpOf(unit);
  unit.stars += 1;
  unit.hp += maxHpOf(unit) - before; // phần HP tăng thêm được cộng ngay
  state.events.push({ type: 'starUp', id: unit.id, stars: unit.stars, x: unit.x, z: unit.z });
}

// Đổi lính giữa đội hình và tuần tra
function setSquad(state, unit, inSquad) {
  if (unit.squad === inSquad) return;
  if (inSquad && squadCount(state) >= squadCap(state)) {
    state.events.push({ type: 'squadFull', cap: squadCap(state) });
    return;
  }
  unit.squad = inSquad;
  unit.targetId = null;
  unit.patrolX = null;
  unit.patrolZ = null;
  state.events.push({ type: 'squadChanged', id: unit.id, squad: inSquad });
}

// ---------- Lệnh ----------

// Bấm mỏ / nút bệ, lồng, rương, phế tích khi Trưởng làng ở ngoài tầm: tự đi tới (chuột) rồi đẩy lại lệnh khi tới nơi.
// Lệnh đẩy lại mang approached → nếu vẫn xa (kẹt) thì báo lỗi như cũ, không đi vòng mãi. Trả true nếu đã cho đi.
function approachInstead(state, cmd, target, range) {
  if (cmd.approached || state.chief.status !== 'ALIVE') return false;
  const stopAt = Math.max(CHIEF.clickMove.arriveRadius, range - CHIEF.clickMove.reachMargin);
  state.chiefMoveTarget = moveTarget(target.x, target.z, { stopAt, act: { type: cmd.type, id: target.id } });
  return true;
}

export function handleEconomyCommand(state, cmd) {
  if (cmd.type === 'START_CHALLENGE' || cmd.type === 'QUIT_CHALLENGE') {
    handleRaidCommand(state, cmd); // Thách Thức Sương Đêm: logic ở raid.js
    return;
  }
  if (cmd.type === 'BUILD_MODE') {
    if (!BUILD.buildings[cmd.building]?.inMenu) return;
    state.buildMode = { type: cmd.building, x: null, z: null, reason: null };
    state.events.push({ type: 'buildModeStart', building: cmd.building });
    return;
  }
  if (cmd.type === 'BUILD_CANCEL') {
    state.buildMode = null;
    return;
  }
  if (cmd.type === 'BUILD') {
    const p = snapToGrid(cmd.building, cmd.x, cmd.z);
    placeBuilding(state, cmd.building, p.x, p.z);
    return;
  }
  if (cmd.type === 'HARVEST') {
    const node = findEntity(state, cmd.id);
    if (!node || ENTITIES[node.type].kind !== 'node') return;
    if (state.chief.status !== 'ALIVE') return;
    if (!isNodeWorkable(state, node)) {
      state.events.push({ type: 'nodeLocked', id: node.id });
      return;
    }
    if (node.stock <= 0) {
      state.events.push({ type: 'nodeEmpty', id: node.id });
      return;
    }
    if (dist(state.chief, node) > NODES.harvestRange) {
      if (!approachInstead(state, cmd, node, NODES.harvestRange)) state.events.push({ type: 'harvestTooFar', id: node.id });
      return;
    }
    startChannel(state, 'harvest', node, NODES.harvestSeconds);
  } else if (cmd.type === 'BUILD_TOWER') {
    const pedestal = findEntity(state, cmd.id);
    if (!pedestal || ENTITIES[pedestal.type].kind !== 'pedestal') return;
    const reason = towerBlockReason(state, pedestal);
    if (reason === 'far' && approachInstead(state, cmd, pedestal, TOWER.interactRange)) return;
    if (reason) {
      state.events.push({ type: 'towerFailed', id: pedestal.id, reason });
      return;
    }
    startChannel(state, 'tower', pedestal, TOWER.channelSeconds);
  } else if (cmd.type === 'OPEN_CAGE') {
    const cage = findEntity(state, cmd.id);
    if (!cage || ENTITIES[cage.type].kind !== 'cage') return;
    const reason = cageBlockReason(state, cage);
    if (reason === 'far' && approachInstead(state, cmd, cage, CAGE.interactRange)) return;
    if (reason) {
      state.events.push({ type: 'cageFailed', id: cage.id, reason });
      return;
    }
    startChannel(state, 'cage', cage, CAGE.channelSeconds);
  } else if (cmd.type === 'OPEN_CHEST') {
    const chest = findEntity(state, cmd.id);
    if (!chest || ENTITIES[chest.type].kind !== 'chest') return;
    const reason = chestBlockReason(state, chest);
    if (reason === 'far' && approachInstead(state, cmd, chest, CHEST.interactRange)) return;
    if (reason) {
      state.events.push({ type: 'chestFailed', id: chest.id, reason });
      return;
    }
    startChannel(state, 'chest', chest, CHEST.channelSeconds);
  } else if (cmd.type === 'RESTORE_RUIN') {
    const ruin = findEntity(state, cmd.id);
    if (!ruin || ENTITIES[ruin.type].kind !== 'ruin') return;
    const reason = ruinBlockReason(state, ruin);
    if (reason === 'far' && approachInstead(state, cmd, ruin, RUINS.interactRange)) return;
    if (reason) {
      state.events.push({ type: 'ruinFailed', id: ruin.id, reason });
      return;
    }
    restoreRuin(state, ruin);
  } else if (cmd.type === 'RAISE_PACK_BEAST') {
    const home = findEntity(state, cmd.id);
    if (home && ENTITIES[home.type].raises) raisePackBeast(state, home);
  } else if (cmd.type === 'COLLECT_PRODUCE') {
    const e = findEntity(state, cmd.id);
    if (e) collectProduce(state, e);
  } else if (cmd.type === 'UPGRADE_CORE') {
    const tower = findEntity(state, cmd.id);
    if (tower?.type === 'watchtower') upgradeCore(state, tower);
  } else if (cmd.type === 'FORGE_WEAPON') {
    forgeWeapon(state, cmd.weaponClass);
  } else if (cmd.type === 'CRAFT') {
    craft(state, cmd.recipe);
  } else if (cmd.type === 'FORGE_CLOAK') {
    forgeCloak(state);
  } else if (cmd.type === 'SOCKET_CORE') {
    socketCore(state);
  } else if (cmd.type === 'FORGE_RELIC') {
    forgeRelic(state, cmd.relic);
  } else if (cmd.type === 'RECRUIT') {
    recruit(state, cmd.soldierType);
  } else if (cmd.type === 'UPGRADE_STAR' || cmd.type === 'SET_SQUAD') {
    const unit = findEntity(state, cmd.id);
    if (!unit || !isSoldier(unit)) return;
    if (cmd.type === 'UPGRADE_STAR') upgradeStar(state, unit);
    else setSquad(state, unit, cmd.squad);
  } else if (cmd.type === 'ASSIGN_WORKER' || cmd.type === 'UNASSIGN_WORKER') {
    const node = findEntity(state, cmd.id);
    if (!node || ENTITIES[node.type].kind !== 'node') return;
    if (cmd.type === 'ASSIGN_WORKER') assignWorker(state, node);
    else unassignWorker(state, node);
  }
}

// ---------- Vòng cập nhật ----------

export function updateEconomy(state, dt) {
  // Điểm khai thác tái sinh dần
  for (const e of state.entities) {
    if (ENTITIES[e.type].kind !== 'node') continue;
    const max = nodeMaxStock(e);
    const every = nodeRegenSeconds(e);
    if (e.stock >= max) continue;
    e.regenTimer += dt;
    while (e.regenTimer >= every && e.stock < max) {
      e.regenTimer -= every;
      e.stock += 1;
    }
    if (e.stock >= max) e.regenTimer = 0;
  }
  updateProducers(state, dt);
  updateVillagers(state, dt);
  updateChannel(state, dt);
  updateDiscovery(state);
}

// Trưởng Làng lần đầu bước vào một vùng / tới gần hang Boss → ghi nhớ + sự kiện cho ui.js (dải chữ dẫn chuyện).
// Mỗi frame tối đa 1 khu; vào thẳng vùng sâu thì các vùng bên trong lần lượt hiện ở các frame sau (ui.js xếp hàng).
function updateDiscovery(state) {
  const c = state.chief;
  if (c.status !== 'ALIVE') return;
  const area = undiscoveredAreaAt(state, c.x, c.z);
  if (!area) return;
  state.discovered.push(area.id);
  state.events.push({ type: 'areaDiscovered', id: area.id });
}
