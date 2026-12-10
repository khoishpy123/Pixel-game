// Trưởng làng, đội lính bám đuôi, AI quái, đánh tự động, chết/ngất/hồi sinh, rơi đồ.
// Không chạm DOM — báo ra ngoài bằng state.events.
import {
  CHIEF, MAP, ENTITIES, SQUAD, MONSTER, LOOT, SPRITE, FX, PROJECTILES, AURA, HORN, HEAL,
  ZONE_MONSTERS, CULLING, HAUL, RESOURCE_ICONS, PATROL, COMBAT, RAID, RING, FENCE, WATCHTOWER, WEAPON_TIERS,
  NIGHT_LIGHTS, PIXELS_PER_METER, ANIM, RELICS,
} from './config.js';
import { stepToward, slideMove, pushOutOfRock, isBlocked, GATES, gatePoint, outsideGateDistance } from './terrain.js';
import { createSpriteMesh, releaseSpriteMesh, getFrames } from './sprites.js';
import { pickFrame } from './anim.js';
import { nightMonsterDamageMul, clockTime, dayLight } from './daynight.js';
import { breathe } from './lighting.js';
import {
  findEntity, maxHpOf, isFogged, damageOf, weaponTierInfo, rollLoot, armorOf, breakthrough, rangeOf, critChanceOf,
  removeEntity, freshBossFields, bossWindingUp, addEntity, newId,
} from './state.js';

const meshes = new Map(); // entityId → mesh thân (vũ khí là mesh con)
const corpses = new Map(); // entityId → mesh của đơn vị đã bị gỡ khỏi state nhưng còn diễn nốt khung chết (M6 đợt 6D)
let unitScene = null; // để tạo mesh cho đơn vị xuất hiện lúc đang chơi
let fenceMask = 0; // bit các cửa đang bị Hàng Rào bịt — tính lại đầu mỗi frame từ state (không lưu)
const pendingSummons = []; // bọ Boss gọi trong frame — thêm vào state sau vòng lặp thực thể
let dashRequest = null; // lệnh DASH chờ frame này (cần trục WASD của updateCombat): { aimX, aimZ } hoặc {}
const flankSides = new Map(); // monsterId → −1 / +1: phía bọc sườn (≥ 2 quái cận chiến cùng nhắm 1 mục tiêu), tính lại mỗi frame

// ---------- Khởi tạo mesh ----------

function kindOf(e) {
  return ENTITIES[e.type].kind;
}

function isUnit(e) {
  const k = kindOf(e);
  return k === 'chief' || k === 'soldier' || k === 'monster' || k === 'villager';
}

function addUnitMesh(scene, e) {
  const def = ENTITIES[e.type];
  const body = createSpriteMesh(def.sprite);
  body.userData.entityId = e.id;
  body.userData.baseScale = def.scale ?? 1;
  // Khung hình (M6 đợt 6D): texture dùng chung theo sprite, đồng hồ diễn hoạt riêng từng mesh (không vào state)
  body.userData.frames = getFrames(def.sprite, def.swing);
  body.userData.anim = { walked: 0, attackT: null, deathT: e.status === 'DEAD' ? Infinity : null, faintT: null, lastX: e.x, lastZ: e.z, lastStatus: e.status, winding: false };
  const tint = (def.zoneTint === false ? null : ZONE_MONSTERS[e.level]?.tint) ?? def.tint; // quái vùng sâu đổi màu theo vùng
  if (tint) body.material.color.setHex(tint);
  if (def.weapon) {
    // Vũ khí là vật thể nhỏ: không đổ bóng (bóng thân đã đủ), bớt 1 draw call pha bóng mỗi đơn vị
    const weapon = createSpriteMesh(def.weapon, { billboard: false, castShadow: false });
    weapon.position.z = SPRITE.weaponLayerOffset;
    weapon.userData.entityId = e.id;
    weapon.userData.role = 'weapon';
    body.add(weapon);
  }
  scene.add(body);
  meshes.set(e.id, body);
}

export function createUnits(scene, state) {
  unitScene = scene;
  syncUnitLifecycle(state);
}

// Tạo mesh cho đơn vị mới trong state, gỡ mesh của đơn vị đã bị xóa khỏi state (lính mới, tải save…).
function syncUnitLifecycle(state) {
  const alive = new Set([state.chief.id]);
  if (!meshes.has(state.chief.id)) addUnitMesh(unitScene, state.chief);
  for (const e of state.entities) {
    if (!isUnit(e)) continue;
    alive.add(e.id);
    if (!meshes.has(e.id)) addUnitMesh(unitScene, e);
  }
  for (const [id, mesh] of meshes) {
    if (alive.has(id)) continue;
    meshes.delete(id);
    // Vừa chết rồi bị gỡ (bọ triệu hồi, quái raid): diễn nốt khung chết + tan rồi mới gỡ mesh. Rút lui / tải save: gỡ ngay.
    const a = mesh.userData.anim;
    if (a && a.lastStatus === 'DEAD' && a.deathT !== Infinity && mesh.visible) corpses.set(id, mesh);
    else releaseSpriteMesh(mesh);
  }
}

// Chỉ đơn vị còn sống/hiện hình mới chọn được.
export function getSelectableMeshes() {
  return [...meshes.values()].filter((m) => m.visible);
}

// ---------- Tiện ích ----------

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function clampToMap(e) {
  const limit = MAP.halfSize - MAP.walkMargin;
  e.x = Math.min(limit, Math.max(-limit, e.x));
  e.z = Math.min(limit, Math.max(-limit, e.z));
}

// facing theo màn hình: dấu của hướng (vx, vz) chiếu lên trục phải của camera.
function faceDirection(state, e, vx, vz) {
  const yaw = state.camera.yaw;
  const dot = vx * Math.cos(yaw) - vz * Math.sin(yaw);
  if (Math.abs(dot) > 1e-4) e.facing = Math.sign(dot);
}

// Mặt nạ cửa bịt mà đơn vị này phải tránh: chỉ quái Fog Raid (đang tấn công) bị Hàng Rào chặn
function closedGatesFor(e) {
  return e.raid && !e.raidRetreat ? fenceMask : 0;
}

function computeFenceMask(state) {
  let mask = 0;
  for (const f of state.entities) if (f.type === 'fence' && f.status === 'ALIVE') mask |= 1 << f.gate;
  return mask;
}

// Đi về (tx, tz), tránh vành đá (đi vòng qua cửa); tới trong bán kính stopAt thì trả về true.
// Quái bị Hổ Phách làm chậm đi chậm hơn.
function moveToward(state, e, tx, tz, speed, dt, stopAt = 0) {
  speed *= slowFactor(e);
  const step = stepToward(e, tx, tz, speed * dt, stopAt, closedGatesFor(e));
  if (!step) {
    e.moving = false;
    return true;
  }
  e.moving = step.moved;
  faceDirection(state, e, step.dx, step.dz);
  return false;
}

function getAltar(state) {
  return state.entities.find((e) => e.type === 'altar');
}

// Quái đang ngủ đông (trại ở xa) hoặc đang rút lui sau Soft-Fail coi như không có mặt
function isAliveMonster(e) {
  return e && kindOf(e) === 'monster' && e.status === 'ALIVE' && !e.asleep && !e.raidRetreat;
}

// Đơn vị phe ta mà quái được phép nhắm (Trưởng làng đang ngất thì không; dân làng đang bỏ chạy/nghỉ,
// hoặc đang trú ẩn ở Đài trong Fog Raid thì không).
function isTargetableAlly(state, e) {
  if (!e || e.status !== 'ALIVE') return false;
  const k = kindOf(e);
  return k === 'chief' || k === 'soldier' || (k === 'villager' && !e.fleeing && !state.raidActive);
}

function aliveMonsters(state) {
  return state.entities.filter(isAliveMonster);
}

// ---------- Sát thương, chết, ngất, rơi đồ ----------

// Chí mạng chỉ có ở phe ta (Trưởng làng, binh lính)
function canCrit(e) {
  const k = kindOf(e);
  return k === 'chief' || k === 'soldier';
}

// Một đòn đánh: chí mạng tung 1 lần cho cả đòn. Cận chiến trúng ngay; đánh xa bắn đạn, sát thương tính khi đạn chạm.
// armorIgnore: tỉ lệ Giáp mục tiêu được bỏ qua (Song Tiễn 3★)
// Hệ số sát thương của quái: cấp vùng × ban đêm (DAY_NIGHT.nightMonsterDamageMul)
function monsterDmgMul(state, m) {
  return (m.dmgMul ?? 1) * nightMonsterDamageMul(clockTime(state));
}

function attack(state, attacker, target, baseDamage, armorIgnore = 0) {
  attacker.idle = 0; // đang giao tranh → chưa hồi máu
  const style = ENTITIES[attacker.type].attackStyle;
  const crit = canCrit(attacker) && Math.random() < critChanceOf(attacker);
  const damage = baseDamage * (crit ? COMBAT.critMultiplier : 1);
  state.events.push({ type: 'attack', sourceId: attacker.id, targetId: target.id, style });
  if (style === 'melee') {
    strike(state, attacker, target, damage, crit, true);
    return;
  }
  const p = { sourceId: attacker.id, targetId: target.id, damage, crit, style, x: attacker.x, z: attacker.z };
  if (armorIgnore) p.armorIgnore = armorIgnore;
  const onHitSlow = ENTITIES[attacker.type].onHitSlow; // Nhện Phun Tơ: tơ làm chậm phe ta
  if (onHitSlow) p.slow = onHitSlow;
  const shred = breakthrough(attacker, 3)?.armorShred; // Pháp Sư 3★: đòn trúng giảm Giáp quái
  if (shred) Object.assign(p, { shred, shredSeconds: breakthrough(attacker, 3).shredSeconds });
  const pierce = breakthrough(attacker, 5)?.pierceTargets; // Cung Thủ 5★: tên xuyên
  if (pierce) Object.assign(p, { pierceLeft: pierce, pierceReach: breakthrough(attacker, 5).pierceReach, hitIds: [target.id] });
  state.projectiles.push(p);
}

// Đòn trúng mục tiêu. Kiếm Sĩ 5★: chí mạng hồi máu theo phần sát thương gây ra.
function strike(state, attacker, target, damage, crit, melee, armorIgnore = 0) {
  const dealt = applyDamage(state, target, damage, attacker, { crit, melee, armorIgnore });
  const lifesteal = attacker && crit && attacker.status === 'ALIVE' ? breakthrough(attacker, 5)?.critLifesteal : 0;
  if (lifesteal && dealt > 0) heal(state, attacker, dealt * lifesteal);
}

function heal(state, e, amount) {
  const before = e.hp;
  e.hp = Math.min(maxHpOf(e), e.hp + amount);
  const gained = e.hp - before;
  if (gained > 0) state.events.push({ type: 'heal', id: e.id, amount: gained, x: e.x, z: e.z });
}

function updateProjectiles(state, dt) {
  const step = PROJECTILES.speed * dt;
  state.projectiles = state.projectiles.filter((p) => {
    const target = findEntity(state, p.targetId);
    if (!target || target.status !== 'ALIVE') return false; // mục tiêu đã chết → đạn tan
    const dx = target.x - p.x;
    const dz = target.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d <= PROJECTILES.hitRadius + step) {
      if (p.shred && kindOf(target) === 'monster') {
        target.shred = p.shred;
        target.shredTimer = p.shredSeconds;
      }
      const source = findEntity(state, p.sourceId);
      if (p.splash) splashOn(state, p, source, target);
      if (p.slow) slowUnit(state, target, p.slow);
      strike(state, source, target, p.damage, p.crit, false, p.armorIgnore ?? 0);
      return pierceOn(state, p, target);
    }
    p.x += (dx / d) * step;
    p.z += (dz / d) * step;
    return true;
  });
}

// Chòi Canh lõi Lam Thạch+: quái quanh mục tiêu nhận một phần sát thương (lõi Hổ Phách: bị làm chậm luôn)
function splashOn(state, p, source, hit) {
  for (const m of aliveMonsters(state)) {
    if (m === hit || dist(m, hit) > p.splash.radius) continue;
    if (source?.type === 'watchtower' && ENTITIES[m.type].boss) continue; // Chòi Canh không bắn Boss
    if (p.slow) slowUnit(state, m, p.slow);
    applyDamage(state, m, p.damage * p.splash.mul, source);
  }
}

