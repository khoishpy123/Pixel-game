// Phản hồi đánh đấm: Object Pool (số sát thương, hạt, đạn bay, đồ rơi), hit-stop, rung camera, âm thanh.
// Chỉ đọc state.events / state.projectiles — không đổi gameplay. Mesh tạo một lần rồi dùng lại.
import * as THREE from 'three';
import { FX, PIXEL_FX, PROJECTILES, ENTITIES, SELECTION, RESOURCE_ICONS, WEAPON_TIERS, AUDIO } from './config.js';
import { findEntity } from './state.js';
import { applyPixelRules, createSpriteMesh, createGroundRing } from './sprites.js';
import { playSound } from './audio.js';
import { isBloomActive } from './quality.js';
import { initPixelFx, spawnPixelFx, updatePixelFx, updateFireflies } from './pixelfx.js';

let hitStopTimer = 0;
let shake = { timer: 0, duration: 1, strength: 0 };
const shakeOffset = new THREE.Vector3();

const numbers = [];
const particles = [];
const projectileMeshes = [];
const loot = Object.fromEntries(Object.keys(RESOURCE_ICONS).map((res) => [res, []]));
const shockwave = { mesh: null, t: 0 };
const workTimers = { chief: 0, villagers: 0 }; // nhịp tiếng đào / chặt
let numberCursor = 0;
let particleCursor = 0;

// ---------- Khởi tạo pool ----------

// Font số 3x5 pixel (mỗi chuỗi = 5 hàng × 3 cột)
const DIGITS = [
  '111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001',
  '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111',
];
const DIGIT_SCALE = 2;
const NUMBER_CANVAS = { w: 48, h: 16 };

function makeFlatMaterial(options) {
  return new THREE.MeshBasicMaterial({ alphaTest: 0.5, transparent: false, ...options });
}

function diamondTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 8;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  for (let y = 0; y < 8; y++) {
    const half = y < 4 ? y + 1 : 8 - y;
    g.fillRect(4 - half, y, half * 2, 1);
  }
  return applyPixelRules(new THREE.CanvasTexture(c));
}

export function initFx(scene) {
  // Số sát thương: mỗi ô pool có canvas + texture riêng, vẽ lại khi dùng lại (không tạo texture mới)
  const numberGeo = new THREE.PlaneGeometry(NUMBER_CANVAS.w / FX.numberPixelsPerMeter, NUMBER_CANVAS.h / FX.numberPixelsPerMeter);
  for (let i = 0; i < FX.numberPool; i++) {
    const canvas = document.createElement('canvas');
    canvas.width = NUMBER_CANVAS.w;
    canvas.height = NUMBER_CANVAS.h;
    const texture = applyPixelRules(new THREE.CanvasTexture(canvas));
    const mesh = new THREE.Mesh(numberGeo, makeFlatMaterial({ map: texture, depthTest: false, fog: false }));
    mesh.renderOrder = 10; // luôn nổi trên sprite
    mesh.visible = false;
    scene.add(mesh);
    numbers.push({ mesh, canvas, texture, t: 0, x: 0, y: 0, z: 0 });
  }

  // Hạt hiệu ứng
  const particleGeo = new THREE.PlaneGeometry(FX.particleSize, FX.particleSize);
  for (let i = 0; i < FX.particlePool; i++) {
    const mesh = new THREE.Mesh(particleGeo, makeFlatMaterial({ color: 0xffffff }));
    mesh.visible = false;
    scene.add(mesh);
    particles.push({ mesh, t: 0, life: 1, vx: 0, vy: 0, vz: 0, gravity: true });
  }

  // Đạn bay
  const projGeo = new THREE.PlaneGeometry(FX.projectileSize, FX.projectileSize);
  const projTex = diamondTexture();
  for (let i = 0; i < FX.projectilePool; i++) {
    const mesh = new THREE.Mesh(projGeo, makeFlatMaterial({ map: projTex, fog: false }));
    mesh.visible = false;
    scene.add(mesh);
    projectileMeshes.push(mesh);
  }

  // Sóng xung kích Tù Và (1 decal dùng lại)
  initPixelFx(scene);

  shockwave.mesh = createGroundRing({ size: 64, thickness: 3 });
  shockwave.mesh.material.color.setHex(SELECTION.colors.aura);
  scene.add(shockwave.mesh);

  // Đồ rơi (sprite tài nguyên)
  for (const [res, sprite] of Object.entries(RESOURCE_ICONS)) {
    for (let i = 0; i < FX.lootPoolPerResource; i++) {
      const mesh = createSpriteMesh(sprite, { castShadow: false, unique: false });
      mesh.scale.setScalar(0.6);
      mesh.visible = false;
      scene.add(mesh);
      loot[res].push({ mesh, active: false, t: 0, phase: 'pop', sx: 0, sz: 0, ex: 0, ez: 0 });
    }
  }
}

