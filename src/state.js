// Trạng thái runtime — chỉ dữ liệu thuần, serialize được bằng JSON.
import {
  SAVE_VERSION, CHIEF, CAMERA, ENTITIES, WORLD, RESOURCES, STARTING,
  ZONES, SECTOR_NAMES, ZONE_MONSTERS, CAMP, NODES, FOG, VILLAGE, ORE_MINES, CAGE, CHEST,
  ITEMS, WEAPON_CLASSES, WEAPON_TIERS, CLASS_WEAPON_TIER_DEFAULT, TRAINING, COMMANDER_CLOAK,
  STAR_BREAKTHROUGHS, MONSTER_ARMOR, COMBAT, GOLEM, ANCIENT_TREE, RAID, FENCE, MAP, RELICS,
  HARVEST_HINT, RUINS, UNIT_NAMES, DISCOVERY,
} from './config.js';

function emptyResources() {
  return Object.fromEntries(Object.keys(RESOURCES).map((k) => [k, 0]));
}

// ---------- Khu sương (vùng 1–3 × 4 góc) ----------

const QUARTER = Math.PI / 2;

export function sectorId(zone, quadrant) {
  return `z${zone}-s${quadrant}`;
}

// Vùng (chỉ số ZONES) chứa điểm (x, z); 4 góc vuông của bản đồ thuộc vùng ngoài cùng
export function zoneAt(x, z) {
  const r = Math.hypot(x, z);
  const zone = ZONES.findIndex((zn) => r < zn.outer);
  return zone < 0 ? ZONES.length - 1 : zone;
}

// Khu chứa điểm (x, z): null nếu ở Vùng 0. Góc tính từ +x, ngược chiều kim đồng hồ khi nhìn từ trên (Bắc = -z).
export function sectorOf(x, z) {
  const r = Math.hypot(x, z);
  let zone = ZONES.findIndex((zn) => r < zn.outer);
  if (zone < 0) zone = ZONES.length - 1; // góc vuông ngoài cùng của bản đồ
  if (zone === 0) return null;
  let a = Math.atan2(-z, x);
  if (a < 0) a += Math.PI * 2;
  const quadrant = Math.min(3, Math.floor(a / QUARTER));
  return { zone, quadrant, id: sectorId(zone, quadrant) };
}

export function sectorCenter(zone, quadrant) {
  const zn = ZONES[zone];
  const r = (zn.inner + zn.outer) / 2;
  const a = (quadrant + 0.5) * QUARTER;
  return { x: Math.cos(a) * r, z: -Math.sin(a) * r };
}

// Khoảng cách từ tâm khu (Bệ Đá Cổ) tới điểm xa nhất của khu (Vùng ngoài cùng tính cả góc vuông bản đồ).
// innerMargin: nới mép trong của khu vào phía Đài thêm chừng này mét. world.js dùng làm tầm sóng sương khi thắp / tắt trụ.
export function sectorReach(zone, quadrant, innerMargin = 0) {
  const c = sectorCenter(zone, quadrant);
  const inner = ZONES[zone].inner - innerMargin;
  let reach = 0;
  for (let k = 0; k <= 32; k++) {
    const a = (quadrant + k / 32) * QUARTER;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const outer = zone === ZONES.length - 1 ? MAP.halfSize / Math.max(Math.abs(cos), Math.abs(sin)) : ZONES[zone].outer;
    for (const r of [inner, outer]) reach = Math.max(reach, Math.hypot(cos * r - c.x, -sin * r - c.z));
  }
  return reach;
}

export function sectorName(zone, quadrant) {
  return `${ZONES[zone].name} · ${SECTOR_NAMES[quadrant]}`;
}

