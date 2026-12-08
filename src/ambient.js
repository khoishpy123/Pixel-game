// Không khí hiển thị (M6, đợt 6B): sương sát đất + hạt bay theo vùng (lá, bụi đá, bào tử) + khói / tàn lửa từ công trình.
// Chỉ world.js gọi module này (như pixelfx.js chỉ fx.js gọi). Không đổi gameplay, không vào state.
// Mỗi phần là 1 mesh tạo lúc dựng thế giới (shader biên dịch sẵn), vị trí hạt tính trong vertex shader từ seed + thời gian
// → CPU gần như không tốn gì; chỉ khói / tàn lửa cập nhật vị trí nguồn mỗi frame (≤ ZONE_ATMOSPHERE.emitters.max nguồn).
import * as THREE from 'three';
import { ZONE_ATMOSPHERE, ZONES, ENTITIES, PIXELS_PER_METER } from './config.js';
import { getTexture } from './sprites.js';

const MOTE_CELLS = { leaf: 0, dust: 2, spore: 3, smoke: 4, ember: 7 };
const CELL_COUNT = 8;
const KIND_NONE = -1;
const KIND_OFF = -2; // chỗ trống của nguồn khói (chưa có công trình)

let mist;
let motes;
let emitterAttr;
let emitKey = '';

const BAYER_GLSL = 'const float BAYER[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);';
const NOISE_GLSL = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }`;

// ---------- Sương sát đất ----------
// Mặt phẳng thấp (groundMist.height) đi theo Trưởng làng; điểm sương tính theo ô thế giới nên không trượt theo. Cụm nhiễu
// trôi theo gió, mật độ = mức sương × cụm × maxDensity, discard theo Bayer → lốm đốm pixel, không alpha mờ.
const MIST_VERTEX = /* glsl */ `
  varying vec2 vWorld;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const MIST_FRAGMENT = /* glsl */ `
  uniform float uLevel;
  uniform float uCells;
  uniform float uScale;
  uniform float uMaxDensity;
  uniform float uRadius;
  uniform vec2 uCenter;
  uniform vec2 uDrift;
  uniform vec3 uColor;
  uniform vec2 uWindDir;
  uniform float uStretch;
  uniform float uBand;
  varying vec2 vWorld;
  ${BAYER_GLSL}
  ${NOISE_GLSL}
  void main() {
    vec2 cell = floor(vWorld * uCells);
    vec2 p = (cell + 0.5) / uCells;
    float edge = 1.0 - smoothstep(uRadius * 0.7, uRadius, length(p - uCenter)); // thưa dần ra mép mặt phẳng
    // Dải sương: đường đồng mức của nhiễu (kéo dài theo hướng gió) → vệt sương mảnh uốn lượn, không phủ kín như tuyết
    vec2 q = (p - uDrift) * uScale;
    vec2 qs = vec2(dot(q, uWindDir), dot(q, vec2(-uWindDir.y, uWindDir.x)) * uStretch);
    float n = noise(qs) * 0.7 + noise(qs * 2.3 + 7.0) * 0.3;
    float band = clamp(1.0 - abs(n - 0.5) / uBand, 0.0, 1.0);
    float density = uLevel * uMaxDensity * band * edge;
    int bi = int(mod(cell.x, 4.0)) + int(mod(cell.y, 4.0)) * 4;
    if (density <= (BAYER[bi] + 0.5) / 16.0) discard;
    gl_FragColor = vec4(uColor, 1.0);
    #include <colorspace_fragment>
  }
`;

function createMist(scene) {
  const m = ZONE_ATMOSPHERE.groundMist;
  const geometry = new THREE.PlaneGeometry(m.size, m.size);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    vertexShader: MIST_VERTEX,
    fragmentShader: MIST_FRAGMENT,
    uniforms: {
      uLevel: { value: 0 },
      uCells: { value: m.cellsPerMeter },
      uScale: { value: m.scale },
      uMaxDensity: { value: m.maxDensity },
      uRadius: { value: m.size / 2 },
      uCenter: { value: new THREE.Vector2() },
      uDrift: { value: new THREE.Vector2() },
      uColor: { value: new THREE.Color(m.color) },
      uWindDir: { value: new THREE.Vector2(1, 0) },
      uStretch: { value: m.stretch },
      uBand: { value: m.band },
    },
  });
  mist = new THREE.Mesh(geometry, material);
  mist.position.y = m.height;
  mist.frustumCulled = false;
  mist.castShadow = false;
  mist.receiveShadow = false;
  scene.add(mist);
}