// ---------- Hit-stop & rung camera ----------

export function requestHitStop(seconds) {
  hitStopTimer = Math.max(hitStopTimer, seconds);
}

export function requestShake({ strength, seconds }) {
  if (strength < shake.strength * (shake.timer / shake.duration)) return; // đang rung mạnh hơn thì giữ
  shake = { timer: seconds, duration: seconds, strength };
}

export function getTimeScale() {
  return hitStopTimer > 0 ? 0 : 1;
}

export function getShakeOffset() {
  return shakeOffset;
}

// ---------- Sinh hiệu ứng ----------

function drawNumber(slot, value, color) {
  const g = slot.canvas.getContext('2d');
  g.clearRect(0, 0, NUMBER_CANVAS.w, NUMBER_CANVAS.h);
  const text = String(Math.max(0, Math.round(value)));
  const digitW = 3 * DIGIT_SCALE;
  const gap = DIGIT_SCALE;
  const totalW = text.length * digitW + (text.length - 1) * gap;
  const x0 = Math.floor((NUMBER_CANVAS.w - totalW) / 2);
  const y0 = Math.floor((NUMBER_CANVAS.h - 5 * DIGIT_SCALE) / 2);
  const paint = (dx, dy, fill) => {
    g.fillStyle = fill;
    [...text].forEach((ch, i) => {
      const bits = DIGITS[Number(ch)];
      for (let b = 0; b < 15; b++) {
        if (bits[b] !== '1') continue;
        const px = x0 + i * (digitW + gap) + (b % 3) * DIGIT_SCALE + dx;
        const py = y0 + Math.floor(b / 3) * DIGIT_SCALE + dy;
        g.fillRect(px, py, DIGIT_SCALE, DIGIT_SCALE);
      }
    });
  };
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) paint(dx, dy, '#161a22'); // viền tối
  paint(0, 0, color);
  slot.texture.needsUpdate = true;
}

function spawnNumber(value, x, z, height, color) {
  const slot = numbers[numberCursor];
  numberCursor = (numberCursor + 1) % numbers.length;
  drawNumber(slot, value, color);
  slot.t = 0;
  slot.x = x + (Math.random() - 0.5) * 0.4;
  slot.y = height;
  slot.z = z;
  slot.mesh.visible = true;
}

function spawnParticle(x, y, z, color, { speed = 3, up = 3, life = FX.particleSeconds, gravity = true } = {}) {
  const p = particles[particleCursor];
  particleCursor = (particleCursor + 1) % particles.length;
  const a = Math.random() * Math.PI * 2;
  const s = speed * (0.4 + Math.random() * 0.6);
  p.vx = Math.cos(a) * s;
  p.vz = Math.sin(a) * s;
  p.vy = up * (0.5 + Math.random() * 0.5);
  p.t = 0;
  p.life = life;
  p.gravity = gravity;
  p.mesh.material.color.set(color);
  p.mesh.position.set(x, y, z);
  p.mesh.scale.setScalar(1);
  p.mesh.visible = true;
}

function nearChief(state, ev) {
  return Math.hypot(ev.x - state.chief.x, ev.z - state.chief.z) <= FX.feelRange;
}

// Hiệu ứng pixelfx chỉ sinh khi đủ gần Trưởng làng (xa hơn thì nằm ngoài màn hình)
function pixelFxAt(state, kind, x, z, opts) {
  if (Math.hypot(x - state.chief.x, z - state.chief.z) > PIXEL_FX.maxDistance) return null;
  return spawnPixelFx(kind, x, z, opts);
}