// Bệ Đá Cổ + trại quái + mỏ quặng + Lồng Giam + Rương Chiến Lợi Phẩm cho mỗi khu sương
function sectorSpawns() {
  const spawns = [];
  const camps = [];
  for (let zone = 1; zone < ZONES.length; zone++) {
    for (let q = 0; q < 4; q++) {
      const sid = sectorId(zone, q);
      const c = sectorCenter(zone, q);
      const campId = `camp-${sid}`;
      const out = Math.hypot(c.x, c.z);
      spawns.push({ id: `pedestal-${sid}`, type: 'pedestal', x: c.x, z: c.z, sectorId: sid, zone, quadrant: q, campId });
      camps.push({ id: campId, x: c.x, z: c.z, sectorId: sid, asleep: false });
      // Mỏ quặng và Lồng Giam nằm 2 bên bệ theo hướng tiếp tuyến của vòng (vẫn trong cùng khu)
      const ang = (q + 0.5) * QUARTER;
      const tx = -Math.sin(ang);
      const tz = -Math.cos(ang);
      spawns.push({
        id: `mine-${sid}`, type: ORE_MINES.byZone[zone], sectorId: sid,
        x: c.x + tx * ORE_MINES.offset, z: c.z + tz * ORE_MINES.offset,
      });
      spawns.push({
        id: `cage-${sid}`, type: 'cage', sectorId: sid, campId,
        x: c.x - tx * CAGE.offset, z: c.z - tz * CAGE.offset,
      });
      // Rương lệch vào phía trong (hướng về làng), phía đối diện Bọ Chúa
      spawns.push({
        id: `chest-${sid}`, type: 'chest', sectorId: sid, campId, zone,
        x: c.x - (c.x / out) * CHEST.offset, z: c.z - (c.z / out) * CHEST.offset,
      });
      // Bọ Chúa đứng lệch ra phía ngoài bệ, bọ thường vòng quanh
      spawns.push({
        id: `${campId}-lord`, type: 'beetleLord', campId, level: zone, wander: 1, respawn: false,
        x: c.x + (c.x / out) * CAMP.lordOffset, z: c.z + (c.z / out) * CAMP.lordOffset,
      });
      campRing(zone, campId, c).forEach((m) => spawns.push(m));
    }
  }
  spawns.push(...ruinSpawns());
  return { spawns, camps };
}

// Phế tích tái thiết ở Vùng 1 (RUINS.sites), id theo khu: `ruin-z1-s0`… Dùng cả khi migrate save cũ (storage.js).
export function ruinSpawns() {
  return RUINS.sites.map((site) => {
    const s = sectorOf(site.x, site.z);
    return { id: `ruin-${s.id}`, type: site.type, x: site.x, z: site.z, sectorId: s.id };
  });
}

// Quái đứng vòng quanh Bệ Đá Cổ của trại (ZONE_MONSTERS[zone].camp, theo thứ tự chỗ đứng). Dùng cả khi migrate save
// cũ (storage.js): cùng số chỗ → cùng id `camp-…-1…n`.
export function campRing(zone, campId, c = null) {
  const types = ZONE_MONSTERS[zone].camp;
  const n = types.length;
  return types.map((type, i) => {
    const a = (i / n) * Math.PI * 2;
    return {
      id: `${campId}-${i + 1}`, type, campId, level: zone, wander: CAMP.wander, respawn: false,
      x: (c?.x ?? 0) + Math.cos(a) * CAMP.ringRadius, z: (c?.z ?? 0) + Math.sin(a) * CAMP.ringRadius,
    };
  });
}

// Toàn bộ thực thể cố định lúc bắt đầu ván (dùng để rải cây giống hệt nhau dù đã tải save đã mở rương/cứu lồng)
export function initialSpawns() {
  return [...WORLD.spawns, ...sectorSpawns().spawns];
}

// ---------- Thực thể ----------

