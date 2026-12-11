// Mặt đất, ánh sáng, cây cối, công trình (Đài, Bệ Đá Cổ/Trụ, điểm khai thác), sương mù và decal mặt đất.
import * as THREE from 'three';
import {
  MAP, LIGHTING, WORLD, ENTITIES, SELECTION, AURA, FX, FOG, ZONES, TOWER, RING, SPRITE, WATCHTOWER, WEAPON_TIERS, BUILD, DAY_NIGHT,
  PIXELS_PER_METER, NIGHT_LIGHTS, ZONE_ATMOSPHERE, ENV_MOTION, PATHS, ZONE_FLORA, DECOR,
  GRAPHICS, HARVEST_HINT, STREAM, RUINS,
} from './config.js';
import { dayLight, clockTime } from './daynight.js';
import { lightSources, staticLightSources, nearestSources, updateSharedSlots, flicker, breathe } from './lighting.js';
import { zoneGrade, wind, groundMistLevel } from './atmosphere.js';
import { createAmbient, updateAmbient, setAmbientEnabled } from './ambient.js';
import {
  createSpriteMesh, releaseSpriteMesh, createSpriteInstances, setSpriteInstances, setSpriteMotion,
  createGroundAtlas, createGroundRing, createFootprintDecal, createGroundFan,
} from './sprites.js';
import {
  findEntity, initialSpawns, maxHpOf, isFogged, BOSS_LAIRS, sectorCenter, sectorReach, harvestHint, sectorOf, isSectorLit,
} from './state.js';
import { footprintOf } from './economy.js';
import { rockCells, GATES, gatePoint } from './terrain.js';
import {
  pathDistance, pathMeander, pathHalfWidth, decorPlacements, gatePillarPlacements, wallPlacements, scatterPlacements, PATH_PHASE,
  streamCells, streamPath, streamHalfWidth, streamBankWidth, streamBankDistance, STREAM_KIND,
} from './decor.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STRUCTURE_KINDS = new Set(['structure', 'pedestal', 'node', 'building', 'cage', 'chest', 'ruin']);
const GHOST_OK = 0x86efac;
const GHOST_BLOCKED = 0xf87171;
const AURA_RING_PX = 96;

let worldScene;
let sun;
let hemi;
let altarLight; // PointLight cố định ở Đài, chỉ sáng về đêm (chỉ đổi intensity)
let glowMul = 1; // hệ số phát sáng ban đêm cho Trụ Ánh Sáng, lõi Chòi Canh
let lastLight = null; // ánh sáng ngày – đêm đã chỉnh màu vùng của frame này (updateDayNight)
let lampLevel = 0; // 0 ban ngày → 1 đêm hẳn: đèn lồng, lửa lò, vũng sáng mặt đất, đèn dùng chung
let worldTime = 0; // state.time của frame đang vẽ (nhấp nháy / thở)
let lightPools; // InstancedMesh vũng sáng mặt đất (M6)
const sharedLights = []; // PointLight dùng chung cho sprite (M6) — tạo 1 lần, chỉ đổi vị trí / intensity
const sharedSlots = []; // [{ id, level }] — nguồn đang giữ mỗi đèn dùng chung (lighting.js › updateSharedSlots)
const glowMeshes = new Map(); // tên sprite → InstancedMesh đèn lồng / lớp phát sáng (M6): mỗi loại 1 draw call cho cả làng
let ground;
let selectRing;
let pingRing;
let priorityRing;
let auraRing;
let rangeRing; // tầm bắn Chòi Canh (khi chọn chòi hoặc đang đặt chòi)
let slamRing; // vòng đỏ cảnh báo Golem đập đất (viền ngoài, nhấp nháy nhanh dần)
let slamCharge; // vòng đỏ trong lớn dần tới viền ngoài = lúc đập
const blastRings = []; // vòng đỏ cảnh báo Bọ Nổ tự nổ: pool cố định SELECTION.blastPool cặp { ring, charge } (dùng chung material)
let beamFan; // viền quạt cảnh báo tia quét Boss Cổ Thụ (nhấp nháy nhanh dần)
let beamCharge; // quạt lốm đốm lớn dần tới viền = lúc quét
let pingTimer = 0;
// Cây theo vùng (sau 1.1) và tiểu cảnh: mỗi sprite 1 InstancedMesh — { name, mesh, all (rải từ seed / config),
// items (đang hiện: trừ chỗ đã xây công trình), colored (có instanceColor) }
const treeGroups = [];
const decorGroups = [];
let treeSpots = []; // vị trí mọi cây (để rải Nấm Khổng Lồ / Tượng Đá tránh cây)
let decorLights = []; // [{ id, x, z, light }] tiểu cảnh có đèn đang hiện (lighting.js › staticLightSources)
let floraYaw = null;
let floraBuildingsKey = '';
let rockMeshes = []; // [{ mesh, items }] — tảng đá lớn/nhỏ của vành đá, vẽ gộp
let rockYaw = null;
let grassOn = true; // mức đồ họa Nhẹ (6E) tắt bụi cỏ
const grassMeshes = []; // [{ mesh, items }] — bụi cỏ / bụi hoa (M6 đợt 6C), mỗi loại 1 InstancedMesh
const grassGrid = new Map(); // ô lưới ENV_MOTION.grass.cellMeters → [{ g, i }] để tìm bụi bị giẫm nhanh
let grassYaw = null;
let grassBuildingsKey = '';
const raidArrows = []; // 4 Mũi Tên Đỏ ở 4 cửa (bật khi báo động / Fog Raid)
let ghostDecal;
let ghostSprite = null;
let fog;
const windDrift = new THREE.Vector2(); // quãng gió đã thổi (m), cộng dồn mỗi frame — sương, sương sát đất, hạt bay dùng chung
const fogClear = new Float32Array(12); // độ tan hiển thị của 12 khu (0 = sương dày, 1 = tan hết)
const fogRising = new Float32Array(12); // 1 = khu đang tan (sóng sáng), 0 = đang phủ lại (Soft-Fail)
const meshes = new Map(); // entityId → mesh công trình (mesh không bao giờ nằm trong state)

export function createWorld(scene, state) {
  worldScene = scene;
  const rand = mulberry32(WORLD.seed);
  const size = MAP.halfSize * 2;

  scene.background = new THREE.Color(LIGHTING.fogColor);
  scene.fog = new THREE.Fog(LIGHTING.fogColor, LIGHTING.fogNear, LIGHTING.fogFar);

  // Mặt đất
  // Ô 0 (Thung Lũng) dùng bộ số của thế giới như trước M6 → cây mọc đúng chỗ cũ; ô vùng khác có seed riêng
  // Ô cuối của atlas: đất nện của đường mòn (sau 1.1, seed riêng)
  // Sau 1.3: thêm 2 ô nước suối và bờ suối (STREAM) sau ô đường mòn
  const grounds = [...ZONE_ATMOSPHERE.zones.map((zz) => zz.ground), PATHS.ground, STREAM.water, STREAM.bankGround];
  const groundTex = createGroundAtlas(grounds.map((_, i) => (i === 0 ? rand : mulberry32(WORLD.seed + 101 * i))), grounds);
  ground = new THREE.Mesh(new THREE.PlaneGeometry(size, size), createGroundMaterial(groundTex, grounds.length));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Ánh sáng
  hemi = new THREE.HemisphereLight(LIGHTING.hemiSky, LIGHTING.hemiGround, LIGHTING.hemiIntensity);
  scene.add(hemi);
  // Đèn điểm duy nhất: tạo một lần lúc dựng thế giới (không thêm/xóa lúc chơi), ban ngày intensity = 0, không đổ bóng
  const al = DAY_NIGHT.altarLight;
  const altarSpot = state.entities.find((e) => e.type === 'altar') ?? { x: 0, z: 0 };
  altarLight = new THREE.PointLight(al.color, 0, al.distance, al.decay);
  altarLight.position.set(altarSpot.x, al.height, altarSpot.z);
  altarLight.castShadow = false;
  scene.add(altarLight);
  // Đèn dùng chung cho sprite (M6): số đèn cố định từ lúc dựng thế giới, ban ngày intensity = 0
  const sh = NIGHT_LIGHTS.shared;
  for (let i = 0; i < sh.count; i++) {
    const light = new THREE.PointLight(0xffffff, 0, sh.distance, sh.decay);
    light.castShadow = false;
    sharedLights.push(light);
    sharedSlots.push({ id: null, level: 0 });
    scene.add(light);
  }
  sun = new THREE.DirectionalLight(LIGHTING.sunColor, LIGHTING.sunIntensity);
  sun.castShadow = true;
  sun.shadow.mapSize.set(LIGHTING.shadowMapSize, LIGHTING.shadowMapSize);
  const r = LIGHTING.shadowRange;
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 80 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);

  syncStructures(state);
  createGlowInstances(scene);
  createLightPools(scene);
  createAmbient(scene);
  placeTrees(rand);
  placeDecor(scene);
  placeRocks();
  placeGrass(scene);
  createRaidArrows();
  createFog(scene);
  // Tải save: khu đã thắp trụ quang sương ngay, không tan lại từ đầu
  for (const e of state.entities) if (e.type === 'pedestal' && e.tower === 'LIT') fogClear[(e.zone - 1) * 4 + e.quadrant] = 1;

  // Decal chọn, vòng phản hồi click, vòng mục tiêu ưu tiên, Vòng Hào Quang (mỗi loại 1 mesh dùng lại)
  selectRing = createGroundRing({ size: 32, thickness: 3 });
  pingRing = createGroundRing({ size: 16, thickness: 2 });
  pingRing.material.color.setHex(SELECTION.colors.ping);
  priorityRing = createGroundRing({ size: 32, thickness: 5 });
  priorityRing.material.color.setHex(SELECTION.colors.priority);
  auraRing = createGroundRing({ size: AURA_RING_PX, thickness: 2 });
  auraRing.material.color.setHex(SELECTION.colors.aura);
  rangeRing = createGroundRing({ size: AURA_RING_PX, thickness: 2 });
  rangeRing.material.color.setHex(SELECTION.colors.range);
  slamRing = createGroundRing({ size: 64, thickness: 4 });
  slamRing.material.color.setHex(SELECTION.colors.slam);
  slamCharge = createGroundRing({ size: 64, thickness: 3 });
  slamCharge.material.color.setHex(SELECTION.colors.slam);
  // Quạt cảnh báo: góc lấy từ Boss có tia quạt (chỉ 1 loại); mỗi loại decal dùng lại 1 mesh
  const beamDef = Object.values(ENTITIES).find((d) => d.beam)?.beam;
  beamFan = createGroundFan({ size: 64, angleDeg: beamDef.angleDeg, thickness: 3 });
  beamFan.material.color.setHex(SELECTION.colors.beam);
  beamCharge = createGroundFan({ size: 64, angleDeg: beamDef.angleDeg, fill: true });
  beamCharge.material.color.setHex(SELECTION.colors.beam);
  ghostDecal = createFootprintDecal();
  scene.add(selectRing, pingRing, priorityRing, auraRing, rangeRing, slamRing, slamCharge, beamFan, beamCharge, ghostDecal);
  // Nhiều Bọ Nổ có thể gồng cùng lúc → pool tạo sẵn lúc dựng (clone dùng chung geometry / material với vòng Golem)
  blastRings.length = 0;
  for (let i = 0; i < SELECTION.blastPool; i++) {
    const pair = { ring: slamRing.clone(), charge: slamCharge.clone() };
    pair.ring.visible = pair.charge.visible = false;
    scene.add(pair.ring, pair.charge);
    blastRings.push(pair);
  }
}