// Làm chậm: quái (lõi Chòi Canh Hổ Phách) hoặc Trưởng làng / lính (tơ Nhện Phun Tơ). Giày Lướt đang miễn nhiễm thì né được;
// khiên Tù Và chỉ đỡ sát thương, không chặn làm chậm. Công trình (Đài, Hàng Rào) không bị gì.
function slowUnit(state, e, slow) {
  const k = kindOf(e);
  if (e.status !== 'ALIVE' || (k !== 'monster' && k !== 'chief' && k !== 'soldier')) return;
  if ((e.immuneTimer ?? 0) > 0) return;
  e.slowMul = slow.mul;
  e.slowTimer = slow.seconds;
  if (k !== 'monster') state.events.push({ type: 'slowed', id: e.id, x: e.x, z: e.z, seconds: slow.seconds });
}

// Hệ số tốc độ khi đang bị làm chậm
function slowFactor(e) {
  return (e.slowTimer ?? 0) > 0 ? 1 - (e.slowMul ?? 0) : 1;
}

// Tên xuyên: trúng xong bay tiếp tới quái gần chỗ trúng nhất chưa bị mũi này trúng (true = đạn còn bay).
function pierceOn(state, p, hit) {
  if (!(p.pierceLeft > 1)) return false;
  const next = nearest(hit, aliveMonsters(state).filter((m) => !p.hitIds.includes(m.id)), p.pierceReach);
  if (!next) return false;
  p.pierceLeft -= 1;
  p.hitIds.push(next.id);
  p.targetId = next.id;
  return true;
}

// Giáp trừ trước (tối thiểu COMBAT.minDamage), rồi khiên Tù Và hấp thụ, phần còn lại mới trừ HP.
// event.amount = HP thật bị mất. Trả về sát thương sau Giáp (cho hút máu).
// trueDamage: bỏ qua Giáp (sát thương phản của Vệ Binh 5★). armorIgnore: bỏ qua floor(Giáp × tỉ lệ) (Song Tiễn).
function applyDamage(state, target, amount, source, { crit = false, melee = false, trueDamage = false, armorIgnore = 0 } = {}) {
  if (target.status !== 'ALIVE') return 0;
  target.idle = 0; // bị đánh (kể cả khiên đỡ hết) → đang giao tranh
  if ((target.immuneTimer ?? 0) > 0) {
    // Giày Lướt: miễn sát thương trong lúc lướt + chút sau đó
    state.events.push({ type: 'dodged', id: target.id, x: target.x, z: target.z });
    return 0;
  }
  if (!trueDamage) {
    const armor = armorOf(target);
    amount = Math.max(COMBAT.minDamage, amount - (armor - Math.floor(armor * armorIgnore)));
  }
  const dealt = amount;
  let absorbed = 0;
  if ((target.shield ?? 0) > 0) {
    absorbed = Math.min(target.shield, amount);
    target.shield -= absorbed;
    amount -= absorbed;
  }
  target.hp = Math.max(0, target.hp - amount);
  state.events.push({ type: 'damage', targetId: target.id, sourceId: source?.id ?? null, amount, absorbed, crit, x: target.x, z: target.z });

  const kind = kindOf(target);
  // Dân làng không chết: HP không xuống dưới 1; bị đánh là bỏ việc chạy về Đài (economy.js lo việc chạy/nghỉ)
  if (kind === 'villager') {
    target.hp = Math.max(1, target.hp);
    if (!target.fleeing) {
      target.fleeing = true;
      state.events.push({ type: 'villagerFled', id: target.id });
    }
    return dealt;
  }
  // Quái bị đánh từ ngoài tầm phát hiện vẫn quay sang đánh trả
  if (kind === 'monster' && !target.targetId && !target.returning && source && isTargetableAlly(state, source)) {
    target.targetId = source.id;
  }
  // Vệ Binh 5★ Tường Sồi: phản một phần sát thương cận chiến (bỏ qua Giáp, không phản ngược lại)
  const reflect = melee && source && source.status === 'ALIVE' ? breakthrough(target, 5)?.reflectMelee : 0;
  if (reflect) applyDamage(state, source, dealt * reflect, target, { trueDamage: true });

  if (target.hp > 0) return dealt;
  if (target.type === 'fence') breakFence(state, target);
  else if (kind === 'monster') killMonster(state, target, source);
  else if (kind === 'soldier') killSoldier(state, target);
  else if (kind === 'chief') faintChief(state);
  return dealt;
}

function clearReferencesTo(state, id) {
  if (state.priorityTargetId === id) state.priorityTargetId = null;
  if (state.selectedEntityId === id) state.selectedEntityId = null;
}

// Hàng Rào về 0 HP: vỡ hẳn, cửa mở lại ngay (muốn bịt phải xây lại đủ giá). Gỡ khỏi state ở đầu frame sau
// (không xóa giữa vòng lặp thực thể).
function breakFence(state, f) {
  f.status = 'DEAD';
  fenceMask &= ~(1 << f.gate); // cửa mở lại ngay trong frame này, không đợi tính lại đầu frame sau
  state.events.push({ type: 'fenceBroken', id: f.id, gate: GATES[f.gate].name, x: f.x, z: f.z });
  clearReferencesTo(state, f.id);
}

// Quái do lính tuần tra hạ (quanh Đài): đồ rơi vào thẳng kho; còn lại vào túi Trưởng làng như cũ.
// selfDestruct: Bọ Nổ tự nổ — không rơi đồ, không tính là đòn kết liễu (fx không hit-stop).
function killMonster(state, m, source, { selfDestruct = false } = {}) {
  const def = ENTITIES[m.type];
  m.status = 'DEAD';
  m.targetId = null;
  m.moving = false;
  m.blastWindup = 0;
  m.burstTimer = 0;
  m.respawnTimer = def.respawnSeconds ?? MONSTER.respawnSeconds;
  clearReferencesTo(state, m.id);

  // Boss: lần hạ đầu và các lần sau dùng 2 bảng rơi đồ khác nhau. Bọ do Boss gọi ra không rơi đồ.
  const table = m.summonerId || selfDestruct ? null : def.lootRepeat && (m.kills ?? 0) > 0 ? def.lootRepeat : def.loot;
  if (def.boss) {
    m.kills = (m.kills ?? 0) + 1;
    Object.assign(m, freshBossFields(def));
    despawnSummons(state, m.id);
    state.events.push({
      type: 'bossKilled', id: m.id, name: def.name, kills: m.kills, x: m.x, z: m.z,
      respawnSeconds: def.respawnSeconds ?? null, unlocks: def.unlocks ?? null,
    });
  }
  const { resources: drops, items } = rollLoot(LOOT.tables[table]);
  // Lính tuần tra hạ, Chòi Canh hạ, hoặc quái Fog Raid (đánh ngay trong làng): đồ rơi vào thẳng kho
  const byTower = source?.type === 'watchtower';
  const byPatrol = (source && kindOf(source) === 'soldier' && !source.squad) || m.raid || byTower;
  const bag = byPatrol ? state.storage : state.chief.carried;
  for (const [res, n] of Object.entries(drops)) bag[res] += n;
  for (const [item, n] of Object.entries(items)) state.items[item] += n; // vật phẩm vào thẳng túi, không mất khi ngất
  if (Object.keys(items).length > 0) state.events.push({ type: 'itemsGained', items });
  state.events.push({ type: 'died', id: m.id, x: m.x, z: m.z, selfDestruct });
  if (Object.keys(drops).length === 0) return;
  if (byPatrol) state.events.push({ type: 'patrolLoot', items: drops, x: m.x, z: m.z, byTower });
  else state.events.push({ type: 'loot', items: drops, x: m.x, z: m.z });
}

function killSoldier(state, s) {
  s.status = 'DEAD';
  s.hp = 0;
  s.targetId = null;
  s.moving = false;
  clearReferencesTo(state, s.id);
  state.events.push({ type: 'died', id: s.id, x: s.x, z: s.z });
}

function faintChief(state) {
  const c = state.chief;
  c.status = 'FAINTED';
  c.faintTimer = CHIEF.faintSeconds;
  c.moving = false;
  c.dashTimer = 0;
  dashRequest = null;
  state.chiefMoveTarget = null;
  c.targetId = null;
  state.priorityTargetId = null;
  releaseHold(state, 'faint'); // đội rút về Đài như luật cũ, Trấn giữ tự tắt
  const lost = {};
  for (const res of Object.keys(c.carried)) {
    const n = Math.floor(c.carried[res] * CHIEF.carriedLossRatio);
    if (n > 0) {
      c.carried[res] -= n;
      lost[res] = n;
    }
  }
  state.events.push({ type: 'faint', lost });
}

function wakeChief(state) {
  const c = state.chief;
  const altar = getAltar(state);
  c.status = 'ALIVE';
  c.hp = Math.ceil(CHIEF.maxHp * CHIEF.wakeHpRatio);
  c.x = altar.x + CHIEF.wakeOffset.x;
  c.z = altar.z + CHIEF.wakeOffset.z;
  c.cooldown = 0;
  state.events.push({ type: 'wake' });
}

function depositCarried(state) {
  const c = state.chief;
  if (c.status !== 'ALIVE' || dist(c, getAltar(state)) > LOOT.depositRadius) return;
  const moved = {};
  for (const [res, n] of Object.entries(c.carried)) {
    if (n <= 0) continue;
    state.storage[res] += n;
    c.carried[res] = 0;
    moved[res] = n;
  }
  if (Object.keys(moved).length > 0) state.events.push({ type: 'deposit', items: moved });
}

// ---------- Trưởng làng ----------

function updateChief(state, dt, axis) {
  const c = state.chief;
  if (c.status === 'FAINTED') {
    dashRequest = null;
    c.faintTimer -= dt;
    if (c.faintTimer <= 0) wakeChief(state);
    return;
  }

  startDash(state, c, axis);
  if (c.dashTimer > 0) {
    updateDash(c, dt);
    return; // đang lướt: không đi bộ, không đánh
  }

  // Di chuyển theo camera: axis.y > 0 = lên màn hình. WASD luôn thắng và hủy đích đi bằng chuột.
  const yaw = state.camera.yaw;
  c.moving = axis.x !== 0 || axis.y !== 0;
  if (c.moving) {
    state.chiefMoveTarget = null;
    const vx = Math.cos(yaw) * axis.x - Math.sin(yaw) * axis.y;
    const vz = -Math.sin(yaw) * axis.x - Math.cos(yaw) * axis.y;
    const speed = CHIEF.moveSpeed * slowFactor(c); // tơ Nhện Phun Tơ làm chậm (Giày Lướt thì không)
    slideMove(c, c.x + vx * speed * dt, c.z + vz * speed * dt); // vành đá chặn, trượt dọc vách
    c.heading = Math.atan2(vx, vz);
    if (axis.x !== 0) c.facing = Math.sign(axis.x);
  } else if (state.chiefMoveTarget) {
    followMoveTarget(state, c, dt);
  }

  // Đánh thường: ưu tiên mục tiêu chuột phải, không thì quái gần nhất trong tầm
  c.cooldown = Math.max(0, c.cooldown - dt);
  const priority = findEntity(state, state.priorityTargetId);
  let target = isAliveMonster(priority) && dist(c, priority) <= CHIEF.range ? priority : null;
  if (!target) target = nearest(c, aliveMonsters(state), CHIEF.range);
  c.targetId = target?.id ?? null;
  if (target && c.cooldown <= 0) {
    if (!c.moving) faceDirection(state, c, target.x - c.x, target.z - c.z);
    attack(state, c, target, damageOf(state, c));
    c.cooldown = CHIEF.attackInterval;
  }
}

// ---------- Cổ Vật Tinh Thạch: Giày Lướt (Q) & Cọc Tiêu Hồi Phục (E) ----------

// Lý do chưa dùng được kỹ năng (null = được): 'locked' (chưa rèn) | 'fainted' | 'cooldown'
export function skillBlockReason(state, skill) {
  const c = state.chief;
  if (!state.relics?.[skill]) return 'locked';
  if (c.status !== 'ALIVE') return 'fainted';
  if ((skill === 'dash' ? c.dashCooldown : c.totemCooldown) > 0) return 'cooldown';
  return null;
}

function skillRefused(state, skill, reason) {
  const c = state.chief;
  const seconds = skill === 'dash' ? c.dashCooldown : c.totemCooldown;
  state.events.push({ type: 'skillFailed', skill, reason, seconds });
}