// ---------- Hạt bay ----------
// Mỗi hạt 1 thể hiện. aEmitter.w < 0: hạt không khí (vị trí từ seed, cuộn trong hộp quanh Trưởng làng, loại hạt theo vùng
// chỗ nó đang bay); aEmitter.w = loại (khói / tàn lửa): bay lên từ nguồn aEmitter.xyz theo tuổi, vòng đời lặp.
const MOTE_VERTEX = /* glsl */ `
  attribute vec4 aSeed;
  attribute vec4 aEmitter;
  uniform float uTime;
  uniform vec2 uCenter;
  uniform vec3 uBox;
  uniform vec2 uDrift;
  uniform vec2 uWindDir;
  uniform float uYaw;
  uniform float uSize;
  uniform vec3 uZoneEdges;
  uniform vec4 uZoneKind;
  uniform vec4 uZoneDensity;
  uniform float uNight;
  uniform float uSmoke;
  uniform vec3 uSmokeCfg;  // life, rise, drift
  uniform vec3 uEmberCfg;  // life, rise, spread
  varying vec2 vUv;
  varying float vGlow;

  void main() {
    float kind = aEmitter.w;
    float cell = 0.0;
    float keep = 1.0;
    vec3 p;
    vGlow = 0.0;
    if (kind < -1.5) {
      keep = 0.0;
    } else if (kind < 0.0) {
      vec3 base = aSeed.xyz * uBox;
      float wob = aSeed.w * 37.0;
      vec2 xz = base.xz + uDrift + vec2(sin(uTime * 0.7 + wob), cos(uTime * 0.53 + wob * 1.3)) * 0.6;
      xz = uCenter + mod(xz - uCenter + uBox.xz * 0.5, uBox.xz) - uBox.xz * 0.5;
      float r = length(xz);
      float zone = step(uZoneEdges.x, r) + step(uZoneEdges.y, r) + step(uZoneEdges.z, r);
      int zi = int(zone);
      kind = uZoneKind[zi];
      keep = (kind >= 0.0 && aSeed.w < uZoneDensity[zi]) ? 1.0 : 0.0;
      float vy = kind < 0.5 ? -0.45 : (kind > 2.5 ? 0.22 : 0.04); // lá rơi, bào tử bay lên, bụi lơ lửng
      float y = mod(base.y + vy * uTime, uBox.y);
      if (kind > 1.5 && kind < 2.5) y *= 0.35; // bụi đá sát đất
      p = vec3(xz.x, y + 0.1, xz.y);
      cell = kind < 0.5 ? floor(mod(uTime * 3.0 + aSeed.w * 10.0, 2.0)) : kind; // lá lật 2 khung
      if (kind > 2.5) vGlow = uNight * (0.6 + 0.4 * step(0.5, fract(uTime * 1.5 + aSeed.x))); // bào tử nhấp nháy ban đêm
    } else if (kind < 5.5) {
      // khói: lên dần, trôi theo gió, to dần (3 ô), cuối đời tan (bỏ hạt)
      float age = fract(uTime / uSmokeCfg.x + aSeed.x);
      p = aEmitter.xyz + vec3(uWindDir.x, 0.0, uWindDir.y) * age * uSmokeCfg.z
        + vec3(sin(age * 6.0 + aSeed.y * 9.0) * 0.15, age * uSmokeCfg.y, 0.0);
      cell = 4.0 + min(2.0, floor(age * 3.0));
      float smokeLevel = kind > 4.25 ? 1.0 : uSmoke; // lò rèn (4.5) khói cả ngày; nhà (4) chỉ chiều tối
      keep = step(aSeed.z, smokeLevel) * step(age, 0.92);
    } else {
      // tàn lửa: bắn lên tỏa nhẹ, sống ngắn, luôn sáng
      float age = fract(uTime / uEmberCfg.x + aSeed.x);
      vec2 dir = normalize(aSeed.yz - 0.5 + 0.001) * uEmberCfg.z;
      p = aEmitter.xyz + vec3(dir.x * age, age * uEmberCfg.y * (1.0 - age * 0.4), dir.y * age);
      cell = 7.0;
      vGlow = 1.0;
      keep = step(age, 0.85);
    }
    if (keep < 0.5) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // ngoài khung nhìn → không vẽ
      vUv = vec2(0.0);
      return;
    }
    vec3 right = vec3(cos(uYaw), 0.0, -sin(uYaw));
    vec3 wp = p + right * position.x * uSize + vec3(0.0, position.y * uSize, 0.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
    vUv = vec2((cell + uv.x) / ${CELL_COUNT}.0, uv.y);
  }
`;
const MOTE_FRAGMENT = /* glsl */ `
  uniform sampler2D uTex;
  uniform vec3 uAmbient;
  varying vec2 vUv;
  varying float vGlow;
  void main() {
    vec4 t = texture2D(uTex, vUv);
    if (t.a < 0.5) discard;
    gl_FragColor = vec4(t.rgb * max(uAmbient, vec3(vGlow)), 1.0);
    #include <colorspace_fragment>
  }
`;