// ---------- Cây: vẽ gộp 1 lần bằng InstancedMesh ----------

// Rải theo thực thể cố định lúc bắt đầu ván (không theo state hiện tại) để tải save vẫn ra đúng khu rừng cũ.
function placeTrees(rand) {
  const limit = MAP.halfSize - 1;
  const fixed = initialSpawns();
  const spots = fixed.filter((e) => ENTITIES[e.type].kind === 'pedestal');
  const nodes = fixed.filter((e) => ['node', 'cage', 'chest'].includes(ENTITIES[e.type].kind)); // điểm khai thác, mỏ, Lồng Giam, rương
  let allTrees = []; // mọi cây sinh từ seed
  let tries = 0;
  while (allTrees.length < WORLD.treeCount && tries < WORLD.treeCount * 20) {
    tries++;
    const x = (rand() * 2 - 1) * limit;
    const z = (rand() * 2 - 1) * limit;
    const r = Math.hypot(x, z);
    if (r < WORLD.treeClearRadius) continue;
    if (r > RING.treeClearBand[0] && r < RING.treeClearBand[1]) continue; // vành đá
    if (GATES.some((g) => {
      const radial = x * g.dx + z * g.dz;
      const [r0, r1] = RING.treeClearGateRadial;
      return radial > r0 && radial < r1 && Math.abs(x * g.lx + z * g.lz - RING.gateCenter) < RING.treeClearGate;
    })) continue; // lối vào cửa
    if (spots.some((p) => Math.hypot(x - p.x, z - p.z) < WORLD.treeClearAroundSpots)) continue;
    if (nodes.some((n) => Math.hypot(x - n.x, z - n.z) < WORLD.treeClearAroundNodes)) continue;
    allTrees.push({ x, z, scale: 0.85 + rand() * 0.35 });
  }
  // Dọn trống quanh hang Boss và trên đường mòn SAU khi rải (lọc trong vòng lặp sẽ làm lệch chuỗi ngẫu nhiên → đổi khu rừng)
  allTrees = allTrees.filter((t) => BOSS_LAIRS.every((b) => Math.hypot(t.x - b.lair.x, t.z - b.lair.z) >= b.treeClearRadius));
  allTrees = allTrees.filter((t) => pathDistance(t.x, t.z) > WORLD.treeClearPath);
  allTrees = allTrees.filter((t) => streamBankDistance(t.x, t.z) > STREAM.treeClear); // suối (sau 1.3)
  const ruins = fixed.filter((e) => ENTITIES[e.type].kind === 'ruin'); // phế tích (sau 1.3) — cả khi đã tái thiết
  allTrees = allTrees.filter((t) => ruins.every((r) => Math.hypot(t.x - r.x, t.z - r.z) >= RUINS.treeClear));
  treeSpots = allTrees;
  // Cây theo vùng: đổi sprite một phần cây + nhân màu từng cây (seed riêng, luôn rút 2 số mỗi cây → cách chia ổn định)
  const frand = mulberry32(ZONE_FLORA.seed);
  const byName = new Map([['tree', []]]);
  for (const t of allTrees) {
    const f = ZONE_FLORA.zones[zoneIndexAt(t.x, t.z)];
    const swapped = f.sprite !== null && frand() < f.swap;
    const jitter = 1 + (frand() * 2 - 1) * ZONE_FLORA.jitter;
    t.color = new THREE.Color(swapped ? f.swapTint : f.tint).multiplyScalar(jitter);
    const name = swapped ? f.sprite : 'tree';
    if (!byName.has(name)) byName.set(name, []);
    byName.get(name).push(t);
  }
  for (const [name, all] of byName) {
    const mesh = createSpriteInstances(name, Math.max(1, all.length));
    all.forEach((t, i) => mesh.setColorAt(i, t.color));
    worldScene.add(mesh);
    treeGroups.push({ name, mesh, all, items: all, colored: true });
  }
}

function zoneIndexAt(x, z) {
  const r = Math.hypot(x, z);
  const i = ZONES.findIndex((zn) => r >= zn.inner && r < zn.outer);
  return i < 0 ? ZONES.length - 1 : i; // 4 góc vuông của bản đồ thuộc vùng ngoài cùng
}

// ---------- Tiểu cảnh kể chuyện (sau 1.1): đèn lồng cửa ngõ, biển chỉ đường, xe goòng, rễ hắc ám ----------

// Vật trang trí cố định (decor.js), không phải thực thể: mỗi sprite 1 InstancedMesh, không đổ bóng, không chọn được.
// Nhóm gọn một chỗ (quanh hang Boss) bỏ vẽ khi ngoài khung nhìn (bao cầu tính lại khi đổi ma trận).
// Nấm Khổng Lồ / Tượng Đá rải ở Vùng 1–3 (sau 1.3): gộp theo (sprite, chunk = vùng × góc phần tư) → mỗi nhóm 1 InstancedMesh
// nhỏ, bỏ vẽ cả nhóm khi ngoài khung nhìn (trong làng không tốn draw call nào).
function placeDecor(scene) {
  const C = DECOR.scatter;
  const avoid = [];
  for (const e of initialSpawns()) {
    const kind = ENTITIES[e.type].kind;
    if (kind === 'pedestal') avoid.push({ x: e.x, z: e.z, r: C.clearSpots });
    else if (['node', 'cage', 'chest'].includes(kind)) avoid.push({ x: e.x, z: e.z, r: C.clearNodes });
    else if (kind === 'ruin') avoid.push({ x: e.x, z: e.z, r: RUINS.clearRadius });
  }
  for (const b of BOSS_LAIRS) avoid.push({ x: b.lair.x, z: b.lair.z, r: b.treeClearRadius });
  for (const t of treeSpots) avoid.push({ x: t.x, z: t.z, r: C.clearTrees });
  const groups = new Map();
  for (const d of [...decorPlacements(), ...gatePillarPlacements(), ...scatterPlacements(avoid)]) {
    const key = d.chunk === undefined ? d.sprite : `${d.sprite}#${d.chunk}`;
    if (!groups.has(key)) groups.set(key, { name: d.sprite, all: [] });
    const it = { ...d, scale: (d.scale ?? 1) * (DECOR.scales[d.sprite] ?? 1), light: DECOR.sprites[d.sprite]?.light };
    if (d.color !== undefined) it.color = new THREE.Color(d.color);
    groups.get(key).all.push(it);
  }
  for (const { name, all } of groups.values()) {
    const mesh = createSpriteInstances(name, all.length);
    const colored = all.some((it) => it.color);
    if (colored) all.forEach((it, i) => mesh.setColorAt(i, it.color ?? new THREE.Color(0xffffff)));
    mesh.frustumCulled = true;
    scene.add(mesh);
    // nhóm rải ở Vùng 1–3 nằm gọn trong 1 khu sương: khu chưa thắp thì sương che kín → không vẽ (trừ khi Trưởng làng ở gần)
    const sector = all[0].chunk !== undefined ? sectorOf(all[0].x, all[0].z)?.id ?? null : null;
    decorGroups.push({ name, mesh, all, items: all, colored, sector });
  }
  decorLights = decorGroups.flatMap((g) => g.items.filter((it) => it.light));
}

// ---------- Vành đá quanh Vùng 0: Tường Đá Xếp Phủ Rêu vẽ gộp (mỗi biến thể 1 draw call), không đổ bóng thật ----------

// Vị trí / biến thể do decor.js › wallPlacements() quyết định (hàm thuần, có test). Trụ Cổng đi cùng tiểu cảnh (placeDecor).
function placeRocks() {
  const byName = new Map();
  for (const it of wallPlacements()) {
    if (!byName.has(it.sprite)) byName.set(it.sprite, []);
    byName.get(it.sprite).push(it);
  }
  for (const [name, items] of byName) {
    const mesh = createSpriteInstances(name, items.length);
    worldScene.add(mesh);
    rockMeshes.push({ mesh, items });
  }
}

function updateRocks(yaw) {
  if (yaw === rockYaw) return;
  rockYaw = yaw;
  for (const { mesh, items } of rockMeshes) setSpriteInstances(mesh, items, yaw);
}

// ---------- Bụi cỏ / hoa đung đưa, rạp khi bị giẫm (M6 đợt 6C) ----------

// Rải 1 lần từ seed riêng (không làm lệch cây / đá). Mỗi bụi giữ chỉ số cố định trong InstancedMesh: bụi nằm dưới công
// trình chỉ thu nhỏ về 0, để mảng thời gian bị giẫm (aPressTime) không phải xếp lại.
function placeGrass(scene) {
  const G = ENV_MOTION.grass;
  const rand = mulberry32(WORLD.seed ^ 0x6a55);
  const avoid = [{ x: 0, z: 0, r: G.clearSpots * 2 }]; // Đài
  for (const e of initialSpawns()) {
    const kind = ENTITIES[e.type].kind;
    if (kind === 'pedestal') avoid.push({ x: e.x, z: e.z, r: G.clearSpots });
    else if (['node', 'cage', 'chest'].includes(kind)) avoid.push({ x: e.x, z: e.z, r: G.clearNodes });
    else if (kind === 'ruin') avoid.push({ x: e.x, z: e.z, r: RUINS.clearRadius });
  }
  for (const c of rockCells()) avoid.push({ x: c.x, z: c.z, r: G.clearRocks });
  const lists = [[], [], []]; // bụi cỏ, bụi hoa, hoa dại (sau 1.3)
  const color = new THREE.Color();
  const wrand = mulberry32(WORLD.seed ^ 0x3f1d); // chọn hoa dại: seed riêng, không làm lệch chỗ rải
  const blocked = (x, z) => Math.abs(x) > MAP.halfSize - 1 || Math.abs(z) > MAP.halfSize - 1
    || avoid.some((o) => Math.hypot(x - o.x, z - o.z) < o.r);
  for (let n = 0; n < G.count; n++) {
    const r = Math.sqrt(rand()) * G.radius;
    const a = rand() * Math.PI * 2;
    const flower = rand() < G.flowerShare;
    const scale = 0.8 + rand() * 0.45;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (blocked(x, z)) continue;
    if (pathDistance(x, z) < G.clearPath) continue; // đường mòn
    if (streamBankDistance(x, z) < G.clearPath) continue; // suối (sau 1.3)
    const zone = zoneIndexAt(x, z);
    const kind = flower ? (wrand() < G.wildShare ? 2 : 1) : 0;
    lists[kind].push({ x, z, scale, base: scale, tint: G.tints[zone] });
  }
  placeFringe(lists, blocked);
  ['grassTuft', 'flowerTuft', 'wildflowerTuft'].forEach((name, g) => {
    const items = lists[g];
    const mesh = createSpriteInstances(name, Math.max(1, items.length), { press: true });
    items.forEach((it, i) => {
      mesh.setColorAt(i, color.setHex(it.tint));
      const key = grassCell(it.x, it.z);
      if (!grassGrid.has(key)) grassGrid.set(key, []);
      grassGrid.get(key).push({ g, i });
    });
    mesh.count = items.length;
    scene.add(mesh);
    grassMeshes.push({ mesh, items });
  });
}