// Hướng lướt: WASD đang giữ (theo camera như khi đi) → hướng chuột trên mặt đất → hướng đang quay
function dashDirection(state, c, axis, req) {
  const yaw = state.camera.yaw;
  if (axis.x !== 0 || axis.y !== 0) {
    return { x: Math.cos(yaw) * axis.x - Math.sin(yaw) * axis.y, z: -Math.sin(yaw) * axis.x - Math.cos(yaw) * axis.y };
  }
  if (Number.isFinite(req.aimX) && Number.isFinite(req.aimZ)) {
    const dx = req.aimX - c.x;
    const dz = req.aimZ - c.z;
    const d = Math.hypot(dx, dz);
    if (d >= RELICS.dash.minAimDistance) return { x: dx / d, z: dz / d };
  }
  return { x: Math.sin(c.heading), z: Math.cos(c.heading) };
}

// Đi bằng chuột trái: bước qua stepToward (vòng qua cửa ngõ). Tới nơi → bỏ đích (đang giữ chuột thì đứng chờ),
// có act thì đẩy lệnh đó (economy.js kiểm tra lại tầm). Đi không được quá stuckSeconds → bỏ đích (act vẫn đẩy, để
// economy.js báo "lại gần hơn").
function followMoveTarget(state, c, dt) {
  const t = state.chiefMoveTarget;
  const def = CHIEF.clickMove;
  const x0 = c.x;
  const z0 = c.z;
  const speed = CHIEF.moveSpeed * slowFactor(c); // tơ Nhện Phun Tơ làm chậm cả khi đi bằng chuột
  const step = stepToward(c, t.x, t.z, speed * dt, t.stopAt);
  const moved = Math.hypot(c.x - x0, c.z - z0);
  if (!step) return arriveMoveTarget(state, t);
  if (moved > 1e-4) {
    c.moving = true;
    c.heading = Math.atan2(step.dx, step.dz);
    const yaw = state.camera.yaw;
    const screenX = step.dx * Math.cos(yaw) - step.dz * Math.sin(yaw); // trục phải của camera = (cos yaw, −sin yaw)
    if (Math.abs(screenX) > 0.1 * Math.hypot(step.dx, step.dz)) c.facing = Math.sign(screenX);
  }
  if (moved < speed * dt * def.minProgressRatio) t.stuck += dt;
  else t.stuck = 0;
  if (t.stuck >= def.stuckSeconds && !t.follow) arriveMoveTarget(state, t);
}

function arriveMoveTarget(state, t) {
  if (t.follow) {
    t.stuck = 0;
    return;
  }
  state.chiefMoveTarget = null;
  if (t.act) state.commands.push({ type: t.act.type, id: t.act.id, approached: true });
}

function startDash(state, c, axis) {
  const req = dashRequest;
  dashRequest = null;
  if (!req || c.dashTimer > 0) return;
  const reason = skillBlockReason(state, 'dash');
  if (reason) {
    skillRefused(state, 'dash', reason);
    return;
  }
  const dir = dashDirection(state, c, axis, req);
  const len = Math.hypot(dir.x, dir.z) || 1;
  const def = RELICS.dash;
  c.dashDirX = dir.x / len;
  c.dashDirZ = dir.z / len;
  c.dashTimer = def.seconds;
  c.immuneTimer = def.immuneSeconds;
  c.dashCooldown = def.cooldown;
  c.heading = Math.atan2(c.dashDirX, c.dashDirZ);
  state.chiefMoveTarget = null; // lướt hủy đích đi bằng chuột
  // Quay mặt theo hướng lướt trên màn hình (trục phải của camera = (cos yaw, −sin yaw))
  const yaw = state.camera.yaw;
  const screenX = c.dashDirX * Math.cos(yaw) - c.dashDirZ * Math.sin(yaw);
  if (Math.abs(screenX) > 0.1) c.facing = Math.sign(screenX);
  state.events.push({ type: 'dash', x: c.x, z: c.z, dirX: c.dashDirX, dirZ: c.dashDirZ });
}

// Lướt từng bước ngắn qua slideMove: vành đá chặn, trượt dọc vách như khi đi bộ (không xuyên đá)
function updateDash(c, dt) {
  const def = RELICS.dash;
  const t = Math.min(dt, c.dashTimer);
  const total = (def.distance / def.seconds) * t;
  const steps = Math.max(1, Math.ceil(total / RING.sweepStep));
  for (let i = 0; i < steps; i++) slideMove(c, c.x + (c.dashDirX * total) / steps, c.z + (c.dashDirZ * total) / steps);
  c.dashTimer = Math.max(0, c.dashTimer - dt);
  c.moving = true; // ngắt kênh (thắp trụ, khai thác…) như khi đi bộ
  c.targetId = null;
}

function plantTotem(state) {
  const reason = skillBlockReason(state, 'totem');
  if (reason) {
    skillRefused(state, 'totem', reason);
    return;
  }
  const c = state.chief;
  const def = RELICS.totem;
  c.totemCooldown = def.cooldown;
  state.totem = { x: c.x, z: c.z, timeLeft: def.seconds, pulseTimer: 0, pulsesLeft: Math.round(def.seconds / def.pulseSeconds) };
  state.events.push({ type: 'totemPlanted', x: c.x, z: c.z });
}

// Cọc Tiêu: mỗi xung hồi % MaxHP cho Trưởng làng + mọi lính (đội hình lẫn tuần tra) còn sống trong bán kính
function updateTotem(state, dt) {
  const t = state.totem;
  if (!t) return;
  const def = RELICS.totem;
  t.pulseTimer -= dt;
  while (t.pulseTimer <= 0 && t.pulsesLeft > 0) {
    t.pulseTimer += def.pulseSeconds;
    t.pulsesLeft -= 1;
    const allies = [state.chief, ...state.entities].filter(
      (e) => (e === state.chief || kindOf(e) === 'soldier') && e.status === 'ALIVE' && Math.hypot(e.x - t.x, e.z - t.z) <= def.radius,
    );
    for (const e of allies) heal(state, e, maxHpOf(e) * def.healPercentPerSecond * def.pulseSeconds);
    state.events.push({ type: 'totemPulse', x: t.x, z: t.z, allies: allies.length });
  }
  t.timeLeft -= dt;
  if (t.timeLeft <= 0) {
    state.totem = null;
    state.events.push({ type: 'totemEnded', x: t.x, z: t.z });
  }
}

function nearest(from, list, maxDist = Infinity) {
  let best = null;
  let bestD = maxDist;
  for (const e of list) {
    const d = dist(from, e);
    if (d <= bestD) {
      best = e;
      bestD = d;
    }
  }
  return best;
}

// ---------- Đội hình ----------

// Trấn giữ: hàng trước xòe phía ngoài điểm neo (theo anchor.heading), hàng sau lùi vào trong.
function holdSlots(state, anchor) {
  const fx = Math.sin(anchor.heading);
  const fz = Math.cos(anchor.heading);
  const H = SQUAD.hold;
  const slots = new Map();
  for (const row of ['front', 'back']) {
    const members = state.entities.filter((e) => e.status === 'ALIVE' && e.squad && ENTITIES[e.type].row === row);
    const dir = row === 'front' ? 1 : -1;
    const radius = row === 'front' ? H.frontRadius : H.backRadius;
    const arc = ((row === 'front' ? H.frontArcDeg : H.backArcDeg) * Math.PI) / 180;
    members.forEach((e, i) => {
      const t = members.length === 1 ? 0 : (i / (members.length - 1) - 0.5) * arc;
      const cos = Math.cos(t);
      const sin = Math.sin(t);
      const ux = dir * fx;
      const uz = dir * fz;
      slots.set(e.id, { x: anchor.x + (ux * cos + uz * sin) * radius, z: anchor.z + (-ux * sin + uz * cos) * radius });
    });
  }
  return slots;
}

// Vị trí bán nguyệt sau lưng Trưởng làng: hàng trước = cận chiến, hàng sau = đánh xa.
// Khi Trưởng làng ngất, cả đội rút về quanh Đài. Trấn giữ: đứng quanh điểm neo (holdSlots).
function formationSlots(state) {
  const c = state.chief;
  if (state.squadStance === 'HOLD' && state.holdAnchor && c.status !== 'FAINTED') return holdSlots(state, state.holdAnchor);
  const fainted = c.status === 'FAINTED';
  const anchor = fainted ? getAltar(state) : c;
  const heading = fainted ? Math.PI : c.heading;
  const bx = -Math.sin(heading);
  const bz = -Math.cos(heading);
  const shrink = state.hornRecallTimer > 0 ? HORN.recallFormationScale : 1; // Tù Và: đội co sát lại
  const slots = new Map();
  for (const row of ['front', 'back']) {
    const members = state.entities.filter((e) => e.status === 'ALIVE' && e.squad && ENTITIES[e.type].row === row);
    const radius = (row === 'front' ? SQUAD.frontRadius : SQUAD.backRadius) * shrink;
    const arc = ((row === 'front' ? SQUAD.frontArcDeg : SQUAD.backArcDeg) * Math.PI) / 180;
    members.forEach((e, i) => {
      const t = members.length === 1 ? 0 : (i / (members.length - 1) - 0.5) * arc;
      const cos = Math.cos(t);
      const sin = Math.sin(t);
      slots.set(e.id, {
        x: anchor.x + (bx * cos + bz * sin) * radius,
        z: anchor.z + (-bx * sin + bz * cos) * radius,
      });
    });
  }
  return slots;
}

function pickSoldierTarget(state, s) {
  // Mục tiêu ưu tiên còn tồn tại nghĩa là chưa chạy xa quá priorityCancelRange (tự hủy ở updateCombat)
  const priority = findEntity(state, state.priorityTargetId);
  if (isAliveMonster(priority)) return priority;
  // Bám sát: canh quanh Trưởng làng. Trấn giữ: canh quanh điểm neo, mục tiêu ra khỏi dây xích thì quay về chốt.
  const hold = state.squadStance === 'HOLD' ? state.holdAnchor : null;
  const center = hold ?? state.chief;
  const leash = hold ? SQUAD.hold.leashRadius : SQUAD.leashFromChief;
  const engageR = hold ? SQUAD.hold.engageRadius : SQUAD.engageRadius;
  const current = findEntity(state, s.targetId);
  if (isAliveMonster(current) && dist(current, center) <= leash) return current;
  const nearby = aliveMonsters(state).filter((m) => dist(m, center) <= engageR);
  return nearest(s, nearby);
}

// Tiến tới trong tầm rồi đánh mục tiêu
function engage(state, s, target, damage, interval, dt) {
  const def = ENTITIES[s.type];
  const range = rangeOf(s);
  const inRange = moveToward(state, s, target.x, target.z, def.moveSpeed, dt, range * SQUAD.approachRangeRatio);
  if (inRange || dist(s, target) <= range) {
    faceDirection(state, s, target.x - s.x, target.z - s.z);
    if (s.cooldown <= 0) {
      soldierAttack(state, s, target, damage);
      s.cooldown = interval;
    }
  }
}

// ---------- Kỹ năng binh chủng & đột phá Sao ----------

// Đòn đánh của lính kèm kỹ năng: Vệ Binh khiêu khích (+ choáng 3★), Kiếm Sĩ chém quạt 3★,
// Cung Thủ song tiễn 3★, Pháp Sư sóng hồi máu 5★ (giảm Giáp 3★ và tên xuyên 5★ gắn vào đạn ở attack()).
function soldierAttack(state, s, target, damage) {
  s.hitCount = (s.hitCount ?? 0) + 1;
  const n = s.hitCount;
  const b3 = breakthrough(s, 3);
  const b5 = breakthrough(s, 5);
  if (s.type === 'guard') {
    taunt(state, s, b5?.tauntRadius ?? COMBAT.guardTauntRadius, target);
    attack(state, s, target, damage);
    if (b3 && n % b3.everyNthHit === 0) stun(state, target, b3.stunSeconds);
  } else if (s.type === 'swordsman') {
    attack(state, s, target, damage);
    if (b3 && n % b3.everyNthHit === 0) cleave(state, s, target, damage, b3);
  } else if (s.type === 'archer' && b3) {
    const range = rangeOf(s);
    const others = aliveMonsters(state).filter((m) => m !== target && dist(s, m) <= range);
    const second = nearest(target, others) ?? target; // mũi thứ 2 bắn quái khác trong tầm nếu có
    attack(state, s, target, damage * b3.arrowDamageMul, b3.armorIgnore);
    attack(state, s, second, damage * b3.arrowDamageMul, b3.armorIgnore);
  } else {
    if (s.type === 'mage' && b5 && n % b5.everyNthHit === 0) healWave(state, s, b5);
    attack(state, s, target, damage);
  }
}