export function createEntity(spawn) {
  const def = ENTITIES[spawn.type];
  const e = { id: spawn.id, type: spawn.type, x: spawn.x, z: spawn.z, status: 'ALIVE' };
  if (def.maxHp !== undefined) e.hp = def.maxHp;
  if (def.kind === 'soldier' || def.kind === 'monster') {
    Object.assign(e, { cooldown: 0, targetId: null, facing: 1, moving: false });
  }
  if (UNIT_NAMES.kinds.includes(def.kind) && typeof spawn.name === 'string') e.name = spawn.name; // tên riêng (addEntity gán)
  if (def.kind === 'soldier') {
    Object.assign(e, {
      stars: 1, shield: 0, shieldTimer: 0, inAura: false, idle: 0,
      squad: spawn.squad ?? false, // true: đi theo đội hình Trưởng làng; false: tuần tra quanh Đài
      patrolX: null, // điểm đi loanh quanh khi tuần tra
      patrolZ: null,
      patrolWait: 0,
      hitCount: 0, // đếm đòn đánh cho kỹ năng "đòn thứ N" (đột phá Sao)
      slowTimer: 0, // bị Nhện Phun Tơ làm chậm (sau 1.3)
      slowMul: 0,
    });
  }
  if (def.kind === 'monster') {
    const level = spawn.level ?? 0;
    const scale = ZONE_MONSTERS[level] ?? { hpMul: 1, dmgMul: 1 };
    e.maxHp = Math.round(def.maxHp * scale.hpMul);
    e.hp = e.maxHp;
    Object.assign(e, {
      level, // vùng của quái (0 = lang thang Vùng 0)
      dmgMul: scale.dmgMul,
      campId: spawn.campId ?? null,
      asleep: false, // ngủ đông khi trại ở xa Trưởng làng
      homeX: spawn.x,
      homeZ: spawn.z,
      wander: spawn.wander ?? 0,
      wanderX: spawn.x,
      wanderZ: spawn.z,
      wanderWait: 0,
      returning: false,
      respawn: spawn.respawn ?? true, // false: quái trại — chết là hết
      respawnTimer: 0,
      shred: 0, // Giáp bị Pháp Sư 3★ giảm tạm thời
      shredTimer: 0,
      stunTimer: 0, // > 0: choáng — đứng yên, không đánh
      tauntId: null, // Vệ Binh đang khiêu khích quái này
      tauntTimer: 0,
      reaggroTimer: 0, // quái raid vừa bỏ đuổi: > 0 thì chưa phát hiện lại phe ta (chống thả diều)
      slowTimer: 0, // bị làm chậm (lõi Chòi Canh Hổ Phách)
      slowMul: 0,
      // AI chống thả diều & quái mới (sau 1.3): lao vồ / lướt (burst = tốc độ tạm thời), gồng tự nổ, sóng hỗ trợ, Giáp tạm
      lungeCooldown: 0,
      leapCooldown: 0,
      burstTimer: 0,
      burstSpeed: 0,
      blastWindup: 0, // > 0: Bọ Nổ đang gồng (vòng đỏ ở blastX/Z)
      blastX: 0,
      blastZ: 0,
      blastStructureId: null, // Đài / Hàng Rào mà quái raid đang đánh lúc bắt đầu gồng (nổ trúng luôn)
      supportTimer: ENTITIES[spawn.type].support?.interval ?? 0,
      wardTimer: 0, // > 0: được Pháp Sư Sương Mù cộng wardArmor Giáp
      wardArmor: 0,
    });
    if (def.boss) Object.assign(e, freshBossFields(def), { kills: 0 }); // kills: số lần bị hạ (chọn bảng rơi đồ)
  }
  if (def.kind === 'node') {
    Object.assign(e, { resource: def.resource, stock: nodeMaxStock(e), regenTimer: 0, sectorId: spawn.sectorId ?? null });
  }
  if (def.kind === 'cage') {
    Object.assign(e, { sectorId: spawn.sectorId, campId: spawn.campId });
  }
  if (def.kind === 'chest') {
    Object.assign(e, { sectorId: spawn.sectorId, campId: spawn.campId, zone: spawn.zone });
  }
  if (def.kind === 'ruin') e.sectorId = spawn.sectorId ?? sectorOf(spawn.x, spawn.z)?.id ?? null;
  if (def.kind === 'villager') {
    Object.assign(e, {
      facing: 1,
      moving: false,
      // job: null = nhàn rỗi | 'WAITING' = chờ có chỗ ở (dân số đầy) | 'HAUL' = khuân vác ở điểm nodeId | 'DELIVER' = vừa bị rút, nộp nốt mẻ đang mang rồi nhàn rỗi
      job: spawn.job ?? null,
      targetX: null, // điểm đi loanh quanh khi nhàn rỗi
      targetZ: null,
      wanderWait: 0,
      nodeId: null,
      phase: null, // khi khuân vác: 'TO_NODE' | 'GATHER' | 'TO_DROP'
      timer: 0,
      dropId: null, // điểm tập kết đang đi tới
      carryRes: null, // nguyên liệu đang mang về
      carryAmount: 0,
      fleeing: false, // bị quái đánh → chạy về Đài nghỉ cho đầy máu rồi mới làm tiếp
    });
  }
  if (def.produces) Object.assign(e, { stored: 0, produceTimer: 0 }); // vật phẩm đã sinh chưa nhận, giây đã tích
  if (def.kind === 'pedestal') {
    Object.assign(e, {
      sectorId: spawn.sectorId,
      zone: spawn.zone,
      quadrant: spawn.quadrant,
      campId: spawn.campId,
      tower: 'NONE', // NONE (chưa xây) | LIT (đang sáng) | OFF (tắt sau Soft-Fail — M4)
    });
  }
  return e;
}

// Thêm/bớt thực thể lúc đang chơi (lính mới, nhà, dân làng…). Mesh được combat/world tự tạo/gỡ ở frame sau.
export function addEntity(state, spawn) {
  const e = createEntity(spawn);
  if (hasUnitName(e) && !e.name) e.name = pickUnitName(state.entities, e.id);
  state.entities.push(e);
  return e;
}