// Số hạt mỗi nguồn khói / tàn lửa và số nguồn tối đa (chỗ trong InstancedBufferGeometry dành sẵn lúc tạo).
function emitterSlots() {
  const e = ZONE_ATMOSPHERE.emitters;
  return { smoke: e.smoke.perEmitter, embers: e.embers.perEmitter, max: e.max };
}

function createMotes(scene) {
  const cfg = ZONE_ATMOSPHERE.motes;
  const em = emitterSlots();
  const ambientCount = cfg.count;
  const emitterCount = em.max * (em.smoke + em.embers);
  const total = ambientCount + emitterCount;
  const base = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = base.index;
  geometry.setAttribute('position', base.getAttribute('position'));
  geometry.setAttribute('uv', base.getAttribute('uv'));
  const seeds = new Float32Array(total * 4);
  // seed cố định (không Math.random) → cùng một cảnh mỗi lần mở game
  let s = 12345;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < seeds.length; i++) seeds[i] = rnd();
  geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
  const emit = new Float32Array(total * 4);
  for (let i = 0; i < total; i++) emit[i * 4 + 3] = i < ambientCount ? KIND_NONE : KIND_OFF;
  emitterAttr = new THREE.InstancedBufferAttribute(emit, 4);
  emitterAttr.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aEmitter', emitterAttr);
  geometry.instanceCount = total;

  const kinds = ZONE_ATMOSPHERE.zones.map((z) => (z.motes ? MOTE_CELLS[z.motes] : KIND_NONE));
  const texture = getTexture('motes');
  const material = new THREE.ShaderMaterial({
    vertexShader: MOTE_VERTEX,
    fragmentShader: MOTE_FRAGMENT,
    uniforms: {
      uTex: { value: texture },
      uTime: { value: 0 },
      uCenter: { value: new THREE.Vector2() },
      uBox: { value: new THREE.Vector3(...cfg.box) },
      uDrift: { value: new THREE.Vector2() },
      uWindDir: { value: new THREE.Vector2(1, 0) },
      uYaw: { value: 0 },
      uSize: { value: cfg.size },
      uZoneEdges: { value: new THREE.Vector3(ZONES[1].inner, ZONES[2].inner, ZONES[3].inner) },
      uZoneKind: { value: new THREE.Vector4(...kinds) },
      uZoneDensity: { value: new THREE.Vector4(...cfg.density) },
      uNight: { value: 0 },
      uSmoke: { value: 0 },
      uSmokeCfg: { value: new THREE.Vector3(ZONE_ATMOSPHERE.emitters.smoke.life, ZONE_ATMOSPHERE.emitters.smoke.rise, ZONE_ATMOSPHERE.emitters.smoke.drift) },
      uEmberCfg: { value: new THREE.Vector3(ZONE_ATMOSPHERE.emitters.embers.life, ZONE_ATMOSPHERE.emitters.embers.rise, ZONE_ATMOSPHERE.emitters.embers.spread) },
      uAmbient: { value: new THREE.Color(1, 1, 1) },
    },
  });
  motes = new THREE.Mesh(geometry, material);
  motes.frustumCulled = false;
  motes.castShadow = false;
  motes.receiveShadow = false;
  motes.userData.ambientCount = ambientCount;
  scene.add(motes);
}