// Quái quanh Vệ Binh bị kéo sang đánh Vệ Binh, khóa mục tiêu trong COMBAT.tauntSeconds.
// Quái ignoreFrontline (Sát Thủ Sương Tím) chỉ bị kéo khi chính nó là mục tiêu của đòn Vệ Binh.
function taunt(state, guard, radius, hit = null) {
  for (const m of aliveMonsters(state)) {
    if (dist(m, guard) > radius) continue;
    if (ENTITIES[m.type].ignoreFrontline && m !== hit) continue;
    m.tauntId = guard.id;
    m.tauntTimer = COMBAT.tauntSeconds;
    m.targetId = guard.id;
    m.returning = false;
  }
}

function stun(state, m, seconds) {
  if (m.status !== 'ALIVE' || kindOf(m) !== 'monster') return;
  const resist = ENTITIES[m.type].boss ? COMBAT.bossStunResist : 0; // Boss (M4) kháng một phần
  m.stunTimer = Math.max(m.stunTimer ?? 0, seconds * (1 - resist));
  m.moving = false;
  // Choáng hủy chiêu Boss đang gồng (đập đất / tia quạt), hồi chiêu đếm lại từ đầu
  const def = ENTITIES[m.type];
  if ((m.slamWindup ?? 0) > 0) {
    m.slamWindup = 0;
    m.slamTimer = def.slam.cooldown;
    state.events.push({ type: 'slamCancelled', id: m.id, x: m.x, z: m.z });
  }
  if ((m.beamWindup ?? 0) > 0) {
    m.beamWindup = 0;
    m.beamTimer = def.beam.cooldown;
    state.events.push({ type: 'beamCancelled', id: m.id, x: m.x, z: m.z });
  }
  if ((m.blastWindup ?? 0) > 0) {
    m.blastWindup = 0; // Bọ Nổ bị choáng: hủy cú nổ (hết choáng mà còn đủ điều kiện thì gồng lại từ đầu)
    state.events.push({ type: 'blastCancelled', id: m.id, x: m.x, z: m.z });
  }
  m.burstTimer = 0;
  state.events.push({ type: 'stunned', id: m.id, x: m.x, z: m.z });
}

// Chém lan: thêm quái trong hình quạt trước mặt (tối đa cleaveMaxTargets kể cả mục tiêu chính), mỗi con tính chí mạng riêng
function cleave(state, s, target, damage, b) {
  const ax = target.x - s.x;
  const az = target.z - s.z;
  const al = Math.hypot(ax, az) || 1;
  const cosHalf = Math.cos((b.cleaveArcDeg * Math.PI) / 360);
  const extra = aliveMonsters(state)
    .filter((m) => {
      if (m === target) return false;
      const d = dist(s, m);
      if (d > b.cleaveRange) return false;
      return d < 1e-3 || ((m.x - s.x) * ax + (m.z - s.z) * az) / (d * al) >= cosHalf;
    })
    .sort((a, c) => dist(s, a) - dist(s, c))
    .slice(0, b.cleaveMaxTargets - 1);
  state.events.push({ type: 'cleave', id: s.id, x: s.x, z: s.z, dx: ax / al, dz: az / al });
  for (const m of extra) {
    const crit = Math.random() < critChanceOf(s);
    strike(state, s, m, damage * (crit ? COMBAT.critMultiplier : 1), crit, true);
  }
}

// Sóng hồi máu: hồi healRatio MaxHP cho healTargets đồng minh (Trưởng làng + lính) thấp máu nhất quanh Pháp Sư
function healWave(state, mage, b) {
  const allies = [state.chief, ...state.entities]
    .filter((e) => (e === state.chief || kindOf(e) === 'soldier') && e.status === 'ALIVE')
    .filter((e) => dist(e, mage) <= b.healRadius && e.hp < maxHpOf(e))
    .sort((a, c) => a.hp / maxHpOf(a) - c.hp / maxHpOf(c))
    .slice(0, b.healTargets);
  if (allies.length === 0) return; // không ai cần hồi: không phát sóng (vẫn tính là đòn thứ N)
  state.events.push({ type: 'healWave', id: mage.id, x: mage.x, z: mage.z });
  for (const e of allies) heal(state, e, maxHpOf(e) * b.healRatio);
}

// Lính tuần tra: đánh quái lọt vào gần Đài, bỏ khi quái chạy xa; rảnh thì đi loanh quanh Đài.
function pickPatrolTarget(state, s) {
  const altar = getAltar(state);
  const current = findEntity(state, s.targetId);
  if (isAliveMonster(current) && dist(current, altar) <= PATROL.leashRadius) return current;
  return nearest(s, aliveMonsters(state).filter((m) => dist(m, altar) <= PATROL.engageRadius));
}

function updatePatrol(state, s, dt, damage, interval) {
  const def = ENTITIES[s.type];
  const target = pickPatrolTarget(state, s);
  s.targetId = target?.id ?? null;
  if (target) {
    s.patrolX = null;
    s.patrolZ = null;
    engage(state, s, target, damage, interval, dt);
    return;
  }
  const altar = getAltar(state);
  if (s.patrolX === null) {
    s.moving = false;
    s.patrolWait -= dt;
    if (s.patrolWait > 0) return;
    const a = Math.random() * Math.PI * 2;
    const r = PATROL.radius * (PATROL.minRadiusRatio + (1 - PATROL.minRadiusRatio) * Math.random());
    s.patrolX = altar.x + Math.cos(a) * r;
    s.patrolZ = altar.z + Math.sin(a) * r;
  }
  const far = dist(s, altar) > PATROL.radius + PATROL.hurryMargin; // vừa bị đổi sang tuần tra ở xa → đi nhanh về
  const speed = def.moveSpeed * (far ? 1 : PATROL.walkRatio);
  if (moveToward(state, s, s.patrolX, s.patrolZ, speed, dt, SQUAD.slotTolerance)) {
    s.patrolX = null;
    s.patrolZ = null;
    s.patrolWait = PATROL.pauseMin + Math.random() * (PATROL.pauseMax - PATROL.pauseMin);
  }
}

function updateSoldier(state, s, dt, slots) {
  if (s.status !== 'ALIVE') return;
  const def = ENTITIES[s.type];
  s.cooldown = Math.max(0, s.cooldown - dt);
  if ((s.slowTimer ?? 0) > 0) s.slowTimer = Math.max(0, s.slowTimer - dt); // tơ Nhện Phun Tơ

  // Vòng Hào Quang: đứng gần Trưởng làng (ông còn tỉnh) thì đánh mạnh và nhanh hơn
  const c = state.chief;
  s.inAura = c.status === 'ALIVE' && dist(s, c) <= AURA.radius;
  const damage = damageOf(state, s) * (s.inAura ? 1 + AURA.damageBonus : 1);
  const interval = def.attackInterval / (s.inAura ? 1 + AURA.attackSpeedBonus : 1);

  // Lính ngoài đội hình: tuần tra quanh Đài (không theo mục tiêu chuột phải, không bị Tù Và kéo về)
  if (!s.squad) {
    updatePatrol(state, s, dt, damage, interval);
    return;
  }

  // Trưởng làng ngất → rút về Đài; Tù Và → bỏ mục tiêu, chạy gấp về sát Trưởng làng
  const recalling = state.hornRecallTimer > 0;
  const retreating = c.status === 'FAINTED';
  const target = retreating || recalling ? null : pickSoldierTarget(state, s);
  s.targetId = target?.id ?? null;

  if (target) {
    engage(state, s, target, damage, interval, dt);
    return;
  }

  const slot = slots.get(s.id);
  const d = dist(s, slot);
  let speed = def.moveSpeed * (d > SQUAD.catchUpDistance ? SQUAD.catchUpMultiplier : 1);
  if (recalling) speed = def.moveSpeed * HORN.recallSpeedMultiplier;
  moveToward(state, s, slot.x, slot.z, speed, dt, SQUAD.slotTolerance);
}

// Hồi máu ngoài giao tranh (không áp dụng trong Fog Raid).
// Trưởng làng hồi miễn phí; lính hồi nhanh khi kho còn Lương thực và trả Lương thực khi hồi đầy.
function regenerate(state, dt) {
  if (state.raidActive) return;
  const c = state.chief;
  if (c.status === 'ALIVE') {
    c.idle += dt;
    if (c.idle >= HEAL.outOfCombatSeconds && c.hp < CHIEF.maxHp) {
      c.hp = Math.min(CHIEF.maxHp, c.hp + CHIEF.maxHp * HEAL.chiefPercentPerSecond * dt);
    }
  }
  for (const s of state.entities) {
    if (kindOf(s) !== 'soldier' || s.status !== 'ALIVE') continue;
    s.idle += dt;
    const maxHp = maxHpOf(s);
    if (s.idle < HEAL.outOfCombatSeconds || s.hp >= maxHp) continue;
    const hasFood = state.storage.food >= HEAL.soldierFoodOnFull;
    const rate = hasFood ? HEAL.soldierPercentPerSecond : HEAL.soldierPercentNoFood;
    s.hp = Math.min(maxHp, s.hp + maxHp * rate * dt);
    if (s.hp >= maxHp) {
      const foodSpent = state.storage.food >= HEAL.soldierFoodOnFull ? HEAL.soldierFoodOnFull : 0;
      state.storage.food -= foodSpent;
      state.events.push({ type: 'healedFull', id: s.id, foodSpent });
    }
  }
}

// Mục tiêu ưu tiên chạy xa Trưởng làng quá priorityCancelRange thì tự hủy
function checkPriorityRange(state) {
  const p = findEntity(state, state.priorityTargetId);
  if (!p) return;
  if (!isAliveMonster(p) || dist(p, state.chief) > SQUAD.priorityCancelRange) {
    state.priorityTargetId = null;
    state.events.push({ type: 'priorityLost', id: p.id });
  }
}

// Khiên hết giờ thì mất phần còn lại
function tickShield(e, dt) {
  if ((e.shieldTimer ?? 0) <= 0) return;
  e.shieldTimer = Math.max(0, e.shieldTimer - dt);
  if (e.shieldTimer === 0) e.shield = 0;
}

function blowHorn(state) {
  const c = state.chief;
  if (c.status !== 'ALIVE') return;
  if (c.hornCooldown > 0) {
    state.events.push({ type: 'hornNotReady', seconds: c.hornCooldown });
    return;
  }
  c.hornCooldown = HORN.cooldown;
  state.hornRecallTimer = HORN.recallSeconds;
  const squad = state.entities.filter((e) => kindOf(e) === 'soldier' && e.status === 'ALIVE' && e.squad); // lính tuần tra không bị gọi về
  for (const e of [c, ...squad]) {
    e.shield = HORN.shieldAmount;
    e.shieldTimer = HORN.shieldSeconds;
  }
  for (const s of squad) s.targetId = null;
  releaseHold(state, 'horn'); // Tù Và: bỏ chốt, cả đội tập hợp về Trưởng làng
  state.events.push({ type: 'horn', x: c.x, z: c.z });
}

// ---------- Chế độ đội hình: Bám sát / Trấn giữ ----------

function squadMembers(state) {
  return state.entities.filter((e) => kindOf(e) === 'soldier' && e.status === 'ALIVE' && e.squad);
}

// Hướng hàng trước khi trấn giữ ở (x, z): quay ra xa Đài (phía quái tràn tới); sát Đài thì theo hướng Trưởng làng
function holdHeading(state, x, z) {
  const altar = getAltar(state);
  const dx = x - altar.x;
  const dz = z - altar.z;
  return Math.hypot(dx, dz) >= SQUAD.hold.faceAltarMin ? Math.atan2(dx, dz) : state.chief.heading;
}

// Điểm neo hợp lệ: trong bản đồ, không nằm trong vành đá (đẩy ra chỗ trống gần nhất)
function anchorAt(state, x, z) {
  const lim = MAP.halfSize - MAP.walkMargin;
  const p = { x: Math.max(-lim, Math.min(lim, x)), z: Math.max(-lim, Math.min(lim, z)) };
  if (isBlocked(p.x, p.z)) pushOutOfRock(p); // phe ta đi xuyên Hàng Rào → chỉ tránh đá
  return { x: p.x, z: p.z, heading: holdHeading(state, p.x, p.z) };
}