// ---------- Tên riêng dân / lính (UNIT_NAMES) ----------

export function hasUnitName(e) {
  return UNIT_NAMES.kinds.includes(ENTITIES[e?.type]?.kind);
}

// Tên chưa ai dùng: bắt đầu từ vị trí băm theo id rồi dò tiếp; hết danh sách thì thêm số ("Rêu 2", "Rêu 3"…)
export function pickUnitName(entities, id) {
  const used = new Set();
  for (const e of entities) if (typeof e?.name === 'string') used.add(e.name);
  const pool = UNIT_NAMES.pool;
  let h = 0;
  for (const ch of String(id)) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  for (let round = 1; ; round++) {
    for (let i = 0; i < pool.length; i++) {
      const base = pool[(h + i) % pool.length];
      const name = round === 1 ? base : `${base} ${round}`;
      if (!used.has(name)) return name;
    }
  }
}

// Gán tên cho dân / lính chưa có (ván mới, save cũ trước bản 12, save bị sửa tay). Sửa trực tiếp mảng thực thể.
export function assignMissingNames(entities) {
  for (const e of entities) {
    if (hasUnitName(e) && (typeof e.name !== 'string' || e.name === '')) e.name = pickUnitName(entities, e.id);
  }
  return entities;
}

// Trạng thái hiện tại của dân / lính cho ngăn kéo Nhân lực (ui.js đổi key → chữ theo ROSTER.status).
// resource: nguyên liệu đang khai thác / mang về (nếu có). Điểm khai thác ra Lương thực = Vườn Nấm.
export function rosterStatus(state, e) {
  const kind = ENTITIES[e.type].kind;
  if (state.raidActive && kind === 'villager') return { key: 'sheltering' };
  if (kind === 'soldier') {
    if (e.status === 'DEAD') return { key: 'down' };
    if (!e.squad) return { key: 'patrol' };
    return { key: state.squadStance === 'HOLD' ? 'hold' : 'squad' };
  }
  if (e.fleeing) return { key: 'resting' };
  if (e.job === 'WAITING') return { key: 'waiting' };
  if (e.job === 'HAUL') {
    const node = findEntity(state, e.nodeId);
    const resource = node?.resource ?? e.carryRes ?? null;
    return { key: resource === 'food' ? 'garden' : 'haul', resource };
  }
  if (e.job === 'DELIVER') return { key: 'haul', resource: e.carryRes ?? null };
  return { key: 'idle' };
}

// ---------- Khám phá vùng (DISCOVERY) ----------

// Khu vực Trưởng Làng đang đứng mà chưa khám phá (hang Boss xét trước vùng), null nếu không có
export function undiscoveredAreaAt(state, x, z) {
  const known = state.discovered;
  for (const a of DISCOVERY.areas) {
    if (known.includes(a.id)) continue;
    if (a.lair) {
      const boss = BOSS_LAIRS.find((b) => b.id === a.lair);
      if (boss && Math.hypot(x - boss.lair.x, z - boss.lair.z) <= a.radius) return a;
    }
  }
  const zone = zoneAt(x, z);
  for (const a of DISCOVERY.areas) if (a.zone !== undefined && a.zone <= zone && !known.includes(a.id)) return a;
  return null;
}

// Save cũ (trước bản 12): coi là đã khám phá những vùng đã có trụ (sáng / tắt), vùng Trưởng Làng đang đứng (và mọi
// vùng bên trong — phải đi qua mới tới), hang Boss đã hạ ít nhất 1 lần → không hiện lại dải chữ ở chỗ đã quen.
export function discoveredFromSave(d) {
  const entities = Array.isArray(d.entities) ? d.entities : [];
  let deepest = Number.isFinite(d.chief?.x) && Number.isFinite(d.chief?.z) ? zoneAt(d.chief.x, d.chief.z) : 0;
  for (const e of entities) {
    if (e?.type === 'pedestal' && e.tower && e.tower !== 'NONE' && Number.isFinite(e.zone)) deepest = Math.max(deepest, e.zone);
  }
  const out = [];
  for (const a of DISCOVERY.areas) {
    if (a.zone !== undefined && a.zone <= deepest) out.push(a.id);
    if (a.lair) {
      const boss = entities.find((e) => e?.id === a.lair);
      if (boss && ((boss.kills ?? 0) > 0 || boss.status === 'DEAD')) out.push(a.id);
    }
  }
  return out;
}

