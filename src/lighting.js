// Ánh sáng ban đêm (M6, đợt 6A) — hàm thuần, chỉ đọc state + config, không mesh, không giữ trạng thái.
// Nguồn sáng khai báo bằng trường `light` trong ENTITIES (không rẽ nhánh theo tên loại):
//   { color, radius, intensity?, flicker?, requires?: { field: value }, tierColor?: 'field', ownLight?, front? }
// front (m): đèn dùng chung gán cho nguồn này đặt lệch về phía camera (soi mặt trước sprite) — world.js xử lý.
// world.js đưa kết quả vào shader mặt đất (vũng sáng bậc màu + Bayer) và vài PointLight dùng chung cho sprite.
import { ENTITIES, NIGHT_LIGHTS, WEAPON_TIERS } from './config.js';

// Băm số nguyên ổn định từ chuỗi id (lệch pha nhấp nháy / thở giữa các vật).
export function idHash(id) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  // trộn thêm (fmix32) để id chỉ khác 1 ký tự cuối (tower-1, tower-2) vẫn lệch pha xa nhau
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function hash2(a, b) {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// Nhấp nháy kiểu lửa: đổi bậc NIGHT_LIGHTS.flickerHz lần/giây (nhảy bậc, không mượt — hợp phong cách pixel).
// Trả về hệ số trong [1 − amount, 1].
export function flicker(id, time, amount) {
  if (!amount) return 1;
  const step = Math.floor(time * NIGHT_LIGHTS.flickerHz);
  return 1 - amount * hash2(idHash(id) * 997, step);
}

// Tinh thể "thở": sáng lên tối xuống chậm, lượng tử hóa NIGHT_LIGHTS.breathe.steps bậc, lệch pha theo id.
// depth (0–1, thường là nightFactor): ban ngày không thở. Trả về hệ số quanh 1 (1 ± amount × depth).
export function breathe(id, time, depth = 1) {
  const { seconds, amount, steps } = NIGHT_LIGHTS.breathe;
  const s = Math.sin(((time / seconds) + idHash(id)) * Math.PI * 2);
  return 1 + amount * depth * (Math.round(s * steps) / steps);
}

function meetsRequires(e, requires) {
  if (!requires) return true;
  for (const [field, value] of Object.entries(requires)) if (e[field] !== value) return false;
  return true;
}

// Màu nguồn sáng: theo bậc (vd. lõi Chòi Canh) nếu khai báo tierColor và bậc đó có màu phát sáng.
export function lightColor(e, light) {
  if (light.tierColor) {
    const tier = WEAPON_TIERS[(e[light.tierColor] ?? 1) - 1];
    if (tier?.emissive) return tier.emissive;
  }
  return light.color;
}

// Mọi nguồn sáng đang bật. lamp: 0 ban ngày → 1 đêm hẳn (nightFactor) — nhân vào độ sáng; 0 thì không có nguồn nào.
// Trả về [{ id, x, z, color, radius, strength, ownLight }] (strength đã nhân nhấp nháy theo time).
export function lightSources(state, lamp, time = state.time) {
  if (!(lamp > 0)) return [];
  const out = [];
  // Trưởng làng không nằm trong state.entities: xét riêng, cùng luật trường `light` như mọi loại khác
  for (const e of state.chief ? [state.chief, ...state.entities] : state.entities) {
    const light = ENTITIES[e.type]?.light;
    if (!light || e.status === 'DEAD' || !meetsRequires(e, light.requires)) continue;
    out.push(source(e.id, e.x, e.z, lightColor(e, light), light, lamp, time));
  }
  return out;
}

// Nguồn sáng của vật trang trí cố định (tiểu cảnh, sau 1.1 — không phải thực thể): items = [{ id, x, z, light }],
// light cùng dạng trường `light` của ENTITIES (không dùng requires / tierColor). Cùng dạng kết quả với lightSources().
export function staticLightSources(items, lamp, time) {
  if (!(lamp > 0)) return [];
  return items.map((it) => source(it.id, it.x, it.z, it.light.color, it.light, lamp, time));
}

function source(id, x, z, color, light, lamp, time) {
  return {
    id,
    x,
    z,
    color,
    radius: light.radius,
    strength: lamp * (light.intensity ?? 1) * flicker(id, time, light.flicker ?? 0),
    ownLight: !!light.ownLight,
    front: light.front ?? 0,
  };
}

// n nguồn gần (x, z) nhất trong bán kính maxDistance (tính tới mép vũng sáng). skipOwn: bỏ nguồn đã có đèn riêng (Đài).
export function nearestSources(sources, x, z, n, { maxDistance = Infinity, skipOwn = false } = {}) {
  const list = [];
  for (const s of sources) {
    if (skipOwn && s.ownLight) continue;
    const d = Math.hypot(s.x - x, s.z - z);
    if (d - s.radius > maxDistance) continue;
    list.push({ s, d });
  }
  list.sort((a, b) => a.d - b.d || (a.s.id < b.s.id ? -1 : 1));
  return list.slice(0, n).map((it) => it.s);
}

// Đèn dùng chung: slots = [{ id, level }] (id null = trống). wantedIds: nguồn nên có đèn (gần nhất trước).
// Slot giữ nguồn không còn được chọn thì tắt dần (level → 0) rồi trống; nguồn mới vào slot trống và sáng dần.
// Không slot nào đổi nguồn khi còn sáng → không chớp. Sửa slots tại chỗ, trả về chính nó.
export function updateSharedSlots(slots, wantedIds, dt, fadeSeconds) {
  const step = fadeSeconds > 0 ? dt / fadeSeconds : 1;
  const wanted = new Set(wantedIds);
  for (const slot of slots) {
    if (slot.id === null) continue;
    if (wanted.has(slot.id)) slot.level = Math.min(1, slot.level + step);
    else {
      slot.level = Math.max(0, slot.level - step);
      if (slot.level === 0) slot.id = null;
    }
  }
  const held = new Set(slots.map((s) => s.id));
  for (const id of wantedIds) {
    if (held.has(id)) continue;
    const free = slots.find((s) => s.id === null);
    if (!free) break;
    free.id = id;
    free.level = 0;
    held.add(id);
  }
  return slots;
}
