// Lưu game bất đồng bộ: IndexedDB (M5: 3 ô lưu, mỗi ô 1 bản dự phòng) + Export/Import Save Code. Không chạm DOM.
// Ô đang chơi (`activeSlot`) do màn hình chính chọn (main.js gọi setActiveSlot); mọi hàm đọc/ghi mặc định dùng ô này.
// Tự lưu khi có sự kiện cột mốc (SAVE.milestoneEvents) và định kỳ SAVE.autoSaveSeconds — main.js gọi autoSave() mỗi frame
// trước khi xả state.events.
//
// Mọi lệnh ghi đi qua MỘT cổng (`gate`):
//   open     — ghi bình thường
//   hold     — đọc save lỗi / game gặp lỗi: không tự lưu, giữ nguyên bản lưu cho tới khi người chơi chọn
//   readOnly — game đang mở ở tab khác: tab này chỉ xem, không ghi gì (kể cả nhập save / ván mới / khôi phục)
//   closing  — vừa ghi save mới / xóa slot, đang chờ tải lại trang: không ghi đè nữa
// Bản dự phòng (`<slot>-backup`) chỉ được chép từ phiên đang chạy ổn định, không bao giờ từ phiên lỗi.
import { SAVE, SAVE_VERSION, ENTITIES, ZONE_MONSTERS, WORLD, BUILD } from './config.js';
import {
  createRaidState, createChallengeState, createRelicState, bossSpawns, createEntity, createNewGame, isSoldier, campRing, ruinSpawns,
  assignMissingNames, discoveredFromSave,
} from './state.js';
import { dayNumber } from './daynight.js';

// Trường tạm thời: không lưu, đặt lại khi tải
const TRANSIENT = {
  events: () => [],
  commands: () => [],
  projectiles: () => [],
  channel: () => null,
  buildMode: () => null,
  selectedEntityId: () => null,
  priorityTargetId: () => null,
  cameraFocus: () => null,
  cameraView: () => null,
  chiefMoveTarget: () => null, // đích đi bằng chuột: tải lại thì đứng yên
  totem: () => null, // Cọc Tiêu chỉ đứng vài giây → tải lại thì mất (hồi chiêu vẫn lưu trên Trưởng làng)
};

// Trường không chứa tiến trình: thiếu thì lấy giá trị của ván mới. Trường tiến trình mà thiếu thì coi save là hỏng.
const DEFAULTABLE = ['time', 'hornRecallTimer', 'nextId', 'camps', 'raidActive', 'camera'];
const REQUIRED = ['chief', 'entities', 'storage', 'items', 'classWeaponTier', 'cloakTier', 'cloakCore', 'raid', 'challenge'];