// Id mới cho thực thể sinh ra lúc chơi: `${type}-${n}`, bỏ qua id đã có (vd. dân khởi đầu villager-1, villager-2).
export function newId(state, type) {
  let id;
  do id = `${type}-${state.nextId++}`;
  while (findEntity(state, id));
  return id;
}

export function removeEntity(state, id) {
  const i = state.entities.findIndex((e) => e.id === id);
  if (i >= 0) state.entities.splice(i, 1);
  if (state.selectedEntityId === id) state.selectedEntityId = null;
  if (state.priorityTargetId === id) state.priorityTargetId = null;
}

// Hệ số Sao của lính: mỗi Sao trên 1★ cộng TRAINING.statBonusPerStar (HP và sát thương)
export function starMul(e) {
  return 1 + TRAINING.statBonusPerStar * ((e.stars ?? 1) - 1);
}

export function maxHpOf(e) {
  if (e.maxHp !== undefined) return e.maxHp;
  const def = ENTITIES[e.type];
  if (def.kind === 'soldier') return Math.round(def.maxHp * starMul(e));
  return def.maxHp;
}

// ---------- Đội hình ----------

export function isSoldier(e) {
  return ENTITIES[e.type].kind === 'soldier';
}

export function squadCap(state) {
  if (state.cloakCore) return COMMANDER_CLOAK.squadCapWithAncientCore;
  return COMMANDER_CLOAK.squadCapByTier[state.cloakTier];
}

// Số lính đang giữ chỗ trong đội (lính chết vẫn giữ chỗ)
export function squadCount(state) {
  return state.entities.filter((e) => isSoldier(e) && e.squad).length;
}

// Còn chỗ thì lính tuần tra tuyển sớm nhất tự vào đội (sau khi nâng Áo Choàng, lúc bắt đầu ván).
export function fillSquad(state) {
  let free = squadCap(state) - squadCount(state);
  for (const e of state.entities) {
    if (free <= 0) break;
    if (isSoldier(e) && !e.squad) {
      e.squad = true;
      free--;
    }
  }
}

// Kỹ năng đột phá Sao n (3 hoặc 5) của lính, null nếu chưa đạt Sao
export function breakthrough(e, n) {
  if ((e.stars ?? 0) < n) return null;
  return STAR_BREAKTHROUGHS[e.type]?.[n] ?? null;
}

// Giáp hiệu lực: lính theo ENTITIES.armor, quái theo vùng (tính lại từ config, không lưu vào save) trừ phần bị Pháp Sư giảm (không âm)
export function armorOf(e) {
  const def = ENTITIES[e.type];
  const base = def.kind === 'monster' ? (MONSTER_ARMOR.byLevel[e.level] ?? 0) + (def.armorBonus ?? 0) : def.armor ?? 0;
  const ward = (e.wardTimer ?? 0) > 0 ? e.wardArmor ?? 0 : 0; // Pháp Sư Sương Mù: +Giáp tạm thời
  return Math.max(0, base + ward - (e.shred ?? 0));
}

// Tỉ lệ chí mạng: chung COMBAT.critChance, binh chủng có số riêng (Kiếm Sĩ), đột phá 5★ có thể nâng thêm
export function critChanceOf(e) {
  return breakthrough(e, 5)?.critChance ?? ENTITIES[e.type].critChance ?? COMBAT.critChance;
}

// Tầm đánh (Cung Thủ 5★ +25%)
export function rangeOf(e) {
  const def = ENTITIES[e.type];
  const range = def.range ?? CHIEF.range;
  return range * (1 + (breakthrough(e, 5)?.rangeBonus ?? 0));
}

// Bậc vũ khí (1–4) đồng bộ theo binh chủng: loại lính, hoặc 'chief' cho Trưởng làng
export function weaponTierOf(state, e) {
  return state.classWeaponTier[e.type] ?? CLASS_WEAPON_TIER_DEFAULT;
}

export function weaponTierInfo(state, e) {
  return WEAPON_TIERS[weaponTierOf(state, e) - 1];
}

// Sát thương đánh thường = gốc × hệ số Sao (lính) × hệ số bậc vũ khí
export function damageOf(state, e) {
  const base = e.type === 'chief' ? CHIEF.damage : ENTITIES[e.type].damage * starMul(e);
  return base * weaponTierInfo(state, e).damageMul;
}

