// Ghép khung pixelfx (color + light) thành RGBA cho texture dùng alphaTest: không có alpha mờ, nên phần trong suốt
// một nửa (khói mỏng, quầng sáng) được đổi thành lốm đốm theo ma trận Bayer 4×4 — cùng kiểu sương tan của game
// (CLAUDE.md mục 3.2). Điểm ảnh đặc giữ nguyên; điểm ảnh giữ lại luôn alpha 255, còn lại alpha 0.
// Công thức trộn color + light giống composite() của pixelfx khi nền trong suốt.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

export function compositeDithered(f, out, lightK = 1) {
  const { w, h, color: C, light: L } = f;
  for (let y = 0; y < h; y++) {
    const row = (y & 3) * 4;
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const c = C[i];
      const l = L[i] & 0xffffff;
      if (c === 0 && l === 0) {
        out[i * 4 + 3] = 0; // điểm trống (phần lớn khung): bỏ qua phép trộn
        continue;
      }
      let a = (c >>> 24) / 255;
      let r = c & 255;
      let g = (c >>> 8) & 255;
      let b = (c >>> 16) & 255;
      if (l) {
        const lr = (l & 255) * lightK;
        const lg = ((l >>> 8) & 255) * lightK;
        const lb = ((l >>> 16) & 255) * lightK;
        if (a < 1) {
          const pr = r * a + lr;
          const pg = g * a + lg;
          const pb = b * a + lb;
          const na = Math.min(1, Math.max(a, Math.max(lr, lg, lb) / 255));
          if (na > 0) {
            r = pr / na;
            g = pg / na;
            b = pb / na;
          }
          a = na;
        } else {
          r += lr;
          g += lg;
          b += lb;
        }
      }
      const j = i * 4;
      if (a >= 1 || a > BAYER[row + (x & 3)]) {
        out[j] = Math.min(255, r);
        out[j + 1] = Math.min(255, g);
        out[j + 2] = Math.min(255, b);
        out[j + 3] = 255;
      } else {
        out[j + 3] = 0;
      }
    }
  }
  return out;
}
