// Chu kỳ Ngày – Đêm: hàm thuần tính từ state.time (chỉ import config.js, không mesh, không state riêng).
// Giờ trong ngày không lưu riêng → tải save là đúng giờ cũ, không cần đổi saveVersion.
// world.js đọc dayLight() để chỉnh ánh sáng; raid.js / combat.js đọc nightFactor() cho hiệu ứng gameplay ban đêm.
import { DAY_NIGHT } from './config.js';

const COLOR_KEYS = ['sunColor', 'hemiSky', 'hemiGround', 'sky', 'fogTint'];
const NUMBER_KEYS = ['night', 'sunIntensity', 'hemiIntensity', 'glow', 'altarLight'];

// Thời điểm dùng cho ánh sáng và hiệu ứng ban đêm: bình thường là state.time; trong Thách Thức Sương Đêm
// (state.challenge.active) luôn là nửa đêm. Đồng hồ thật (state.time, số ngày) vẫn chạy bình thường.
export function clockTime(state) {
  if (!state.challenge?.active) return state.time;
  return (1 - DAY_NIGHT.startAt) * DAY_NIGHT.cycleSeconds; // dayTime = 0 (nửa đêm)
}

// 0 = nửa đêm, 0.5 = giữa trưa
export function dayTime(time) {
  const t = time / DAY_NIGHT.cycleSeconds + DAY_NIGHT.startAt;
  return t - Math.floor(t);
}

// Ngày thứ mấy (từ 1), sang ngày mới lúc bình minh
export function dayNumber(time) {
  return Math.floor(time / DAY_NIGHT.cycleSeconds + DAY_NIGHT.startAt - DAY_NIGHT.newDayAt) + 1;
}

export function phaseAt(time) {
  const t = dayTime(time);
  let phase = DAY_NIGHT.phases[0];
  for (const p of DAY_NIGHT.phases) if (t >= p.from) phase = p;
  return phase;
}

// Giây còn lại tới buổi kế tiếp (để phím debug tua giờ)
export function secondsToNextPhase(time) {
  const t = dayTime(time);
  const next = DAY_NIGHT.phases.find((p) => p.from > t + 1e-9);
  const to = next ? next.from : 1 + DAY_NIGHT.phases[1].from; // qua nửa đêm: tới bình minh (buổi 'night' 0 nối với 'night' cuối)
  return (to - t) * DAY_NIGHT.cycleSeconds + 1e-3;
}

function lerpColor(a, b, k) {
  const r = Math.round(((a >> 16) & 255) + ((((b >> 16) & 255) - ((a >> 16) & 255)) * k));
  const g = Math.round(((a >> 8) & 255) + ((((b >> 8) & 255) - ((a >> 8) & 255)) * k));
  const bl = Math.round((a & 255) + (((b & 255) - (a & 255)) * k));
  return (r << 16) | (g << 8) | bl;
}

// Thông số ánh sáng tại một thời điểm (nội suy giữa 2 mốc DAY_NIGHT.keys). Màu trả về dạng số hex.
export function dayLight(time) {
  const t = dayTime(time);
  const keys = DAY_NIGHT.keys;
  let i = 0;
  while (i < keys.length - 2 && t >= keys[i + 1].at) i++;
  const a = keys[i];
  const b = keys[i + 1];
  const k = b.at > a.at ? Math.min(1, Math.max(0, (t - a.at) / (b.at - a.at))) : 0;
  const out = {};
  for (const key of NUMBER_KEYS) out[key] = a[key] + (b[key] - a[key]) * k;
  for (const key of COLOR_KEYS) out[key] = lerpColor(a[key], b[key], k);
  return out;
}

// 0 = ban ngày, 1 = đêm hẳn
export function nightFactor(time) {
  return dayLight(time).night;
}

// Hệ số gameplay ban đêm: 1 lúc ban ngày → mul lúc đêm hẳn
function nightMul(time, mul) {
  return 1 + (mul - 1) * nightFactor(time);
}

export function nightPressureMul(time) {
  return nightMul(time, DAY_NIGHT.nightPressureMul);
}

export function nightMonsterDamageMul(time) {
  return nightMul(time, DAY_NIGHT.nightMonsterDamageMul);
}

// Sự kiện đổi buổi trong bước vừa chạy (prev → time): 'nightfall' khi vào đêm, 'daybreak' khi sang bình minh.
// Hàm thuần theo 2 mốc giờ, không cần nhớ trạng thái giữa các frame.
export function dayNightEvent(prevTime, time) {
  const before = phaseAt(prevTime).id;
  const after = phaseAt(time).id;
  if (before === after) return null;
  if (after === 'night') return { type: 'nightfall', day: dayNumber(time) };
  if (after === 'dawn') return { type: 'daybreak', day: dayNumber(time) };
  return null;
}