// Tung bảng rơi đồ: dòng `resource` → tài nguyên, dòng `item` → vật phẩm (ITEMS).
export function rollLoot(rows) {
  const resources = {};
  const items = {};
  for (const row of rows ?? []) {
    if (Math.random() > row.chance) continue;
    const n = row.min + Math.floor(Math.random() * (row.max - row.min + 1));
    if (n <= 0) continue;
    const bag = row.item ? items : resources;
    const key = row.item ?? row.resource;
    bag[key] = (bag[key] ?? 0) + n;
  }
  return { resources, items };
}

export function nodeMaxStock(e) {
  return ENTITIES[e.type].maxStock ?? NODES.maxStock;
}

export function nodeRegenSeconds(e) {
  return ENTITIES[e.type].regenSeconds ?? NODES.regenSeconds;
}

// Mỏ quặng chỉ khai thác được khi khu của nó đã thắp Trụ Ánh Sáng.
export function isNodeWorkable(state, node) {
  return !ENTITIES[node.type].requiresLight || isSectorLit(state, node.sectorId);
}

// Làm nổi bật điểm thu hoạch: 0 = không, 'near' = trong HARVEST_HINT.range, 'reach' = trong tầm khai thác.
// Chỉ khi Trưởng làng bấm khai thác được thật (còn hàng, mỏ đã thắp trụ, Trưởng làng không ngất).
export function harvestHint(state, node) {
  if (ENTITIES[node.type].kind !== 'node' || node.stock <= 0) return 0;
  const c = state.chief;
  if (c.status !== 'ALIVE' || !isNodeWorkable(state, node)) return 0;
  const d = Math.hypot(c.x - node.x, c.z - node.z);
  if (d <= NODES.harvestRange) return 'reach';
  return d <= HARVEST_HINT.range ? 'near' : 0;
}

// ---------- Dân số ----------
// Dân số = dân làng + lính (lính chết vẫn tính). Sức chứa = Đài + mỗi Nhà Gỗ.

export function populationOf(state) {
  return state.entities.filter((e) => {
    const def = ENTITIES[e.type];
    if (def.packBeast) return false; // thú thồ không ở nhà, không tính dân số
    return (def.kind === 'villager' && e.job !== 'WAITING') || def.kind === 'soldier';
  }).length;
}

export function capacityOf(state) {
  const houses = state.entities.filter((e) => e.type === 'house').length;
  return VILLAGE.baseCapacity + houses * VILLAGE.capacityPerHouse;
}

function startingVillagers() {
  const out = [];
  for (let i = 0; i < STARTING.villagers; i++) {
    const a = STARTING.villagerStartAngle + i * STARTING.villagerAngleStep;
    const r = STARTING.villagerRadius;
    out.push({ id: `villager-${i + 1}`, type: 'villager', x: Math.cos(a) * r, z: Math.sin(a) * r });
  }
  return out;
}

// Boss có hang riêng (không thuộc trại / khu nào, không có trong state.camps)
export const BOSS_LAIRS = [GOLEM, ANCIENT_TREE];

export function bossSpawns() {
  return BOSS_LAIRS.map((b) => ({
    id: b.id, type: b.type, x: b.lair.x, z: b.lair.z, wander: b.wander, respawn: ENTITIES[b.type].respawnSeconds !== undefined,
  }));
}

// Trạng thái chiến đấu riêng của Boss theo chiêu của nó — đặt lại khi hồi sinh, khi chết hoặc khi về tới hang
export function freshBossFields(def) {
  const f = {};
  if (def.slam) {
    Object.assign(f, {
      slamTimer: def.slam.firstDelay, // giây tới cú đập kế tiếp (đếm khi đang giao chiến)
      slamWindup: 0, // > 0: đang gồng, vòng đỏ hiện ở (slamX, slamZ)
      slamX: 0,
      slamZ: 0,
    });
  }
  if (def.beam) {
    Object.assign(f, {
      beamTimer: def.beam.firstDelay, // giây tới tia quạt kế tiếp
      beamWindup: 0, // > 0: đang gồng, hình quạt đỏ hiện ở (beamX, beamZ) theo hướng (beamDirX, beamDirZ)
      beamX: 0,
      beamZ: 0,
      beamDirX: 0,
      beamDirZ: 1,
    });
  }
  if (def.summon) f.summonStage = 0; // số mốc máu đã gọi bọ
  return f;
}

// Quái đang gồng một chiêu: Boss đập đất / tia quét, Bọ Nổ tự nổ (không ngủ đông, vẽ cảnh báo, khung gồng)
export function bossWindingUp(e) {
  return (e.slamWindup ?? 0) > 0 || (e.beamWindup ?? 0) > 0 || (e.blastWindup ?? 0) > 0;
}