// Tia lửa bay theo hướng đòn: hướng gốc của hiệu ứng là sang phải màn hình → lật nếu đòn đi sang trái
function blowFlip(state, source, target) {
  if (!source) return false;
  const yaw = state.camera.yaw;
  return (target.x - source.x) * Math.cos(yaw) - (target.z - source.z) * Math.sin(yaw) < 0;
}

// Khai báo của Boss phát ra sự kiện (chiêu `slam` / `beam`, `deathFx`): đọc theo trường, không theo tên loại.
// Boss đã chết vẫn nằm trong state (status DEAD) nên vẫn tra được.
function bossDef(state, id) {
  const e = findEntity(state, id);
  return e ? ENTITIES[e.type] : null;
}

function burst(x, z, colors, count, height = 0.6) {
  for (let i = 0; i < count; i++) spawnParticle(x, height, z, colors[i % colors.length]);
}

function sparkle(x, z, count) {
  for (let i = 0; i < count; i++) {
    spawnParticle(x, 0.2 + Math.random() * 1.2, z, i % 2 ? '#5eead4' : '#fef9c3', { speed: 1.2, up: 2.5, gravity: false, life: 0.7 });
  }
}

function spawnLoot(resource, count, x, z) {
  const pool = loot[resource] ?? loot.stone;
  for (let i = 0; i < Math.min(count, 3); i++) {
    const slot = pool.find((l) => !l.active) ?? pool[0];
    const a = Math.random() * Math.PI * 2;
    slot.active = true;
    slot.phase = 'pop';
    slot.t = 0;
    slot.sx = x;
    slot.sz = z;
    slot.ex = x + Math.cos(a) * 0.8;
    slot.ez = z + Math.sin(a) * 0.8;
    slot.mesh.position.set(x, 0, z);
    slot.mesh.visible = true;
  }
}

// ---------- Đọc sự kiện ----------