// migrate[v]: chuyển dữ liệu save phiên bản v lên v + 1 (tăng SAVE_VERSION mỗi lần đổi cấu trúc state)
const migrate = {
  // v1 → v2 (M4): thêm Áp Lực Sương & Fog Raid
  1: (d) => ({ ...d, raid: createRaidState(), raidActive: false }),
  // v2 → v3 (M4): thêm Tiểu Boss Golem Đá ở hang riêng
  2: (d) => ({ ...d, entities: withBosses(d.entities) }),
  // v3 → v4 (M4): thêm Boss Cổ Thụ Hắc Ám + cờ khảm Lõi Cổ Thụ vào Áo Choàng
  3: (d) => ({ ...d, entities: withBosses(d.entities), cloakCore: false }),
  // v4 → v5 (chốt số TẠM 2026-12-08): tính lại máu/sát thương quái đã lưu theo bảng mới (giữ tỉ lệ máu còn lại),
  // dời nhà Bọ lang thang Vùng 0 ra xa điểm khai thác
  4: (d) => ({ ...d, entities: Array.isArray(d.entities) ? d.entities.map(rebalanceMonster) : d.entities }),
  // v5 → v6 (M4): thêm Thách Thức Sương Đêm (chưa chơi, kỷ lục 0)
  5: (d) => ({ ...d, challenge: createChallengeState() }),
  // v6 → v7: chế độ đội hình Bám sát / Trấn giữ (save cũ vào ở Bám sát)
  6: (d) => ({ ...d, squadStance: 'FOLLOW', holdAnchor: null }),
  // v7 → v8: Cổ Vật Tinh Thạch (chưa rèn cái nào)
  7: (d) => ({ ...d, relics: createRelicState() }),
  // v8 → v9 (sau 1.3): 5 loại quái mới — trại chưa đánh (mọi con còn sống, đầy máu) đổi sang đội hình mới
  8: (d) => ({ ...d, entities: Array.isArray(d.entities) ? refreshUntouchedCamps(d.entities) : d.entities }),
  // v9 → v10 (sau 1.3): 4 phế tích tái thiết ở Vùng 1 — bỏ qua phế tích mà người chơi đã xây công trình đè lên nền móng
  9: (d) => ({ ...d, entities: Array.isArray(d.entities) ? withRuins(d.entities) : d.entities }),
  // v10 → v11 (sau 1.3): thêm phế tích Đền Tinh Thạch Vỡ ở Vùng 2 (cùng luật bỏ qua như trên)
  10: (d) => ({ ...d, entities: Array.isArray(d.entities) ? withRuins(d.entities) : d.entities }),
  // v11 → v12 (sau 1.3): tên riêng dân / lính + danh sách khu vực đã khám phá (suy từ tiến trình, không hiện lại dải chữ)
  11: (d) => ({
    ...d,
    entities: Array.isArray(d.entities) ? assignMissingNames(d.entities.map((e) => (isObject(e) ? { ...e } : e))) : d.entities,
    discovered: discoveredFromSave(d),
  }),
};

// Nền móng (m) theo BUILD.buildings[type].cells — chỉ dùng để so chồng lấn khi migrate (Hàng Rào ở cửa, không tới Vùng 1)
function footprintRect(type, x, z) {
  const [cw, ch] = BUILD.buildings[type].cells;
  const hw = (cw * BUILD.gridSize) / 2;
  const hh = (ch * BUILD.gridSize) / 2;
  return [x - hw, x + hw, z - hh, z + hh];
}

function withRuins(entities) {
  const built = entities.filter((e) => ENTITIES[e?.type]?.kind === 'building' && BUILD.buildings[e.type]);
  const ruins = ruinSpawns().filter((r) => {
    if (entities.some((e) => e?.id === r.id)) return false;
    const [a0, a1, b0, b1] = footprintRect(ENTITIES[r.type].restores, r.x, r.z);
    return !built.some((e) => {
      const [x0, x1, z0, z1] = footprintRect(e.type, e.x, e.z);
      return x0 < a1 && x1 > a0 && z0 < b1 && z1 > b0;
    });
  });
  return [...entities, ...ruins.map(createEntity)];
}

// Trại mà người chơi chưa đụng tới: đổi loại quái theo ZONE_MONSTERS[vùng].camp, giữ id / chỗ đứng / trạng thái ngủ.
// Trại đã đánh dở hoặc đã dọn giữ nguyên (không hồi quái đã chết, không đổi quái đang bị thương).
function refreshUntouchedCamps(entities) {
  const byCamp = new Map();
  for (const e of entities) {
    if (!e?.campId || ENTITIES[e.type]?.kind !== 'monster') continue;
    if (!byCamp.has(e.campId)) byCamp.set(e.campId, []);
    byCamp.get(e.campId).push(e);
  }
  const swap = new Map(); // id → loại mới
  for (const [campId, members] of byCamp) {
    const untouched = members.every((e) => e.status === 'ALIVE' && e.hp === e.maxHp && !e.targetId && !e.returning);
    const zone = members[0].level;
    if (!untouched || !ZONE_MONSTERS[zone]?.camp) continue;
    const ring = campRing(zone, campId);
    if (members.filter((e) => e.type !== 'beetleLord').length !== ring.length) continue; // khác cỡ trại → để nguyên
    for (const r of ring) swap.set(r.id, r.type);
  }
  return entities.map((e) => {
    const type = swap.get(e?.id);
    if (!type || type === e.type) return e;
    const scale = ZONE_MONSTERS[e.level] ?? { hpMul: 1 };
    const maxHp = Math.round(ENTITIES[type].maxHp * scale.hpMul);
    return { ...e, type, maxHp, hp: maxHp };
  });
}