// Viền cỏ dọc mép đường mòn và bờ suối (sau 1.3): bụi cỏ / hoa lấn vào dải lốm đốm mép đường, ra ngoài cửa thưa dần
// như đường. Seed riêng; bụi rơi vào đường khác / sân Đài / nước thì bỏ.
function placeFringe(lists, blocked) {
  const G = ENV_MOTION.grass;
  const F = G.fringe;
  const P = PATHS;
  const rand = mulberry32(WORLD.seed ^ 0x51f7);
  const add = (x, z, fade) => {
    const roll = rand();
    const scale = 0.75 + rand() * 0.4;
    const keep = rand() >= fade;
    if (!keep || blocked(x, z) || streamBankDistance(x, z) < 0) return;
    const kind = roll < F.wildShare ? 2 : roll < F.wildShare + F.flowerShare ? 1 : 0;
    lists[kind].push({ x, z, scale, base: scale, tint: G.tints[zoneIndexAt(x, z)] });
  };
  const offset = () => F.offset[0] + rand() * (F.offset[1] - F.offset[0]);
  for (const g of GATES) {
    for (let radial = P.start; radial <= P.end; radial += F.step) {
      for (const side of [-1, 1]) {
        const r = radial + (rand() - 0.5) * F.jitter;
        const lat = pathMeander(r, g.index) + side * (pathHalfWidth(r) + offset());
        const p = gatePoint(g, r, lat);
        const fade = Math.min(1, Math.max(0, (r - P.fadeFrom) / (P.end - P.fadeFrom)));
        if (pathDistance(p.x, p.z) < -0.05) continue; // rơi vào đường khác / sân Đài
        add(p.x, p.z, fade);
      }
    }
  }
  // mép sân đất quanh Đài
  const ring = P.plazaRadius;
  for (let a = 0; a < Math.PI * 2; a += F.step / ring) {
    const r = ring + offset();
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (pathDistance(x, z) < -0.05) continue;
    add(x, z, 0);
  }
  // bờ suối: cỏ / hoa mọc sát mép bờ hai bên
  const { pts, cum, length } = streamPath();
  for (let sAt = 0; sAt <= length; sAt += F.bankStep) {
    const i = Math.max(0, cum.findIndex((c) => c >= sAt) - 1);
    const j = Math.min(pts.length - 1, i + 1);
    const ex = pts[j][0] - pts[i][0];
    const ez = pts[j][1] - pts[i][1];
    const len = Math.hypot(ex, ez) || 1;
    const t = Math.min(1, Math.max(0, (sAt - cum[i]) / (cum[j] - cum[i] || 1)));
    const cx = pts[i][0] + ex * t;
    const cz = pts[i][1] + ez * t;
    for (const side of [-1, 1]) {
      const d = streamHalfWidth(sAt) + streamBankWidth(sAt) + 0.05 + rand() * 0.25;
      const x = cx + (-ez / len) * d * side;
      const z = cz + (ex / len) * d * side;
      if (pathDistance(x, z) < 0) continue;
      add(x, z, 0);
    }
  }
}

function grassCell(x, z) {
  const c = ENV_MOTION.grass.cellMeters;
  return Math.floor(x / c) * 4096 + Math.floor(z / c);
}

function updateGrass(state, yaw) {
  if (!grassOn) return;
  const buildings = state.entities.filter((e) => ENTITIES[e.type].kind === 'building');
  const key = buildings.map((b) => b.id).join(',');
  if (key !== grassBuildingsKey) {
    grassBuildingsKey = key;
    for (const { items } of grassMeshes) {
      for (const it of items) {
        const under = buildings.some((b) => {
          const f = footprintOf(b.type, b.x, b.z);
          return Math.abs(it.x - b.x) < f.w / 2 && Math.abs(it.z - b.z) < f.h / 2;
        });
        it.scale = under ? 0 : it.base;
      }
    }
    grassYaw = null;
  }
  if (yaw !== grassYaw) {
    grassYaw = yaw;
    for (const { mesh, items } of grassMeshes) setSpriteInstances(mesh, items, yaw);
  }
  pressGrass(state);
  waveGrass(state);
}

// Sóng rạp cỏ (sau 1.2): Tù Và và chiêu `slam` của Boss làm bụi trong bán kính rạp lần lượt từ tâm ra — ghi thời điểm
// bị giẫm ở tương lai (lúc sóng tới), shader coi chưa tới giờ là chưa rạp. Đọc sự kiện của frame, không đổi gameplay.
function waveGrass(state) {
  const G = ENV_MOTION.grass;
  for (const ev of state.events) {
    let radius = 0;
    let speed = G.waveSpeed;
    if (ev.type === 'horn') {
      radius = FX.shockwaveRadius;
      speed = FX.shockwaveRadius / FX.shockwaveSeconds; // khớp vòng sóng xung kích của fx.js
    } else if (ev.type === 'groundSlam') {
      const slam = ENTITIES[findEntity(state, ev.id)?.type]?.slam;
      if (slam) radius = slam.radius * G.slamRadiusMul;
    }
    if (radius > 0) pressGrassRing(ev.x, ev.z, radius, speed);
  }
}

function pressGrassRing(x, z, radius, speed) {
  const c = ENV_MOTION.grass.cellMeters;
  const span = Math.ceil(radius / c);
  const gx = Math.floor(x / c);
  const gz = Math.floor(z / c);
  const dirty = new Set();
  for (let dx = -span; dx <= span; dx++) {
    for (let dz = -span; dz <= span; dz++) {
      for (const { g, i } of grassGrid.get((gx + dx) * 4096 + gz + dz) ?? []) {
        const it = grassMeshes[g].items[i];
        const d = Math.hypot(it.x - x, it.z - z);
        if (d > radius) continue;
        grassMeshes[g].mesh.userData.pressTime.array[i] = worldTime + d / speed;
        dirty.add(g);
      }
    }
  }
  for (const g of dirty) grassMeshes[g].mesh.userData.pressTime.needsUpdate = true;
}

// Đơn vị đi qua làm bụi cỏ rạp xuống: ghi thời điểm bị giẫm, shader tự dựng lại sau recoverSeconds.
function pressGrass(state) {
  const G = ENV_MOTION.grass;
  const { x: cx, z: cz } = state.chief;
  const c = G.cellMeters;
  const dirty = new Set();
  let pressers = 0;
  const press = (e) => {
    const gx = Math.floor(e.x / c);
    const gz = Math.floor(e.z / c);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        for (const { g, i } of grassGrid.get((gx + dx) * 4096 + gz + dz) ?? []) {
          const it = grassMeshes[g].items[i];
          if (Math.hypot(it.x - e.x, it.z - e.z) > G.pressRadius * it.base) continue;
          grassMeshes[g].mesh.userData.pressTime.array[i] = worldTime;
          dirty.add(g);
        }
      }
    }
  };
  press(state.chief);
  for (const e of state.entities) {
    if (pressers >= G.maxPressers) break;
    const kind = ENTITIES[e.type].kind;
    if (kind !== 'soldier' && kind !== 'villager' && kind !== 'monster') continue;
    if (e.status === 'DEAD' || Math.abs(e.x - cx) > G.pressRange || Math.abs(e.z - cz) > G.pressRange) continue;
    pressers++;
    press(e);
  }
  for (const g of dirty) grassMeshes[g].mesh.userData.pressTime.needsUpdate = true;
}

// Gió chung → độ lệch đung đưa của mọi sprite khai báo sway (cây, cỏ): hướng theo chiều ngang màn hình (đổi dấu khi
// xoay camera), mạnh theo cơn gió.
function updateMotion(state) {
  const w = wind(worldTime);
  const speed = Math.hypot(w.x, w.z) || 1;
  const yaw = state.camera.yaw;
  const side = (w.x * Math.cos(yaw) - w.z * Math.sin(yaw)) / speed;
  const m = ENV_MOTION.sway;
  const amp = (m.calm + (1 - m.calm) * w.gust) * (m.sideMin + (1 - m.sideMin) * Math.abs(side));
  setSpriteMotion(worldTime, side < 0 ? -amp : amp);
}

// ---------- Mũi Tên Đỏ báo cửa quái sắp tràn vào ----------

function createRaidArrows() {
  for (const g of GATES) {
    const arrow = createSpriteMesh('raidArrow', { castShadow: false });
    const p = gatePoint(g, RING.gateInner + 1); // phía trong cửa: không bị lớp sương vùng ngoài che
    arrow.position.set(p.x, 0, p.z);
    arrow.scale.setScalar(2); // to, dễ thấy từ xa
    arrow.material.emissive.setHex(0xdc2626);
    arrow.material.emissiveIntensity = 0.6;
    arrow.visible = false;
    worldScene.add(arrow);
    raidArrows.push(arrow);
  }
}

function updateRaidArrows(state) {
  const r = state.raid;
  const on = r && (r.phase === 'ALARM' || r.phase === 'RAID');
  raidArrows.forEach((arrow, i) => {
    arrow.visible = on && r.gates.includes(i);
    if (arrow.visible) arrow.position.y = 1.2 + Math.abs(Math.sin(state.time * 4)) * 0.5; // nhún nhảy
  });
}

// Cây và tiểu cảnh nằm trong chỗ đã xây công trình bị dọn đi (tính lại từ danh sách công trình, nên tải save cũng đúng).
function updateFlora(state, yaw) {
  const buildings = state.entities.filter((e) => ENTITIES[e.type].kind === 'building');
  const key = buildings.map((b) => b.id).join(',');
  if (key !== floraBuildingsKey) {
    floraBuildingsKey = key;
    const margin = 0.5;
    for (const g of [...treeGroups, ...decorGroups]) {
      g.items = g.all.filter((t) =>
        !buildings.some((b) => {
          const f = footprintOf(b.type, b.x, b.z);
          return Math.abs(t.x - b.x) < f.w / 2 + margin && Math.abs(t.z - b.z) < f.h / 2 + margin;
        }));
      g.mesh.count = g.items.length;
      if (g.colored) {
        g.items.forEach((t, i) => g.mesh.setColorAt(i, t.color));
        if (g.mesh.instanceColor) g.mesh.instanceColor.needsUpdate = true;
      }
    }
    decorLights = decorGroups.flatMap((g) => g.items.filter((it) => it.light));
    floraYaw = null;
  }
  // Nấm Khổng Lồ / Tượng Đá trong khu còn sương: chỉ vẽ khi Trưởng làng đứng gần (sương mở quanh ông FOG.visionRadius)
  const near = FOG.visionRadius + 4;
  const lit = new Map();
  for (const g of decorGroups) {
    if (g.sector === undefined || g.sector === null) continue;
    if (!lit.has(g.sector)) lit.set(g.sector, isSectorLit(state, g.sector));
    g.mesh.visible = lit.get(g.sector)
      || g.items.some((it) => Math.abs(it.x - state.chief.x) < near && Math.abs(it.z - state.chief.z) < near);
  }
  if (yaw === floraYaw) return; // chỉ cập nhật ma trận khi camera xoay hoặc cây đổi
  floraYaw = yaw;
  for (const g of treeGroups) setSpriteInstances(g.mesh, g.items, yaw);
  for (const g of decorGroups) {
    setSpriteInstances(g.mesh, g.items, yaw);
    g.mesh.boundingSphere = null; // three.js tính lại bao cầu (bỏ vẽ khi ngoài khung nhìn) theo ma trận mới
  }
}