function releaseHold(state, reason) {
  if (state.squadStance !== 'HOLD') return;
  state.squadStance = 'FOLLOW';
  state.holdAnchor = null;
  state.events.push({ type: 'squadStance', stance: 'FOLLOW', reason });
}

function setStance(state, stance) {
  if (stance === 'TOGGLE') stance = state.squadStance === 'HOLD' ? 'FOLLOW' : 'HOLD';
  if (stance === 'FOLLOW') {
    releaseHold(state, 'command');
    return;
  }
  if (stance !== 'HOLD' || state.squadStance === 'HOLD') return;
  const c = state.chief;
  if (c.status !== 'ALIVE') {
    state.events.push({ type: 'stanceFailed', reason: 'fainted' });
    return;
  }
  const squad = squadMembers(state);
  if (squad.length === 0) {
    state.events.push({ type: 'stanceFailed', reason: 'noSquad' });
    return;
  }
  // Neo tại tâm đội hình hiện tại
  const x = squad.reduce((sum, e) => sum + e.x, 0) / squad.length;
  const z = squad.reduce((sum, e) => sum + e.z, 0) / squad.length;
  state.squadStance = 'HOLD';
  state.holdAnchor = anchorAt(state, x, z);
  state.events.push({ type: 'squadStance', stance: 'HOLD', x: state.holdAnchor.x, z: state.holdAnchor.z });
}

// Chuột phải lên mặt đất khi đang Trấn giữ: dời điểm neo (trong priorityClickRange quanh Trưởng làng)
function moveHoldAnchor(state, x, z) {
  const c = state.chief;
  if (state.squadStance !== 'HOLD' || c.status !== 'ALIVE' || !Number.isFinite(x) || !Number.isFinite(z)) return;
  if (Math.hypot(x - c.x, z - c.z) > SQUAD.priorityClickRange) {
    state.events.push({ type: 'holdTooFar' });
    return;
  }
  state.holdAnchor = anchorAt(state, x, z);
  for (const s of squadMembers(state)) s.targetId = null; // bỏ mục tiêu cũ, về chốt mới
  state.events.push({ type: 'holdMoved', x: state.holdAnchor.x, z: state.holdAnchor.z });
}

// ---------- Quái ----------

// Zone Culling: trại cách Trưởng làng > sleepDistance thì ngủ, < wakeDistance mới thức (có ngưỡng trễ).
// Đang xem xa bằng radar (state.cameraFocus) thì tính cả khoảng cách tới chỗ đang xem, để khu đã quang sương ở xa
// vẫn thấy quái / Boss thay vì hang trống (khu còn sương thì quái vẫn bị sương che như cũ).
function cullDistance(state, x, z) {
  const c = state.chief;
  const f = state.cameraFocus;
  const d = Math.hypot(x - c.x, z - c.z);
  return f ? Math.min(d, Math.hypot(x - f.x, z - f.z)) : d;
}

function updateCampSleep(state) {
  for (const camp of state.camps) {
    const d = cullDistance(state, camp.x, camp.z);
    const asleep = camp.asleep ? d > CULLING.wakeDistance : d > CULLING.sleepDistance;
    if (asleep === camp.asleep) continue;
    camp.asleep = asleep;
    for (const m of state.entities) if (m.campId === camp.id && kindOf(m) === 'monster') m.asleep = asleep;
  }
  // Boss có hang riêng: ngủ đông theo khoảng cách tới hang, nhưng không bao giờ ngủ khi đang giao chiến / về hang / gồng đập
  for (const m of state.entities) {
    if (!ENTITIES[m.type].boss || m.raid) continue;
    if (m.status === 'ALIVE' && (m.targetId || m.returning || bossWindingUp(m))) {
      m.asleep = false;
      continue;
    }
    const d = cullDistance(state, m.homeX, m.homeZ);
    m.asleep = m.asleep ? d > CULLING.wakeDistance : d > CULLING.sleepDistance;
  }
}

function updateMonster(state, m, dt) {
  const def = ENTITIES[m.type];
  if (m.status === 'DEAD') {
    // Đồng hồ hồi sinh chạy cả khi ngủ đông (Boss hồi sau 10 phút dù Trưởng làng ở xa)
    if (!m.respawn) return; // quái trại: chết là hết
    m.respawnTimer -= dt;
    if (m.respawnTimer <= 0) respawnMonster(state, m);
    return;
  }
  if (m.asleep) return; // ngủ đông: bỏ qua AI
  m.cooldown = Math.max(0, m.cooldown - dt);
  m.tauntTimer = Math.max(0, (m.tauntTimer ?? 0) - dt);
  if ((m.shredTimer ?? 0) > 0) {
    m.shredTimer = Math.max(0, m.shredTimer - dt);
    if (m.shredTimer === 0) m.shred = 0;
  }
  if ((m.slowTimer ?? 0) > 0) m.slowTimer = Math.max(0, m.slowTimer - dt);
  if ((m.wardTimer ?? 0) > 0) m.wardTimer = Math.max(0, m.wardTimer - dt);
  m.lungeCooldown = Math.max(0, (m.lungeCooldown ?? 0) - dt);
  m.leapCooldown = Math.max(0, (m.leapCooldown ?? 0) - dt);
  m.burstTimer = Math.max(0, (m.burstTimer ?? 0) - dt);
  if ((m.stunTimer ?? 0) > 0) {
    m.stunTimer = Math.max(0, m.stunTimer - dt); // choáng: đứng yên, không đánh
    m.moving = false;
    return;
  }
  // Bọ Nổ đang gồng: đứng yên, hết giờ thì nổ (Soft-Fail rút lui thì hủy)
  if (m.blastWindup > 0 && !m.raidRetreat) {
    m.moving = false;
    m.blastWindup = Math.max(0, m.blastWindup - dt);
    if (m.blastWindup === 0) selfDestruct(state, m);
    return;
  }
  if (m.raidRetreat) m.blastWindup = 0;
  if (m.raid) {
    // Tiểu Boss dẫn đầu đợt Thách Thức: gồng / đập đất như ở hang (Soft-Fail rút lui thì hủy cú đập)
    if (m.slamWindup > 0 && !m.raidRetreat) {
      m.moving = false;
      m.slamWindup = Math.max(0, m.slamWindup - dt);
      if (m.slamWindup === 0) groundSlam(state, m);
      return;
    }
    if (m.raidRetreat) m.slamWindup = 0;
    updateRaidMonster(state, m, def, dt);
    return;
  }
  // Boss gọi bọ khi máu tụt qua mốc (kể cả lúc đang gồng)
  if (def.summon) checkSummons(state, m, def);
  // Boss đang gồng chiêu: đứng yên, không đánh; hết giờ gồng thì ra chiêu
  if (m.slamWindup > 0) {
    m.moving = false;
    m.slamWindup = Math.max(0, m.slamWindup - dt);
    if (m.slamWindup === 0) groundSlam(state, m);
    return;
  }
  if (m.beamWindup > 0) {
    m.moving = false;
    m.beamWindup = Math.max(0, m.beamWindup - dt);
    if (m.beamWindup === 0) beamSweep(state, m);
    return;
  }
  const home = { x: m.homeX, z: m.homeZ };

  // Bỏ mục tiêu khi nó chết/ngất hoặc bị kéo quá xa nhà
  let target = findEntity(state, m.targetId);
  // Boss: mục tiêu chết/ngất mà còn trong dây xích → chuyển sang đồng minh gần nhất, không về hang hồi máu giữa trận
  if (def.boss && target && !isTargetableAlly(state, target) && dist(m, home) <= def.leashRadius) {
    const allies = [state.chief, ...state.entities].filter((e) => isTargetableAlly(state, e));
    target = nearest(m, allies, def.leashRadius);
    m.targetId = target?.id ?? null;
    if (!target) m.returning = true;
  }
  if (target && (!isTargetableAlly(state, target) || dist(m, home) > def.leashRadius)) {
    target = null;
    m.targetId = null;
    m.returning = true;
    if (dist(m, home) > def.leashRadius) m.tauntTimer = 0;
  }

  // Bị Vệ Binh khiêu khích: đánh Vệ Binh, không đổi mục tiêu tới khi hết giờ
  if (!m.returning && m.tauntTimer > 0) {
    const taunter = findEntity(state, m.tauntId);
    if (isTargetableAlly(state, taunter)) {
      target = taunter;
      m.targetId = taunter.id;
    }
  }

  if (m.returning) {
    // Chống thả diều: quái thường bị kéo quá dây xích hồi máu nhanh suốt đường về (Boss thì hồi đầy khi tới hang)
    if (!def.boss) m.hp = Math.min(maxHpOf(m), m.hp + maxHpOf(m) * MONSTER.leashRegen * dt);
    if (moveToward(state, m, home.x, home.z, def.moveSpeed, dt, MONSTER.homeTolerance)) {
      m.returning = false;
      // Boss về tới hang: hồi đầy máu, chiêu và mốc gọi bọ đếm lại từ đầu, bọ đã gọi biến mất
      if (def.boss) {
        m.hp = maxHpOf(m);
        Object.assign(m, freshBossFields(def));
        despawnSummons(state, m.id);
        state.events.push({ type: 'bossReset', id: m.id, x: m.x, z: m.z });
      }
    }
    return;
  }

  if (!target) {
    const allies = [state.chief, ...state.entities].filter((e) => isTargetableAlly(state, e));
    target = pickAllyTarget(m, def, allies, def.aggroRadius);
    m.targetId = target?.id ?? null;
  }

  if (def.support) updateSupport(state, m, def, dt, !!target);
  if (target && def.slam && startGroundSlam(state, m, def, dt)) return;
  if (target && def.beam && startBeam(state, m, def, target, dt)) return;
  if (target && def.selfDestruct && startBlast(state, m, def, target, dist(m, target) <= def.selfDestruct.triggerRange)) return;

  if (target) {
    if (closeIn(state, m, def, target, dt)) monsterStrike(state, m, def, target);
    return;
  }

  // Lang thang quanh nhà
  if (m.wanderWait > 0) {
    m.wanderWait -= dt;
    m.moving = false;
    return;
  }
  if (moveToward(state, m, m.wanderX, m.wanderZ, def.moveSpeed * MONSTER.wanderSpeedRatio, dt, MONSTER.homeTolerance)) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * m.wander;
    m.wanderX = m.homeX + Math.cos(a) * r;
    m.wanderZ = m.homeZ + Math.sin(a) * r;
    m.wanderWait = MONSTER.wanderPauseMin + Math.random() * (MONSTER.wanderPauseMax - MONSTER.wanderPauseMin);
  }
}

// Quái Fog Raid: tiến về Đài; gặp Trưởng làng/lính trong tầm phát hiện thì đánh (đuổi tối đa RAID.chaseRadius),
// bị Vệ Binh khiêu khích vẫn theo; bỏ qua dân làng và mọi công trình làng. Không ngủ đông, không về nhà.
function updateRaidMonster(state, m, def, dt) {
  if (m.raidRetreat) {
    // Soft-Fail: rút ra ngoài cửa rồi biến mất (raid.js gỡ khi tới nơi hoặc hết giờ)
    m.targetId = null;
    if (moveToward(state, m, m.homeX, m.homeZ, def.moveSpeed, dt, 1)) m.raidGone = true;
    return;
  }
  const fighter = (e) => isTargetableAlly(state, e) && kindOf(e) !== 'villager';
  let target = findEntity(state, m.targetId);
  m.reaggroTimer = Math.max(0, (m.reaggroTimer ?? 0) - dt);
  if (target && target.type !== 'altar') {
    if (!fighter(target)) target = null;
    else if (dist(m, target) > RAID.chaseRadius) {
      // Bỏ đuổi: phớt lờ phe ta một lúc, đi thẳng về Đài (không bị thả diều chạy vòng mãi)
      target = null;
      m.reaggroTimer = RAID.reaggroDelay;
    }
  }
  if (m.tauntTimer > 0) {
    const taunter = findEntity(state, m.tauntId);
    if (fighter(taunter)) target = taunter; // khiêu khích của Vệ Binh vẫn có tác dụng
  }
  if (!target || target.type === 'altar') {
    const near = m.reaggroTimer > 0 ? null : pickAllyTarget(m, def, [state.chief, ...state.entities].filter(fighter), def.aggroRadius);
    target = near ?? getAltar(state);
  }
  m.targetId = target.id;
  if (def.support) updateSupport(state, m, def, dt, true); // quái raid luôn đang giao chiến
  if (def.slam && startGroundSlam(state, m, def, dt)) return; // có phe ta trong vòng đập (cả lúc đang đánh Đài)
  const fence = fenceToBash(state, m, target);
  if (fence) {
    bashFence(state, m, def, fence, dt);
    return;
  }
  const isAltar = target.type === 'altar';
  if (!isAltar) {
    if (def.selfDestruct && startBlast(state, m, def, target, dist(m, target) <= def.selfDestruct.triggerRange)) return;
    if (closeIn(state, m, def, target, dt)) monsterStrike(state, m, def, target);
    return;
  }
  // Đánh Đài: mọi quái (cả quái đánh xa) đứng sát thân Đài — bắn Đài từ xa thì đứng ngoài tầm đội hình giữ Đài, kéo raid mãi
  const reach = RAID.altarReach;
  if (def.selfDestruct && startBlast(state, m, def, target, dist(m, target) <= reach + 0.3)) return;
  const inRange = moveToward(state, m, target.x, target.z, def.moveSpeed, dt, reach);
  const d = dist(m, target);
  if (isAltar && d < RAID.altarMinDistance && d > 1e-3) {
    // Đài là khối đá: quái bị đồng bọn chen vào cũng không đứng lọt vào giữa Đài
    m.x = target.x + ((m.x - target.x) / d) * RAID.altarMinDistance;
    m.z = target.z + ((m.z - target.z) / d) * RAID.altarMinDistance;
  }
  if (!(inRange || d <= reach)) return;
  faceDirection(state, m, target.x - m.x, target.z - m.z);
  if (m.cooldown <= 0) {
    attack(state, m, target, def.damage * monsterDmgMul(state, m));
    m.cooldown = def.attackInterval;
  }
}