function rebalanceMonster(e) {
  const def = ENTITIES[e?.type];
  if (def?.kind !== 'monster' || !(e.maxHp > 0)) return e;
  const scale = ZONE_MONSTERS[e.level] ?? { hpMul: 1, dmgMul: 1 };
  const maxHp = Math.round(def.maxHp * scale.hpMul);
  const out = { ...e, maxHp, dmgMul: scale.dmgMul, hp: Math.min(maxHp, Math.round((e.hp / e.maxHp) * maxHp)) };
  if (e.hp > 0 && out.hp < 1) out.hp = 1;
  const home = WORLD.spawns.find((s) => s.id === e.id && s.type === e.type);
  if (home && e.level === 0) Object.assign(out, { homeX: home.x, homeZ: home.z, wanderX: home.x, wanderZ: home.z, wander: home.wander ?? e.wander });
  return out;
}

// Thêm Boss còn thiếu vào save cũ (bỏ qua Boss đã có)
function withBosses(entities) {
  if (!Array.isArray(entities)) return entities; // để bước kiểm tra phía sau báo lỗi
  return [...entities, ...bossSpawns().filter((b) => !entities.some((e) => e.id === b.id)).map(createEntity)];
}

const dbSuffix = new URLSearchParams(location.search).get('saveDb') ?? '';
const dbName = SAVE.dbName + dbSuffix;
const backupKey = (slot) => `${slot}-backup`;
const brokenKey = (slot) => `${slot}-broken`; // save đọc lỗi bị thay bằng ván mới — giữ lại để tra lỗi, không tự nạp
let dbPromise = null;
let saving = false;
let pending = false; // có yêu cầu lưu trong lúc đang lưu → lưu thêm 1 lần sau
let gate = 'open';
let timer = 0;
// Phiên ngay sau Nhập save / Ván mới / Khôi phục không chép bản dự phòng (đọc 1 lần lúc tải trang, không trong vòng lặp)
const skipBackupKey = `${dbName}-skipBackup`;
let skipBackupThisSession = false;
const skipBackupSlots = new Set(); // ô vừa bắt đầu lại / khôi phục từ màn hình chính (phiên này không chép bản dự phòng)
try {
  skipBackupThisSession = sessionStorage.getItem(skipBackupKey) === '1';
  sessionStorage.removeItem(skipBackupKey);
} catch { /* bộ nhớ phiên bị chặn: chép như thường */ }

// ---------- Ô lưu đang chơi ----------
// Nhớ trong sessionStorage để trang tải lại (nhập save, khôi phục, ván mới trong bảng khôi phục) vào thẳng ô đó;
// "Về màn hình chính" xóa đi. Đọc/ghi lúc khởi động hoặc khi người chơi bấm nút, không trong vòng lặp.
const activeSlotKey = `${dbName}-slot`;
let activeSlot = SAVE.slots[0];

export const isSlot = (slot) => SAVE.slots.includes(slot);

// Ô đang chơi trước lần tải lại trang này (hoặc null → hiện màn hình chính)
export function resumeSlot() {
  try {
    const slot = Number(sessionStorage.getItem(activeSlotKey));
    return isSlot(slot) ? slot : null;
  } catch {
    return null;
  }
}