// Mức đồ họa Nhẹ (6E): ẩn sương sát đất + hạt. Shader đã biên dịch sẵn lúc dựng thế giới (main.js gọi renderer.compile,
// duyệt cả mesh ẩn) nên bật lại không biên dịch.
let enabled = true;
export function setAmbientEnabled(on) {
  enabled = on;
  mist.visible = on;
  motes.visible = on;
}

export function createAmbient(scene) {
  createMist(scene);
  createMotes(scene);
}

// Đặt nguồn khói / tàn lửa theo công trình có trường smoke / embers (đáy-giữa sprite cha = vị trí công trình,
// pixel (x, y) dời theo trục ngang billboard). meshSize(e) → { width, height } (m) của sprite công trình.
function updateEmitters(state, yaw, meshSize) {
  const em = emitterSlots();
  const arr = emitterAttr.array;
  const ambient = motes.userData.ambientCount;
  const rx = Math.cos(yaw);
  const rz = -Math.sin(yaw);
  let slot = 0;
  let key = '';
  const place = (e, pt, kind, n) => {
    const size = meshSize(e);
    if (!size) return;
    const ox = pt.x / PIXELS_PER_METER - size.width / 2;
    const oy = size.height - pt.y / PIXELS_PER_METER;
    for (let k = 0; k < n && slot < em.max * (em.smoke + em.embers); k++, slot++) {
      const i = (ambient + slot) * 4;
      arr[i] = e.x + rx * ox;
      arr[i + 1] = oy;
      arr[i + 2] = e.z + rz * ox;
      arr[i + 3] = kind;
    }
    key += `${e.id},`;
  };
  for (const e of state.entities) {
    const def = ENTITIES[e.type];
    if (def.smoke) place(e, def.smoke, def.smoke.always ? MOTE_CELLS.smoke + 0.5 : MOTE_CELLS.smoke, em.smoke);
    if (def.embers) place(e, def.embers, MOTE_CELLS.ember, em.embers);
  }
  key += yaw.toFixed(3);
  for (let s = slot; s < em.max * (em.smoke + em.embers); s++) arr[(ambient + s) * 4 + 3] = KIND_OFF;
  if (key !== emitKey) {
    emitKey = key;
    emitterAttr.needsUpdate = true;
  }
}

// opts: { time, yaw, drift (Vector2 quãng gió), windDir {x, z}, mistLevel, night, smoke, ambient (Color sáng môi trường),
//         mistColor (Color), meshSize }
export function updateAmbient(state, opts) {
  if (!enabled) return;
  const { x, z } = state.chief;
  const mu = mist.material.uniforms;
  mu.uLevel.value = opts.mistLevel;
  // Hết sương thì thu nhỏ thay vì ẩn: mesh luôn được vẽ nên shader đã biên dịch từ lúc dựng thế giới
  // (ván mở lúc giữa trưa không phải biên dịch khi sương sớm đầu tiên xuất hiện), gần như không tốn điểm ảnh.
  mist.scale.setScalar(opts.mistLevel > 0.01 ? 1 : 1e-4);
  mist.position.x = x;
  mist.position.z = z;
  mu.uCenter.value.set(x, z);
  mu.uDrift.value.copy(opts.drift);
  mu.uColor.value.copy(opts.mistColor);

  const u = motes.material.uniforms;
  u.uTime.value = opts.time;
  u.uCenter.value.set(x, z);
  u.uDrift.value.copy(opts.drift);
  const len = Math.hypot(opts.windDir.x, opts.windDir.z) || 1;
  u.uWindDir.value.set(opts.windDir.x / len, opts.windDir.z / len);
  mu.uWindDir.value.copy(u.uWindDir.value);
  u.uYaw.value = opts.yaw;
  u.uNight.value = opts.night;
  u.uSmoke.value = opts.smoke;
  u.uAmbient.value.copy(opts.ambient);
  updateEmitters(state, opts.yaw, opts.meshSize);
}