// Quái raid ở ngoài vành đá muốn vào làng (mục tiêu ở trong) mà cửa của nó bị bịt: đi vòng tới cửa mở gần nhất
// nếu đường vòng ≤ FENCE.bashDetourMax, không thì đập Hàng Rào. Quyết định lưu trên quái, chỉ tính lại khi rào đổi.
function fenceToBash(state, m, target) {
  if (fenceMask === 0) return null;
  if (Math.hypot(m.x, m.z) < RING.radius) return null;
  if (Math.hypot(target.x, target.z) >= RING.radius) {
    m.bashMask = undefined; // đang đuổi phe ta ở ngoài vành đá: quyết định lại từ chỗ đứng mới khi quay về đánh Đài
    return null;
  }
  if (m.bashMask !== fenceMask || (m.bashFenceId && !aliveFence(state, m.bashFenceId))) decideBash(state, m);
  return m.bashFenceId ? aliveFence(state, m.bashFenceId) : null;
}

function aliveFence(state, id) {
  const f = findEntity(state, id);
  return f?.status === 'ALIVE' ? f : null;
}

function decideBash(state, m) {
  m.bashMask = fenceMask;
  m.bashFenceId = null;
  let open = Infinity;
  let closed = null;
  for (const g of GATES) {
    const d = outsideGateDistance(m.x, m.z, g);
    if (((fenceMask >> g.index) & 1) === 0) open = Math.min(open, d);
    else if (!closed || d < closed.d) closed = { g, d };
  }
  if (open <= FENCE.bashDetourMax || !closed) return;
  const fence = state.entities.find((e) => e.type === 'fence' && e.status === 'ALIVE' && e.gate === closed.g.index);
  m.bashFenceId = fence?.id ?? null;
  m.bashLat ??= (Math.random() * 2 - 1) * FENCE.bashLateral; // dàn ngang trước mặt rào
}

// Đứng ở mặt ngoài Hàng Rào và đập
function bashFence(state, m, def, fence, dt) {
  const p = gatePoint(GATES[fence.gate], FENCE.bashRadial, m.bashLat ?? 0);
  const arrived = moveToward(state, m, p.x, p.z, def.moveSpeed, dt, FENCE.bashReach);
  const near = arrived || Math.hypot(p.x - m.x, p.z - m.z) <= FENCE.bashReach * 2;
  if (def.selfDestruct && startBlast(state, m, def, fence, near)) return; // Bọ Nổ: nổ ngay trước rào
  if (!near) return;
  m.moving = false;
  faceDirection(state, m, fence.x - m.x, fence.z - m.z);
  if (m.cooldown <= 0) {
    attack(state, m, fence, def.damage * monsterDmgMul(state, m));
    m.cooldown = def.attackInterval;
  }
}

// ---------- Chòi Canh Tinh Thể ----------

// Bắn tia vào quái gần nhất trong tầm (không bắn quái đang bị sương che / ngủ đông / rút lui). Không chí mạng.
function updateWatchtowers(state, dt) {
  let monsters = null;
  for (const t of state.entities) {
    if (t.type !== 'watchtower') continue;
    t.cooldown = Math.max(0, (t.cooldown ?? 0) - dt);
    if (t.cooldown > 0) continue;
    monsters ??= aliveMonsters(state).filter((m) => !isFogged(state, m.x, m.z) && !ENTITIES[m.type].boss); // Chòi Canh không bắn Boss
    const target = nearest(t, monsters, WATCHTOWER.range);
    if (!target) continue;
    const tier = t.coreTier ?? 1;
    const p = {
      sourceId: t.id, targetId: target.id, damage: WATCHTOWER.damage * WEAPON_TIERS[tier - 1].damageMul, crit: false,
      style: 'beam', tier, height: WATCHTOWER.launchHeight, dist0: dist(t, target), x: t.x, z: t.z,
    };
    if (tier >= WATCHTOWER.splashFromTier) p.splash = { radius: WATCHTOWER.splashRadius, mul: WATCHTOWER.splashMul };
    if (tier >= WATCHTOWER.slowFromTier) p.slow = { mul: WATCHTOWER.slowMul, seconds: WATCHTOWER.slowSeconds };
    state.projectiles.push(p);
    state.events.push({ type: 'towerShot', id: t.id, tier, x: t.x, z: t.z });
    t.cooldown = WATCHTOWER.attackInterval;
  }
}

function respawnMonster(state, m) {
  m.status = 'ALIVE';
  m.hp = maxHpOf(m);
  m.x = m.homeX;
  m.z = m.homeZ;
  m.cooldown = 0;
  m.returning = false;
  m.targetId = null;
  Object.assign(m, { stunTimer: 0, shred: 0, shredTimer: 0, tauntId: null, tauntTimer: 0, slowTimer: 0, blastWindup: 0, burstTimer: 0, wardTimer: 0 });
  if (ENTITIES[m.type].boss) Object.assign(m, freshBossFields(ENTITIES[m.type]));
  state.events.push({ type: 'respawn', id: m.id, boss: !!ENTITIES[m.type].boss, x: m.x, z: m.z });
}

// ---------- AI chống thả diều & 5 loại quái mới (sau 1.3) ----------

// Đòn đánh của quái vào mục tiêu đã trong tầm
function monsterStrike(state, m, def, target) {
  faceDirection(state, m, target.x - m.x, target.z - m.z);
  if (m.cooldown > 0) return;
  attack(state, m, target, def.damage * monsterDmgMul(state, m));
  m.cooldown = def.attackInterval;
}

// Chọn phe ta để nhắm: gần nhất trong tầm; quái ignoreFrontline ưu tiên Trưởng làng / lính hàng sau.
function pickAllyTarget(m, def, allies, radius) {
  if (def.ignoreFrontline) {
    const soft = nearest(m, allies.filter((e) => kindOf(e) === 'chief' || ENTITIES[e.type].row === 'back'), radius);
    if (soft) return soft;
  }
  return nearest(m, allies, radius);
}

// Tiến tới mục tiêu phe ta (true = trong tầm đánh). Đánh xa (keepDistance): lùi giữ khoảng cách. Cận chiến: lướt (leap) /
// lao vồ (MONSTER.lunge) khi tới gần, bọc sườn khi ≥ 2 con cùng nhắm 1 mục tiêu. Mọi bước đi qua stepToward (vành đá chặn).
function closeIn(state, m, def, target, dt) {
  const d = dist(m, target);
  // Quái đánh xa tiến tới sát mép khoảng cách giữ (không đứng ở rìa tầm bắn — ngoài tầm Trưởng làng đứng yên thì kéo mãi)
  const stop = def.keepDistance ? Math.min(def.range, def.keepDistance + MONSTER.kiteStandOff) : def.range * SQUAD.approachRangeRatio;
  if (def.keepDistance) {
    if (d < def.keepDistance && d > 1e-3) {
      const back = def.keepDistance - d + 0.5;
      const bx = m.x + ((m.x - target.x) / d) * back;
      const bz = m.z + ((m.z - target.z) / d) * back;
      // Quái trại không lùi ra sát mép dây xích (lùi quá thì phải về trại, hồi máu → không bị đẩy lui mãi)
      const leashOk = m.raid || Math.hypot(bx - m.homeX, bz - m.homeZ) <= def.leashRadius - MONSTER.kiteLeashMargin;
      if (leashOk) {
        moveToward(state, m, bx, bz, def.moveSpeed, dt);
        return d <= def.range;
      }
    }
    if (d <= stop) {
      m.moving = false;
      return true;
    }
    return moveToward(state, m, target.x, target.z, def.moveSpeed, dt, stop) || d <= def.range;
  }
  if (m.burstTimer <= 0 && !def.boss) startBurst(state, m, def, d);
  if (m.burstTimer > 0) return moveToward(state, m, target.x, target.z, m.burstSpeed, dt, stop) || dist(m, target) <= def.range;
  const aim = flankAim(m, target, d);
  if (aim) {
    moveToward(state, m, aim.x, aim.z, def.moveSpeed, dt);
    return dist(m, target) <= def.range;
  }
  return moveToward(state, m, target.x, target.z, def.moveSpeed, dt, stop) || d <= def.range;
}

// Lướt áp sát (leap, Dơi Sóng Âm) hoặc lao vồ (mọi quái cận chiến không phải Boss): tốc độ tạm thời trong burstTimer
function startBurst(state, m, def, d) {
  const leap = def.leap;
  if (leap && m.leapCooldown <= 0 && d <= leap.triggerRange && d > def.range + 0.5) {
    m.burstTimer = leap.seconds;
    m.burstSpeed = leap.distance / leap.seconds;
    m.leapCooldown = leap.cooldown;
    state.events.push({ type: 'monsterLeap', id: m.id, x: m.x, z: m.z });
    return;
  }
  const L = MONSTER.lunge;
  if (def.attackStyle === 'melee' && m.lungeCooldown <= 0 && d <= L.range && d > def.range) {
    m.burstTimer = L.seconds;
    m.burstSpeed = def.moveSpeed * L.speedMul;
    m.lungeCooldown = L.cooldown;
  }
}

// Phía bọc sườn của từng quái cận chiến (luân phiên +1 / −1 theo thứ tự trong state) khi ≥ 2 con cùng nhắm 1 mục tiêu
function computeFlankSides(state) {
  flankSides.clear();
  const byTarget = new Map();
  for (const m of state.entities) {
    if (!m.targetId || m.status !== 'ALIVE' || m.asleep || m.returning || m.raidRetreat) continue;
    const def = ENTITIES[m.type];
    if (def.kind !== 'monster' || def.keepDistance || def.boss) continue;
    if (!byTarget.has(m.targetId)) byTarget.set(m.targetId, []);
    byTarget.get(m.targetId).push(m.id);
  }
  for (const ids of byTarget.values()) if (ids.length >= 2) ids.forEach((id, i) => flankSides.set(id, i % 2 ? -1 : 1));
}

// Điểm nhắm đã xoay ±flank.angleDeg quanh quái (hướng đi lệch khỏi đường thẳng tới mục tiêu); null = đi thẳng
function flankAim(m, target, d) {
  const side = flankSides.get(m.id);
  if (!side || d <= MONSTER.flank.minDistance || target.type === 'altar') return null;
  // Khác phía vành đá: để stepToward dẫn qua cửa như thường
  if ((Math.hypot(m.x, m.z) < RING.radius) !== (Math.hypot(target.x, target.z) < RING.radius)) return null;
  const a = (side * MONSTER.flank.angleDeg * Math.PI) / 180;
  const dx = target.x - m.x;
  const dz = target.z - m.z;
  return { x: m.x + dx * Math.cos(a) - dz * Math.sin(a), z: m.z + dx * Math.sin(a) + dz * Math.cos(a) };
}