export function createNewGame() {
  const { spawns, camps } = sectorSpawns();
  const state = {
    saveVersion: SAVE_VERSION,
    time: 0,
    chief: {
      id: 'chief',
      type: 'chief',
      x: CHIEF.spawn.x,
      z: CHIEF.spawn.z,
      hp: CHIEF.maxHp,
      status: 'ALIVE', // ALIVE | FAINTED
      faintTimer: 0,
      cooldown: 0,
      targetId: null,
      moving: false,
      facing: 1, // 1 = quay phải, -1 = quay trái (theo màn hình)
      heading: Math.PI, // hướng đi trong thế giới (rad): vector (sin, cos). PI = về phía -z
      carried: emptyResources(), // đồ đang mang theo — mất một phần khi ngất
      hornCooldown: 0, // giây còn lại trước khi thổi Tù Và được lần nữa
      // Cổ Vật (RELICS): hồi chiêu còn lại; lướt đang chạy (dashTimer > 0, hướng dashDirX/Z); miễn nhiễm còn lại
      dashCooldown: 0,
      totemCooldown: 0,
      dashTimer: 0,
      dashDirX: 0,
      dashDirZ: 0,
      immuneTimer: 0,
      slowTimer: 0, // bị Nhện Phun Tơ làm chậm (sau 1.3)
      slowMul: 0,
      idle: 0, // số giây liên tục không đánh/không bị đánh (≥ HEAL.outOfCombatSeconds thì hồi máu)
      shield: 0,
      shieldTimer: 0,
    },
    hornRecallTimer: 0, // > 0: lính đang chạy gấp về sát Trưởng làng
    squadStance: 'FOLLOW', // FOLLOW: đội hình bám theo Trưởng làng | HOLD: trấn giữ quanh holdAnchor (phím H)
    holdAnchor: null, // { x, z, heading } khi HOLD — heading: hướng hàng trước quay mặt (rad, vector (sin, cos))
    entities: assignMissingNames([...WORLD.spawns, ...startingVillagers(), ...spawns, ...bossSpawns()].map(createEntity)),
    nextId: 1, // bộ đếm tạo id cho thực thể sinh ra lúc chơi (nhà, dân được cứu…)
    buildMode: null, // tạm thời: { type, x, z, reason } khi đang đặt công trình — bỏ qua khi lưu
    camps, // { id, x, z, sectorId, asleep } — trại quái trong vùng sương
    channel: null, // kênh đang chạy: { kind: 'harvest' | 'tower' | 'cage' | 'chest', targetId, t, duration, hp }
    projectiles: [], // đạn bay đang trên đường: { sourceId, targetId, damage, style, x, z }
    storage: emptyResources(), // kho của làng
    items: { ...Object.fromEntries(Object.keys(ITEMS).map((k) => [k, 0])), ...STARTING.items },
    // Bậc vũ khí theo binh chủng (1–4): rèn ở Lò Rèn → mọi lính hiện có và lính tuyển mới của loại đó nhận ngay
    classWeaponTier: Object.fromEntries(WEAPON_CLASSES.map((c) => [c, CLASS_WEAPON_TIER_DEFAULT])),
    cloakTier: STARTING.cloakTier, // Áo Choàng Chỉ Huy (1–4) → trần quân số đội hình
    cloakCore: false, // đã khảm Lõi Cổ Thụ vào Áo Choàng (cần bậc 4) → đội hình 10 lính
    relics: createRelicState(), // Cổ Vật Tinh Thạch đã rèn (vĩnh viễn) → kỹ năng Q / E
    totem: null, // tạm thời (không lưu): Cọc Tiêu đang cắm { x, z, timeLeft, pulseTimer }
    priorityTargetId: null, // mục tiêu ưu tiên (chuột phải)
    raidActive: false, // Fog Raid đang diễn ra (pha RAID) → khóa hồi sinh, thắp trụ, hồi máu ngoài giao tranh
    raid: createRaidState(),
    challenge: createChallengeState(),
    discovered: [], // id khu vực đã khám phá (DISCOVERY.areas) — mỗi khu chỉ hiện dải chữ dẫn chuyện 1 lần
    camera: {
      yaw: CAMERA.startYaw,
      distance: CAMERA.distance,
    },
    selectedEntityId: null, // tạm thời — bỏ qua khi lưu game
    // Tạm thời (main.js ghi, không lưu): cameraFocus { x, z } khi đang xem xa bằng radar (null = bám Trưởng làng);
    // cameraView { cx, cz, corners: [{ x, z } ×4] } — tâm rig camera + 4 góc màn hình chiếu xuống đất (radar, nắng)
    cameraFocus: null,
    cameraView: null,
    // Tạm thời (không lưu): đích đi bằng chuột trái của Trưởng làng — xem moveTarget()
    chiefMoveTarget: null,
    events: [], // logic → ui/fx/audio; main.js xả 1 lần mỗi frame
    commands: [], // ui/input → logic
  };
  fillSquad(state); // DEBUG_TEST_SQUAD: lính có sẵn vào đội theo trần của Áo Choàng
  return state;
}