// ---------- Bóng mờ xem trước khi xây ----------

function updateGhost(state) {
  const bm = state.buildMode;
  const show = bm !== null && bm.x !== null;
  ghostDecal.visible = show;
  if (ghostSprite && (!show || ghostSprite.userData.spriteName !== ENTITIES[bm.type].sprite)) {
    releaseSpriteMesh(ghostSprite);
    ghostSprite = null;
  }
  if (!show) return;
  const f = footprintOf(bm.type, bm.x, bm.z);
  const color = bm.reason ? GHOST_BLOCKED : GHOST_OK;
  ghostDecal.position.set(bm.x, SELECTION.decalY, bm.z);
  ghostDecal.scale.set(f.w, 1, f.h);
  ghostDecal.material.color.setHex(color);
  if (!ghostSprite) {
    ghostSprite = createSpriteMesh(ENTITIES[bm.type].sprite, { castShadow: false });
    worldScene.add(ghostSprite);
  }
  ghostSprite.position.set(bm.x, 0, bm.z);
  ghostSprite.material.color.setHex(color);
}

// ---------- Công trình: tạo/gỡ mesh theo state ----------

function spriteFor(e) {
  const def = ENTITIES[e.type];
  if (def.stockSprites) {
    // Hình theo lượng còn lại (Vườn Nấm): mốc cao nhất mà stock / maxStock đạt tới
    const ratio = (e.stock ?? 0) / def.maxStock;
    let sprite = def.sprite;
    for (const st of def.stockSprites) if (ratio >= st.from) sprite = st.sprite;
    return sprite;
  }
  return def.kind === 'pedestal' && e.tower !== 'NONE' ? def.litSprite : def.sprite;
}

function syncStructures(state) {
  const present = new Set();
  for (const e of state.entities) {
    if (!STRUCTURE_KINDS.has(ENTITIES[e.type].kind)) continue;
    present.add(e.id);
    const want = spriteFor(e);
    let mesh = meshes.get(e.id);
    if (mesh && mesh.userData.spriteName !== want) {
      releaseSpriteMesh(mesh); // bệ trống → trụ đã xây
      mesh = null;
    }
    if (!mesh) {
      mesh = createStructureMesh(e, want);
      meshes.set(e.id, mesh);
    }
    styleStructure(mesh, e, state);
  }
  for (const [id, mesh] of meshes) {
    if (present.has(id)) continue;
    releaseStructureMesh(mesh);
    meshes.delete(id);
  }
}

function createStructureMesh(e, spriteName) {
  const def = ENTITIES[e.type];
  const castShadow = !def.noShadow;
  const mesh = createSpriteMesh(spriteName, { castShadow });
  mesh.userData.entityId = e.id;
  mesh.position.set(e.x, 0, e.z);
  worldScene.add(mesh);
  if (e.type === 'fence') {
    // Hàng Rào: cọc giữa là mesh chính, 2 cọc 2 bên là mesh riêng dọc theo cửa (mỗi cọc tự quay theo camera)
    const vertical = Math.abs(e.z) > Math.abs(e.x); // cửa Bắc/Nam: rào chạy theo trục x
    mesh.userData.extras = [-1, 1].map((side) => {
      const post = createSpriteMesh(spriteName, { castShadow });
      post.userData.entityId = e.id;
      const off = side * BUILD.gridSize;
      post.position.set(e.x + (vertical ? off : 0), 0, e.z + (vertical ? 0 : off));
      worldScene.add(post);
      return post;
    });
  }
  if (def.core) {
    // Lõi Chòi Canh: sprite con material riêng, phát sáng theo bậc lõi (như vũ khí)
    const core = createSpriteMesh(def.core, { billboard: false, castShadow: false });
    core.position.z = SPRITE.weaponLayerOffset;
    core.userData.entityId = e.id;
    core.userData.role = 'core';
    mesh.add(core);
  }
  return mesh;
}

function releaseStructureMesh(mesh) {
  for (const post of mesh.userData.extras ?? []) releaseSpriteMesh(post);
  releaseSpriteMesh(mesh);
}

// Trụ đang sáng phát quang; trụ tắt xám lại; điểm khai thác cạn thì xám đi.
function styleStructure(mesh, e, state) {
  const kind = ENTITIES[e.type].kind;
  if (kind === 'pedestal') {
    const lit = e.tower === 'LIT';
    mesh.material.color.setHex(e.tower === 'OFF' ? 0x8a8a8a : 0xffffff);
    mesh.material.emissive.setHex(lit ? TOWER.litGlowColor : 0x000000);
    mesh.material.emissiveIntensity = lit ? TOWER.litGlowIntensity * glowMul * breathe(e.id, worldTime, lampLevel) : 0;
    setGlowGain(mesh.material, lit);
  } else if (kind === 'node') {
    mesh.material.color.setHex(e.stock > 0 ? 0xffffff : 0x7a7a7a);
    setGlowGain(mesh.material, e.stock > 0);
    styleHarvestHint(mesh.material, harvestHint(state, e), e);
  } else if (e.type === 'fence') {
    styleFence(mesh, e);
  } else if (e.type === 'watchtower') {
    const core = mesh.children.find((c) => c.userData.role === 'core');
    const tier = WEAPON_TIERS[(e.coreTier ?? 1) - 1];
    core.material.emissive.setHex(tier.emissive ?? 0x000000);
    core.material.emissiveIntensity = tier.emissive ? glowMul * breathe(e.id, worldTime, lampLevel) : 0;
  }
}

// Làm nổi bật điểm thu hoạch (HARVEST_HINT): viền pixel thở nhẹ, đậm hơn ban đêm; trong tầm khai thác thêm lấp lánh.
function styleHarvestHint(material, hint, e) {
  const H = HARVEST_HINT;
  let level = 0;
  if (hint) {
    const base = hint === 'reach' ? H.reachLevel : H.nearLevel;
    const phase = (e.x * 0.37 + e.z * 0.61) % (Math.PI * 2);
    level = Math.min(1, base * (1 + H.nightBoost * lampLevel) * (1 + H.pulse * Math.sin(worldTime * H.pulseSpeed + phase)));
  }
  material.userData.hint.value = level;
  material.userData.hintSparkle.value = hint === 'reach' ? 1 : 0;
}

// Hậu kỳ bloom: tinh thể của trụ tắt / mỏ cạn không phát sáng (glowGain của sprites.js)
function setGlowGain(material, on) {
  const g = material.userData.glowGain;
  if (g) g.value = on ? material.userData.glowGainBase : 0;
}

// Hàng Rào: sạm dần theo HP mất; trúng đòn (HP giảm) chớp trắng FX.flashSeconds — đọc thẳng từ HP, không cần sự kiện.
const _fenceColor = new THREE.Color();
const FENCE_HURT_COLOR = new THREE.Color(0x8a5a4a);
function styleFence(mesh, e) {
  const ud = mesh.userData;
  if (ud.lastHp !== undefined && e.hp < ud.lastHp - 1e-6) ud.flashUntil = performance.now() + FX.flashSeconds * 1000;
  ud.lastHp = e.hp;
  const flashing = (ud.flashUntil ?? 0) > performance.now();
  _fenceColor.setHex(0xffffff).lerp(FENCE_HURT_COLOR, 1 - e.hp / maxHpOf(e));
  for (const m of [mesh, ...ud.extras]) {
    m.material.color.copy(_fenceColor);
    m.material.emissive.setHex(flashing ? 0xffffff : 0x000000);
    m.material.emissiveIntensity = flashing ? 1 : 0;
  }
}

export function getSelectableMeshes() {
  return [...meshes.values()].flatMap((m) => [m, ...(m.userData.extras ?? [])]);
}

export function getGroundMesh() {
  return ground;
}

// kind 'move': chuột trái lên đất trống (Trưởng làng đi tới) — màu ngọc; còn lại (chuột phải lên đất) màu nhạt.
export function showClickPing(point, kind = 'ping') {
  pingRing.material.color.setHex(kind === 'move' ? SELECTION.colors.movePing : SELECTION.colors.ping);
  pingRing.position.set(point.x, SELECTION.decalY, point.z);
  pingTimer = SELECTION.pingDuration;
}

// ---------- Sương mù ----------
// Một mặt phẳng phủ cả bản đồ ở độ cao FOG.height. Shader tính mỗi điểm sương che điểm mặt đất nào
// (dọc tia nhìn từ camera), rồi bỏ (discard) theo ma trận lốm đốm Bayer 4x4 — sương tan kiểu pixel,
// không dùng alpha mờ nên không có lỗi sắp xếp độ trong suốt.