// Bọ Nổ: máu dưới ngưỡng hoặc đã áp sát (near) → đứng gồng, hiện vòng đỏ (true = đã bắt đầu gồng)
function startBlast(state, m, def, target, near) {
  const sd = def.selfDestruct;
  if (!near && m.hp / maxHpOf(m) >= sd.hpRatio) return false;
  const structure = target.type === 'altar' || target.type === 'fence';
  Object.assign(m, { blastWindup: sd.windupSeconds, blastX: m.x, blastZ: m.z, blastStructureId: structure ? target.id : null });
  m.moving = false;
  m.burstTimer = 0;
  state.events.push({ type: 'blastWindup', id: m.id, x: m.x, z: m.z });
  return true;
}

// Hết giờ gồng: phe ta trong vòng nhận sát thương (qua Giáp, khiên Tù Và; Giày Lướt né), công trình đang bị đánh cũng trúng
function selfDestruct(state, m) {
  const sd = ENTITIES[m.type].selfDestruct;
  const damage = sd.damage * monsterDmgMul(state, m);
  const victims = slamVictims(state, m.blastX, m.blastZ, sd.radius);
  for (const v of victims) applyDamage(state, v, damage, m);
  const structure = findEntity(state, m.blastStructureId);
  if (structure && structure.status === 'ALIVE') applyDamage(state, structure, damage, m);
  state.events.push({ type: 'selfDestruct', id: m.id, x: m.blastX, z: m.blastZ, radius: sd.radius, hits: victims.length });
  killMonster(state, m, null, { selfDestruct: true });
}

// Pháp Sư Sương Mù: đang giao chiến thì mỗi interval giây hồi máu + cộng Giáp tạm cho quái khác trong vòng (không hồi Boss)
function updateSupport(state, m, def, dt, engaged) {
  const sp = def.support;
  m.supportTimer = Math.max(0, (m.supportTimer ?? sp.interval) - dt);
  if (m.supportTimer > 0 || !engaged) return;
  const allies = aliveMonsters(state).filter((o) => o !== m && !ENTITIES[o.type].boss && dist(o, m) <= sp.radius);
  if (allies.length === 0) return; // chờ tới khi có đồng bọn trong vòng
  for (const o of allies) {
    heal(state, o, maxHpOf(o) * sp.healRatio);
    o.wardTimer = sp.armorSeconds; // đặt lại, không cộng dồn
    o.wardArmor = sp.armor;
  }
  m.supportTimer = sp.interval;
  state.events.push({ type: 'mistWard', id: m.id, x: m.x, z: m.z, radius: sp.radius, count: allies.length });
}

// ---------- Tiểu Boss: đập đất ----------

// Đang giao chiến: đếm hồi chiêu; tới giờ mà có đồng minh trong vòng đập thì bắt đầu gồng (true = đã bắt đầu)
function startGroundSlam(state, m, def, dt) {
  m.slamTimer = Math.max(0, m.slamTimer - dt);
  if (m.slamTimer > 0) return false;
  const r = def.slam.radius;
  if (!slamVictims(state, m.x, m.z, r).length) return false; // chờ tới khi có ai lại gần
  m.slamWindup = def.slam.windupSeconds;
  m.slamX = m.x;
  m.slamZ = m.z;
  m.moving = false;
  state.events.push({ type: 'slamWindup', id: m.id, x: m.x, z: m.z });
  return true;
}

function slamVictims(state, x, z, r) {
  return [state.chief, ...state.entities].filter((e) => isTargetableAlly(state, e) && Math.hypot(e.x - x, e.z - z) <= r);
}

// Hết giờ gồng: mọi đồng minh còn trong vòng nhận sát thương (qua Giáp, khiên Tù Và) rồi bị đẩy lùi ra ngoài
function groundSlam(state, m) {
  const { radius, damage, knockback, cooldown } = ENTITIES[m.type].slam;
  const victims = slamVictims(state, m.slamX, m.slamZ, radius);
  for (const v of victims) {
    applyDamage(state, v, damage * monsterDmgMul(state, m), m);
    if (v.status !== 'ALIVE') continue; // lính chết / Trưởng làng ngất: không đẩy
    if ((v.immuneTimer ?? 0) > 0) continue; // đang lướt (Giày Lướt): miễn đẩy lùi
    let dx = v.x - m.slamX;
    let dz = v.z - m.slamZ;
    const d = Math.hypot(dx, dz);
    if (d < 0.01) {
      dx = 1;
      dz = 0;
    } else {
      dx /= d;
      dz /= d;
    }
    const steps = Math.ceil(knockback / RING.sweepStep); // đẩy từng bước ngắn để không xuyên vách đá
    for (let i = 0; i < steps; i++) slideMove(v, v.x + (dx * knockback) / steps, v.z + (dz * knockback) / steps);
  }
  m.slamTimer = cooldown;
  state.events.push({ type: 'groundSlam', id: m.id, x: m.slamX, z: m.slamZ, hits: victims.length });
}

// ---------- Boss Vùng: tia quạt + gọi bọ ----------

// Tới giờ mà mục tiêu trong tầm tia: khóa hướng quạt về phía mục tiêu rồi gồng (true = đã bắt đầu)
function startBeam(state, m, def, target, dt) {
  m.beamTimer = Math.max(0, m.beamTimer - dt);
  if (m.beamTimer > 0) return false;
  const d = dist(m, target);
  if (d > def.beam.length) return false; // chờ mục tiêu vào tầm
  m.beamWindup = def.beam.windupSeconds;
  m.beamX = m.x;
  m.beamZ = m.z;
  m.beamDirX = d > 0.01 ? (target.x - m.x) / d : 0;
  m.beamDirZ = d > 0.01 ? (target.z - m.z) / d : 1;
  m.moving = false;
  faceDirection(state, m, m.beamDirX, m.beamDirZ);
  state.events.push({ type: 'beamWindup', id: m.id, x: m.x, z: m.z });
  return true;
}

// Đồng minh nằm trong hình quạt (tâm, hướng, độ dài, góc)
function inBeamFan(e, m, beam) {
  const dx = e.x - m.beamX;
  const dz = e.z - m.beamZ;
  const d = Math.hypot(dx, dz);
  if (d > beam.length) return false;
  if (d < 0.01) return true;
  const cos = (dx * m.beamDirX + dz * m.beamDirZ) / d;
  return cos >= Math.cos((beam.angleDeg * Math.PI) / 360);
}

function beamSweep(state, m) {
  const beam = ENTITIES[m.type].beam;
  const victims = [state.chief, ...state.entities].filter((e) => isTargetableAlly(state, e) && inBeamFan(e, m, beam));
  for (const v of victims) applyDamage(state, v, beam.damage * monsterDmgMul(state, m), m);
  m.beamTimer = beam.cooldown;
  state.events.push({ type: 'beamSweep', id: m.id, x: m.beamX, z: m.beamZ, dirX: m.beamDirX, dirZ: m.beamDirZ, hits: victims.length });
}

// Máu tụt qua mốc nào chưa gọi thì gọi bọ (một đòn qua nhiều mốc → gọi đủ các lượt)
function checkSummons(state, m, def) {
  const { thresholds, count, type, level, radius } = def.summon;
  const ratio = m.hp / maxHpOf(m);
  while (m.summonStage < thresholds.length && ratio <= thresholds[m.summonStage]) {
    m.summonStage += 1;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      pendingSummons.push({
        spawn: { type, level, respawn: false, wander: 1, x: m.x + Math.cos(a) * radius, z: m.z + Math.sin(a) * radius },
        summonerId: m.id, homeX: m.homeX, homeZ: m.homeZ, targetId: m.targetId,
      });
    }
    state.events.push({ type: 'bossSummon', id: m.id, stage: m.summonStage, count, x: m.x, z: m.z });
  }
}

// Thêm bọ vừa gọi vào state (sau vòng lặp thực thể)
function flushSummons(state) {
  for (const p of pendingSummons.splice(0)) {
    const e = addEntity(state, { ...p.spawn, id: newId(state, p.spawn.type) });
    Object.assign(e, { summonerId: p.summonerId, homeX: p.homeX, homeZ: p.homeZ, targetId: p.targetId });
  }
}

// Boss chết / về hang: bọ đã gọi biến mất (không rơi đồ) — gỡ khỏi state ở đầu frame sau
function despawnSummons(state, bossId) {
  for (const e of state.entities) {
    if (e.summonerId !== bossId || e.status === 'DEAD') continue;
    e.status = 'DEAD';
    e.targetId = null;
    clearReferencesTo(state, e.id);
    state.events.push({ type: 'summonFaded', id: e.id, x: e.x, z: e.z });
  }
  for (let i = pendingSummons.length - 1; i >= 0; i--) if (pendingSummons[i].summonerId === bossId) pendingSummons.splice(i, 1);
}

// ---------- Tách đơn vị chồng nhau ----------

function separate(state) {
  const units = [state.chief, ...state.entities].filter((e) => e.status === 'ALIVE' && isUnit(e) && !e.asleep);
  for (let i = 0; i < units.length; i++) {
    for (let j = i + 1; j < units.length; j++) {
      const a = units[i];
      const b = units[j];
      const minD = SQUAD.separationRadius * ((ENTITIES[a.type].scale ?? 1) + (ENTITIES[b.type].scale ?? 1)) * 0.5;
      let dx = b.x - a.x;
      let dz = b.z - a.z;
      let d = Math.hypot(dx, dz);
      if (d >= minD) continue;
      if (d < 1e-4) {
        dx = Math.random() - 0.5;
        dz = Math.random() - 0.5;
        d = Math.hypot(dx, dz);
      }
      const push = minD - d;
      const nx = dx / d;
      const nz = dz / d;
      // Trưởng làng không bị đẩy — người chơi điều khiển ông
      const aShare = a === state.chief ? 0 : b === state.chief ? 1 : 0.5;
      a.x -= nx * push * aShare;
      a.z -= nz * push * aShare;
      b.x += nx * push * (1 - aShare);
      b.z += nz * push * (1 - aShare);
    }
  }
}

// ---------- Lệnh rời rạc ----------

export function handleCommand(state, cmd) {
  if (cmd.type === 'HORN') {
    blowHorn(state);
    return;
  }
  if (cmd.type === 'SET_SQUAD_STANCE') {
    setStance(state, cmd.stance);
    return;
  }
  if (cmd.type === 'SET_HOLD_ANCHOR') {
    moveHoldAnchor(state, cmd.x, cmd.z);
    return;
  }
  if (cmd.type === 'DASH') {
    const reason = skillBlockReason(state, 'dash');
    if (reason) skillRefused(state, 'dash', reason);
    else dashRequest = { aimX: cmd.aimX, aimZ: cmd.aimZ }; // bắt đầu ở updateChief (cần trục WASD của frame)
    return;
  }
  if (cmd.type === 'TOTEM') {
    plantTotem(state);
    return;
  }
  if (cmd.type !== 'REVIVE') return;
  const unit = findEntity(state, cmd.unitId);
  if (!unit || kindOf(unit) !== 'soldier' || unit.status !== 'DEAD') return;
  if (state.raidActive) {
    state.events.push({ type: 'reviveFailed', reason: 'raid' });
    return;
  }
  if ((state.items.reviveCrystal ?? 0) <= 0) {
    state.events.push({ type: 'reviveFailed', reason: 'noItem' });
    return;
  }
  const altar = getAltar(state);
  state.items.reviveCrystal -= 1;
  unit.status = 'ALIVE';
  unit.hp = maxHpOf(unit);
  unit.x = altar.x + SQUAD.reviveOffset.x;
  unit.z = altar.z + SQUAD.reviveOffset.z;
  unit.cooldown = 0;
  unit.targetId = null;
  state.events.push({ type: 'revive', id: unit.id });
}

// ---------- Vòng cập nhật ----------

