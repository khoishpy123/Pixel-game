// Mặt đất, ánh sáng, cây cối, công trình (Đài, Bệ Đá Cổ/Trụ, điểm khai thác), sương mù và decal mặt đất.
import * as THREE from 'three';
import {
  MAP, LIGHTING, WORLD, ENTITIES, SELECTION, AURA, FX, FOG, ZONES, TOWER, RING, SPRITE, WATCHTOWER, WEAPON_TIERS, BUILD, DAY_NIGHT,
} from './config.js';
import { dayLight, clockTime } from './daynight.js';
import {
  createSpriteMesh, releaseSpriteMesh, createSpriteInstances, setSpriteInstances,
  createGroundTexture, createGroundRing, createFootprintDecal, createGroundFan,
} from './sprites.js';
import { findEntity, initialSpawns, maxHpOf, isFogged, BOSS_LAIRS } from './state.js';
import { footprintOf } from './economy.js';
import { rockCells, GATES, gatePoint } from './terrain.js';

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

const STRUCTURE_KINDS = new Set(['structure', 'pedestal', 'node', 'building', 'cage', 'chest']);
const GHOST_OK = 0x86efac;
const GHOST_BLOCKED = 0xf87171;
const AURA_RING_PX = 96;

let worldScene;
let sun;
let hemi;
let altarLight; // PointLight cố định ở Đài, chỉ sáng về đêm (chỉ đổi intensity)
let glowMul = 1; // hệ số phát sáng ban đêm cho Trụ Ánh Sáng, lõi Chòi Canh
let ground;
let selectRing;
let pingRing;
let priorityRing;
let auraRing;
let rangeRing; // tầm bắn Chòi Canh (khi chọn chòi hoặc đang đặt chòi)
let slamRing; // vòng đỏ cảnh báo Golem đập đất (viền ngoài, nhấp nháy nhanh dần)
let slamCharge; // vòng đỏ trong lớn dần tới viền ngoài = lúc đập
let beamFan; // viền quạt cảnh báo tia quét Boss Cổ Thụ (nhấp nháy nhanh dần)
let beamCharge; // quạt lốm đốm lớn dần tới viền = lúc quét
let pingTimer = 0;
let trees;
let allTrees = []; // mọi cây sinh từ seed
let treeItems = []; // cây đang hiện (trừ cây nằm trong chỗ đã xây công trình)
let treeYaw = null;
let treeBuildingsKey = '';
let rockMeshes = []; // [{ mesh, items }] — tảng đá lớn/nhỏ của vành đá, vẽ gộp
let rockYaw = null;
const raidArrows = []; // 4 Mũi Tên Đỏ ở 4 cửa (bật khi báo động / Fog Raid)
let ghostDecal;
let ghostSprite = null;
let fog;
const fogClear = new Float32Array(12); // độ tan hiển thị của 12 khu (0 = sương dày, 1 = tan hết)
const meshes = new Map(); // entityId → mesh công trình (mesh không bao giờ nằm trong state)

export function createWorld(scene, state) {
  worldScene = scene;
  const rand = mulberry32(WORLD.seed);
  const size = MAP.halfSize * 2;

  scene.background = new THREE.Color(LIGHTING.fogColor);
  scene.fog = new THREE.Fog(LIGHTING.fogColor, LIGHTING.fogNear, LIGHTING.fogFar);

  // Mặt đất
  const groundTex = createGroundTexture(rand);
  groundTex.wrapS = THREE.RepeatWrapping;
  groundTex.wrapT = THREE.RepeatWrapping;
  groundTex.repeat.set(size / MAP.groundTileMeters, size / MAP.groundTileMeters);
  ground = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1, metalness: 0 }),
  );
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
  sun = new THREE.DirectionalLight(LIGHTING.sunColor, LIGHTING.sunIntensity);
  sun.castShadow = true;
  sun.shadow.mapSize.set(LIGHTING.shadowMapSize, LIGHTING.shadowMapSize);
  const r = LIGHTING.shadowRange;
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 80 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);

  syncStructures(state);
  placeTrees(rand);
  placeRocks();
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
}

// ---------- Cây: vẽ gộp 1 lần bằng InstancedMesh ----------