const FOG_VERTEX = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const FOG_FRAGMENT = /* glsl */ `
  uniform float uClear[12];
  uniform float uRising[12];
  uniform vec3 uPed[12];
  uniform vec2 uChief;
  uniform float uVision;
  uniform float uSoft;
  uniform float uTime;
  uniform float uCells;
  uniform float uDitherCells;
  uniform float uZone0;
  uniform float uRing;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uTint;
  uniform vec2 uDrift;
  uniform vec3 uWispColor;
  uniform float uWispHeight;
  uniform float uWispScale;
  uniform float uWispDrift;
  uniform float uWisps;
  uniform float uBaseDrift;
  uniform float uBreathe;
  uniform float uBreatheSeconds;
  uniform float uWaveBand;
  uniform vec3 uWaveColor;
  uniform vec3 uShadeColor;
  uniform float uPenumbra;
  uniform float uPenumbraDensity;
  uniform float uRimSoft;
  uniform vec3 uGlowColor;
  uniform float uGlowRadius;
  uniform float uGlowPulse;
  uniform float uGlowMix;
  uniform vec3 uRimLin;
  uniform float uRimWidth;
  uniform float uNight;
  uniform vec3 uNightColor;
  uniform float uNightMix;
  uniform vec3 uVeinColor;
  uniform float uVeinMix;
  uniform float uVeinScale;
  uniform float uVeinWidth;
  uniform float uVeinDrift;
  uniform float uVeinPulse;
  varying vec3 vWorld;

  const float BAYER[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  // 3 bậc cứng theo độ mạnh k (0–1): 0, nửa, đủ — đổi màu theo bậc, không chuyển mượt
  float steps3(float k) { return k > 0.66 ? 1.0 : (k > 0.33 ? 0.5 : 0.0); }

  void main() {
    // Điểm mặt đất nằm phía sau điểm sương này theo tia nhìn từ camera
    float t = cameraPosition.y / (cameraPosition.y - vWorld.y);
    vec2 g = cameraPosition.xz + (vWorld.xz - cameraPosition.xz) * t;
    float r = length(g);
    if (r < uZone0 - uRimSoft - uPenumbra) discard; // Vùng 0 luôn sáng (trừ dải chạng vạng sát mép)
    int zone = r < uZone0 + uRing ? 1 : (r < uZone0 + 2.0 * uRing ? 2 : 3);
    float a = atan(-g.y, g.x);
    if (a < 0.0) a += 6.2831853;
    int q = int(min(3.0, floor(a / 1.5707963)));
    int si = (zone - 1) * 4 + q;
    float clear = uClear[si];
    bool rising = uRising[si] > 0.5;

    // Sóng tròn từ Bệ Đá Cổ (uPed: x, z, tầm tới điểm xa nhất của khu): trong mặt sóng đã tan, dải lốm đốm ở mặt sóng
    vec3 ped = uPed[si];
    float dp = length(g - ped.xy);
    float e = rising ? 1.0 - (1.0 - clear) * (1.0 - clear) : clear; // sóng thắp chậm dần về cuối
    float front = e * (ped.z + uWaveBand);
    float sector = smoothstep(front - uWaveBand, front, dp);

    // Lỗ nhìn quanh Trưởng làng, mép lởm chởm theo nhiễu
    float n = noise(g * 0.35 + uTime * 0.1);
    float d = length(g - uChief) + (n - 0.5) * uSoft;
    d += sin(uTime * 6.2831853 / uBreatheSeconds + atan(g.y - uChief.y, g.x - uChief.x) * 3.0) * uBreathe; // mép "thở"
    float hole = smoothstep(uVision - uSoft, uVision + uSoft, d);
    // Mép Vùng 0 lốm đốm thay vì cắt thẳng
    float rim = smoothstep(uZone0 - uRimSoft, uZone0 + uRimSoft, r);
    float edge = hole * rim;
    // Viền chạng vạng: dải lốm đốm thưa màu tối ngay phía trong 2 mép trên
    float shade = min(smoothstep(uVision - uSoft - uPenumbra, uVision - uSoft, d),
                      smoothstep(uZone0 - uRimSoft - uPenumbra, uZone0 - uRimSoft, r));

    // Lốm đốm pixel (ô cố định trong thế giới)
    vec2 cell = floor(vWorld.xz * uDitherCells);
    int bi = int(mod(cell.x, 4.0)) + int(mod(cell.y, 4.0)) * 4;
    float th = (BAYER[bi] + 0.5) / 16.0;
    bool body = sector * edge > th;
    if (!body && sector * shade * uPenumbraDensity <= th) discard;

    vec3 col = uShadeColor;
    bool rimHit = false;
    if (body) {
      // Lớp dưới: mây tím trôi chậm theo gió, lượng tử hóa vài bậc cho hợp phong cách pixel
      float m = noise(floor(vWorld.xz * uCells) / uCells * 0.08 - uDrift * uBaseDrift * 0.08);
      m = floor(m * 4.0) / 3.0;
      col = mix(uColorA, uColorB, m);
      // Lớp trên (M6): điểm trên mặt phẳng ảo cao hơn theo cùng tia nhìn → lệch thị sai khi xoay / dời camera; trôi nhanh hơn
      if (uWisps > 0.5) {
        float tw = (cameraPosition.y - uWispHeight) / (cameraPosition.y - vWorld.y);
        vec2 pw = cameraPosition.xz + (vWorld.xz - cameraPosition.xz) * tw;
        float w = noise(floor(pw * uCells) / uCells * uWispScale - uDrift * uWispDrift * uWispScale);
        w = floor(w * 4.0) / 3.0;
        col = mix(col, uWispColor, w > 0.99 ? 0.55 : (w > 0.6 ? 0.2 : 0.0));
      }
      // Mép sương đặc tối dần 2 bậc về màu chạng vạng
      col = mix(col, uShadeColor, 0.5 * steps3(1.0 - edge));
      // Mặt sóng: thắp trụ → dải sáng đẩy sương; Soft-Fail → dải tối tràn vào
      if (clear > 0.0 && clear < 1.0) {
        float wb = steps3(1.0 - abs(dp - front) / uWaveBand);
        col = mix(col, rising ? uWaveColor : uShadeColor, 0.6 * wb);
        // Viền năng lượng lam ngọc: lốm đốm còn sót ở phần trong của dải sóng (sát chỗ đã tan) → màu HDR bắt Bloom
        rimHit = rising && dp < front - uWaveBand * (1.0 - uRimWidth);
      }
    }
    col *= uTint;
    // Đêm: ngả sắc chàm + vân năng lượng tím hồng (đường đồng mức của nhiễu, trôi theo gió, sáng tắt lốm đốm theo đoạn)
    if (body && uNight > 0.0) {
      col = mix(col, uNightColor, uNight * uNightMix);
      vec2 vp = floor(vWorld.xz * uCells) / uCells * uVeinScale - uDrift * uVeinDrift * uVeinScale;
      float vn = 0.7 * noise(vp) + 0.3 * noise(vp * 2.7 + 13.0);
      float vein = 1.0 - abs(vn - 0.5) / uVeinWidth;
      if (vein > 0.0) {
        float pulse = 0.5 + 0.5 * sin(uTime * 6.2831853 / uVeinPulse + noise(vp * 0.6 + 41.0) * 12.566);
        if (uNight * pulse > th) col = mix(col, uVeinColor, uVeinMix * (vein > 0.45 ? 1.0 : 0.5));
      }
    }
    // Bệ Đá Cổ chưa thắp: đốm xanh lam lốm đốm xuyên sương, sáng lên xuống chậm (không nhân màu đêm để vẫn nổi)
    if (body && clear < 1.0 && dp < uGlowRadius) {
      float pulse = 0.8 + 0.2 * sin(uTime * 6.2831853 / uGlowPulse);
      float gl = (1.0 - clear) * (1.0 - smoothstep(uGlowRadius * 0.3, uGlowRadius, dp)) * pulse;
      if (gl > th) col = mix(col, uGlowColor, uGlowMix * (gl > 0.66 ? 1.0 : 0.5));
    }
    // Màu sương chỉnh theo kiểu "ghi thẳng ra màn hình": đổi về tuyến tính rồi để colorspace_fragment / OutputPass mã hóa lại
    // → nhìn y hệt dù vẽ thẳng hay qua hậu kỳ (postfx.js)
    gl_FragColor = sRGBTransferEOTF(vec4(col, 1.0));
    if (rimHit) gl_FragColor.rgb = uRimLin; // đã tuyến tính, kênh mạnh nhất = FOG.waveRim.hdr
    #include <colorspace_fragment>
  }
`;

// Tâm sóng của 12 khu (= Bệ Đá Cổ ở giữa khu) và tầm tới điểm xa nhất của khu, để mặt sóng quét hết khu trong đúng
// waveSeconds / refogSeconds. Khu Vùng 1 nới thêm dải mép + chạng vạng lấn vào Vùng 0.
function sectorWaveOrigins() {
  const out = [];
  for (let zone = 1; zone < ZONES.length; zone++) {
    for (let q = 0; q < 4; q++) {
      const c = sectorCenter(zone, q);
      const margin = zone === 1 ? FOG.rimSoftness + FOG.penumbraMeters : 0;
      out.push(new THREE.Vector3(c.x, c.z, sectorReach(zone, q, margin)));
    }
  }
  return out;
}

// Màu tuyến tính (THREE.Color tự đổi từ hex sRGB) nhân lên để kênh mạnh nhất = hdr — vượt ngưỡng Bloom (postfx.js)
function hdrColor(hex, hdr) {
  const c = new THREE.Color(hex);
  return c.multiplyScalar(hdr / Math.max(c.r, c.g, c.b));
}

function createFog(scene) {
  const size = MAP.halfSize * 2;
  const geometry = new THREE.PlaneGeometry(size, size);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    vertexShader: FOG_VERTEX,
    fragmentShader: FOG_FRAGMENT,
    uniforms: {
      uClear: { value: fogClear },
      uChief: { value: new THREE.Vector2() },
      uVision: { value: FOG.visionRadius },
      uSoft: { value: FOG.edgeSoftness },
      uTime: { value: 0 },
      uCells: { value: FOG.cellsPerMeter },
      uDitherCells: { value: FOG.ditherCellsPerMeter },
      uZone0: { value: ZONES[0].outer },
      uRing: { value: ZONES[1].outer - ZONES[1].inner },
      uColorA: { value: new THREE.Color(FOG.colorA) },
      uColorB: { value: new THREE.Color(FOG.colorB) },
      uTint: { value: new THREE.Color(0xffffff) }, // màu theo giờ trong ngày (đêm tối hơn)
      uDrift: { value: windDrift }, // quãng gió đã thổi (m) — cộng dồn trong updateFog, không nhảy khi gió đổi
      uWispColor: { value: new THREE.Color(FOG.wispColor) },
      uWispHeight: { value: FOG.wispHeight },
      uWispScale: { value: FOG.wispScale },
      uWispDrift: { value: FOG.wispDrift },
      uWisps: { value: 1 }, // 0 ở mức đồ họa Nhẹ: bỏ lớp mây trên
      uBaseDrift: { value: FOG.baseDrift },
      uBreathe: { value: FOG.breatheMeters },
      uBreatheSeconds: { value: FOG.breatheSeconds },
      uRising: { value: fogRising },
      uPed: { value: sectorWaveOrigins() },
      uWaveBand: { value: FOG.waveBand },
      uWaveColor: { value: new THREE.Color(FOG.waveColor) },
      uShadeColor: { value: new THREE.Color(FOG.shadeColor) },
      uPenumbra: { value: FOG.penumbraMeters },
      uPenumbraDensity: { value: FOG.penumbraDensity },
      uRimSoft: { value: FOG.rimSoftness },
      uGlowColor: { value: new THREE.Color(FOG.pedestalGlow.color) },
      uGlowRadius: { value: FOG.pedestalGlow.radius },
      uGlowPulse: { value: FOG.pedestalGlow.pulseSeconds },
      uGlowMix: { value: FOG.pedestalGlow.mix },
      uRimLin: { value: hdrColor(FOG.waveRim.color, FOG.waveRim.hdr) },
      uRimWidth: { value: FOG.waveRim.width },
      uNight: { value: 0 }, // dayLight().night — đổi mỗi frame trong updateDayNight
      uNightColor: { value: new THREE.Color(FOG.night.color) },
      uNightMix: { value: FOG.night.mix },
      uVeinColor: { value: new THREE.Color(FOG.night.veinColor) },
      uVeinMix: { value: FOG.night.veinMix },
      uVeinScale: { value: FOG.night.veinScale },
      uVeinWidth: { value: FOG.night.veinWidth },
      uVeinDrift: { value: FOG.night.veinDrift },
      uVeinPulse: { value: FOG.night.veinPulseSeconds },
    },
  });
  fog = new THREE.Mesh(geometry, material);
  fog.position.y = FOG.height;
  fog.frustumCulled = false;
  scene.add(fog);
}

// Vân nước trôi theo dòng: bước 1 điểm ảnh mặt đất (không trượt mượt nửa điểm ảnh)
function updateStream(state) {
  const cells = NIGHT_LIGHTS.poolCellsPerMeter;
  groundUniforms.uStreamFlow.value = Math.floor(state.time * STREAM.flowSpeed * cells) / cells;
}

