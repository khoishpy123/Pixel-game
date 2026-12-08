// Tiện ích dùng chung cho test: RNG có seed, giả biến trình duyệt, chạy mô phỏng không render.
import { createHash } from 'node:crypto';

// storage.js đọc `location` / `sessionStorage` lúc nạp module → giả trước khi import
const session = new Map();
globalThis.location ??= { search: '' };
globalThis.sessionStorage ??= {
  getItem: (k) => session.get(k) ?? null,
  setItem: (k, v) => session.set(k, String(v)),
  removeItem: (k) => session.delete(k),
};

const S = await import('../src/state.js');
const { updateCombat, handleCommand: combatCommand } = await import('../src/combat.js');
const { updateEconomy, handleEconomyCommand } = await import('../src/economy.js');
const { updateRaid } = await import('../src/raid.js');

export { S };

// Thay Math.random bằng mulberry32 (không sửa code game). Trả về hàm khôi phục.
export function seedRandom(seed) {
  const original = Math.random;
  let a = seed >>> 0;
  Math.random = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return () => {
    Math.random = original;
  };
}

export function newGame() {
  return S.createNewGame();
}

export function addSoldiers(state, types, { stars = 1, squad = true, x = 0, z = 7 } = {}) {
  return types.map((type, i) => {
    const e = S.addEntity(state, { id: S.newId(state, type), type, x: x + (i % 5) - 2, z: z + Math.floor(i / 5), squad });
    e.stars = stars;
    e.hp = S.maxHpOf(e);
    return e;
  });
}

// Một bước mô phỏng giống main.js (lệnh → combat → economy → raid), bỏ phần render/world.
export function step(state, dt = 1 / 60, axis = { x: 0, y: 0 }) {
  for (const cmd of state.commands) {
    combatCommand(state, cmd);
    handleEconomyCommand(state, cmd);
  }
  state.commands.length = 0;
  state.time += dt;
  updateCombat(state, dt, axis);
  updateEconomy(state, dt);
  updateRaid(state, dt);
  const events = [...state.events];
  state.events.length = 0;
  return events;
}

// Chạy tới khi until(events) trả true hoặc hết maxSeconds. Trả về { seconds, events }.
export function run(state, maxSeconds, until = () => false, dt = 1 / 60) {
  const all = [];
  let t = 0;
  while (t < maxSeconds) {
    const ev = step(state, dt);
    all.push(...ev);
    t += dt;
    if (until(ev, state)) break;
  }
  return { seconds: t, events: all };
}

// Bắt đầu ngay một đợt Fog Raid (bỏ qua 60 giây báo động)
export function startRaidNow(state, wave) {
  state.raid.wave = wave;
  state.raid.pressure = 1;
  step(state);
  state.raid.timer = 0;
  step(state);
}

// Đường dẫn tới mọi số không hữu hạn (NaN / Infinity) trong object
export function findNonFinite(obj, path = 'state', out = []) {
  if (typeof obj === 'number') {
    if (!Number.isFinite(obj)) out.push(path);
  } else if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) findNonFinite(v, `${path}.${k}`, out);
  }
  return out;
}

export function hashState(state) {
  const { events, commands, ...rest } = state;
  return createHash('sha1').update(JSON.stringify(rest)).digest('hex');
}

export function entitiesOf(state, type) {
  return state.entities.filter((e) => e.type === type);
}
