// Cầu nối pixelfx → Three.js: mỗi hiệu ứng pixelfx vẽ vào khung pixel riêng (color + light), ghép thành RGBA
// (quầng sáng / khói mỏng → lốm đốm Bayer, xem effects/dither.js) rồi đẩy thẳng lên DataTexture của một billboard. Pool cố định theo loại (PIXEL_FX.kinds), không new/dispose lúc chơi.
// Chỉ fx.js gọi module này (spawn khi đọc sự kiện, update mỗi frame) — không đổi gameplay.
import * as THREE from 'three';
import { PIXEL_FX } from './config.js';
import { isFogged } from './state.js';
import { nightFactor, clockTime } from './daynight.js';
import { createFrame, clearFrame, createFx } from './vendor/pixelfx/core/index.js';
import { compositeDithered } from './effects/dither.js';
import { isBloomActive } from './quality.js';
import { MODULES } from './effects/index.js';

const pools = {}; // kind → slot[]
const allSlots = []; // mọi ô của mọi pool, để chia ngân sách vẽ lại theo vòng
let paintStart = 0; // ô bắt đầu xét vẽ lại ở frame này (xoay vòng → không ô nào bị bỏ đói)
let seedCounter = 1;

function makeSlot(scene, mod, ppm) {
  const [w, h] = mod.meta.size;
  const [ox, oy] = mod.meta.origin;
  const data = new Uint8Array(w * h * 4);
  const texture = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;

  // Gốc hiệu ứng (origin, thường là chân) nằm ở (0, 0) cục bộ của mesh → đặt mesh ở y = 0 là chạm đất
  const geo = new THREE.PlaneGeometry(w / ppm, h / ppm);
  geo.translate((w / 2 - ox) / ppm, (h / 2 - (h - oy)) / ppm, 0);
  // DataTexture không lật ảnh: hàng đầu của khung là đỉnh hình → đảo v
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));

  const material = new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.5, transparent: false });
  const mesh = new THREE.Mesh(geo, material);
  mesh.visible = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  scene.add(mesh);
  return { mesh, texture, data, frame: createFrame(w, h), origin: [ox, oy], fx: null, age: 0, x: 0, z: 0 };
}

export function initPixelFx(scene) {
  if (!PIXEL_FX.enabled) return;
  for (const [kind, def] of Object.entries(PIXEL_FX.kinds)) {
    const mod = MODULES[def.module];
    pools[kind] = Array.from({ length: def.pool }, () => makeSlot(scene, mod, def.pixelsPerMeter));
    allSlots.push(...pools[kind]);
  }
}

// Sinh một hiệu ứng: lấy ô rảnh, hết ô thì dùng lại ô già nhất. Trả về ô (để bầy đom đóm tự dời chỗ).
export function spawnPixelFx(kind, x, z, { flip = false, slot = null } = {}) {
  const pool = pools[kind];
  if (!pool) return null;
  const def = PIXEL_FX.kinds[kind];
  const s = slot ?? pool.find((p) => !p.fx) ?? pool.reduce((a, b) => (b.age > a.age ? b : a));
  const [ox, oy] = s.origin;
  s.glow = def.glow ?? 1;
  s.bloom = def.bloom ?? 1; // hậu kỳ bật: nhân màu vượt trắng để tỏa quầng (updatePixelFx)
  s.fx = createFx(MODULES[def.module], { ...def.options, x: ox, y: oy, flip, seed: (def.options.seed ?? 0) + seedCounter++ });
  s.age = 0;
  s.x = x;
  s.z = z;
  s.fresh = true; // chưa vẽ lần nào → chưa hiện (texture còn hình của hiệu ứng trước)
  s.redrawTimer = 0; // vẽ ngay frame đầu; sau đó mỗi ô tự đếm nhịp riêng → các ô vẽ lại lệch frame nhau
  return s;
}

export function stopPixelFx(slot) {
  slot?.fx?.stop();
}

export function slotsOf(kind) {
  return pools[kind] ?? [];
}

// Đếm ô đang chạy (hiện ở bảng F3)
export function activePixelFx() {
  let n = 0;
  for (const pool of Object.values(pools)) for (const s of pool) if (s.fx) n++;
  return n;
}

function paint(s) {
  clearFrame(s.frame);
  s.fx.draw(s.frame);
  compositeDithered(s.frame, s.data, s.glow);
  s.texture.needsUpdate = true;
}

// gameDt dừng khi hit-stop → hiệu ứng đứng hình cùng gameplay. yaw: góc camera để billboard và đẩy về phía camera.
// Vẽ lại texture tốn CPU nhất (Kiểm thử hiệu năng cuối M5): mỗi frame chỉ vẽ tới khi hết PIXEL_FX.paintBudgetMs,
// ô tới lượt mà hết ngân sách thì chờ frame sau (vẫn chạy hoạt ảnh, chỉ giữ hình cũ thêm 1 frame).
export function updatePixelFx(gameDt, realDt, yaw) {
  const toward = PIXEL_FX.towardCamera;
  const cx = Math.sin(yaw) * toward;
  const cz = Math.cos(yaw) * toward;
  const n = allSlots.length;
  const deadline = performance.now() + PIXEL_FX.paintBudgetMs;
  let painted = 0;
  const bloomOn = isBloomActive();
  for (let k = 0; k < n; k++) {
    const s = allSlots[(paintStart + k) % n];
    if (!s.fx) continue;
    s.fx.update(gameDt);
    s.age += gameDt;
    if (s.fx.done()) {
      s.fx = null;
      s.mesh.visible = false;
      continue;
    }
    s.redrawTimer -= realDt;
    // Luôn vẽ ít nhất 1 ô mỗi frame, kể cả máy chậm hơn ngân sách
    if (s.redrawTimer <= 0 && (painted === 0 || performance.now() < deadline)) {
      paint(s);
      s.fresh = false;
      painted++;
      s.redrawTimer += 1 / PIXEL_FX.redrawFps;
      if (s.redrawTimer <= 0) s.redrawTimer = 1 / PIXEL_FX.redrawFps;
    }
    s.mesh.visible = !s.fresh;
    s.mesh.material.color.setScalar(bloomOn ? s.bloom : 1);
    s.mesh.position.set(s.x + cx, 0, s.z + cz);
    s.mesh.rotation.y = yaw;
  }
  if (n > 0) paintStart = (paintStart + 1) % n;
}

// Đom đóm ban đêm: vài bầy quanh Trưởng làng, chỉ ở chỗ không bị sương che. Ban ngày tắt dần (stop → mờ theo
// pixel rồi ẩn). Bầy bị bỏ xa thì tắt, lần sau dời tới chỗ mới.
export function updateFireflies(state) {
  const pool = pools.fireflies;
  if (!pool) return;
  const cfg = PIXEL_FX.fireflies;
  const night = nightFactor(clockTime(state)) >= cfg.minNight;
  const { x: px, z: pz } = state.chief;
  for (const s of pool) {
    if (!night) {
      stopPixelFx(s);
      continue;
    }
    if (s.fx && Math.hypot(s.x - px, s.z - pz) > cfg.relocateDistance) stopPixelFx(s);
    if (s.fx) continue;
    for (let tries = 0; tries < 6; tries++) {
      const a = Math.random() * Math.PI * 2;
      const r = cfg.radius.min + Math.random() * (cfg.radius.max - cfg.radius.min);
      const x = px + Math.cos(a) * r;
      const z = pz + Math.sin(a) * r;
      if (isFogged(state, x, z)) continue;
      spawnPixelFx('fireflies', x, z, { slot: s, flip: Math.random() < 0.5 });
      break;
    }
  }
}
