// Không khí từng vùng (M6, đợt 6B) — hàm thuần, chỉ import config.js, daynight.js; không mesh, không state riêng.
// world.js nhân màu ánh sáng ngày – đêm (dayLight) với hệ số của vùng Trưởng làng đang đứng (chuyển dần ở ranh giới),
// đọc mức sương sát đất theo giờ và hướng gió chung cho sương / hạt bay.
import { ZONES, ZONE_ATMOSPHERE } from './config.js';
import { dayTime, nightFactor } from './daynight.js';

const rgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
const hexOf = ([r, g, b]) => (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
const smooth = (t) => t * t * (3 - 2 * t);

// Trọng số 4 vùng (tổng = 1) tại bán kính r tính từ Đài: trong vùng là 1 vùng đó, quanh mỗi ranh giới (dải rộng
// ZONE_ATMOSPHERE.blendMeters) chuyển mượt sang vùng kế.
export function zoneWeights(r) {
  const half = ZONE_ATMOSPHERE.blendMeters / 2;
  const w = [1, 0, 0, 0];
  for (let k = 1; k < ZONES.length; k++) {
    const edge = ZONES[k].inner;
    const t = half > 0 ? Math.min(1, Math.max(0, (r - (edge - half)) / (2 * half))) : r >= edge ? 1 : 0;
    const moved = smooth(t);
    // dồn phần "moved" từ vùng k − 1 (và mọi vùng trong hơn) sang vùng k
    const take = w[k - 1] * moved;
    w[k - 1] -= take;
    w[k] += take;
  }
  return w;
}

// Nhân màu (hex) theo trọng số: Σ wᵢ · màu × hệ sốᵢ / 255.
function gradeHex(hex, weights, field) {
  const base = rgb(hex);
  const out = [0, 0, 0];
  weights.forEach((wi, i) => {
    if (!wi) return;
    const m = rgb(ZONE_ATMOSPHERE.zones[i][field]);
    for (let c = 0; c < 3; c++) out[c] += wi * base[c] * (m[c] / 255);
  });
  return hexOf(out);
}

// Ánh sáng đã chỉnh màu theo vùng tại (x, z): light là kết quả dayLight(); trả về object mới cùng khóa + fogDistance.
// Vùng 0 (Thung Lũng) có mọi hệ số trắng → không đổi gì so với trước M6.
export function zoneGrade(light, x, z) {
  const w = zoneWeights(Math.hypot(x, z));
  const out = { ...light };
  out.sky = gradeHex(light.sky, w, 'sky');
  out.sunColor = gradeHex(light.sunColor, w, 'sun');
  out.hemiSky = gradeHex(light.hemiSky, w, 'hemiSky');
  out.hemiGround = gradeHex(light.hemiGround, w, 'hemiGround');
  out.fogDistance = w.reduce((s, wi, i) => s + wi * ZONE_ATMOSPHERE.zones[i].fogDistance, 0);
  return out;
}

// Mức sương sát đất (0–1) tại thời điểm time (clockTime): dày nhất lúc bình minh (tam giác ZONE_ATMOSPHERE.groundMist.dawn
// theo giờ trong ngày), ban đêm mức groundMist.night × nightFactor, ban ngày tắt.
export function groundMistLevel(time) {
  const m = ZONE_ATMOSPHERE.groundMist;
  const t = dayTime(time);
  const [a, peak, b] = m.dawn;
  let dawn = 0;
  if (t > a && t < b) dawn = t < peak ? (t - a) / (peak - a) : (b - t) / (b - peak);
  return Math.min(1, Math.max(dawn, nightFactor(time) * m.night));
}

// Gió chung (đợt 6B dùng cho sương / hạt bay, 6C cho cây cỏ): hướng cố định + cơn gió mạnh dần rồi lặng theo chu kỳ.
// Trả về { x, z, gust }: (x, z) là vận tốc gió (m/giây), gust 0–1 là độ mạnh cơn gió lúc này.
export function wind(time) {
  const w = ZONE_ATMOSPHERE.wind;
  const phase = (time / w.gustSeconds) % 1;
  const gust = Math.pow(Math.max(0, Math.sin(phase * Math.PI * 2)), 2);
  const speed = w.base + (w.gust - w.base) * gust;
  return { x: Math.cos(w.angle) * speed, z: Math.sin(w.angle) * speed, gust };
}
