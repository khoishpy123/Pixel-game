// Cảnh thử tải (Kiểm thử hiệu năng cuối M5): đội 10 lính 5★ + Chòi Canh + Hàng Rào giữ Đài ban đêm trước ~40 quái raid.
// Chỉ bật bằng URL `?saveDb=tên&stress=raid|challenge` (main.js gọi) → không bao giờ chạy trên save thật.
// Chỉ sửa dữ liệu trong state (addEntity / state.commands), không tạo mesh: combat.js / world.js tự dựng như mọi thực thể.
import { STRESS, ENTITIES } from './config.js';
import { addEntity, newId, maxHpOf, createChallengeState } from './state.js';
import { GATES } from './terrain.js';
import { nightFactor, secondsToNextPhase } from './daynight.js';

const SQUAD_TYPES = ['guard', 'swordsman', 'archer', 'mage'];

// Tên cảnh từ URL, hoặc null. Thiếu ?saveDb thì không bật (bảo vệ save thật).
export function stressSceneFromUrl(search) {
  const params = new URLSearchParams(search);
  const scene = params.get('stress');
  if (scene !== 'raid' && scene !== 'challenge') return null;
  if (!params.get('saveDb')) {
    console.warn('Cảnh thử tải cần ?saveDb=tên để không đụng save thật — bỏ qua ?stress');
    return null;
  }
  return scene;
}

// Dựng cảnh ngay sau khi tải ván (trước frame đầu). Công trình xây qua lệnh BUILD ở frame kế.
export function setupStress(state, scene) {
  state.cloakTier = 4;
  state.cloakCore = true;
  Object.assign(state.storage, { wood: 9999, stone: 9999 });
  for (const e of state.entities) if (e.type === 'pedestal') e.tower = 'LIT'; // quái raid cấp Vùng 3
  for (const t of SQUAD_TYPES) state.classWeaponTier[t] = STRESS.weaponTier;
  for (const [x, z] of STRESS.watchtowers) state.commands.push({ type: 'BUILD', building: 'watchtower', x, z });
  if (STRESS.fences) for (const g of GATES) state.commands.push({ type: 'BUILD', building: 'fence', x: g.center.x, z: g.center.z });
  for (let i = 0; i < STRESS.soldiers; i++) {
    const type = SQUAD_TYPES[i % SQUAD_TYPES.length];
    const e = addEntity(state, { id: newId(state, type), type, x: (i % 5) - 2, z: 7 + Math.floor(i / 5), squad: true });
    e.stars = STRESS.stars;
    e.hp = maxHpOf(e);
  }
  Object.assign(state.chief, { x: 0, z: 4 });
  state.camera.distance = STRESS.cameraDistance;
  for (let k = 0; k < 6 && nightFactor(state.time) < 0.99; k++) state.time += secondsToNextPhase(state.time); // tua tới đêm

  const r = state.raid;
  if (scene === 'challenge') {
    state.challenge ??= createChallengeState();
    Object.assign(state.challenge, { active: true, wave: STRESS.challengeWave, savedPressure: r.pressure });
  } else {
    r.wave = STRESS.raidWave;
  }
  // Báo động gần hết giờ, mở cả 4 cửa → frame sau raid.js xuất đợt
  Object.assign(r, { phase: 'ALARM', timer: 0.5, gates: GATES.map((g) => g.index) });
}

// Mỗi frame: giữ đủ STRESS.monsters quái raid sống (nạp thêm ngay trong vành đá), lõi Chòi Canh đúng bậc.
export function updateStress(state) {
  let alive = 0;
  for (const e of state.entities) {
    if (e.raid && e.status === 'ALIVE') alive++;
    else if (e.type === 'watchtower' && e.coreTier !== STRESS.weaponTier) e.coreTier = STRESS.weaponTier;
  }
  if (state.raid.phase !== 'RAID') return;
  for (let i = alive; i < STRESS.monsters; i++) {
    const g = GATES[i % GATES.length].inner;
    const type = i % STRESS.lordEvery === 0 ? 'beetleLord' : STRESS.mix[i % STRESS.mix.length];
    if (!ENTITIES[type]) return;
    const e = addEntity(state, {
      id: newId(state, type), type, level: 3, wander: 0, respawn: false,
      x: g.x * 0.7 + (Math.random() * 4 - 2), z: g.z * 0.7 + (Math.random() * 4 - 2),
    });
    e.raid = true;
    e.gate = i % GATES.length;
  }
}
