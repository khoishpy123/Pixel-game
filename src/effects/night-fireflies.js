// Đom đóm ban đêm cho Làng Rêu: một cụm nhỏ đom đóm lượn quanh một điểm, viết theo chuẩn hiệu ứng của pixelfx
// (meta + draw(p, t, o), là hàm thuần của t nên vòng lặp không có đường nối).
// Cách vẽ một con đom đóm (đường bay khép kín, nhịp sáng riêng, vệt sáng ngắn, thân tối + đèn ở đuôi) chuyển thể từ
// weather/fireflies của pixelfx (https://github.com/patch-gg/pixelfx, MIT, Copyright (c) 2026 Patch, Hugo Duprez),
// vốn chuyển thể từ Sprite Fusion (https://www.spritefusion.com/pixel-art-vfx/fireflies, MIT, Copyright (c) 2026 Hugo Duprez).
// Khác bản gốc: bỏ đồng cỏ và lớp sương nền (mặt đất 3D của game đã có), khung nhỏ để làm texture billboard.
import { fit, clamp, rand, mix, TAU, WHITE, loopNoise } from '../vendor/pixelfx/core/index.js';

export const meta = {
  name: 'Night fireflies',
  desc: 'A small swarm of fireflies circling a spot, each glowing up and fading on its own rhythm.',
  tags: ['night', 'fireflies', 'ambient', 'loop'],
  size: [96, 72],
  origin: [48, 68],
  duration: 8,
  loop: true,
  fps: 30,
  options: { palette: ['#2a3a10', '#5a7a1a', '#9ad02a', '#d6ff5a', '#f4ffb8', '#ffffff'], count: 7, seed: 3 },
};

const D = meta.duration;
const cyc = (t, n, ph = 0) => (TAU * n * t) / D + ph;

// Đường bay và độ sáng của con thứ i, đều là số chu kỳ nguyên trong một vòng lặp. near: con ở gần (to, có thân).
function fly(S, i, t) {
  const R = (n) => rand(S, i, n);
  const near = R(9) < 0.35;
  const cx = -30 + R(1) * 60;
  const cy = -14 - R(2) * 34;
  const ax = 8 + R(3) * 10;
  const ay = 4 + R(4) * 6;
  const n1 = 1 + Math.floor(R(5) * 2);
  const n2 = 2 + Math.floor(R(6) * 2);
  const pos = (tt) => [
    cx + ax * Math.sin(cyc(tt, n1, R(7) * TAU)) + 5 * loopNoise(tt / D, 1.5, i * 3),
    cy + ay * Math.sin(cyc(tt, n2, R(8) * TAU)) + 3 * loopNoise(tt / D, 1.5, i * 3 + 1),
  ];
  const pulse = 2 + Math.floor(R(10) * 3);
  const glow = clamp(Math.pow(0.5 + 0.5 * Math.sin(cyc(t, pulse, R(11) * TAU)), 1.6) * 1.15 - 0.05);
  return { pos, near, glow };
}

export function draw(p, t, o) {
  const S = o.seed;
  const C = fit(o.palette, 6);
  for (let i = 0; i < o.count; i++) {
    const f = fly(S, i, t);
    const [x, y] = f.pos(t);
    const g = f.glow;
    const X = Math.round(x);
    const Y = Math.round(y);
    if (g > 0.3) {
      for (let j = 1; j <= 3; j++) {
        const [tx, ty] = f.pos(t - j * 0.06);
        p.dot(tx, ty, C[2], (g - 0.3) * (1 - j / 4) * 1.3);
      }
    }
    if (!f.near) {
      p.px(X, Y, g > 0.5 ? C[5] : g > 0.15 ? C[3] : C[1]);
      if (g > 0.4) p.px(X, Y + 1, C[2]);
      p.glow(x, y, 7, C[2], 0.5 * g);
      p.glow(x, y, 3, C[4], 0.5 * g);
      continue;
    }
    const [nx] = f.pos(t + 0.05);
    const dir = nx >= x ? 1 : -1;
    const beat = Math.floor(t * 30) % 2;
    p.px(X + dir, Y, C[0]);
    p.dot(X, Y - 1 - beat, mix(C[1], WHITE, 0.4), 0.7);
    p.px(X, Y, g > 0.3 ? C[5] : C[1]);
    p.px(X - dir, Y, g > 0.5 ? C[4] : g > 0.15 ? C[3] : C[1]);
    if (g > 0.6) p.px(X - dir, Y + 1, C[3]);
    p.glow(x, y, 14, C[2], 0.45 * g);
    p.glow(x, y, 5, C[4], 0.5 * g);
  }
}