function updateFog(state, dt) {
  const u = fog.material.uniforms;
  u.uChief.value.set(state.chief.x, state.chief.z);
  u.uTime.value = state.time;
  const wnd = wind(state.time);
  windDrift.x += wnd.x * dt;
  windDrift.y += wnd.z * dt;
  // Khu có trụ sáng thì sóng sáng lan từ bệ (waveSeconds); trụ tắt (M4) thì sương tràn ngược vào (refogSeconds)
  for (const e of state.entities) {
    if (e.type !== 'pedestal') continue;
    const i = (e.zone - 1) * 4 + e.quadrant;
    const target = e.tower === 'LIT' ? 1 : 0;
    if (target === fogClear[i]) continue;
    const rising = target > fogClear[i];
    fogRising[i] = rising ? 1 : 0;
    fogClear[i] = rising ? Math.min(1, fogClear[i] + dt / FOG.waveSeconds) : Math.max(0, fogClear[i] - dt / FOG.refogSeconds);
  }
}

// Debug/kiểm thử: độ tan hiển thị của sương ở 12 khu
export function getFogClear() {
  return [...fogClear];
}

// ---------- Mức đồ họa (M6 đợt 6E) ----------

// light = true: tắt đèn dùng chung (sprite chỉ còn Đài hắt sáng), bụi cỏ, sương sát đất + hạt, lớp mây trên của sương.
// Ẩn bằng visible (không xóa): đèn ẩn làm số đèn trong shader đổi → các material có đèn biên dịch lại 1 lần, nên main.js
// chỉ gọi lúc dựng thế giới và khi người chơi bấm nút Đồ họa.
export function applyGraphicsQuality(light) {
  for (const l of sharedLights) l.visible = !light;
  grassOn = !light;
  for (const { mesh } of grassMeshes) mesh.visible = !light;
  grassYaw = null;
  grassBuildingsKey = '';
  setAmbientEnabled(!light);
  fog.material.uniforms.uWisps.value = light ? 0 : 1;
}

// ---------- Cập nhật mỗi frame ----------

export function updateWorld(state, dt) {
  // Mặt trời bám theo tâm camera (≈ Trưởng làng; khi xem xa bằng radar thì theo chỗ đang xem để vẫn có bóng đổ)
  // và xoay theo cameraYaw, để sprite luôn được chiếu từ phía camera.
  const view = state.cameraView;
  const x = view ? view.cx : state.chief.x;
  const z = view ? view.cz : state.chief.z;
  const o = LIGHTING.sunOffset;
  const cos = Math.cos(state.camera.yaw);
  const sin = Math.sin(state.camera.yaw);
  sun.position.set(x + o.x * cos + o.z * sin, o.y, z - o.x * sin + o.z * cos);
  sun.target.position.set(x, 0, z);
  worldTime = state.time;
  updateDayNight(state);
  updateNightLights(state, dt);

  syncStructures(state);
  updateGlows(state, state.camera.yaw);
  updateFlora(state, state.camera.yaw);
  updateRocks(state.camera.yaw);
  updateMotion(state);
  updateGrass(state, state.camera.yaw);
  updateRaidArrows(state);
  updateGhost(state);
  updateFog(state, dt);
  updateStream(state);
  updateAtmosphere(state);
  updateSelectRing(state);
  updatePriorityRing(state);
  updateAuraRing(state);
  updateRangeRing(state);
  updateSlamWarning(state);
  updateBlastWarnings(state);
  updateBeamWarning(state);
  updatePing(dt);
}

// Chu kỳ ngày đêm: chỉ đổi màu / intensity của đèn có sẵn (không thêm, xóa đèn)
// Màu ánh sáng ngày – đêm nhân thêm màu vùng Trưởng làng đang đứng (atmosphere.js, M6 đợt 6B).
function updateDayNight(state) {
  const l = zoneGrade(dayLight(clockTime(state)), state.chief.x, state.chief.z);
  sun.color.setHex(l.sunColor);
  sun.intensity = l.sunIntensity;
  hemi.color.setHex(l.hemiSky);
  hemi.groundColor.setHex(l.hemiGround);
  hemi.intensity = l.hemiIntensity;
  worldScene.background.setHex(l.sky);
  worldScene.fog.color.setHex(l.sky);
  worldScene.fog.near = LIGHTING.fogNear * l.fogDistance;
  worldScene.fog.far = LIGHTING.fogFar * l.fogDistance;
  fog.material.uniforms.uTint.value.setHex(l.fogTint);
  fog.material.uniforms.uNight.value = l.night;
  altarLight.intensity = DAY_NIGHT.altarLight.intensity * l.altarLight;
  glowMul = l.glow;
  lampLevel = l.night;
  lastLight = l;
}

// Sương sát đất, hạt bay, khói / tàn lửa (ambient.js). Độ sáng hạt / sương xấp xỉ ánh sáng môi trường lên sprite
// (đèn trời + nắng đã chỉnh màu vùng) vì shader hạt không tự chịu ánh sáng.
const _amb = new THREE.Color();
const _ambSun = new THREE.Color();
const _mistColor = new THREE.Color();
function updateAtmosphere(state) {
  const l = lastLight;
  const a = ZONE_ATMOSPHERE.ambientLight;
  _amb.setHex(l.hemiSky).multiplyScalar(l.hemiIntensity * a.hemi);
  _amb.add(_ambSun.setHex(l.sunColor).multiplyScalar(l.sunIntensity * a.sun));
  _amb.r = Math.min(1, _amb.r);
  _amb.g = Math.min(1, _amb.g);
  _amb.b = Math.min(1, _amb.b);
  _mistColor.setHex(ZONE_ATMOSPHERE.groundMist.color).multiply(_amb);
  const time = clockTime(state);
  updateAmbient(state, {
    time: state.time,
    yaw: state.camera.yaw,
    drift: windDrift,
    windDir: wind(state.time),
    mistLevel: groundMistLevel(time),
    night: lampLevel,
    smoke: Math.min(1, lampLevel * 2),
    ambient: _amb,
    mistColor: _mistColor,
    meshSize: (e) => meshes.get(e.id)?.geometry.parameters,
  });
}

// ---------- Ánh sáng ban đêm (M6, đợt 6A) ----------

// Mặt cỏ: đèn điểm không chiếu lên mặt cỏ (bỏ khối đèn điểm khỏi shader này) — vũng sáng pixel thay cho chúng, nên Đài /
// đèn dùng chung chỉ hắt sáng sprite và mặt đất không có vùng sáng gradient mượt lệch phong cách.
const POINT_LIGHTS_BLOCK = '#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )';
// Suối & cầu gỗ (sau 1.3): decor.js › streamCells() tính sẵn loại từng ô điểm ảnh mặt đất (nước / nước nông / bờ / mặt cầu
// / nước dưới bóng dầm cầu) + quãng dọc dòng và lệch ngang → DataTexture; shader chỉ đọc đúng ô (texelFetch), không tính
// khoảng cách mỗi điểm ảnh. Vân nước trôi theo dòng: lấy mẫu ô nước của atlas theo (s − quãng trôi, lat), quãng trôi tăng
// theo bước 1 điểm ảnh mặt đất (groundUniforms.uStreamFlow, updateStream).
const groundUniforms = {};
function createStreamUniforms(atlasCells) {
  const cells = NIGHT_LIGHTS.poolCellsPerMeter;
  const map = streamCells(cells);
  const tex = new THREE.DataTexture(map.data, map.w, map.h, THREE.RGBAFormat, THREE.FloatType);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  Object.assign(groundUniforms, {
    uStreamMap: { value: tex },
    uStreamBox: { value: new THREE.Vector4(map.x0, map.z0, map.w, map.h) },
    // ô atlas: đường mòn, nước, bờ; [3] = hệ số nước nông
    uGroundCellsIdx: { value: new THREE.Vector4(atlasCells - 3, atlasCells - 2, atlasCells - 1, STREAM.shallowLift) },
    uStreamFlow: { value: 0 },
    uDeckWood: { value: STREAM.bridges.wood.map((hex) => new THREE.Color(hex)) },
  });
}