export function handleFxEvents(state) {
  for (const ev of state.events) {
    if (ev.type === 'attack') {
      playSound(ev.style === 'melee' ? 'swing' : ev.style); // bolt (gậy) / arrow (cung) / orb (phép)
    } else if (ev.type === 'damage') {
      const target = findEntity(state, ev.targetId);
      if (!target) continue;
      const enemy = ENTITIES[target.type].faction === 'enemy';
      const height = 1.6 * (ENTITIES[target.type].scale ?? 1);
      if (ev.absorbed > 0) spawnNumber(ev.absorbed, ev.x, ev.z, height + 0.3, FX.numberColors.shield); // khiên đỡ
      if (ev.amount > 0 || !(ev.absorbed > 0)) {
        const color = ev.crit ? FX.numberColors.crit : enemy ? FX.numberColors.toEnemy : FX.numberColors.toAlly;
        spawnNumber(ev.amount, ev.x, ev.z, height + (ev.crit ? 0.2 : 0), color); // chí mạng: số vàng, nổi cao hơn
      }
      if (enemy && ev.amount > 0) {
        pixelFxAt(state, ev.crit ? 'crit' : 'hit', ev.x, ev.z, { flip: blowFlip(state, findEntity(state, ev.sourceId), target) });
      }
      playSound(enemy ? 'hit' : ENTITIES[target.type].kind === 'building' ? 'bash' : 'hurt');
    } else if (ev.type === 'towerShot') {
      playSound('beam');
    } else if (ev.type === 'slamWindup') {
      burst(ev.x, ev.z, ['#78716c', '#a8a29e'], 6, 0.2);
      if (nearChief(state, ev)) playSound('rumble');
    } else if (ev.type === 'groundSlam') {
      // Đập đất (chiêu `slam` của Boss): bụi đá tỏa vòng + rung; hit-stop chỉ khi trận đánh ở gần Trưởng làng
      const slam = bossDef(state, ev.id)?.slam;
      if (slam) {
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          const r = slam.radius * 0.8;
          spawnParticle(ev.x + Math.cos(a) * r, 0.3, ev.z + Math.sin(a) * r, i % 2 ? '#78716c' : '#d6d3d1');
        }
      }
      burst(ev.x, ev.z, ['#57534e', '#a8a29e', '#4d7c0f'], 14, 0.4);
      if (nearChief(state, ev)) {
        requestHitStop(FX.hitStopSeconds);
        if (slam) requestShake(slam.shake);
        playSound('slam');
      }
    } else if (ev.type === 'beamWindup') {
      burst(ev.x, ev.z, ['#c026d3', '#4c1d95'], 6, 1.5);
      if (nearChief(state, ev)) playSound('rumble');
    } else if (ev.type === 'beamSweep') {
      // Tia quét (chiêu `beam` của Boss): hạt tím rải dọc hình quạt + rung nhẹ, không hit-stop
      const beam = bossDef(state, ev.id)?.beam;
      if (beam) {
        const half = (beam.angleDeg * Math.PI) / 360;
        const base = Math.atan2(ev.dirZ, ev.dirX);
        for (let i = 0; i < 18; i++) {
          const a = base + (Math.random() * 2 - 1) * half;
          const r = 1 + Math.random() * (beam.length - 1);
          spawnParticle(ev.x + Math.cos(a) * r, 0.5, ev.z + Math.sin(a) * r, i % 2 ? '#e879f9' : '#7c3aed');
        }
      }
      if (nearChief(state, ev)) {
        if (beam) requestShake(beam.shake);
        playSound('beamSweep');
      }
    } else if (ev.type === 'bossSummon') {
      burst(ev.x, ev.z, ['#4c1d95', '#a855f7', '#1f1510'], 18, 0.4);
      if (nearChief(state, ev)) playSound('alarm');
    } else if (ev.type === 'summonFaded') {
      burst(ev.x, ev.z, ['#7c3aed', '#2e1065'], 6, 0.4);
    } else if (ev.type === 'coreSocketed') {
      sparkle(state.chief.x, state.chief.z, FX.sparkleBurst);
      playSound('anvil');
    } else if (ev.type === 'slamCancelled' || ev.type === 'beamCancelled') {
      sparkle(ev.x, ev.z, 6);
      playSound('tick');
    } else if (ev.type === 'bossKilled') {
      const death = bossDef(state, ev.id)?.deathFx;
      if (death) burst(ev.x, ev.z, death.colors, 30, 1.4);
      sparkle(ev.x, ev.z, FX.sparkleBurst);
      if (death && nearChief(state, ev)) requestShake(death.shake);
    } else if (ev.type === 'fenceBroken') {
      burst(ev.x, ev.z, ['#7c4a21', '#a8a29e', '#d6a565', '#57534e'], 22, 1);
      requestShake(FX.faintShake);
      playSound('crash');
    } else if (ev.type === 'coreUpgraded') {
      sparkle(ev.x, ev.z, FX.sparkleBurst);
      burst(ev.x, ev.z, ['#fde68a', '#38bdf8', '#ea580c'], 10, 2.5);
      playSound('anvil');
    } else if (ev.type === 'heal') {
      const e = findEntity(state, ev.id);
      if (!e) continue;
      spawnNumber(ev.amount, ev.x, ev.z, 1.6 * (ENTITIES[e.type].scale ?? 1) + 0.4, FX.numberColors.heal);
    } else if (ev.type === 'healWave') {
      sparkle(ev.x, ev.z, FX.sparkleBurst);
      playSound('revive');
    } else if (ev.type === 'stunned') {
      burst(ev.x, ev.z, ['#fde68a', '#facc15', '#fef9c3'], 8, 1.4); // sao choáng trên đầu
    } else if (ev.type === 'cleave') {
      for (let i = 0; i < 6; i++) {
        const t = (i / 5 - 0.5) * 1.6; // vệt chém hình quạt trước mặt
        const cx = ev.dx * Math.cos(t) - ev.dz * Math.sin(t);
        const cz = ev.dx * Math.sin(t) + ev.dz * Math.cos(t);
        spawnParticle(ev.x + cx * 1.4, 0.9, ev.z + cz * 1.4, '#e7f5dc', { speed: 0.6, up: 0.5, gravity: false, life: 0.25 });
      }
    } else if (ev.type === 'horn') {
      // Tù Và: sóng xung kích lan ra + rung nhẹ, KHÔNG hit-stop (giữ phản hồi rút lui tức thì)
      shockwave.mesh.position.set(ev.x, SELECTION.decalY, ev.z);
      shockwave.t = 0;
      shockwave.mesh.visible = true;
      shockwave.mesh.material.visible = true;
      requestShake(FX.hornShake);
      playSound('horn');
    } else if (ev.type === 'died') {
      const e = findEntity(state, ev.id);
      if (!e) continue;
      if (ENTITIES[e.type].kind === 'monster') {
        if (!pixelFxAt(state, 'poof', ev.x, ev.z)) burst(ev.x, ev.z, ['#84cc16', '#3f6212', '#a3e635', '#292524'], FX.deathBurst);
        // Cảm giác lực chỉ khi trận đánh ở gần Trưởng làng (lính tuần tra hạ quái ở Đài thì không khựng màn hình)
        if (Math.hypot(ev.x - state.chief.x, ev.z - state.chief.z) <= FX.feelRange) {
          requestHitStop(FX.hitStopSeconds);
          requestShake(FX.killShake);
          playSound('death');
        }
      } else {
        burst(ev.x, ev.z, ['#f87171', '#9ca3af', '#e5e7eb'], FX.deathBurst);
        playSound('hurt');
      }
    } else if (ev.type === 'loot') {
      for (const [res, n] of Object.entries(ev.items)) spawnLoot(res, n, ev.x, ev.z);
    } else if (ev.type === 'deposit') {
      playSound('deposit');
    } else if (ev.type === 'priority') {
      playSound('tick');
    } else if (ev.type === 'faint') {
      requestShake(FX.faintShake);
      playSound('faint');
    } else if (ev.type === 'wake') {
      sparkle(state.chief.x, state.chief.z, FX.sparkleBurst);
      playSound('revive');
    } else if (ev.type === 'harvested') {
      burst(ev.x, ev.z, ev.resource === 'wood' ? ['#9a5f2d', '#d6a565'] : ['#a8a29e', '#84cc16'], 6, 0.8);
      playSound(ev.resource === 'wood' ? 'chop' : 'mine');
      playSound('pickup');
    } else if (ev.type === 'built') {
      burst(ev.x, ev.z, ['#a8a29e', '#d6a565', '#78716c'], 14, 0.3);
      requestShake(FX.hornShake);
      playSound('deposit');
    } else if (ev.type === 'channelStart') {
      playSound('tick');
    } else if (ev.type === 'cageOpened') {
      burst(ev.x, ev.z, ['#78350f', '#a16207', '#9ca3af'], 14, 0.8);
      sparkle(ev.x, ev.z, FX.sparkleBurst);
      requestShake(FX.hornShake);
      playSound('revive');
    } else if (ev.type === 'chestOpened') {
      burst(ev.x, ev.z, ['#7c4a21', '#fbbf24', '#a5f3fc'], 14, 0.6);
      sparkle(ev.x, ev.z, FX.sparkleBurst);
      for (const [res, n] of Object.entries(ev.resources)) spawnLoot(res, n, ev.x, ev.z);
      requestShake(FX.hornShake);
      playSound('revive');
    } else if (ev.type === 'forged' || ev.type === 'crafted') {
      const forge = state.entities.find((e) => e.type === 'forge');
      if (forge) {
        burst(forge.x, forge.z, ['#ea580c', '#fbbf24', '#fde68a'], ev.type === 'forged' ? 16 : 8, 1.2);
        if (ev.type === 'forged') sparkle(forge.x, forge.z, FX.sparkleBurst);
      }
      if (ev.type === 'forged') requestShake(FX.hornShake);
      playSound('anvil');
    } else if (ev.type === 'recruited' || ev.type === 'starUp') {
      sparkle(ev.x, ev.z, FX.sparkleBurst);
      burst(ev.x, ev.z, ['#fde68a', '#fbbf24', '#e7f5dc'], ev.type === 'starUp' ? 12 : 8, 1);
      playSound('revive');
    } else if (ev.type === 'cloakForged') {
      sparkle(state.chief.x, state.chief.z, FX.sparkleBurst);
      requestShake(FX.hornShake);
      playSound('anvil');
    } else if (ev.type === 'towerLit') {
      if (!pixelFxAt(state, 'pillar', ev.x, ev.z)) for (let i = 0; i < 2; i++) sparkle(ev.x, ev.z, FX.sparkleBurst);
      sparkle(ev.x, ev.z, FX.sparkleBurst);
      requestShake(FX.hornShake);
      playSound('revive');
    } else if (ev.type === 'revive') {
      const e = findEntity(state, ev.id);
      if (e) sparkle(e.x, e.z, FX.sparkleBurst);
      playSound('revive');
    } else if (ev.type === 'raidAlarm' || ev.type === 'raidStart') {
      requestShake(FX.hornShake);
      playSound(ev.type === 'raidAlarm' ? 'alarm' : 'horn');
    } else if (ev.type === 'raidWon' || ev.type === 'challengeWaveWon') {
      for (let i = 0; i < 3; i++) sparkle(ev.x, ev.z, FX.sparkleBurst);
      burst(ev.x, ev.z, ['#4c1d95', '#f0abfc', '#e2e8f0'], 16, 0.6);
      playSound('revive');
    } else if (ev.type === 'raidLost' || (ev.type === 'challengeEnded' && ev.reason === 'lost')) {
      burst(ev.x, ev.z, ['#6b4fa0', '#2e1f4d', '#f87171'], 20, 1.5);
      requestShake(FX.faintShake);
      playSound('faint');
    }
  }
}