export function updateCombat(state, dt, axis) {
  const c = state.chief;
  for (const f of state.entities.filter((e) => e.type === 'fence' && e.status === 'DEAD')) removeEntity(state, f.id);
  // Bọ do Boss gọi ra đã chết / biến mất: gỡ hẳn (không hồi lại)
  for (const b of state.entities.filter((e) => e.summonerId && e.status === 'DEAD')) removeEntity(state, b.id);
  fenceMask = computeFenceMask(state);
  c.hornCooldown = Math.max(0, c.hornCooldown - dt);
  c.dashCooldown = Math.max(0, (c.dashCooldown ?? 0) - dt);
  c.totemCooldown = Math.max(0, (c.totemCooldown ?? 0) - dt);
  c.immuneTimer = Math.max(0, (c.immuneTimer ?? 0) - dt);
  c.slowTimer = Math.max(0, (c.slowTimer ?? 0) - dt);
  state.hornRecallTimer = Math.max(0, state.hornRecallTimer - dt);
  tickShield(c, dt);
  for (const e of state.entities) if (kindOf(e) === 'soldier') tickShield(e, dt);
  checkPriorityRange(state);
  updateCampSleep(state);
  updateChief(state, dt, axis);
  const slots = formationSlots(state);
  computeFlankSides(state);
  for (const e of state.entities) {
    const k = kindOf(e);
    if (k === 'soldier') updateSoldier(state, e, dt, slots);
    else if (k === 'monster') updateMonster(state, e, dt);
  }
  flushSummons(state);
  updateWatchtowers(state, dt);
  updateProjectiles(state, dt);
  regenerate(state, dt);
  updateTotem(state, dt);
  separate(state);
  clampToMap(state.chief);
  for (const e of state.entities) if (isUnit(e)) clampToMap(e);
  // Lực tách đơn vị có thể đẩy ai đó vào vành đá → đẩy ra chỗ trống gần nhất
  pushOutOfRock(state.chief);
  for (const e of state.entities) if (isUnit(e) && e.status === 'ALIVE') pushOutOfRock(e, closedGatesFor(e));
  depositCarried(state);
}

// ---------- Diễn hoạt mesh (CLAUDE.md mục 3.4) ----------

// Đọc sự kiện của frame: tấn công → lao người + kéo giãn; trúng đòn → chớp trắng + đẩy lùi.
function readAnimationEvents(state) {
  for (const ev of state.events) {
    if (ev.type === 'attack') {
      const mesh = meshes.get(ev.sourceId);
      const source = findEntity(state, ev.sourceId);
      const target = findEntity(state, ev.targetId);
      if (!mesh || !source || !target) continue;
      const d = dist(source, target) || 1;
      const reach = ev.style === 'melee' ? FX.lungeDistance : FX.castLungeDistance;
      mesh.userData.lunge = { t: 0, dx: ((target.x - source.x) / d) * reach, dz: ((target.z - source.z) / d) * reach };
      if (mesh.userData.anim) mesh.userData.anim.attackT = 0;
    } else if (ev.type === 'damage') {
      const mesh = meshes.get(ev.targetId);
      const source = findEntity(state, ev.sourceId);
      if (!mesh) continue;
      mesh.userData.flash = FX.flashSeconds;
      if (source) {
        const d = Math.hypot(ev.x - source.x, ev.z - source.z) || 1;
        const k = FX.knockbackDistance;
        mesh.userData.knock = { t: 0, dx: ((ev.x - source.x) / d) * k, dz: ((ev.z - source.z) / d) * k };
      }
    }
  }
}

// Chớp trắng thân + vũ khí; hết chớp thì trả vũ khí về màu phát sáng theo bậc.
// weaponGlow: hệ số phát sáng vũ khí theo giờ (ban đêm sáng hơn, NIGHT_LIGHTS.weaponGlowShare), nhân nhịp "thở" theo id.
function applyEmissive(state, mesh, e, flashing, weaponGlow = { mul: 1, night: 0 }) {
  const shielded = (e.shield ?? 0) > 0;
  mesh.material.emissive.setHex(flashing ? 0xffffff : shielded ? FX.shieldTint : 0x000000);
  mesh.material.emissiveIntensity = flashing ? 1 : FX.shieldTintIntensity;
  const weapon = mesh.children.find((c) => c.userData.role === 'weapon');
  if (!weapon) return;
  const tierColor = weaponTierInfo(state, e).emissive;
  weapon.userData.baseEmissive = tierColor ?? 0x000000;
  weapon.material.emissive.setHex(flashing ? 0xffffff : weapon.userData.baseEmissive);
  weapon.material.emissiveIntensity = flashing ? 1 : weaponGlow.mul * breathe(e.id, state.time, weaponGlow.night);
}

// Dân đang mang hàng về điểm tập kết: hiện icon nguyên liệu trên đầu (mỗi loại tạo 1 lần rồi dùng lại).
function updateCarryIcon(mesh, e) {
  const ud = mesh.userData;
  ud.icons ??= {};
  const res = e.carryAmount > 0 ? e.carryRes : null;
  if (res && !ud.icons[res]) {
    const icon = createSpriteMesh(RESOURCE_ICONS[res], { billboard: false, castShadow: false });
    icon.position.set(0, ENTITIES[e.type].carryIconHeight ?? HAUL.iconHeight, SPRITE.weaponLayerOffset);
    icon.scale.setScalar(HAUL.iconScale);
    icon.userData.entityId = e.id;
    icon.userData.role = 'icon';
    mesh.add(icon);
    ud.icons[res] = icon;
  }
  for (const [r, icon] of Object.entries(ud.icons)) icon.visible = r === res;
}

// Đồng hồ diễn hoạt của mesh (M6 đợt 6D): quãng đã đi, đánh, chết, ngất, gồng chiêu Boss — chỉ ở userData.
function advanceAnim(state, e, a, gameDt) {
  if (e.moving) a.walked += Math.hypot(e.x - a.lastX, e.z - a.lastZ);
  a.lastX = e.x;
  a.lastZ = e.z;
  if (a.attackT != null) a.attackT += gameDt;
  if (e.status === 'DEAD') {
    if (a.lastStatus !== 'DEAD' && a.deathT == null) a.deathT = 0;
    else if (a.deathT == null) a.deathT = Infinity; // đã chết từ trước (tải save): không diễn lại
    else a.deathT += gameDt;
  } else {
    a.deathT = null;
  }
  if (e.status === 'FAINTED') a.faintT = a.faintT == null ? 0 : a.faintT + gameDt;
  else a.faintT = null;
  const winding = kindOf(e) === 'monster' && bossWindingUp(e);
  if (a.winding && !winding) a.attackT = ANIM.attack[0]; // hết gồng → vào thẳng khung ra đòn (đập đất / quét tia)
  a.winding = winding;
  a.lastStatus = e.status;
  return winding;
}

const GRIP_PX = { x: 24.5 - 16, y: 32 - 21.5 }; // nắm tay trên sprite vũ khí 32×32, tính từ chân giữa (px)

// Áp khung lên mesh: đổi material.map, đặt vũ khí con theo nắm tay (xoay quanh nắm tay), mức tan Bayer.
function applyFrame(mesh, f) {
  const ud = mesh.userData;
  const tex = ud.frames?.[f.set]?.[f.index] ?? ud.frames?.idle?.[0];
  if (tex && mesh.material.map !== tex) mesh.material.map = tex;
  const glow = ud.frames?.glow?.[f.set]?.[f.index];
  if (glow) mesh.material.userData.glowMap.value = glow; // ảnh phát sáng Bloom theo khung (frames.glow)
  mesh.material.userData.dissolve.value = f.dissolve;
  mesh.castShadow = f.dissolve === 0; // đang tan thì bóng không theo được lốm đốm → tắt bóng
  if (ud.weapon === undefined) ud.weapon = mesh.children.find((c) => c.userData.role === 'weapon') ?? null;
  const weapon = ud.weapon;
  if (!weapon) return;
  weapon.visible = !f.hideWeapon;
  const { dx, dy, rot } = f.grip;
  const c = Math.cos(rot);
  const sn = Math.sin(rot);
  const bx = (GRIP_PX.x + dx) / PIXELS_PER_METER;
  const by = (GRIP_PX.y - dy) / PIXELS_PER_METER;
  const gx = GRIP_PX.x / PIXELS_PER_METER;
  const gy = GRIP_PX.y / PIXELS_PER_METER;
  weapon.position.x = bx - (gx * c - gy * sn);
  weapon.position.y = by - (gx * sn + gy * c);
  weapon.rotation.z = rot;
}

// Đơn vị đã bị gỡ khỏi state diễn nốt khung chết rồi tan, xong mới gỡ mesh.
function updateCorpses(state, gameDt) {
  for (const [id, mesh] of corpses) {
    const a = mesh.userData.anim;
    a.deathT += gameDt;
    const f = pickFrame({ id, status: 'DEAD' }, a, state.time);
    if (f.done) {
      releaseSpriteMesh(mesh);
      corpses.delete(id);
      continue;
    }
    mesh.position.y = 0;
    mesh.rotation.z = 0;
    applyFrame(mesh, f);
  }
}

// gameDt: lao người/đẩy lùi đứng yên khi hit-stop. realDt: chớp trắng vẫn chạy trong hit-stop.
export function syncUnitMeshes(state, gameDt = 0, realDt = 0) {
  syncUnitLifecycle(state);
  readAnimationEvents(state);
  updateCorpses(state, gameDt);
  const light = dayLight(clockTime(state));
  const weaponGlow = { mul: 1 + (light.glow - 1) * NIGHT_LIGHTS.weaponGlowShare, night: light.night };
  for (const e of [state.chief, ...state.entities]) {
    const mesh = meshes.get(e.id);
    if (!mesh) continue;
    const ud = mesh.userData;
    const def = ENTITIES[e.type];
    const alive = e.status !== 'DEAD';
    const winding = advanceAnim(state, e, ud.anim, gameDt);
    const ctx = { swing: def.swing, windingUp: winding, hasWork: !!ud.frames?.carry };
    if (ctx.hasWork && e.phase === 'GATHER') ctx.resource = findEntity(state, e.nodeId)?.resource;
    const f = pickFrame(e, ud.anim, state.time, ctx);
    // Quái ngủ đông hoặc bị sương che thì ẩn (không chọn được, không đổ bóng lộ vị trí)
    const hidden = kindOf(e) === 'monster' && (e.asleep || isFogged(state, e.x, e.z));
    mesh.visible = !hidden && (alive || (ud.anim.deathT !== Infinity && !f.done));
    if (!alive) {
      ud.lunge = ud.knock = null;
      ud.flash = 0;
      if (mesh.visible) {
        mesh.position.set(e.x, 0, e.z);
        mesh.rotation.z = 0;
        mesh.scale.set(e.facing * ud.baseScale, ud.baseScale, ud.baseScale);
        applyEmissive(state, mesh, e, false, weaponGlow);
        applyFrame(mesh, f);
      }
      continue;
    }
    const base = ud.baseScale;
    const phase = state.time * SPRITE.bobSpeed;

    let ox = 0;
    let oz = 0;
    let stretch = 0;
    let squash = 0;
    if (ud.lunge) {
      ud.lunge.t += gameDt;
      const s = Math.sin(Math.PI * Math.min(1, ud.lunge.t / FX.lungeSeconds));
      ox += ud.lunge.dx * s;
      oz += ud.lunge.dz * s;
      stretch = s;
      if (ud.lunge.t >= FX.lungeSeconds) ud.lunge = null;
    }
    if (ud.knock) {
      ud.knock.t += gameDt;
      const k = 1 - Math.min(1, ud.knock.t / FX.knockbackSeconds);
      ox += ud.knock.dx * k;
      oz += ud.knock.dz * k;
      squash = k;
      if (ud.knock.t >= FX.knockbackSeconds) ud.knock = null;
    }
    const flashing = (ud.flash ?? 0) > 0;
    ud.flash = Math.max(0, (ud.flash ?? 0) - realDt);
    applyEmissive(state, mesh, e, flashing, weaponGlow);
    applyFrame(mesh, f);
    if (kindOf(e) === 'villager') updateCarryIcon(mesh, e);

    // Nhún / nghiêng khi đi chồng lên khung đi; ngất thì khung nằm thay cho xoay nghiêng cả sprite
    mesh.position.set(e.x + ox, e.moving ? Math.abs(Math.sin(phase)) * SPRITE.bobHeight : 0, e.z + oz);
    mesh.rotation.z = e.moving && e.status !== 'FAINTED' ? Math.sin(phase) * SPRITE.tiltAngle : 0;
    // ra đòn: kéo giãn (FX.stretch); bị đẩy lùi: bẹt ra (FX.knockSquash) rồi nảy về
    const sx = (1 + (FX.stretch.x - 1) * stretch) * (1 + (FX.knockSquash.x - 1) * squash);
    const sy = (1 + (FX.stretch.y - 1) * stretch) * (1 + (FX.knockSquash.y - 1) * squash);
    mesh.scale.set(e.facing * base * sx, base * sy, base);
  }
}