function createGroundMaterial(map, atlasCells) {
  createStreamUniforms(atlasCells);
  const material = new THREE.MeshStandardMaterial({ map, roughness: 1, metalness: 0 });
  if (!THREE.ShaderChunk.lights_fragment_begin.includes(POINT_LIGHTS_BLOCK)) console.warn('Mặt cỏ: không tìm thấy khối đèn điểm trong shader three.js');
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uZoneEdges: { value: new THREE.Vector3(ZONES[1].inner, ZONES[2].inner, ZONES[3].inner) },
      uZoneBlend: { value: ZONE_ATMOSPHERE.groundBlendMeters },
      uGroundCells: { value: NIGHT_LIGHTS.poolCellsPerMeter },
      uTileMeters: { value: MAP.groundTileMeters },
      uAtlasCells: { value: atlasCells }, // + ô đất nện của đường mòn, nước suối, bờ suối
      ...groundUniforms,
      // Đường mòn (sau 1.1) — cùng công thức với decor.js › pathDistance()
      uPathA: { value: new THREE.Vector4(PATHS.plazaRadius, PATHS.halfWidth, PATHS.edge, RING.gateCenter) },
      uPathB: { value: new THREE.Vector4(PATHS.start, PATHS.straightFrom, PATHS.fadeFrom, PATHS.end) },
      uPathC: { value: new THREE.Vector4(PATHS.meander, PATHS.meanderWave, PATHS.endHalfWidth, PATH_PHASE) },
      uGateDirs: { value: GATES.map((g) => new THREE.Vector4(g.dx, g.dz, g.lx, g.lz)) },
    });
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec2 vGroundWorld;\nvoid main() {')
      .replace('#include <project_vertex>', '#include <project_vertex>\n  vGroundWorld = (modelMatrix * vec4(transformed, 1.0)).xz;');
    // three.js thay chữ NUM_POINT_LIGHTS bằng số đèn trước khi biên dịch nên không #undef được — tắt cả khối
    const lightsBegin = THREE.ShaderChunk.lights_fragment_begin.replace(POINT_LIGHTS_BLOCK, '#if 0 // mặt cỏ: vũng sáng thay đèn điểm');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <lights_fragment_begin>', lightsBegin)
      .replace('void main() {', `varying vec2 vGroundWorld;
uniform vec3 uZoneEdges;
uniform float uZoneBlend;
uniform float uGroundCells;
uniform float uTileMeters;
uniform float uAtlasCells;
uniform vec4 uPathA;
uniform vec4 uPathB;
uniform vec4 uPathC;
uniform vec4 uGateDirs[4];
uniform sampler2D uStreamMap;
uniform vec4 uStreamBox;
uniform vec4 uGroundCellsIdx;
uniform float uStreamFlow;
uniform vec3 uDeckWood[4];
const float GROUND_BAYER[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
// Khoảng cách tới mép đường mòn (< 0 là trên đường); fade: 0 → 1 từ fadeFrom tới end (đường thưa dần)
float pathDistance(vec2 p, out float fade) {
  float d = length(p) - uPathA.x;
  fade = 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 g = uGateDirs[i];
    float radial = dot(p, g.xy);
    if (radial < uPathB.x || radial > uPathB.w) continue;
    float taper = smoothstep(uPathB.x, uPathB.x + 3.0, radial) * (1.0 - smoothstep(uPathB.y - 4.0, uPathB.y, radial));
    float lat = dot(p, g.zw) - uPathA.w - uPathC.x * taper * sin(radial * 6.2831853 / uPathC.y + float(i) * uPathC.w);
    float t = clamp((radial - uPathB.z) / (uPathB.w - uPathB.z), 0.0, 1.0);
    float di = abs(lat) - mix(uPathA.y, uPathC.z, t);
    if (di < d) {
      d = di;
      fade = t;
    }
  }
  return d;
}
void main() {`)
      // Chất đất theo vùng (M6, đợt 6B): chọn ô atlas theo bán kính; ranh giới vùng lệch theo lốm đốm Bayer của ô điểm ảnh
      // (dải uZoneBlend m) → chuyển chất đất kiểu pixel, không trộn mờ. Ô 0 lặp đúng như texture cũ (4 m mỗi ô).
      .replace('#include <map_fragment>', `
  float zone = 0.0;
  if (length(vGroundWorld) > uZoneEdges.x - uZoneBlend) { // Vùng 0 (phần lớn màn hình trong làng) bỏ qua phép tính ranh giới
    vec2 gcell = floor(vGroundWorld * uGroundCells);
    float gb = (GROUND_BAYER[int(mod(gcell.x, 4.0)) + int(mod(gcell.y, 4.0)) * 4] + 0.5) / 16.0 - 0.5;
    float gr = length((gcell + 0.5) / uGroundCells);
    zone = step(uZoneEdges.x + gb * uZoneBlend, gr) + step(uZoneEdges.y + gb * uZoneBlend, gr) + step(uZoneEdges.z + gb * uZoneBlend, gr);
  }
  // Đường mòn (sau 1.1): chỉ xét điểm gần 2 trục cửa hoặc gần Đài; mép đường lốm đốm Bayer, ra ngoài cửa thưa dần
  vec2 pcell = floor(vGroundWorld * uGroundCells);
  vec2 pp = (pcell + 0.5) / uGroundCells;
  float reach = uPathA.y + uPathC.x + uPathA.z;
  if (min(abs(pp.x - uPathA.w), abs(pp.y - uPathA.w)) < reach || length(pp) < uPathA.x + uPathA.z) {
    float pb = (GROUND_BAYER[int(mod(pcell.x, 4.0)) + int(mod(pcell.y, 4.0)) * 4] + 0.5) / 16.0;
    float fade;
    float pd = pathDistance(pp, fade);
    if (pd < (pb - 0.5) * uPathA.z && pb >= fade) zone = uGroundCellsIdx.x;
  }
  // Suối & cầu gỗ (sau 1.3): đọc ô đã tính sẵn (decor.js › streamCells, mã loại STREAM_KIND)
  vec2 tc = vGroundWorld;
  float shade = 1.0;
  int deck = -1;
  ivec2 sc = ivec2(pcell - uStreamBox.xy);
  if (sc.x >= 0 && sc.y >= 0 && sc.x < int(uStreamBox.z) && sc.y < int(uStreamBox.w)) {
    vec4 st = texelFetch(uStreamMap, sc, 0);
    int kind = int(st.r + 0.5);
    if (kind == ${STREAM_KIND.deck}) deck = int(st.a + 0.5);
    else if (kind == ${STREAM_KIND.bank}) zone = uGroundCellsIdx.z;
    else if (kind != ${STREAM_KIND.none}) {
      zone = uGroundCellsIdx.y;
      tc = vec2(st.g - uStreamFlow, st.b);
      if (kind == ${STREAM_KIND.shallow}) shade = uGroundCellsIdx.w;
      if (kind == ${STREAM_KIND.shade}) shade = 0.62;
    }
  }
  vec2 tuv = fract(vec2(tc.x, -tc.y) / uTileMeters);
  diffuseColor *= texture2D(map, vec2((zone + tuv.x) / uAtlasCells, tuv.y));
  diffuseColor.rgb *= shade;
  if (deck >= 0) diffuseColor.rgb = uDeckWood[deck];`);
  };
  material.customProgramCacheKey = () => 'ground-zones-stream-no-point-lights';
  return material;
}

