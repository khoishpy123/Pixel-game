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

// ---------- Hậu kỳ (sau 1.2): 'off' | 'smooth' | 'pixel' + tilt-shift bật / tắt ----------
const POST = GRAPHICS.postProcessing;
let postMode = readSavedPost();
let tiltOn = readSavedTilt();

function readSavedPost() {
  try {
    const v = globalThis.localStorage?.getItem(POST.storageKey);
    return POST.modes.includes(v) ? v : POST.defaultMode;
  } catch {
    return POST.defaultMode;
  }
}

function readSavedTilt() {
  try {
    return globalThis.localStorage?.getItem(POST.tiltStorageKey) === '1';
  } catch {
    return false;
  }
}

function remember(key, value) {
  try {
    globalThis.localStorage?.setItem(key, value);
  } catch {
    // chế độ riêng tư / bị chặn: chỉ nhớ trong phiên
  }
}

// Lựa chọn của người chơi (hiện trên nút), chưa xét mức Nhẹ
export function getPostFxChoice() {
  return postMode;
}

export function cyclePostFx() {
  postMode = POST.modes[(POST.modes.indexOf(postMode) + 1) % POST.modes.length];
  remember(POST.storageKey, postMode);
  return postMode;
}

export function getTiltShiftChoice() {
  return tiltOn;
}

export function toggleTiltShift() {
  tiltOn = !tiltOn;
  remember(POST.tiltStorageKey, tiltOn ? '1' : '0');
  return tiltOn;
}

// Hậu kỳ đang chạy thật: mức Nhẹ luôn tắt
export function activePostFx(q = level) {
  return isLightQuality(q) ? 'off' : postMode;
}

export function isBloomActive(q = level) {
  return activePostFx(q) !== 'off';
}