// Rải theo thực thể cố định lúc bắt đầu ván (không theo state hiện tại) để tải save vẫn ra đúng khu rừng cũ.
function placeTrees(rand) {
  const limit = MAP.halfSize - 1;
  const fixed = initialSpawns();
  const spots = fixed.filter((e) => ENTITIES[e.type].kind === 'pedestal');
  const nodes = fixed.filter((e) => ['node', 'cage', 'chest'].includes(ENTITIES[e.type].kind)); // điểm khai thác, mỏ, Lồng Giam, rương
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
  // Dọn trống quanh hang Boss SAU khi rải (lọc trong vòng lặp sẽ làm lệch chuỗi ngẫu nhiên → đổi khu rừng của save cũ)
  allTrees = allTrees.filter((t) => BOSS_LAIRS.every((b) => Math.hypot(t.x - b.lair.x, t.z - b.lair.z) >= b.treeClearRadius));
  treeItems = allTrees;
  trees = createSpriteInstances('tree', allTrees.length);
  worldScene.add(trees);
}

// ---------- Vành đá quanh Vùng 0: tảng đá vẽ gộp (2 draw call), không đổ bóng ----------

function placeRocks() {
  const rand = mulberry32(WORLD.seed ^ 0x51ab1e); // seed riêng: không làm lệch cách rải cây
  const big = [];
  const small = [];
  for (const cell of rockCells()) {
    const [lo, hi] = RING.rocksPerCell;
    const n = lo + Math.floor(rand() * (hi - lo + 1));
    for (let i = 0; i < n; i++) {
      const item = { x: cell.x + (rand() - 0.5) * 1.2, z: cell.z + (rand() - 0.5) * 1.2, scale: 0.85 + rand() * 0.4 };
      (i === 0 ? big : small).push(item);
    }
  }
  for (const [name, items] of [['boulder', big], ['boulderSmall', small]]) {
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

// Cây nằm trong chỗ đã xây công trình bị dọn đi (tính lại từ danh sách công trình, nên tải save cũng đúng).
function updateTrees(state, yaw) {
  const buildings = state.entities.filter((e) => ENTITIES[e.type].kind === 'building');
  const key = buildings.map((b) => b.id).join(',');
  if (key !== treeBuildingsKey) {
    treeBuildingsKey = key;
    const margin = 0.5;
    treeItems = allTrees.filter((t) =>
      !buildings.some((b) => {
        const f = footprintOf(b.type, b.x, b.z);
        return Math.abs(t.x - b.x) < f.w / 2 + margin && Math.abs(t.z - b.z) < f.h / 2 + margin;
      }));
    trees.count = treeItems.length;
    treeYaw = null;
  }
  if (yaw === treeYaw) return; // chỉ cập nhật ma trận khi camera xoay hoặc cây đổi
  treeYaw = yaw;
  setSpriteInstances(trees, treeItems, yaw);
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
    styleStructure(mesh, e);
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
function styleStructure(mesh, e) {
  const kind = ENTITIES[e.type].kind;
  if (kind === 'pedestal') {
    const lit = e.tower === 'LIT';
    mesh.material.color.setHex(e.tower === 'OFF' ? 0x8a8a8a : 0xffffff);
    mesh.material.emissive.setHex(lit ? TOWER.litGlowColor : 0x000000);
    mesh.material.emissiveIntensity = lit ? TOWER.litGlowIntensity * glowMul : 0;
  } else if (kind === 'node') {
    mesh.material.color.setHex(e.stock > 0 ? 0xffffff : 0x7a7a7a);
  } else if (e.type === 'fence') {
    styleFence(mesh, e);
  } else if (e.type === 'watchtower') {
    const core = mesh.children.find((c) => c.userData.role === 'core');
    const tier = WEAPON_TIERS[(e.coreTier ?? 1) - 1];
    core.material.emissive.setHex(tier.emissive ?? 0x000000);
    core.material.emissiveIntensity = tier.emissive ? glowMul : 0;
  }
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

export function showClickPing(point) {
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
  uniform vec2 uChief;
  uniform float uVision;
  uniform float uSoft;
  uniform float uTime;
  uniform float uCells;
  uniform float uZone0;
  uniform float uRing;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uTint;
  varying vec3 vWorld;

  const float BAYER[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }

  void main() {
    // Điểm mặt đất nằm phía sau điểm sương này theo tia nhìn từ camera
    float t = cameraPosition.y / (cameraPosition.y - vWorld.y);
    vec2 g = cameraPosition.xz + (vWorld.xz - cameraPosition.xz) * t;
    float r = length(g);
    if (r < uZone0) discard; // Vùng 0 luôn sáng
    int zone = r < uZone0 + uRing ? 1 : (r < uZone0 + 2.0 * uRing ? 2 : 3);
    float a = atan(-g.y, g.x);
    if (a < 0.0) a += 6.2831853;
    int q = int(min(3.0, floor(a / 1.5707963)));
    float density = 1.0 - uClear[(zone - 1) * 4 + q];

    // Lỗ nhìn quanh Trưởng làng, mép lởm chởm theo nhiễu
    float n = noise(g * 0.35 + uTime * 0.1);
    float d = length(g - uChief) + (n - 0.5) * uSoft;
    density *= smoothstep(uVision - uSoft, uVision + uSoft, d);

    // Lốm đốm pixel (ô cố định trong thế giới)
    vec2 cell = floor(vWorld.xz * uCells);
    int bi = int(mod(cell.x, 4.0)) + int(mod(cell.y, 4.0)) * 4;
    if (density <= (BAYER[bi] + 0.5) / 16.0) discard;

    // Mây tím trôi chậm, lượng tử hóa vài bậc cho hợp phong cách pixel
    float m = noise(floor(vWorld.xz * uCells) / uCells * 0.08 + vec2(uTime * 0.02, uTime * 0.01));
    m = floor(m * 4.0) / 3.0;
    gl_FragColor = vec4(mix(uColorA, uColorB, m) * uTint, 1.0);
  }
`;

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
      uZone0: { value: ZONES[0].outer },
      uRing: { value: ZONES[1].outer - ZONES[1].inner },
      uColorA: { value: new THREE.Color(FOG.colorA) },
      uColorB: { value: new THREE.Color(FOG.colorB) },
      uTint: { value: new THREE.Color(0xffffff) }, // màu theo giờ trong ngày (đêm tối hơn)
    },
  });
  fog = new THREE.Mesh(geometry, material);
  fog.position.y = FOG.height;
  fog.frustumCulled = false;
  scene.add(fog);
}

function updateFog(state, dt) {
  const u = fog.material.uniforms;
  u.uChief.value.set(state.chief.x, state.chief.z);
  u.uTime.value = state.time;
  // Khu có trụ sáng thì tan dần; trụ tắt (M4) thì sương phủ lại dần
  const step = dt / FOG.dissolveSeconds;
  for (const e of state.entities) {
    if (e.type !== 'pedestal') continue;
    const i = (e.zone - 1) * 4 + e.quadrant;
    const target = e.tower === 'LIT' ? 1 : 0;
    fogClear[i] = target > fogClear[i] ? Math.min(target, fogClear[i] + step) : Math.max(target, fogClear[i] - step);
  }
}

// Debug/kiểm thử: độ tan hiển thị của sương ở 12 khu
export function getFogClear() {
  return [...fogClear];
}

// ---------- Cập nhật mỗi frame ----------

export function updateWorld(state, dt) {
  // Mặt trời bám theo Trưởng làng và xoay theo cameraYaw, để sprite luôn được chiếu từ phía camera.
  const { x, z } = state.chief;
  const o = LIGHTING.sunOffset;
  const cos = Math.cos(state.camera.yaw);
  const sin = Math.sin(state.camera.yaw);
  sun.position.set(x + o.x * cos + o.z * sin, o.y, z - o.x * sin + o.z * cos);
  sun.target.position.set(x, 0, z);
  updateDayNight(state);

  syncStructures(state);
  updateTrees(state, state.camera.yaw);
  updateRocks(state.camera.yaw);
  updateRaidArrows(state);
  updateGhost(state);
  updateFog(state, dt);
  updateSelectRing(state);
  updatePriorityRing(state);
  updateAuraRing(state);
  updateRangeRing(state);
  updateSlamWarning(state);
  updateBeamWarning(state);
  updatePing(dt);
}

// Chu kỳ ngày đêm: chỉ đổi màu / intensity của đèn có sẵn (không thêm, xóa đèn)
function updateDayNight(state) {
  const l = dayLight(clockTime(state));
  sun.color.setHex(l.sunColor);
  sun.intensity = l.sunIntensity;
  hemi.color.setHex(l.hemiSky);
  hemi.groundColor.setHex(l.hemiGround);
  hemi.intensity = l.hemiIntensity;
  worldScene.background.setHex(l.sky);
  worldScene.fog.color.setHex(l.sky);
  fog.material.uniforms.uTint.value.setHex(l.fogTint);
  altarLight.intensity = DAY_NIGHT.altarLight.intensity * l.altarLight;
  glowMul = l.glow;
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