// Áp Lực Sương & Fog Raid (raid.js). phase: CALM (áp lực tăng) | ALARM (báo động) | RAID (quái đang tràn vào).
// gates: chỉ số cửa (terrain.GATES) quái tràn vào; queue: quái chờ xuất { type, gate }; counts: số quái mỗi cửa.
export function createRaidState() {
  return { pressure: 0, phase: 'CALM', timer: 0, wave: 1, gates: [], queue: [], counts: {}, spawnTimer: 0, retreatTimer: 0 };
}

// Cổ Vật Tinh Thạch đã rèn: { dash: bool, totem: bool } theo RELICS.order
export function createRelicState() {
  return Object.fromEntries(RELICS.order.map((k) => [k, false]));
}

// Thách Thức Sương Đêm (raid.js): active = đang chơi; wave = đợt hiện tại; best = kỷ lục số đợt đã thắng;
// savedPressure = Áp Lực Sương trước khi bắt đầu (trả lại khi kết thúc, Fog Raid thường không mất tiến độ).
export function createChallengeState() {
  return { active: false, wave: 0, best: 0, savedPressure: 0 };
}

// Mở khóa khi đã hạ một Boss có cờ `unlocks` (Cổ Thụ Hắc Ám — hạ 1 lần là xong, nằm DEAD mãi trong state)
export function challengeUnlocked(state) {
  return state.entities.some((e) => ENTITIES[e.type]?.unlocks && e.status === 'DEAD');
}

export function findEntity(state, id) {
  if (id === null || id === undefined) return null;
  if (id === state.chief.id) return state.chief;
  return state.entities.find((e) => e.id === id) ?? null;
}

// ---------- Fog Raid: cấp quái theo tiến trình ----------

// Cấp vùng của quái raid: vùng cao nhất có ít nhất RAID.levelMinLitTowers trụ đang sáng (trụ Tắt không tính)
export function raidLevel(state) {
  const lit = {};
  for (const e of state.entities) if (e.type === 'pedestal' && e.tower === 'LIT') lit[e.zone] = (lit[e.zone] ?? 0) + 1;
  let level = RAID.minLevel;
  for (const [zone, n] of Object.entries(lit)) if (n >= RAID.levelMinLitTowers && Number(zone) > level) level = Number(zone);
  return level;
}

// MaxHP Hàng Rào nhân hệ số máu của cấp quái raid hiện tại
export function fenceMaxHp(state) {
  return Math.round(FENCE.maxHp * (ZONE_MONSTERS[raidLevel(state)]?.hpMul ?? 1));
}

// ---------- Sương ----------

export function isSectorLit(state, sid) {
  return state.entities.some((e) => e.type === 'pedestal' && e.sectorId === sid && e.tower === 'LIT');
}

// Điểm (x, z) có đang bị sương che không: Vùng 0 và khu đã thắp trụ luôn sáng; trong sương chỉ thấy quanh Trưởng làng.
export function isFogged(state, x, z) {
  const s = sectorOf(x, z);
  if (!s || isSectorLit(state, s.id)) return false;
  return Math.hypot(x - state.chief.x, z - state.chief.z) > FOG.visionRadius;
}

export function campCleared(state, campId) {
  return !state.entities.some((e) => e.campId === campId && ENTITIES[e.type].kind === 'monster' && e.status !== 'DEAD');
}

// Đích đi bằng chuột của Trưởng làng (state.chiefMoveTarget, không lưu). stopAt: dừng khi còn cách đích chừng này;
// act { type, id }: tới nơi thì đẩy lệnh này (kèm approached) — bấm mỏ / nút bệ, lồng, rương ở xa;
// follow: đang giữ chuột trái → tới đích thì đứng chờ, không bỏ đích. stuck: giây đi không được (combat.js đếm).
export function moveTarget(x, z, { stopAt = CHIEF.clickMove.arriveRadius, act = null, follow = false } = {}) {
  return { x, z, stopAt, act, follow, stuck: 0 };
}