export function setActiveSlot(slot) {
  if (!isSlot(slot)) throw saveError('invalid', `ô lưu không tồn tại: ${slot}`);
  activeSlot = slot;
  try { sessionStorage.setItem(activeSlotKey, String(slot)); } catch { /* bị chặn: tải lại trang thì về màn hình chính */ }
}

export function getActiveSlot() {
  return activeSlot;
}

export function forgetActiveSlot() {
  try { sessionStorage.removeItem(activeSlotKey); } catch { /* bỏ qua */ }
}

function saveError(reason, message) {
  const err = new Error(message);
  err.reason = reason;
  return err;
}

function openDb() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(dbName, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(SAVE.storeName);
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => db.close(); // tab khác nâng cấp/xóa DB thì nhường
      resolve(db);
    };
    req.onerror = () => reject(req.error);
  }).catch((err) => {
    dbPromise = null; // lần sau thử mở lại, không kẹt lỗi cả phiên
    throw err;
  });
  return dbPromise;
}

// Một giao dịch; fn(store, done) có thể gửi nhiều yêu cầu nối nhau, done(value) đặt kết quả trả về.
async function transact(mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SAVE.storeName, mode);
    let result;
    fn(tx.objectStore(SAVE.storeName), (value) => (result = value));
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

// Chép bản ghi `from` sang `to` (nếu có) rồi gọi then() — cùng giao dịch với bước ghi sau đó
function copyRecord(store, from, to, then) {
  const req = store.get(from);
  req.onsuccess = () => {
    if (req.result !== undefined) store.put(req.result, to);
    then?.(req.result);
  };
}

// ---------- Cổng ghi ----------

// main.js: đọc save lỗi / game gặp lỗi → 'hold'; tab thứ hai → 'readOnly'. Không mở lại trong phiên.
export function setSaveGate(mode) {
  if (gate === 'readOnly' || gate === 'closing') return;
  gate = mode;
}

// Giữ khóa "tab đang chơi" suốt đời trang. Tab khác đang giữ → trả false (tab này chỉ xem).
// Chờ tối đa SAVE.tabLockWaitMs để tab cũ kịp nhả khóa khi tải lại trang.
export function acquireTabLock() {
  if (!navigator.locks) return Promise.resolve(true);
  return new Promise((resolve) => {
    navigator.locks
      .request(`${dbName}-tab`, { signal: AbortSignal.timeout(SAVE.tabLockWaitMs) }, () => {
        resolve(true);
        return new Promise(() => {}); // không bao giờ xong → giữ khóa tới khi đóng trang
      })
      .catch(() => resolve(false));
  });
}

// ---------- Chuyển đổi state ↔ dữ liệu lưu ----------