// ---------- Cập nhật mỗi frame ----------

// gameDt dừng khi hit-stop (hạt, đạn, đồ rơi đứng hình); realDt đếm hit-stop, rung và số sát thương.
// Tiếng chặt gỗ / đào đá-quặng theo nhịp: Trưởng làng đang kênh khai thác, và dân đang khai thác gần Trưởng làng
function updateWorkSounds(state, dt) {
  const ch = state.channel;
  const node = ch?.kind === 'harvest' ? findEntity(state, ch.targetId) : null;
  if (node) {
    workTimers.chief -= dt;
    if (workTimers.chief <= 0) {
      workTimers.chief = AUDIO.harvestTapSeconds;
      playSound(node.resource === 'wood' ? 'chop' : 'mine');
    }
  } else {
    workTimers.chief = 0; // nhát đầu vang ngay khi bắt đầu kênh
  }

  // Nhịp theo state.time (không đếm riêng) để tiếng chặt / đào trùng khung ra đòn của dân (anim.js › workIndex)
  const tick = Math.floor(state.time / AUDIO.gatherTapSeconds);
  if (tick === workTimers.villagers) return;
  workTimers.villagers = tick;
  let nearest = null;
  let best = AUDIO.gatherHearRange;
  for (const v of state.entities) {
    if (v.job !== 'HAUL' || v.phase !== 'GATHER' || v.status !== 'ALIVE') continue;
    const d = Math.hypot(v.x - state.chief.x, v.z - state.chief.z);
    if (d <= best) {
      best = d;
      nearest = v;
    }
  }
  if (!nearest) return;
  const res = findEntity(state, nearest.nodeId)?.resource;
  playSound(res === 'wood' ? 'chopSoft' : 'mineSoft');
}