// Vũng sáng mặt đất: mỗi nguồn 1 thể hiện của InstancedMesh hình vuông nằm phẳng (1 draw call cho mọi nguồn), shader
// tô theo bậc cứng NIGHT_LIGHTS.poolBands, mép mỗi bậc ghép lốm đốm Bayer 4×4 theo ô điểm ảnh mặt cỏ (không gradient mờ).
// Hòa màu kiểu "screen" (src × (1 − dst) + dst): chỉ làm sáng lên, chồng nhiều vũng không cháy trắng. Chỉ tô điểm ảnh
// trong vũng nên giá phụ thuộc diện tích sáng, không phải số nguồn × cả màn hình.
const POOL_VERTEX = /* glsl */ `
  varying vec2 vWorld;
  varying vec3 vCenterRadius;
  varying vec3 vColor;
  void main() {
    vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorld = w.xz;
    vec4 c = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    vCenterRadius = vec3(c.xz, length(instanceMatrix[0].xyz));
    vColor = instanceColor;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const POOL_FRAGMENT = /* glsl */ `
  uniform float uBands;
  uniform float uEdge;
  uniform float uCells;
  uniform float uPoolGround;
  varying vec2 vWorld;
  varying vec3 vCenterRadius;
  varying vec3 vColor;
  const float BAYER[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
  void main() {
    vec2 cell = floor(vWorld * uCells);
    vec2 p = (cell + 0.5) / uCells; // tâm ô điểm ảnh: cả ô cùng một bậc
    float v = 1.0 - length(p - vCenterRadius.xy) / vCenterRadius.z;
    if (v <= 0.0) discard;
    float b = (BAYER[int(mod(cell.x, 4.0)) + int(mod(cell.y, 4.0)) * 4] + 0.5) / 16.0;
    float x = v * uBands;
    // Bậc k (1..bands) sáng k / bands; dải mép dưới của mỗi bậc (rộng uEdge) rơi lốm đốm xuống bậc thấp hơn
    float f = clamp((uEdge - fract(x)) / uEdge, 0.0, 1.0);
    float level = (floor(x) + 1.0 - step(b, f)) / uBands;
    if (level <= 0.0) discard;
    vec3 s = vColor * level;
    // Hòa "screen" vốn chỉnh khi vẽ thẳng ra màn hình (màu đã mã hóa sRGB). Qua hậu kỳ (render target tuyến tính) thì đổi
    // màu nguồn để kết quả khớp đúng ở mặt đất sáng uPoolGround (gần đúng quanh đó) — không thì vũng sáng nhạt hẳn đi.
    if (linearToOutputTexel(vec4(0.5)).r < 0.6) {
      float d = sRGBTransferEOTF(vec4(uPoolGround)).r;
      s = (sRGBTransferEOTF(vec4(uPoolGround + s * (1.0 - uPoolGround), 1.0)).rgb - d) / (1.0 - d);
    }
    gl_FragColor = vec4(s, 1.0);
  }
`;
function createLightPools(scene) {
  const geometry = new THREE.PlaneGeometry(2, 2);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    vertexShader: POOL_VERTEX,
    fragmentShader: POOL_FRAGMENT,
    uniforms: {
      uBands: { value: NIGHT_LIGHTS.poolBands },
      uEdge: { value: NIGHT_LIGHTS.poolEdge },
      uCells: { value: NIGHT_LIGHTS.poolCellsPerMeter },
      uPoolGround: { value: GRAPHICS.postProcessing.poolGround },
    },
    transparent: true, // vẽ sau vật đặc (mặt cỏ đã có trong bộ đệm màu để hòa); không ghi chiều sâu
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneMinusDstColorFactor,
    blendDst: THREE.OneFactor,
  });
  lightPools = new THREE.InstancedMesh(geometry, material, NIGHT_LIGHTS.poolMax);
  lightPools.setColorAt(0, new THREE.Color(0, 0, 0)); // instanceColor có sẵn → shader biên dịch ngay lúc dựng thế giới
  lightPools.position.y = NIGHT_LIGHTS.poolHeight;
  lightPools.frustumCulled = false;
  lightPools.castShadow = false;
  lightPools.receiveShadow = false;
  lightPools.renderOrder = -1; // trước sprite có hòa màu khác (nếu có), sau vật đặc
  scene.add(lightPools);
}

// Đèn lồng, lửa lò (trường glows của ENTITIES): gộp mọi công trình vào 1 InstancedMesh cho mỗi sprite — khung (g.sprite)
// chịu ánh sáng như cây, lớp phát sáng (g.glow) là MeshBasicMaterial + instanceColor (không chịu ánh sáng, sáng theo đêm,
// nhấp nháy theo nguồn). Tạo đủ chỗ (NIGHT_LIGHTS.glowCapacity) lúc dựng thế giới và luôn vẽ ≥ 1 thể hiện để shader
// được biên dịch ngay từ đầu, không biên dịch lúc đang chơi khi xây công trình đầu tiên.
function createGlowInstances(scene) {
  const cap = NIGHT_LIGHTS.glowCapacity;
  for (const def of [...Object.values(ENTITIES), ...Object.values(DECOR.sprites)]) {
    for (const g of def.glows ?? []) {
      if (g.sprite && !glowMeshes.has(g.sprite)) glowMeshes.set(g.sprite, createSpriteInstances(g.sprite, cap));
      if (!glowMeshes.has(g.glow)) glowMeshes.set(g.glow, createSpriteInstances(g.glow, cap, { glow: true }));
    }
  }
  for (const mesh of glowMeshes.values()) scene.add(mesh);
}

const _gm = new THREE.Matrix4();
const _gq = new THREE.Quaternion();
const _gp = new THREE.Vector3();
const _gs = new THREE.Vector3(1, 1, 1);
const _gzero = new THREE.Vector3(0, 0, 0);
const _gc = new THREE.Color();
const _gup = new THREE.Vector3(0, 1, 0);
const _gpBase = new THREE.Vector3();
// Lớp phát sáng khai báo pulse { period, hits, on }: sáng on giây ở mỗi mốc hits trong chu kỳ period (lệch pha theo id)
function pulseOn(pulse, id) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 997;
  const t = (worldTime + h * 0.37) % pulse.period;
  return pulse.hits.some((at) => t >= at && t < at + pulse.on);
}

function updateGlows(state, yaw) {
  const counts = new Map();
  const put = (name, x, y, layer, color) => {
    const mesh = glowMeshes.get(name);
    const i = counts.get(name) ?? 0;
    if (i >= mesh.instanceMatrix.count) return;
    // Billboard như sprite cha: trục ngang của sprite = (cos yaw, 0, −sin yaw), pháp tuyến về camera = (sin yaw, 0, cos yaw)
    _gp.set(x * Math.cos(yaw) + layer * Math.sin(yaw), y, -x * Math.sin(yaw) + layer * Math.cos(yaw));
    mesh.setMatrixAt(i, _gm.compose(_gp.add(_gpBase), _gq, _gs));
    if (color) mesh.setColorAt(i, color);
    counts.set(name, i + 1);
  };
  _gq.setFromAxisAngle(_gup, yaw);
  const putAll = (def, id, x, z, parent, fogged = false) => {
    _gpBase.set(x, 0, z);
    const lit = NIGHT_LIGHTS.glowIntensity * flicker(id, worldTime, def.light?.flicker ?? 0);
    for (const g of def.glows) {
      if (g.pulse && !pulseOn(g.pulse, id)) continue; // chớp theo nhịp (búa gõ đe): ngoài lúc chớp thì không vẽ
      if (g.clearOnly && fogged) continue; // dấu "!" phế tích: chỉ hiện chỗ không bị sương che (isFogged)
      const ox = g.x / PIXELS_PER_METER - parent.width / 2;
      const oy = parent.height - g.y / PIXELS_PER_METER;
      if (g.sprite) put(g.sprite, ox, oy, SPRITE.weaponLayerOffset);
      // Ban ngày: độ sáng g.day (kính đèn lồng tắt tối hơn, lửa lò vẫn cháy); đêm: sáng NIGHT_LIGHTS.glowIntensity × nhấp nháy
      const day = g.day ?? NIGHT_LIGHTS.glowDay;
      put(g.glow, ox, oy, SPRITE.weaponLayerOffset * 2, _gc.setScalar(day + (lit - day) * lampLevel));
    }
  };
  for (const e of state.entities) {
    const def = ENTITIES[e.type];
    if (!def.glows) continue;
    const parent = meshes.get(e.id)?.geometry.parameters;
    const fogged = def.glows.some((g) => g.clearOnly) && isFogged(state, e.x, e.z);
    if (parent) putAll(def, e.id, e.x, e.z, parent, fogged);
  }
  for (const g of decorGroups) {
    const def = DECOR.sprites[g.name];
    if (!def?.glows) continue;
    for (const it of g.items) putAll(def, it.id, it.x, it.z, g.mesh.geometry.parameters);
  }
  for (const [name, mesh] of glowMeshes) {
    const n = counts.get(name) ?? 0;
    // không có thể hiện nào thì ẩn hẳn (đỡ 1 draw call); shader đã biên dịch sẵn lúc dựng (renderer.compile duyệt cả mesh ẩn)
    mesh.visible = n > 0;
    if (n === 0) continue;
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
}

// Mỗi frame: gom nguồn sáng (lighting.js), đưa poolMax nguồn gần nhất vào shader mặt cỏ, gán đèn dùng chung cho nguồn gần nhất.
const _poolColor = new THREE.Color();
const _poolQ = new THREE.Quaternion();
function updateNightLights(state, dt) {
  const sources = lightSources(state, lampLevel, worldTime);
  if (lampLevel > 0) sources.push(...staticLightSources(decorLights, lampLevel, worldTime));
  const { x, z } = state.chief;
  const pools = nearestSources(sources, x, z, NIGHT_LIGHTS.poolMax, { maxDistance: NIGHT_LIGHTS.poolRange });
  pools.forEach((s, i) => {
    _gp.set(s.x, 0, s.z);
    _gs.setScalar(s.radius);
    lightPools.setMatrixAt(i, _gm.compose(_gp, _poolQ, _gs));
    lightPools.setColorAt(i, _poolColor.setHex(s.color).multiplyScalar(s.strength * NIGHT_LIGHTS.poolIntensity));
  });
  if (pools.length === 0) lightPools.setMatrixAt(0, _gm.compose(_gzero, _poolQ, _gzero)); // 1 thể hiện cỡ 0
  lightPools.count = Math.max(1, pools.length);
  lightPools.instanceMatrix.needsUpdate = true;
  lightPools.instanceColor.needsUpdate = true;
  _gs.set(1, 1, 1);

  const sh = NIGHT_LIGHTS.shared;
  const wanted = nearestSources(sources, x, z, sh.count, { maxDistance: sh.distance * 2, skipOwn: true });
  updateSharedSlots(sharedSlots, wanted.map((s) => s.id), dt, sh.fadeSeconds);
  sharedSlots.forEach((slot, i) => {
    const light = sharedLights[i];
    const s = slot.id !== null && sources.find((it) => it.id === slot.id);
    if (!s) {
      light.intensity = 0;
      return;
    }
    // front: đèn lệch về phía camera chừng này m để soi mặt trước sprite (đèn ngay trên đầu chỉ chiếu xiên mép)
    const f = s.front;
    light.position.set(s.x + f * Math.sin(state.camera.yaw), sh.height, s.z + f * Math.cos(state.camera.yaw));
    light.color.copy(_poolColor.setHex(s.color));
    light.intensity = sh.intensity * s.strength * slot.level;
  });
}

// Boss gồng tia quét: viền quạt nhấp nháy nhanh dần; quạt lốm đốm lớn dần từ tâm tới viền = lúc quét.
// Đọc từ state (beamWindup, beamDirX/Z), quạt hướng theo hướng đã khóa lúc bắt đầu gồng. Không làm mờ alpha.
function updateBeamWarning(state) {
  const m = state.entities.find((e) => e.beamWindup > 0 && e.status === 'ALIVE' && !e.asleep);
  const show = !!m && !isFogged(state, m.beamX, m.beamZ);
  beamFan.visible = show;
  beamCharge.visible = show;
  if (!show) return;
  const { length, windupSeconds } = ENTITIES[m.type].beam;
  const progress = 1 - m.beamWindup / windupSeconds; // 0 → 1
  const k = 64 / 2 / (64 / 2 - 1.5); // bù viền trong texture
  const yaw = Math.atan2(-m.beamDirX, -m.beamDirZ); // quạt trong texture hướng về -z
  const blinkHz = 3 + progress * 9;
  beamFan.visible = Math.sin(state.time * blinkHz * Math.PI * 2) > -0.6;
  beamFan.position.set(m.beamX, SELECTION.decalY, m.beamZ);
  beamFan.rotation.y = yaw;
  beamFan.scale.setScalar(length * 2 * k);
  beamCharge.position.set(m.beamX, SELECTION.decalY + 0.002, m.beamZ);
  beamCharge.rotation.y = yaw;
  beamCharge.scale.setScalar(Math.max(0.2, length * 2 * k * progress));
}

// Golem gồng đập đất: viền ngoài đúng bán kính đập, nhấp nháy nhanh dần; vòng trong lớn dần tới viền = lúc đập.
// Đọc từ state (slamWindup), nên lưu/tải giữa lúc gồng vẫn hiện đúng. Không làm mờ alpha.
function updateSlamWarning(state) {
  const m = state.entities.find((e) => e.slamWindup > 0 && e.status === 'ALIVE' && !e.asleep);
  const show = !!m && !isFogged(state, m.slamX, m.slamZ);
  slamRing.visible = show;
  slamCharge.visible = show;
  if (!show) return;
  const { radius, windupSeconds } = ENTITIES[m.type].slam;
  const progress = 1 - m.slamWindup / windupSeconds; // 0 → 1
  const k = 64 / 2 / (64 / 2 - 1.5); // bù viền trong texture
  const blinkHz = 3 + progress * 9;
  slamRing.visible = Math.sin(state.time * blinkHz * Math.PI * 2) > -0.6;
  slamRing.position.set(m.slamX, SELECTION.decalY, m.slamZ);
  slamRing.scale.setScalar(radius * 2 * k);
  slamCharge.position.set(m.slamX, SELECTION.decalY + 0.002, m.slamZ);
  slamCharge.scale.setScalar(Math.max(0.2, radius * 2 * k * progress));
}

// Bọ Nổ gồng tự nổ: như vòng đập đất của Golem (viền nhấp nháy nhanh dần + vòng trong lớn dần), mỗi con 1 cặp trong pool.
// Quá số cặp thì ưu tiên con gần Trưởng làng. Đọc từ state (blastWindup), không làm mờ alpha.
function updateBlastWarnings(state) {
  const c = state.chief;
  const list = state.entities
    .filter((e) => e.blastWindup > 0 && e.status === 'ALIVE' && !e.asleep && !isFogged(state, e.blastX, e.blastZ))
    .sort((a, b) => Math.hypot(a.blastX - c.x, a.blastZ - c.z) - Math.hypot(b.blastX - c.x, b.blastZ - c.z));
  const k = 64 / 2 / (64 / 2 - 1.5); // bù viền trong texture
  blastRings.forEach(({ ring, charge }, i) => {
    const m = list[i];
    ring.visible = charge.visible = !!m;
    if (!m) return;
    const { radius, windupSeconds } = ENTITIES[m.type].selfDestruct;
    const progress = 1 - m.blastWindup / windupSeconds;
    ring.visible = Math.sin(state.time * (4 + progress * 12) * Math.PI * 2) > -0.6;
    ring.position.set(m.blastX, SELECTION.decalY, m.blastZ);
    ring.scale.setScalar(radius * 2 * k);
    charge.position.set(m.blastX, SELECTION.decalY + 0.002, m.blastZ);
    charge.scale.setScalar(Math.max(0.2, radius * 2 * k * progress));
  });
}

// Tầm bắn Chòi Canh: hiện khi đang chọn chòi hoặc đang đặt chòi mới
function updateRangeRing(state) {
  const bm = state.buildMode;
  const selected = findEntity(state, state.selectedEntityId);
  const at = bm?.type === 'watchtower' && bm.x !== null ? bm : selected?.type === 'watchtower' ? selected : null;
  rangeRing.visible = at !== null;
  if (!at) return;
  const outer = AURA_RING_PX / 2 - 1.5;
  rangeRing.position.set(at.x, SELECTION.decalY, at.z);
  rangeRing.scale.setScalar(WATCHTOWER.range * 2 * (AURA_RING_PX / 2 / outer));
}

function updateAuraRing(state) {
  const c = state.chief;
  auraRing.visible = c.status === 'ALIVE';
  if (!auraRing.visible) return;
  const outer = AURA_RING_PX / 2 - 1.5; // bán kính vòng trong texture (px)
  const pulse = 1 + Math.sin(state.time * SELECTION.pulseSpeed) * FX.auraPulseAmount;
  auraRing.position.set(c.x, SELECTION.decalY, c.z);
  auraRing.scale.setScalar(AURA.radius * 2 * (AURA_RING_PX / 2 / outer) * pulse);
}

function updatePriorityRing(state) {
  const target = findEntity(state, state.priorityTargetId);
  priorityRing.visible = target !== null && target.status === 'ALIVE';
  if (!priorityRing.visible) return;
  const pulse = 1 + Math.sin(state.time * SELECTION.targetPulseSpeed) * SELECTION.priorityPulseAmount;
  priorityRing.position.set(target.x, SELECTION.decalY, target.z);
  priorityRing.scale.setScalar(ENTITIES[target.type].ringSize * SELECTION.priorityRingScale * pulse);
}

function updateSelectRing(state) {
  const selected = findEntity(state, state.selectedEntityId);
  selectRing.visible = selected !== null && selected.status !== 'DEAD';
  if (!selectRing.visible) return;
  const def = ENTITIES[selected.type];
  const pulse = 1 + Math.sin(state.time * SELECTION.pulseSpeed) * SELECTION.pulseAmount;
  selectRing.position.set(selected.x, SELECTION.decalY, selected.z);
  selectRing.scale.setScalar(def.ringSize * pulse);
  selectRing.material.color.setHex(SELECTION.colors[def.faction]);
}

// Thu nhỏ + nhấp nháy rồi biến mất (không làm mờ alpha — giữ quy tắc alphaTest).
function updatePing(dt) {
  if (pingTimer <= 0) {
    pingRing.visible = false;
    return;
  }
  pingTimer -= dt;
  const t = Math.max(0, pingTimer / SELECTION.pingDuration);
  pingRing.scale.setScalar(SELECTION.pingSize * (0.3 + 0.7 * t));
  pingRing.visible = t > 0.35 || Math.floor(t * 20) % 2 === 0;
}