export function serialize(state) {
  const data = {};
  for (const [k, v] of Object.entries(state)) if (!(k in TRANSIENT)) data[k] = v;
  data.saveVersion = SAVE_VERSION;
  data.savedAt = Date.now();
  // JSON đổi NaN/Infinity thành null mà không báo → bắt ở đây, trên state thật, rồi từ chối lưu
  const bad = new Set();
  const json = JSON.stringify(data, (key, value) => {
    if (typeof value === 'number' && !Number.isFinite(value)) bad.add(key);
    return value;
  });
  if (bad.size > 0) throw saveError('invalidData', `dữ liệu có NaN/Infinity ở trường: ${[...bad].join(', ')}`);
  return JSON.parse(json); // bản sao sâu — tránh ghi state đang đổi giữa chừng
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

// Kiểm tra các trường số quan trọng + id không trùng. Ném lỗi nếu dữ liệu hỏng.
function validate(d) {
  for (const k of REQUIRED) if (d[k] === undefined || d[k] === null) throw saveError('invalid', `save thiếu trường ${k}`);
  if (!Array.isArray(d.entities)) throw saveError('invalid', 'entities không phải mảng');
  if (!Array.isArray(d.camps)) throw saveError('invalid', 'camps không phải mảng');
  const c = d.chief;
  if (!isNum(c.x) || !isNum(c.z) || !isNum(c.hp)) throw saveError('invalid', 'Trưởng làng có vị trí/HP không hợp lệ');
  const ids = new Set(['chief']);
  for (const e of d.entities) {
    if (!e || typeof e.id !== 'string') throw saveError('invalid', 'thực thể thiếu id');
    if (!ENTITIES[e.type]) throw saveError('invalid', `loại thực thể lạ: ${e.type}`); // tránh dựng thế giới lỗi rồi kẹt vòng lặp
    if (ids.has(e.id)) throw saveError('invalid', `id trùng: ${e.id}`);
    ids.add(e.id);
    if (!isNum(e.x) || !isNum(e.z)) throw saveError('invalid', `${e.id} có vị trí không hợp lệ`);
    if ('hp' in e && !isNum(e.hp)) throw saveError('invalid', `${e.id} có HP không hợp lệ`);
  }
  for (const bag of [d.storage, d.items, c.carried ?? {}]) {
    for (const [k, v] of Object.entries(bag)) if (!isNum(v)) throw saveError('invalid', `số lượng ${k} không hợp lệ`);
  }
  const ch = d.challenge;
  if (!isObject(ch) || !isNum(ch.wave ?? 0) || !isNum(ch.best ?? 0) || !isNum(ch.savedPressure ?? 0)) {
    throw saveError('invalid', 'Thách Thức Sương Đêm không hợp lệ');
  }
  if (!isNum(d.time) || !isNum(d.nextId) || !isNum(d.raid.pressure) || !isNum(d.raid.wave)) {
    throw saveError('invalid', 'bộ đếm thời gian / Fog Raid không hợp lệ');
  }
}

const isObject = (v) => v !== null && typeof v === 'object';

// Chỉ thêm khóa chưa có trong target; giá trị đã lưu (kể cả null) giữ nguyên
function fillMissing(target, defaults) {
  for (const [k, v] of Object.entries(defaults)) if (!(k in target)) target[k] = v;
}

// Kiểm tra + chạy migrate + bù trường mặc định + đặt lại trường tạm thời. Ném lỗi nếu dữ liệu không hợp lệ.
export function hydrate(data) {
  if (!data || typeof data !== 'object' || !Number.isInteger(data.saveVersion)) throw saveError('invalid', 'save không hợp lệ');
  if (data.saveVersion > SAVE_VERSION) throw saveError('newer', 'save của phiên bản game mới hơn');
  let d = data;
  while (d.saveVersion < SAVE_VERSION) {
    const step = migrate[d.saveVersion];
    if (!step) throw saveError('invalid', `thiếu migrate từ phiên bản ${d.saveVersion}`);
    d = step(d);
    d.saveVersion += 1;
  }
  // Bù trường không chứa tiến trình; tài nguyên / vật phẩm mới thêm vào game thì bắt đầu từ 0
  const fresh = createNewGame();
  for (const k of DEFAULTABLE) d[k] ??= fresh[k];
  if (d.storage && typeof d.storage === 'object') for (const k of Object.keys(fresh.storage)) d.storage[k] ??= 0;
  if (d.items && typeof d.items === 'object') for (const k of Object.keys(fresh.items)) d.items[k] ??= 0;
  validate(d);
  // Trường mới thêm vào game sau khi save được tạo (vd. lính thiếu `idle` → NaN khi chạy, chặn lưu): chỉ thêm khóa
  // còn thiếu. Làm sau validate: trường cốt lõi (vị trí, HP, áp lực, đợt) thiếu / hỏng vẫn bị từ chối như save lỗi.
  fillMissing(d.chief, fresh.chief);
  if (isObject(d.chief.carried)) for (const k of Object.keys(fresh.chief.carried)) d.chief.carried[k] ??= 0;
  fillMissing(d.raid, fresh.raid);
  fillMissing(d.challenge, fresh.challenge);
  // Cổ Vật: chỉ nhận true / false; hỏng thì coi như chưa rèn (không làm hỏng cả save)
  if (!isObject(d.relics)) d.relics = createRelicState();
  for (const k of Object.keys(fresh.relics)) d.relics[k] = d.relics[k] === true;
  // Chế độ đội hình hỏng (điểm neo thiếu / không phải số) thì về Bám sát thay vì coi cả save là lỗi
  const a = d.holdAnchor;
  if (d.squadStance !== 'HOLD' || !isObject(a) || !isNum(a.x) || !isNum(a.z) || !isNum(a.heading)) {
    d.squadStance = 'FOLLOW';
    d.holdAnchor = null;
  }
  for (const e of d.entities) fillMissing(e, createEntity(e)); // thực thể mặc định dựng từ chính bản lưu
  // Tên riêng: chỉ nhận chuỗi ngắn (Save Code dán tay); thiếu / hỏng thì đặt tên mới thay vì coi là lỗi
  for (const e of d.entities) if (typeof e.name === 'string') e.name = e.name.trim().slice(0, SAVE.maxNameLength);
  assignMissingNames(d.entities);
  // Khu đã khám phá: chỉ nhận mảng chuỗi; hỏng thì suy lại từ tiến trình
  d.discovered = Array.isArray(d.discovered) ? d.discovered.filter((id) => typeof id === 'string') : discoveredFromSave(d);
  for (const [k, make] of Object.entries(TRANSIENT)) d[k] = make();
  delete d.savedAt;
  return d;
}

// ---------- IndexedDB ----------

export async function loadGame(slot = activeSlot) {
  const data = await transact('readonly', (store, done) => {
    const req = store.get(slot);
    req.onsuccess = () => done(req.result);
  });
  return data ? hydrate(data) : null;
}

// Lưu ngay (gộp các yêu cầu chồng nhau). Kết quả báo qua state.events: saved / saveFailed.
export async function saveGame(state) {
  if (gate !== 'open') return;
  if (saving) {
    pending = true;
    return;
  }
  saving = true;
  try {
    const data = serialize(state);
    await transact('readwrite', (store) => store.put(data, activeSlot));
    timer = 0;
    state.events.push({ type: 'saved', at: Date.now() });
  } catch (err) {
    console.error('Lưu game thất bại', err);
    state.events.push({ type: 'saveFailed', reason: err.reason ?? 'write', detail: err.message });
  } finally {
    saving = false;
  }
  if (pending) {
    pending = false;
    saveGame(state);
  }
}

// Gọi mỗi frame trước khi xả state.events: cột mốc → lưu ngay; không thì lưu định kỳ.
export function autoSave(state, dt) {
  timer += dt;
  const milestone = state.events.some((ev) => SAVE.milestoneEvents.includes(ev.type));
  if (milestone || timer >= SAVE.autoSaveSeconds) {
    timer = 0;
    saveGame(state);
  }
}

// Phiên đã chạy ổn định SAVE.backupHealthySeconds → chép slot hiện tại sang bản dự phòng (1 lần mỗi phiên).
export async function rotateBackup(slot = activeSlot) {
  if (gate !== 'open' || skipBackupThisSession || skipBackupSlots.has(slot)) return;
  await transact('readwrite', (store) => copyRecord(store, slot, backupKey(slot)));
}

// { savedAt, version } của bản dự phòng, hoặc null nếu chưa có
export async function getBackupInfo(slot = activeSlot) {
  const rec = await transact('readonly', (store, done) => {
    const req = store.get(backupKey(slot));
    req.onsuccess = () => done(req.result);
  });
  return rec ? { savedAt: rec.savedAt ?? null, version: rec.saveVersion } : null;
}

// Đóng cổng ghi trước khi ghi lần cuối (không cho tự lưu chen vào trước lúc tải lại trang); lỗi thì mở lại như cũ.
async function finalWrite(fn) {
  if (gate === 'readOnly') throw saveError('otherTab', 'game đang mở ở tab khác');
  const healthy = gate === 'open';
  const prev = gate;
  gate = 'closing';
  try {
    await transact('readwrite', (store) => fn(store, healthy));
  } catch (err) {
    gate = prev;
    throw err;
  }
  // Trang sắp tải lại: phiên sau không chép đè bản dự phòng vừa giữ (bản trước khi nhập / ván mới / khôi phục)
  try { sessionStorage.setItem(skipBackupKey, '1'); } catch { /* bị chặn bộ nhớ: phiên sau chép như thường */ }
}

// Ván mới: phiên ổn định → chép slot sang bản dự phòng; phiên lỗi → giữ slot hỏng ở khóa riêng (bản dự phòng giữ nguyên).
export function deleteSave(slot = activeSlot) {
  return finalWrite((store, healthy) => copyRecord(store, slot, healthy ? backupKey(slot) : brokenKey(slot), () => store.delete(slot)));
}

// Đưa bản dự phòng vào slot trong cùng giao dịch. healthy: hoán đổi (tiến trình hiện tại thành bản dự phòng);
// không thì slot hỏng được cất ở khóa riêng để tra lỗi.
function swapBackup(store, slot, healthy) {
  const req = store.get(backupKey(slot));
  req.onsuccess = () => {
    if (req.result === undefined) return;
    if (healthy) {
      const cur = store.get(slot);
      cur.onsuccess = () => {
        store.put(req.result, slot);
        if (cur.result !== undefined) store.put(cur.result, backupKey(slot));
      };
    } else {
      copyRecord(store, slot, brokenKey(slot), () => store.put(req.result, slot));
    }
  };
}

// Khôi phục bản dự phòng vào slot (người gọi tải lại trang để nạp)
export async function restoreBackup(slot = activeSlot) {
  if (!(await getBackupInfo(slot))) throw saveError('noBackup', 'chưa có bản dự phòng');
  return finalWrite((store, healthy) => swapBackup(store, slot, healthy));
}

// Về màn hình chính: lưu lần cuối (nếu đang được ghi) rồi đóng cổng để không gì ghi chen trước lúc tải lại trang.
// Cổng 'hold' / 'readOnly' (save lỗi, tab chỉ xem) thì không ghi gì — bản lưu giữ nguyên.
export async function saveAndClose(state) {
  while (saving) await new Promise((r) => setTimeout(r, 20)); // chờ lần lưu đang chạy (không chồng 2 lần ghi)
  if (gate !== 'open') return;
  const data = serialize(state); // NaN → ném lỗi, người gọi báo và ở lại ván
  gate = 'closing';
  try {
    await transact('readwrite', (store) => store.put(data, activeSlot));
  } catch (err) {
    gate = 'open';
    throw err;
  }
}

// ---------- Màn hình chính: xem / xóa / bắt đầu lại từng ô (chưa vào ván, không tải lại trang) ----------

// Tóm tắt 1 bản lưu để hiện trên thẻ ô — kiểm tra như lúc nạp (hydrate), ném lỗi nếu save hỏng.
export function slotSummary(data) {
  const d = hydrate(structuredClone(data));
  return {
    savedAt: data.savedAt ?? null,
    day: dayNumber(d.time),
    playSeconds: d.time,
    soldiers: d.entities.filter((e) => isSoldier(e)).length,
    towersLit: d.entities.filter((e) => e.type === 'pedestal' && e.tower === 'LIT').length,
    // Golem hồi lại sau khi bị hạ → đếm theo số lần hạ (`kills`), Boss không hồi thì theo trạng thái DEAD
    bossesKilled: d.entities.filter((e) => ENTITIES[e.type]?.boss && (e.status === 'DEAD' || (e.kills ?? 0) > 0)).length,
    challengeBest: d.challenge.best,
  };
}

// [{ slot, empty, summary | error, backup: { savedAt } | null }] cho cả 3 ô — một giao dịch đọc
export async function listSlots() {
  const keys = SAVE.slots.flatMap((s) => [s, backupKey(s)]);
  const recs = await transact('readonly', (store, done) => {
    const out = {};
    for (const k of keys) {
      const req = store.get(k);
      req.onsuccess = () => {
        out[k] = req.result;
        if (Object.keys(out).length === keys.length) done(out);
      };
    }
  });
  return SAVE.slots.map((slot) => {
    const rec = recs[slot];
    const bak = recs[backupKey(slot)];
    const info = { slot, empty: rec === undefined, summary: null, error: null, backup: bak ? { savedAt: bak.savedAt ?? null } : null };
    if (rec !== undefined) {
      try {
        info.summary = slotSummary(rec);
      } catch (err) {
        info.error = err.message;
      }
    }
    return info;
  });
}

function menuWrite(fn) {
  if (gate === 'readOnly') return Promise.reject(saveError('otherTab', 'game đang mở ở tab khác'));
  return transact('readwrite', fn);
}

// Xóa ô: cất bản lưu sang bản dự phòng của ô (còn hoàn tác được bằng restoreSlotBackup) rồi xóa
export function deleteSlot(slot) {
  return menuWrite((store) => {
    const req = store.get(slot);
    req.onsuccess = () => {
      if (req.result === undefined) return;
      store.put(req.result, backupKey(slot));
      store.delete(slot);
    };
  });
}

// Ván mới ở ô đã có save: như Xóa, và phiên này không chép đè bản dự phòng (còn quay lại tiến trình cũ được)
export async function startFreshSlot(slot) {
  await deleteSlot(slot);
  skipBackupSlots.add(slot);
}

// Khôi phục bản dự phòng của ô từ màn hình chính (hoán đổi, không tải lại trang)
export async function restoreSlotBackup(slot) {
  await menuWrite((store) => swapBackup(store, slot, true));
  skipBackupSlots.add(slot);
}

// ---------- Save Code: JSON → UTF-8 → deflate-raw → Base64 (không btoa thẳng chuỗi JSON có dấu) ----------

async function pipeBytes(bytes, stream) {
  const out = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

function toBase64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export async function exportCode(state) {
  const json = JSON.stringify(serialize(state));
  const packed = await pipeBytes(new TextEncoder().encode(json), new CompressionStream('deflate-raw'));
  return toBase64(packed);
}

// Giải mã + kiểm tra Save Code, ghi vào slot (người gọi tải lại trang để nạp). Ném lỗi (có err.reason) nếu không nạp được.
export async function importCode(code, slot = activeSlot) {
  if (gate === 'readOnly') throw saveError('otherTab', 'game đang mở ở tab khác');
  const clean = code.replace(/\s+/g, '');
  if (clean.length > SAVE.maxCodeLength) throw saveError('tooBig', 'Save Code quá dài');
  let data;
  try {
    const bin = atob(clean);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const raw = await pipeBytes(bytes, new DecompressionStream('deflate-raw'));
    data = JSON.parse(new TextDecoder().decode(raw));
  } catch {
    throw saveError('invalid', 'không giải mã được Save Code');
  }
  hydrate(structuredClone(data)); // ném lỗi nếu không hợp lệ
  // Cùng một giao dịch: chép slot hiện tại sang bản dự phòng (phiên ổn định) hoặc khóa save hỏng (phiên lỗi) rồi ghi save mới
  return finalWrite((store, healthy) => {
    copyRecord(store, slot, healthy ? backupKey(slot) : brokenKey(slot), () => store.put(data, slot));
  });
}