export function updateFx(state, gameDt, realDt) {
  hitStopTimer = Math.max(0, hitStopTimer - realDt);
  const yaw = state.camera.yaw;
  updateWorkSounds(state, gameDt);
  updateFireflies(state);
  updatePixelFx(gameDt, realDt, yaw);

  // Rung camera
  if (shake.timer > 0) {
    shake.timer = Math.max(0, shake.timer - realDt);
    const k = shake.strength * (shake.timer / shake.duration);
    shakeOffset.set((Math.random() - 0.5) * 2 * k, (Math.random() - 0.5) * 2 * k, 0);
  } else {
    shakeOffset.set(0, 0, 0);
  }

  // Sóng xung kích: lan từ chân Trưởng làng ra bán kính FX.shockwaveRadius, nhấp nháy rồi tắt (không mờ alpha)
  if (shockwave.mesh.visible) {
    shockwave.t += realDt;
    const u = shockwave.t / FX.shockwaveSeconds;
    if (u >= 1) {
      shockwave.mesh.visible = false;
    } else {
      shockwave.mesh.scale.setScalar(FX.shockwaveRadius * 2 * (0.15 + 0.85 * Math.sqrt(u)));
      shockwave.mesh.material.visible = u < 0.7 || Math.floor(u * 30) % 2 === 0;
    }
  }

  // Số sát thương: bật lên rồi bay lên, hết giờ thì ẩn
  for (const n of numbers) {
    if (!n.mesh.visible) continue;
    n.t += realDt;
    const u = n.t / FX.numberSeconds;
    if (u >= 1) {
      n.mesh.visible = false;
      continue;
    }
    const pop = u < 0.15 ? 0.6 + (u / 0.15) * 0.6 : 1.2 - Math.min(0.2, (u - 0.15) * 0.5);
    n.mesh.position.set(n.x, n.y + FX.numberRise * Math.sqrt(u), n.z);
    n.mesh.scale.setScalar(pop);
    n.mesh.rotation.y = yaw;
  }

  // Hạt
  for (const p of particles) {
    if (!p.mesh.visible) continue;
    p.t += gameDt;
    if (p.t >= p.life) {
      p.mesh.visible = false;
      continue;
    }
    if (p.gravity) p.vy -= FX.particleGravity * gameDt;
    const pos = p.mesh.position;
    pos.x += p.vx * gameDt;
    pos.y = Math.max(0.05, pos.y + p.vy * gameDt);
    pos.z += p.vz * gameDt;
    p.mesh.scale.setScalar(1 - p.t / p.life);
    p.mesh.rotation.y = yaw;
  }

  // Đạn bay: vị trí lấy thẳng từ state.projectiles (pool theo thứ tự), kèm vệt hạt nhỏ
  for (let i = 0; i < projectileMeshes.length; i++) {
    const mesh = projectileMeshes[i];
    const p = state.projectiles[i];
    mesh.visible = Boolean(p);
    if (!p) continue;
    // Tia Chòi Canh: màu theo bậc lõi, bắn từ đỉnh chòi rồi hạ dần xuống độ cao thân quái
    const color = (p.tier > 1 ? WEAPON_TIERS[p.tier - 1].emissive : null) ?? PROJECTILES.styles[p.style]?.color ?? 0xffffff;
    let y = PROJECTILES.launchHeight;
    if (p.height !== undefined) {
      const target = findEntity(state, p.targetId);
      const d = target ? Math.hypot(target.x - p.x, target.z - p.z) : 0;
      y += (p.height - PROJECTILES.launchHeight) * Math.min(1, d / (p.dist0 || 1));
    }
    mesh.material.color.setHex(color);
    if (isBloomActive()) mesh.material.color.multiplyScalar(PROJECTILES.styles[p.style]?.bloom ?? 1); // vượt trắng → tỏa quầng
    mesh.position.set(p.x, y, p.z);
    mesh.rotation.y = yaw;
    if (gameDt > 0 && Math.random() < 0.6) {
      spawnParticle(p.x, y, p.z, color, { speed: 0.3, up: 0, gravity: false, life: 0.15 });
    }
  }

  // Đồ rơi: nảy ra rồi bay về Trưởng làng
  const chief = state.chief;
  for (const pool of Object.values(loot)) {
    for (const l of pool) {
      if (!l.active) continue;
      l.t += gameDt;
      if (l.phase === 'pop') {
        const u = Math.min(1, l.t / FX.lootPopSeconds);
        l.mesh.position.set(l.sx + (l.ex - l.sx) * u, Math.sin(Math.PI * u) * FX.lootPopHeight, l.sz + (l.ez - l.sz) * u);
        if (u >= 1) l.phase = 'fly';
        continue;
      }
      const pos = l.mesh.position;
      const dx = chief.x - pos.x;
      const dz = chief.z - pos.z;
      const d = Math.hypot(dx, dz);
      const step = FX.lootFlySpeed * gameDt;
      if (d <= step + 0.2) {
        l.active = false;
        l.mesh.visible = false;
        playSound('pickup');
        continue;
      }
      pos.x += (dx / d) * step;
      pos.z += (dz / d) * step;
      pos.y = 0.5;
    }
  }
}
