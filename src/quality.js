// Mức chất lượng đồ họa (M6 đợt 6E): 'full' | 'light' (GRAPHICS.levels). Chỉ giữ giá trị + ghi nhớ trong localStorage
// (đọc 1 lần lúc tải, ghi khi người chơi bấm nút — không bao giờ trong vòng lặp). main.js áp mức lên renderer / world.js.
import { GRAPHICS } from './config.js';

let level = readSaved();

function readSaved() {
  try {
    const v = globalThis.localStorage?.getItem(GRAPHICS.storageKey);
    return GRAPHICS.levels.includes(v) ? v : GRAPHICS.levels[0];
  } catch {
    return GRAPHICS.levels[0];
  }
}

export function getQuality() {
  return level;
}

export function isLightQuality(q = level) {
  return q === 'light';
}

// Nút Đồ họa trong Cài đặt: xoay vòng mức, ghi nhớ cho lần mở sau
export function cycleQuality() {
  level = GRAPHICS.levels[(GRAPHICS.levels.indexOf(level) + 1) % GRAPHICS.levels.length];
  try {
    globalThis.localStorage?.setItem(GRAPHICS.storageKey, level);
  } catch {
    // chế độ riêng tư / bị chặn: chỉ nhớ trong phiên
  }
  return level;
}

export function pixelRatioFor(q, deviceRatio) {
  return Math.min(deviceRatio, isLightQuality(q) ? GRAPHICS.lightPixelRatio : GRAPHICS.fullPixelRatio);
}
