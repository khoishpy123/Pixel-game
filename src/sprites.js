// Bộ tạo Procedural Pixel Canvas + mesh billboard (tuân thủ CLAUDE.md mục 3).
import * as THREE from 'three';
import { PIXELS_PER_METER, ENV_MOTION, ANIM, GRAPHICS, FX, HARVEST_HINT } from './config.js';

const OUTLINE = [22, 26, 34, 255];

// ---------- Màu ----------
// Đổi màu hex ↔ [r,g,b] và pha màu, để mỗi chất liệu có dải sáng–tối lệch sắc (bóng ngả lạnh, sáng ngả ấm).
function rgbOf(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function hexOf([r, g, b]) {
  return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}
function mixHex(a, b, t) {
  const A = rgbOf(a);
  const B = rgbOf(b);
  return hexOf(A.map((v, i) => v + (B[i] - v) * t));
}

// ---------- Vẽ pixel ----------

// glowMask (tùy chọn, Uint8Array w×h): điểm ảnh tô trong p.glow(() => …) đánh dấu 1 (tinh thể phát sáng khi hậu kỳ bật),
// tô đè ngoài p.glow thì xóa dấu — mask luôn khớp hình cuối cùng.
function painter(ctx, glowMask = null) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  let glowing = 0;
  const mark = (x, y, w, h) => {
    if (!glowMask) return;
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(W, Math.floor(x + w));
    const y1 = Math.min(H, Math.floor(y + h));
    const v = glowing > 0 ? 1 : 0;
    for (let yy = y0; yy < y1; yy++) glowMask.fill(v, yy * W + x0, yy * W + Math.max(x0, x1));
  };
  const fill = (x, y, w, h) => {
    ctx.fillRect(x, y, w, h);
    mark(x, y, w, h);
  };
  const p = {
    rect(x, y, w, h, color) {
      ctx.fillStyle = color;
      fill(x, y, w, h);
    },
    px(x, y, color) {
      ctx.fillStyle = color;
      fill(x, y, 1, 1);
    },
    clear(x, y, w = 1, h = 1) {
      ctx.clearRect(x, y, w, h);
      const g = glowing;
      glowing = 0;
      mark(x, y, w, h);
      glowing = g;
    },
    // Vẽ nhiều điểm cùng màu: [[x, y], …]
    pts(list, color) {
      ctx.fillStyle = color;
      for (const [x, y] of list) fill(x, y, 1, 1);
    },
    ellipse(cx, cy, rx, ry, color, clip = null) {
      ctx.fillStyle = color;
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          const dx = (x + 0.5 - cx) / rx;
          const dy = (y + 0.5 - cy) / ry;
          if (dx * dx + dy * dy <= 1 && (!clip || clip(x, y))) fill(x, y, 1, 1);
        }
      }
    },
    // Phần vẽ bên trong là tinh thể / ngọc phát sáng (hậu kỳ bloom): chỉ đánh dấu, không đổi màu vẽ
    glow(fn) {
      glowing++;
      try {
        fn();
      } finally {
        glowing--;
      }
    },
    // Khối có đổ bóng theo nắng (nắng chiếu từ phải-trước, khớp LIGHTING.sunOffset):
    // ramp = [tối, bóng, nền, sáng] → cột trái + hàng đáy tối, cột phải sáng.
    block(x, y, w, h, ramp, { top = false } = {}) {
      const [dark, shade, base, light] = ramp;
      p.rect(x, y, w, h, base);
      p.rect(x, y, 1, h, shade);
      p.rect(x, y + h - 1, w, 1, dark ?? shade);
      if (w > 2) p.rect(x + w - 1, y, 1, h - 1, light);
      if (top) p.rect(x + 1, y, w - 2, 1, light);
    },
    // Elip có khối: nền, nửa trái-dưới tối, đốm sáng trên-phải
    orb(cx, cy, rx, ry, ramp, clip = null) {
      const [dark, shade, base, light] = ramp;
      p.ellipse(cx, cy, rx, ry, shade, clip);
      p.ellipse(cx + rx * 0.12, cy - ry * 0.1, rx * 0.88, ry * 0.86, base, clip);
      p.ellipse(cx + rx * 0.3, cy - ry * 0.35, rx * 0.38, ry * 0.32, light, clip);
      if (dark) p.ellipse(cx, cy, rx, ry, dark, (x, y) => (!clip || clip(x, y)) && y + 0.5 > cy + ry * 0.8);
    },
  };
  return p;
}

// Viền 1 px quanh mọi pixel đặc. Viền "chọn màu": lấy màu đặc tối nhất kế bên, kéo về rất tối
// (pha với OUTLINE) — viền vải đỏ ngả nâu đỏ, viền lá ngả xanh đen… nhìn mềm và rõ khối hơn viền đen đồng loạt.
function addOutline(ctx, w, h) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 127;
  const marks = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (solid(x, y)) continue;
      let best = -1;
      let bestL = Infinity;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (!solid(nx, ny)) continue;
        const i = (ny * w + nx) * 4;
        const l = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
        if (l < bestL) {
          bestL = l;
          best = i;
        }
      }
      if (best >= 0) marks.push([y * w + x, best]);
    }
  }
  const out = [];
  for (const [i, n] of marks) {
    const k = 0.32; // giữ ~1/3 sắc của pixel kề, phần còn lại là màu viền gốc
    out.push([i, [0, 1, 2].map((c) => Math.round(OUTLINE[c] * (1 - k) + d[n + c] * k * 0.55))]);
  }
  for (const [i, c] of out) d.set([...c, 255], i * 4);
  ctx.putImageData(img, 0, 0);
}

// ---------- Khung người chung (32×32, chân chạm đáy, nhìn thẳng, nắng từ phải) ----------
// Đầu to kiểu chibi để đọc rõ ở tầm nhìn xa. Tay phải nắm ở (23–25, 20–22): sprite vũ khí có cán ở x = 24
// vẽ đè lên nắm tay → trông như đang cầm.
const SKIN = ['#8a5a3c', '#cf9465', '#f1c27d', '#ffdcaa'];
const EYE = '#1b1f2e';

function face(p, { eyes = true, skin = SKIN } = {}) {
  // đầu 10×9, bo 4 góc
  p.rect(11, 6, 10, 9, skin[2]);
  p.rect(11, 6, 1, 9, skin[1]);
  p.rect(12, 14, 8, 1, skin[1]);
  p.rect(20, 7, 1, 6, skin[3]);
  for (const [x, y] of [[11, 6], [20, 6], [11, 14], [20, 14]]) p.clear(x, y);
  if (eyes) {
    p.rect(13, 10, 1, 2, EYE);
    p.rect(18, 10, 1, 2, EYE);
    p.px(14, 12, mixHex(skin[2], '#e8706a', 0.35)); // má hồng
    p.px(17, 12, mixHex(skin[2], '#e8706a', 0.35));
    p.px(16, 13, skin[1]); // miệng
  }
}

// Tư thế của khung đang vẽ (M6 đợt 6D, chỉ getFrames() đặt): lLeg / rLeg nhấc chân bao nhiêu px, lArm dời tay trái
// theo y, fist [x, y] nắm tay phải (góc trên-trái ô 3×3), carry hai tay ôm trước ngực, tool { kind, dir } dụng cụ dân
// làng vẽ từ nắm tay theo hướng dir. null = tư thế gốc (bức ảnh cũ, không đổi pixel nào).
let POSE = null;

// Người 32x32 nhìn chính diện hơi nghiêng, nắng từ phải: chân/giày, thân áo, thắt lưng, 2 tay.
// grip = true: tay phải nắm lại ở (23–25, 20–22) để cán vũ khí (sprite riêng, x = 24) vẽ đè lên.
function humanoid(p, { tunic, pants, boots, belt, buckle = '#facc15', robe = false, skin = SKIN, grip = true }) {
  const pose = POSE ?? {};
  // chân: [x, nhấc lên, tông giày, tông quần]; chân đang nhấc thì giày lên cao, ống quần ngắn lại
  for (const [x, lift, bootTone, pantTone] of [[12, pose.lLeg ?? 0, 1, 1], [17, pose.rLeg ?? 0, 2, 2]]) {
    if (!robe) p.rect(x, 25, 3, 4 - lift, pants[pantTone]);
    p.rect(x, 29 - lift, 3, 3, boots[bootTone]);
    p.rect(x, 31 - lift, 3, 1, boots[0]);
    if (x === 17) {
      p.px(19, 29 - lift, boots[3]);
      if (!robe) p.px(19, 25, pants[3]);
    }
  }
  if (!robe) p.rect(12, 25, 8, 1, pants[0]);
  // thân áo
  const bottom = robe ? 29 : 25;
  p.rect(11, 15, 10, bottom - 15, tunic[2]);
  p.rect(11, 15, 2, bottom - 15, tunic[1]);
  p.rect(20, 16, 1, bottom - 17, tunic[3]);
  p.rect(11, bottom - 1, 10, 1, tunic[0]);
  p.rect(13, 15, 6, 1, tunic[1]); // bóng dưới cằm
  if (robe) p.rect(15, 23, 1, 5, tunic[1]); // nếp áo dài
  // thắt lưng + khóa
  p.rect(11, 22, 10, 1, belt);
  p.px(16, 22, buckle);
  // tay trái (phía bóng)
  if (pose.carry) {
    p.rect(9, 16, 2, 3, tunic[1]);
    p.rect(9, 16, 1, 3, tunic[0]);
    p.rect(10, 19, 3, 2, tunic[1]);
    p.rect(12, 19, 2, 2, skin[1]);
  } else {
    const ly = pose.lArm ?? 0;
    p.rect(9, 16, 2, 6 + ly, tunic[1]);
    p.rect(9, 16, 1, 6 + ly, tunic[0]);
    p.rect(9, 22 + ly, 2, 2, skin[1]);
  }
  // tay phải: nắm tay cầm vũ khí, hoặc buông xuôi (dân làng)
  if (pose.carry) {
    p.rect(21, 16, 2, 3, tunic[2]);
    p.px(22, 16, tunic[3]);
    p.rect(19, 19, 3, 2, tunic[2]);
    p.rect(18, 19, 2, 2, skin[2]);
    p.px(19, 19, skin[3]);
  } else if (grip || pose.fist) {
    const [fx, fy] = pose.fist ?? [23, 20];
    const base = fx === 23 && fy === 20;
    if (base || fy >= 17) {
      p.rect(21, 16, 2, 4, tunic[2]);
      p.px(22, 16, tunic[3]);
    }
    if (base) {
      p.rect(21, 20, 2, 2, tunic[1]);
    } else {
      // ống tay từ vai (21, 17) tới nắm tay, nét 2 px
      const n = Math.max(Math.abs(fx - 21), Math.abs(fy + 1 - 17), 1);
      for (let k = 0; k <= n; k++) p.rect(Math.round(21 + ((fx - 21) * k) / n), Math.round(17 + ((fy + 1 - 17) * k) / n), 2, 2, tunic[k < n / 2 ? 2 : 1]);
    }
    if (pose.tool) drawTool(p, fx + 1, fy + 1, pose.tool);
    p.rect(fx, fy, 3, 3, skin[2]);
    p.rect(fx, fy + 2, 3, 1, skin[1]);
    p.px(fx + 2, fy, skin[3]);
  } else {
    p.rect(21, 16, 2, 4, tunic[2]);
    p.px(22, 16, tunic[3]);
    p.rect(21, 20, 2, 2, tunic[2]);
    p.rect(21, 22, 2, 2, skin[2]);
    p.px(22, 22, skin[3]);
  }
  face(p, { skin });
}

// Dụng cụ dân làng (khung làm việc): cán gỗ dài 9 px từ nắm tay (cx, cy) theo hướng dir [dx, dy], đầu dụng cụ ở mút.
function drawTool(p, cx, cy, { kind, dir }) {
  const [dx, dy] = dir;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  for (let k = -2; k <= 9; k++) p.px(Math.round(cx + ux * k), Math.round(cy + uy * k), k % 4 === 0 ? '#5b3a1e' : '#8b5a2b');
  const ex = Math.round(cx + ux * 9);
  const ey = Math.round(cy + uy * 9);
  // pháp tuyến của cán: lưỡi rìu / cuốc chĩa theo hướng này
  const nx = Math.round(-uy);
  const ny = Math.round(ux);
  if (kind === 'axe') {
    for (let k = 0; k <= 3; k++) {
      p.px(ex + nx * k, ey + ny * k, '#9ca3af');
      p.px(ex + nx * k - Math.round(ux), ey + ny * k - Math.round(uy), '#6b7280');
    }
    p.px(ex + nx * 3, ey + ny * 3, '#e5e7eb');
  } else if (kind === 'pick') {
    for (let k = -3; k <= 3; k++) p.px(ex + nx * k, ey + ny * k, Math.abs(k) === 3 ? '#e5e7eb' : '#9ca3af');
  } else {
    // liềm: cung cong nhỏ
    for (const [a, b] of [[1, 0], [2, 0], [3, 1], [3, 2], [2, 3]]) p.px(ex + nx * a + Math.round(ux) * b, ey + ny * a + Math.round(uy) * b, a === 3 ? '#e5e7eb' : '#9ca3af');
  }
}

// ---------- Công trình: mái, tường ván, tường đá (nắng từ phải) ----------
// Mái lợp nhìn từ trước: hàng ngói/tranh so le, phần trái tối (lốm đốm chuyển sang nền), mép phải sáng,
// hàng hiên dưới cùng đổ bóng. halfAt(y) = nửa bề rộng mái ở hàng y.
function roof(p, cx, y0, y1, halfAt, ramp) {
  const [dark, shade, base, light] = ramp;
  for (let y = y0; y <= y1; y++) {
    const half = Math.round(halfAt(y));
    const x0 = cx - half;
    const w = half * 2;
    const row = (y - y0) % 3;
    p.rect(x0, y, w, 1, row === 2 ? shade : base);
    const cut = x0 + Math.round(w * 0.3);
    p.rect(x0, y, cut - x0, 1, row === 2 ? dark : shade);
    if ((y & 1) === 0) p.px(cut, y, row === 2 ? dark : shade); // mép chuyển lốm đốm
    p.px(x0 + w - 1, y, light);
    if (row === 1) for (let x = x0 + 2 + ((y >> 1) % 2) * 2; x < x0 + w - 2; x += 4) p.px(x, y, x < cut ? dark : shade);
  }
  const h1 = Math.round(halfAt(y1));
  p.rect(cx - h1, y1, h1 * 2, 1, dark);
}

// Tường ván ngang: đường nối ván mỗi `step` px, đầu ván so le, cột góc tối trái / sáng phải.
function planks(p, x, y, w, h, ramp, step = 5) {
  const [dark, shade, base, light] = ramp;
  p.rect(x, y, w, h, base);
  for (let yy = y + step - 1; yy < y + h; yy += step) {
    p.rect(x, yy, w, 1, shade);
    const off = ((yy - y) / step) % 2 ? 7 : 3;
    for (let xx = x + off; xx < x + w - 2; xx += 11) p.px(xx, yy - 2, shade);
  }
  for (let yy = y + 1; yy < y + h; yy += step) p.rect(x + w - 6, yy, 4, 1, light);
  p.rect(x, y, 2, h, dark);
  p.rect(x + w - 2, y, 2, h, light);
  p.rect(x, y, w, 1, dark); // bóng mái hắt xuống
}

// Tường đá xếp: viên so le, mỗi viên có mép trên sáng.
function stoneWall(p, x, y, w, h, ramp, brickW = 8, brickH = 6) {
  const [dark, shade, base, light] = ramp;
  p.rect(x, y, w, h, base);
  for (let yy = y, r = 0; yy < y + h; yy += brickH + 1, r++) {
    if (yy + brickH < y + h) p.rect(x, yy + brickH, w, 1, shade);
    const off = r % 2 ? brickW >> 1 : 0;
    for (let xx = x + off - (off ? brickW + 1 : 0); xx < x + w; xx += brickW + 1) {
      if (xx + brickW < x + w - 1) p.rect(xx + brickW, yy, 1, Math.min(brickH, y + h - yy), shade);
      const l0 = Math.max(x + 2, xx + 1);
      const l1 = Math.min(x + w - 1, xx + brickW - 1);
      if (l1 > l0) p.rect(l0, yy, l1 - l0, 1, light);
    }
  }
  p.rect(x, y, 2, h, dark);
  p.rect(x + w - 1, y, 1, h, light);
}

// Tinh thể 2 mặt: mặt trái tối, mặt phải sáng, sống giữa trắng. halfAt(y) = nửa bề rộng.
// Tinh thể tự đánh dấu phát sáng (p.glow) cho hậu kỳ bloom.
function crystal(p, cx, y0, y1, halfAt, [dark, base, light, white]) {
  p.glow(() => {
    for (let y = y0; y <= y1; y++) {
      const half = Math.max(1, Math.round(halfAt(y)));
      p.rect(cx - half, y, half, 1, dark);
      p.rect(cx, y, half, 1, base);
      p.px(cx + half - 1, y, light);
    }
    const mid = Math.round((y0 + y1) * 0.45);
    p.rect(cx, y0 + 2, 1, mid - y0, white);
    p.px(cx - 1, y0 + 3, light);
  });
}

// ---------- Tường vành đai (wallStone / wallMossy / wallStakes / gatePillar) ----------
const WALL_STONE = ['#1f2a2e', '#3b4b50', '#566a6e', '#7d9497']; // đá xám xanh
const WALL_MOSS = ['#1d3517', '#2e5222', '#4a7a32', '#7fb83a'];
const WALL_WOOD = ['#2a241e', '#4a4038', '#6b5e52', '#8f8274']; // gỗ cũ bạc màu (Hàng Rào người chơi xây là gỗ nâu)
const WALL_ROPE = ['#a38f62', '#c8b27a'];
const WALL_CRYSTAL = ['#0e7490', '#22d3ee', '#a5f3fc', '#ecfeff'];
const PILLAR_CRYSTAL_HALF = (y) => (y < 7 ? 1 + (y - 1) * 0.4 : 3.4 - (y - 7) * 0.5);

// Vệt bóng tiếp đất vẽ sẵn ở hàng đáy (nắng từ phải → bóng lệch trái), thay bóng đổ thật cho vật nhỏ / tường
function wallShadow(p, x0, x1, y) {
  p.rect(x0, y, x1 - x0, 1, '#17200f');
}

// Lớp rêu dày phủ đỉnh tường từ cột x0 tới x1 (không gồm), đỉnh quanh hàng y; drips: [[x, dài]] rêu rủ xuống thân đá
function mossCap(p, x0, x1, y, drips = []) {
  const [, shade, base, light] = WALL_MOSS;
  for (let x = x0; x < x1; x++) {
    const top = y + ((x * 7) % 3) - 1;
    const bottom = y + 3 + ((x * 5) % 3);
    p.rect(x, top, 1, bottom - top, base);
    p.px(x, bottom, shade);
    if ((x * 3) % 4 !== 0) p.px(x, top, light);
  }
  for (const [x, len] of drips) {
    const from = y + 3 + ((x * 5) % 3);
    p.rect(x, from, 1, len, base);
    p.px(x, from + len, shade);
  }
}

// ---------- Phế tích (sau 1.3) ----------
const RUIN_WOOD = ['#2e1f12', '#47321f', '#62482e', '#7d6040']; // gỗ cũ sẫm, bạc màu hơn gỗ công trình mới
const RUIN_MOSS = ['#1a2e05', '#3f6212', '#4d7c0f', '#6ea521'];
const RUIN_CRYSTAL = ['#24343a', '#4b6b70', '#6f8f93', '#9fb8ba']; // tinh thể đã tắt: xám lam, không phát sáng

// Mép gãy lởm chởm: xóa từ hàng y0 tới mép edge(x) (hàng đầu tiên còn giữ) ở mỗi cột x0..x1-1
function breakTop(p, x0, x1, y0, edge) {
  for (let x = x0; x < x1; x++) {
    const e = Math.round(edge(x));
    if (e > y0) p.clear(x, y0, 1, e - y0);
  }
}

// Nền 2 bậc đá của Đền (đỉnh bậc trên ở hàng oy + 32, đáy ở oy + 43)
function shrineSteps(p, S, oy = 0) {
  p.block(2, oy + 38, 60, 5, S, { top: true });
  p.block(6, oy + 33, 52, 5, S, { top: true });
  for (const x of [12, 24, 36, 48]) p.px(x, oy + 40, S[1]);
  for (const x of [17, 31, 45]) p.px(x, oy + 35, S[1]);
}

// Cột đá có đầu cột và chân cột, rộng 7 px, từ hàng y0 tới y1
function shrineColumn(p, x, y0, y1, S) {
  p.block(x + 1, y0 + 2, 5, y1 - y0 - 3, S);
  p.rect(x + 3, y0 + 3, 1, y1 - y0 - 5, S[1]); // rãnh cột
  p.block(x, y0, 7, 2, S, { top: true });
  p.block(x, y1 - 1, 7, 2, S);
}

// Mảnh mái sập nằm nghiêng: hàng y0..y1, mép trái lùi dần lên trên, rộng w; vân ngói mỗi 3 hàng
function fallenRoof(p, x0, y0, y1, w, [dark, shade, base, light]) {
  for (let y = y0; y <= y1; y++) {
    const x = x0 + Math.round((y1 - y) * 0.8);
    const row = (y - y0) % 3;
    p.rect(x, y, w, 1, row === 2 ? shade : base);
    p.rect(x, y, 3, 1, row === 2 ? dark : shade);
    p.px(x + w - 1, y, light);
    if (y === y0) p.rect(x + 1, y, w - 2, 1, light);
  }
  p.rect(x0, y1, w, 1, dark);
}

// Măng đá / cột đá nhọn: thon từ đáy (nửa bề rộng baseHalf) lên đỉnh nhọn ở y0; mặt trái tối, mép phải sáng, vân lớp đá.
function spire(p, cx, y0, y1, baseHalf, [dark, shade, base, light]) {
  for (let y = y0; y <= y1; y++) {
    const half = Math.max(0.6, baseHalf * Math.pow((y - y0) / (y1 - y0), 0.6));
    const x0 = Math.round(cx - half);
    const w = Math.max(1, Math.round(cx + half) - x0);
    p.rect(x0, y, w, 1, (y - y0) % 7 === 6 ? shade : base);
    p.rect(x0, y, Math.max(1, Math.round(w * 0.35)), 1, (y - y0) % 7 === 6 ? dark : shade);
    if (w > 2) p.px(x0 + w - 1, y, light);
  }
}

// Cành cây khô 2 px theo các điểm [[x, y], …]: nét dưới tối, nét trên sáng.
function branch(p, points, [, shade, base]) {
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[i + 1];
    const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
    for (let k = 0; k <= n; k++) {
      const x = Math.round(ax + ((bx - ax) * k) / n);
      const y = Math.round(ay + ((by - ay) * k) / n);
      p.px(x, y, base);
      p.px(x, y + 1, shade);
    }
  }
}

// Lá cỏ cho bụi cỏ: blades = [[x gốc, cao, nghiêng (−1 trái / 0 / 1 phải)]], gốc ở hàng 9; nắng từ phải → mép phải sáng.
function grassBlades(p, blades) {
  const c = ['#2c4420', '#3a5a26', '#7aa552', '#b5dd7a'];
  p.rect(2, 9, 8, 1, c[0]);
  for (const [x0, hgt, lean] of blades) {
    for (let k = 0; k < hgt; k++) {
      const y = 9 - k;
      const x = x0 + (k >= hgt - 2 ? lean : 0);
      p.px(x, y, k < hgt / 2 ? c[1] : c[2]);
      if (k === hgt - 1) p.px(x, y, c[3]);
    }
  }
}

const SPRITES = {
  chief: {
    w: 32,
    h: 32,
    frames: { kind: 'humanoid' },
    draw(p) {
      // (gậy tinh thể là sprite vũ khí riêng: 'staff')
      const robe = ['#1f3a1c', '#3a5f2c', '#4d7c3a', '#6a9a4c'];
      const beard = ['#8b93a1', '#c4cad4', '#e5e7eb', '#ffffff'];
      humanoid(p, { tunic: robe, boots: ['#1c120a', '#3b2a1a', '#4f3822', '#6b4c2e'], belt: '#c9a227', buckle: '#2dd4bf', robe: true });
      // mũ trùm: đỉnh, hai vạt, chóp rủ về sau
      p.rect(11, 3, 10, 4, robe[2]);
      p.rect(12, 2, 8, 1, robe[2]);
      p.rect(11, 3, 2, 4, robe[1]);
      p.rect(17, 2, 3, 1, robe[3]);
      p.rect(10, 5, 2, 11, robe[1]);
      p.rect(20, 5, 2, 10, robe[2]);
      p.rect(21, 6, 1, 8, robe[3]);
      p.pts([[9, 4], [8, 5], [9, 5]], robe[1]);
      p.rect(12, 6, 8, 1, robe[0]); // mép mũ đổ bóng lên trán
      // lông mày bạc rậm
      p.rect(12, 9, 3, 1, beard[2]);
      p.rect(17, 9, 3, 1, beard[2]);
      // râu dài: rộng ở má, thuôn xuống ngực
      p.rect(12, 12, 8, 3, beard[2]);
      p.rect(12, 15, 8, 3, beard[2]);
      p.rect(13, 18, 6, 2, beard[2]);
      p.rect(14, 20, 4, 1, beard[1]);
      p.rect(15, 21, 2, 1, beard[1]);
      p.rect(12, 12, 1, 6, beard[1]);
      p.rect(13, 18, 1, 2, beard[1]);
      p.rect(14, 15, 1, 3, beard[1]); // lọn râu
      p.rect(17, 14, 1, 3, beard[3]);
      p.px(19, 13, beard[3]);
      p.rect(14, 12, 4, 1, beard[3]); // ria
      p.px(16, 13, '#9a6a4a'); // miệng
      // dây chuyền tinh thể trên ngực áo (lộ dưới râu)
      p.px(12, 20, '#c9a227');
      p.px(19, 20, '#c9a227');
    },
  },
  // ----- 4 binh chủng (thân không cầm vũ khí — vũ khí là sprite con riêng) -----
  guard: {
    w: 32,
    h: 32,
    frames: { kind: 'humanoid' },
    draw(p) {
      const steel = ['#3a4250', '#6b7280', '#a3abb8', '#e5e7eb'];
      humanoid(p, {
        tunic: ['#1e3a5f', '#2f5785', '#3b6ea5', '#5b8fc8'],
        pants: ['#111827', '#374151', '#4b5563', '#6b7280'],
        boots: ['#1c120a', '#3f2a1a', '#57391c', '#7c4a21'],
        belt: '#5b3416',
      });
      // giáp ngực
      p.block(12, 16, 8, 6, steel);
      p.rect(16, 17, 1, 4, steel[3]);
      p.rect(12, 16, 8, 1, steel[1]);
      // mũ sắt vành rộng + chóp lông đỏ
      p.rect(11, 4, 10, 4, steel[2]);
      p.rect(11, 4, 2, 4, steel[1]);
      p.rect(19, 5, 1, 2, steel[3]);
      p.rect(12, 3, 8, 1, steel[2]);
      p.rect(9, 8, 14, 1, steel[1]);
      p.rect(10, 8, 12, 1, steel[2]);
      p.rect(19, 8, 3, 1, steel[3]);
      p.rect(11, 9, 10, 1, '#b07a52'); // bóng vành mũ trên trán
      p.rect(14, 1, 4, 2, '#dc2626');
      p.rect(12, 0, 3, 2, '#b91c1c');
      p.px(17, 1, '#f87171');
      // khiên diều gỗ viền thép, núm đồng
      for (let y = 15; y <= 28; y++) {
        const half = y < 23 ? 3.5 : 3.5 - (y - 22) * 0.6;
        if (half <= 0) continue;
        const x0 = Math.round(7.5 - half);
        const x1 = Math.round(7.5 + half);
        p.rect(x0, y, x1 - x0, 1, steel[1]);
        if (x1 - x0 > 2 && y > 15 && y < 27) p.rect(x0 + 1, y, x1 - x0 - 2, 1, y % 4 === 0 ? '#7c4a21' : '#a0612b');
      }
      p.rect(7, 16, 1, 10, '#c68642');
      p.rect(6, 19, 3, 3, '#ca8a04');
      p.px(7, 20, '#fde68a');
    },
  },
  swordsman: {
    w: 32,
    h: 32,
    frames: { kind: 'humanoid' },
    draw(p) {
      const hair = ['#2a170c', '#4a2d18', '#6b4226', '#8b5a2b'];
      humanoid(p, {
        tunic: ['#4a1408', '#7c2d12', '#a3401a', '#cf6a2c'],
        pants: ['#1c1917', '#3a3532', '#57534e', '#78716c'],
        boots: ['#1c120a', '#3f2a1a', '#57391c', '#7c4a21'],
        belt: '#3f2a1a',
      });
      // áo giáp da chéo ngực
      for (let i = 0; i < 7; i++) p.px(13 + i, 16 + i, '#57391c');
      for (let i = 0; i < 6; i++) p.px(14 + i, 16 + i, '#7c4a21');
      // giáp vai phải
      p.rect(20, 15, 3, 2, '#9ca3af');
      p.rect(20, 16, 3, 1, '#6b7280');
      p.px(21, 15, '#e5e7eb');
      // tóc dựng + băng đô đỏ bay về sau
      p.rect(11, 4, 10, 4, hair[2]);
      p.rect(11, 4, 3, 4, hair[1]);
      p.pts([[11, 3], [13, 2], [14, 3], [16, 2], [17, 3], [19, 3], [20, 4]], hair[2]);
      p.pts([[15, 4], [18, 5], [19, 4]], hair[3]);
      p.rect(10, 6, 1, 6, hair[1]);
      p.rect(21, 6, 1, 4, hair[2]);
      p.rect(11, 8, 10, 1, '#dc2626');
      p.px(20, 8, '#f87171');
      p.pts([[10, 8], [9, 9], [8, 9], [8, 10], [7, 11]], '#b91c1c');
      p.px(13, 9, hair[1]); // mái tóc lòa xòa
    },
  },
  archer: {
    w: 32,
    h: 32,
    frames: { kind: 'humanoid' },
    draw(p) {
      const hood = ['#14240b', '#365314', '#4d7c0f', '#6ea521'];
      // ống tên sau lưng (vẽ trước để thân che)
      p.rect(7, 9, 4, 13, '#5b3416');
      p.rect(7, 9, 1, 13, '#3f2410');
      p.rect(7, 12, 4, 1, '#a16207');
      p.pts([[7, 7], [9, 6], [8, 8], [10, 8]], '#e5e7eb');
      p.pts([[8, 7], [10, 7]], '#dc2626');
      humanoid(p, {
        tunic: ['#3b2414', '#6b4423', '#8b5a2b', '#b07a45'],
        pants: ['#14240b', '#2d3f1a', '#3f5a24', '#57732f'],
        boots: ['#1c120a', '#3f2a1a', '#57391c', '#7c4a21'],
        belt: '#365314',
      });
      // dây đeo ống tên chéo ngực
      for (let i = 0; i < 8; i++) p.px(12 + i, 22 - i, '#3f2410');
      // mũ trùm + áo choàng vai
      p.rect(11, 3, 10, 4, hood[2]);
      p.rect(12, 2, 7, 1, hood[2]);
      p.rect(11, 3, 2, 4, hood[1]);
      p.rect(16, 2, 3, 1, hood[3]);
      p.rect(10, 5, 2, 10, hood[1]);
      p.rect(20, 5, 2, 9, hood[2]);
      p.rect(21, 6, 1, 7, hood[3]);
      p.rect(12, 6, 8, 1, hood[0]);
      p.rect(10, 15, 12, 2, hood[2]);
      p.rect(10, 15, 3, 2, hood[1]);
      p.rect(19, 15, 3, 1, hood[3]);
    },
  },
  mage: {
    w: 32,
    h: 32,
    frames: { kind: 'humanoid' },
    draw(p) {
      const hat = ['#0f1d4a', '#1e3a8a', '#2748a8', '#3b5fd0'];
      humanoid(p, {
        tunic: ['#1e1b4b', '#312e81', '#3f3aa8', '#5b55d6'],
        boots: ['#0f0d24', '#1e1b4b', '#2e2a6b', '#433d8f'],
        belt: '#a78bfa',
        buckle: '#fde047',
        robe: true,
      });
      // viền áo + sao thêu
      p.rect(11, 27, 10, 1, '#a78bfa');
      p.pts([[13, 25], [18, 18], [12, 19]], '#fde047');
      p.rect(15, 15, 2, 6, '#5b55d6'); // nẹp áo giữa
      // mũ nhọn vành rộng, chóp cong về sau
      const rows = [[18, 0, 2], [17, 1, 2], [16, 2, 2], [15, 3, 3], [14, 4, 4], [13, 5, 6], [12, 6, 8], [11, 7, 10]];
      for (const [x, y, w] of rows) {
        p.rect(x, y, w, 1, hat[2]);
        p.px(x, y, hat[1]);
        p.px(x + w - 1, y, hat[3]);
      }
      p.rect(11, 7, 10, 1, '#fbbf24'); // dải mũ vàng
      p.px(19, 7, '#fde68a');
      p.rect(8, 8, 16, 2, hat[2]);
      p.rect(8, 9, 16, 1, hat[1]);
      p.rect(19, 8, 4, 1, hat[3]);
      p.px(15, 4, '#fde047');
      p.rect(11, 10, 10, 1, '#cf9465'); // bóng vành mũ
    },
  },

  // ----- Vũ khí (cùng khung 32x32 với thân, cán ở x = 24, nắm tay ở y 20–22) -----
  staff: {
    w: 32,
    h: 32,
    draw(p) {
      p.rect(24, 8, 2, 24, '#7c4a21');
      p.rect(24, 8, 1, 24, '#5b3a1e');
      p.pts([[25, 14], [25, 26]], '#3f2410'); // mắt gỗ
      // vuốt gỗ ôm tinh thể
      p.pts([[22, 4], [22, 5], [23, 6], [23, 7], [27, 4], [27, 5], [26, 6], [26, 7]], '#7c4a21');
      p.pts([[22, 3], [27, 3]], '#9a5f2d');
      // tinh thể Lam Ngọc
      p.glow(() => {
        p.rect(23, 1, 4, 6, '#2dd4bf');
        p.rect(24, 0, 2, 8, '#2dd4bf');
        p.rect(23, 1, 1, 6, '#14b8a6');
        p.rect(24, 6, 1, 2, '#0f766e');
        p.rect(25, 1, 1, 3, '#99f6e4');
        p.px(25, 1, '#ffffff');
      });
    },
  },
  spear: {
    w: 32,
    h: 32,
    draw(p) {
      p.rect(24, 6, 1, 26, '#7c4a21');
      p.pts([[24, 12], [24, 27]], '#5b3a1e');
      // mũi giáo lá liễu
      p.px(24, 0, '#f3f4f6');
      p.rect(23, 1, 3, 4, '#9ca3af');
      p.rect(24, 1, 1, 4, '#e5e7eb');
      p.px(25, 2, '#d1d5db');
      p.rect(23, 5, 3, 1, '#4b5563');
      // tua đỏ
      p.rect(23, 6, 3, 2, '#dc2626');
      p.pts([[22, 8], [23, 8], [22, 9]], '#b91c1c');
      p.px(25, 6, '#f87171');
    },
  },
  sword: {
    w: 32,
    h: 32,
    draw(p) {
      // lưỡi 3 px, sống giữa sáng
      p.px(24, 4, '#f3f4f6');
      p.rect(23, 5, 3, 14, '#9ca3af');
      p.rect(24, 5, 1, 14, '#e5e7eb');
      p.rect(25, 5, 1, 14, '#d1d5db');
      p.px(24, 7, '#ffffff');
      // chắn tay, chuôi, núm
      p.rect(21, 19, 7, 1, '#a16207');
      p.px(21, 19, '#78350f');
      p.px(27, 19, '#ca8a04');
      p.rect(24, 20, 1, 3, '#5b3416');
      p.px(24, 23, '#facc15');
    },
  },
  bow: {
    w: 32,
    h: 32,
    draw(p) {
      // cánh cung cong ra trước, tay phải kéo dây ở x = 24
      for (let y = 9; y <= 31; y++) {
        const t = (y - 9) / 22;
        const off = Math.round(3.4 * Math.sin(Math.PI * t));
        p.px(24 + off, y, '#7c4a21');
        if (y > 12 && y < 28) p.px(25 + off, y, '#9a5f2d');
      }
      p.pts([[24, 9], [24, 31]], '#ca8a04'); // đầu cánh bọc đồng
      p.rect(27, 18, 2, 5, '#3f2410'); // chuôi quấn da
      p.px(28, 18, '#5b3416');
      p.rect(24, 10, 1, 21, '#e5e7eb'); // dây cung
    },
  },
  wand: {
    w: 32,
    h: 32,
    draw(p) {
      p.rect(24, 11, 1, 18, '#5b3a1e');
      p.px(24, 17, '#3b2410');
      p.rect(23, 11, 3, 1, '#ca8a04');
      // ngọc tím
      p.glow(() => {
        p.rect(23, 6, 3, 5, '#8b5cf6');
        p.rect(22, 7, 5, 3, '#8b5cf6');
        p.rect(22, 7, 1, 3, '#6d28d9');
        p.rect(23, 9, 2, 1, '#6d28d9');
        p.rect(25, 7, 1, 2, '#c4b5fd');
        p.px(25, 7, '#f5f3ff');
      });
      p.pts([[21, 5], [27, 4], [27, 11]], '#ddd6fe'); // tia lấp lánh
    },
  },
  beetle: {
    w: 32,
    h: 32,
    // khung (M6 6D): chân từ hàng 24, cắn = dời đầu (cột ≥ 23), chết lật ngửa
    frames: { kind: 'beast', legRow: 24, lift: 1, attack: { rect: [23, 10, 32, 30], windup: [-1, 0], strike: [2, 0] }, death: 'flip' },
    draw(p) {
      const shell = ['#0f1c05', '#2d4a0c', '#4d7c0f', '#7aa82a'];
      const leg = ['#14100d', '#2b221b', '#443a31'];
      // chân phía xa (tối)
      for (const x of [9, 15, 21]) {
        p.rect(x + 1, 22, 1, 4, leg[0]);
        p.px(x + 2, 26, leg[0]);
      }
      // bụng
      p.rect(5, 22, 19, 4, '#2b221b');
      p.rect(5, 25, 19, 1, '#14100d');
      for (const x of [9, 13, 17, 21]) p.px(x, 23, '#443a31');
      // mai vòm có khối
      const dome = (x, y) => y <= 23;
      p.ellipse(14, 21, 11, 10, shell[0], dome);
      p.ellipse(14.5, 20.5, 10, 9, shell[1], dome);
      p.ellipse(15.5, 19.5, 8.5, 7.5, shell[2], dome);
      p.ellipse(17, 16, 4, 2.6, shell[3]);
      p.pts([[18, 14], [19, 15]], '#c5e17a');
      // đường xẻ cánh mai
      for (let y = 12; y <= 23; y++) p.px(14 + Math.round((y - 12) * 0.15), y, shell[0]);
      // mép mai sáng
      p.rect(6, 23, 18, 1, shell[1]);
      // rêu mọc trên mai
      p.pts([[7, 17], [8, 15], [9, 14], [10, 13], [11, 13], [9, 16]], '#65a30d');
      p.pts([[8, 14], [10, 12], [11, 12]], '#a3e635');
      p.pts([[20, 13], [21, 14], [22, 16]], '#65a30d');
      p.px(21, 13, '#a3e635');
      // đầu, mắt phát sáng, càng, râu
      p.ellipse(26, 21.5, 3.5, 3, '#2b221b');
      p.rect(25, 19, 3, 1, '#443a31');
      p.rect(27, 20, 2, 2, '#fde047');
      p.px(28, 20, '#fffbeb');
      p.pts([[29, 23], [30, 23], [31, 24], [30, 25], [29, 25]], '#57534e');
      p.px(31, 23, '#a8a29e');
      p.pts([[27, 18], [28, 17], [29, 16], [30, 15]], '#443a31');
      // chân phía gần: khớp gập
      for (const x of [7, 13, 19]) {
        p.rect(x, 24, 1, 3, leg[1]);
        p.rect(x - 1, 27, 1, 2, leg[1]);
        p.px(x - 2, 29, leg[2]);
        p.px(x - 1, 29, leg[1]);
        p.px(x, 24, leg[2]);
      }
    },
  },
  // ----- 5 loại quái mới (sau 1.3), 32×32, quay phải như quái khác -----
  // Nhện Phun Tơ: bụng tròn hoa văn tơ trắng ở sau, đầu ngực nhỏ phía trước, 4 mắt xanh lục, 8 chân cong
  spider: {
    w: 32,
    h: 32,
    // khung đánh vẽ lại (posed): gồng = ngẩng đầu ngực, ra đòn = ngẩng cao há nanh nhả giọt tơ (không lao tới)
    frames: { kind: 'beast', legRow: 23, lift: 1, attack: { rect: [17, 6, 32, 27], windup: [0, 0], strike: [0, 0], posed: [0, 1] }, death: 'flip' },
    draw(p) {
      const body = ['#1c1520', '#3a2d42', '#584666', '#7f6b8e'];
      const leg = ['#140f17', '#2c2233', '#4a3c55'];
      const silk = '#e7e5e4';
      // chân phía xa (tối, mảnh): từ thân vươn lên khớp gối rồi chĩa xuống đất, xòe ra hai phía
      const line = (pts, color) => {
        for (let i = 0; i + 1 < pts.length; i++) {
          const [ax, ay] = pts[i];
          const [bx, by] = pts[i + 1];
          const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
          for (let k = 0; k <= n; k++) p.px(Math.round(ax + ((bx - ax) * k) / n), Math.round(ay + ((by - ay) * k) / n), color);
        }
      };
      for (const [x, o, kx] of [[11, -1, 4], [14, -1, 2], [19, 1, 2], [22, 1, 4]]) line([[x, 18], [x + o * kx, 12], [x + o * (kx + 4), 28]], leg[0]);
      // bụng tròn
      p.orb(10, 16, 8, 7, body);
      // hoa văn tơ trên bụng (đồng hồ cát) + núm nhả tơ
      p.pts([[9, 11], [10, 12], [11, 12], [12, 11], [10, 13], [11, 13], [10, 14], [11, 14], [9, 15], [12, 15], [8, 16], [13, 16]], silk);
      p.pts([[6, 13], [5, 15], [7, 18], [14, 13]], '#a8a29e');
      p.rect(2, 17, 2, 2, body[1]);
      p.px(1, 18, silk);
      // đầu ngực + đầu (khung đánh: ngẩng lên, vẽ sau chân gần để không bị chân che)
      const atk = POSE?.attack;
      const head = () => {
        const ry = atk == null ? 0 : -1;
        const hy = atk == null ? 0 : atk === 0 ? -3 : -5;
        const hx = atk == null ? 0 : -1;
        p.orb(20, 19 + ry, 5, 4, body);
        p.orb(25 + hx, 19.5 + hy, 3.5, 3, body);
        if (atk != null) {
          p.rect(22, 16 + hy + 2, 3, 3, body[2]); // cổ ngửa nối đầu ngực
          p.rect(23 + hx, 22 + hy, 5, 1, body[0]); // cằm tối tách đầu khỏi thân
        }
        // 4 mắt xanh lục phát sáng
        p.glow(() => {
          p.pts([[25 + hx, 17 + hy], [27 + hx, 17 + hy], [26 + hx, 18 + hy], [28 + hx, 18 + hy]], '#4ade80');
          p.pts([[27 + hx, 17 + hy], [28 + hx, 18 + hy]], '#dcfce7');
        });
        if (atk === 1) {
          // há nanh, nhả giọt tơ trắng bay chếch lên trước miệng (đạn 'web' bay tiếp từ đây)
          p.pts([[26, 17], [27, 18], [25, 18], [25, 19]], '#d6d3d1');
          p.pts([[26, 18]], body[0]);
          p.pts([[28, 16], [29, 15]], silk);
          p.ellipse(30.5, 12.5, 1.8, 1.8, silk);
          p.pts([[30, 11], [31, 11], [31, 12]], '#ffffff');
          p.pts([[29, 13], [30, 14]], '#a8a29e');
        } else {
          // nanh
          p.pts([[27 + hx, 21 + hy], [28 + hx, 22 + hy], [28 + hx, 23 + hy], [26 + hx, 22 + hy], [26 + hx, 23 + hy]], '#d6d3d1');
          p.px(28 + hx, 23 + hy, '#78716c');
        }
      };
      if (atk == null) head();
      // chân phía gần (dày 2 px, sáng hơn): khớp gối cao, mũi chân chạm hàng 30
      for (const [x, o, kx] of [[10, -1, 3], [13, -1, 1], [19, 1, 1], [22, 1, 3]]) {
        branch(p, [[x, 21], [x + o * kx, 15], [x + o * (kx + 5), 29]], leg);
        p.px(x + o * kx, 15, leg[2]);
      }
      if (atk != null) head();
    },
  },
  // Dơi Sóng Âm: cánh màng dang rộng, tai nhọn, mắt đỏ, miệng há phát sóng âm; lơ lửng (không chạm đất)
  bat: {
    w: 32,
    h: 32,
    // khung: vỗ cánh = nhấc mép dưới hai cánh luân phiên; gồng = ngửa đầu; ra đòn (posed) = há miệng phát vòng cung sóng âm
    frames: { kind: 'beast', legRow: 13, lift: 2, attack: { rect: [12, 2, 32, 24], windup: [-1, -1], strike: [0, 0], posed: [1] }, death: 'fall' },
    draw(p) {
      const fur = ['#1c1412', '#3b2a26', '#5a4038', '#7d5a4d'];
      const wing = ['#1f1720', '#382a3a', '#544057', '#735a76'];
      // cánh trái (phía sau, tối hơn): xương cánh + màng xẻ răng cưa ở mép dưới
      p.rect(3, 9, 11, 5, wing[1]);
      p.rect(1, 8, 4, 3, wing[1]);
      p.pts([[3, 14], [4, 15], [7, 14], [8, 15], [9, 16], [12, 14], [13, 15]], wing[1]);
      p.pts([[2, 8], [3, 8], [4, 8], [5, 9], [6, 9], [7, 9], [8, 10], [9, 10], [10, 10], [11, 10], [12, 10]], wing[2]);
      p.pts([[5, 11], [6, 12], [9, 12], [10, 13]], wing[0]);
      // cánh phải (phía trước, đón nắng)
      p.rect(19, 9, 10, 5, wing[2]);
      p.rect(26, 7, 5, 4, wing[2]);
      p.pts([[19, 14], [20, 15], [23, 14], [24, 15], [25, 16], [27, 14], [28, 15]], wing[2]);
      p.pts([[19, 9], [20, 9], [21, 8], [22, 8], [23, 8], [24, 7], [25, 7], [26, 6], [27, 6], [28, 6], [29, 6], [30, 7]], wing[3]);
      p.pts([[22, 11], [23, 12], [26, 11], [27, 12]], wing[1]);
      // thân lông tròn
      p.orb(16, 14, 4.5, 5.5, fur);
      // đầu + tai nhọn
      p.orb(18, 8, 3.5, 3, fur);
      p.pts([[15, 4], [15, 5], [16, 5], [16, 6]], fur[1]);
      p.pts([[20, 3], [20, 4], [21, 4], [21, 5], [20, 5]], fur[2]);
      p.px(21, 3, fur[3]);
      // mắt đỏ, miệng có nanh (khung ra đòn: há rộng)
      p.glow(() => p.pts([[19, 7], [20, 7]], '#f43f5e'));
      if (POSE?.attack === 1) {
        p.rect(19, 9, 3, 3, '#1c1412');
        p.px(20, 10, '#7f1d1d');
        p.pts([[19, 9], [21, 9], [19, 11]], '#f5f5f4');
        // 3 vòng cung sóng âm lan ra trước miệng, to dần, mờ dần theo bậc màu (không alpha)
        const arcs = [[23, 1, ['#ffffff', '#ede9fe']], [26, 2, ['#f5f3ff', '#ddd6fe']], [30, 3, ['#ddd6fe', '#c4b5fd']]];
        for (const [x, r, [hi, lo]] of arcs) {
          for (let dy = -r; dy <= r; dy++) {
            const bend = Math.round((dy * dy) / (r * 1.6)); // cong ra hai đầu → dáng ")"
            p.px(x - bend, 10 + dy, Math.abs(dy) <= r - 1 ? hi : lo);
          }
        }
      } else {
        p.rect(19, 10, 3, 1, '#1c1412');
        p.pts([[19, 10], [21, 10]], '#f5f5f4');
      }
      // chân móc nhỏ (lơ lửng, không chạm đất)
      p.pts([[15, 19], [15, 20], [17, 19], [17, 20]], fur[0]);
    },
  },
  // Bọ Nổ Lam Thạch: bọ mai đá mọc cụm tinh thể Lam Thạch phát sáng, bụng phồng; tự nổ khi thấp máu / áp sát
  crystalBug: {
    w: 32,
    h: 32,
    // gồng (posed, cũng là khung giữ suốt lúc gồng tự nổ): cụm tinh thể phình to, sáng trắng rực, tia sáng tỏa ra.
    // glow: tinh thể tỏa quầng Bloom theo từng khung (khung gồng gần trắng → quầng trắng rực)
    frames: { kind: 'beast', legRow: 24, lift: 1, glow: true, attack: { rect: [22, 12, 32, 30], windup: [-1, 0], strike: [2, 0], posed: [0] }, death: 'flip' },
    draw(p) {
      const shell = ['#111827', '#273449', '#3b4b63', '#5b6f8a'];
      const leg = ['#0f141c', '#1f2937', '#374151'];
      const gem = ['#075985', '#0ea5e9', '#7dd3fc', '#f0f9ff'];
      for (const x of [9, 15, 21]) {
        p.rect(x + 1, 22, 1, 4, leg[0]);
        p.px(x + 2, 26, leg[0]);
      }
      // bụng phồng, vân nứt sáng lam
      p.rect(5, 21, 19, 5, '#1f2937');
      p.rect(5, 25, 19, 1, '#0f141c');
      const charged = POSE?.attack === 0;
      p.pts([[8, 23], [12, 22], [16, 23], [20, 22]], charged ? '#f0f9ff' : '#38bdf8');
      // mai đá
      const dome = (x, y) => y <= 23;
      p.ellipse(14, 21, 11, 9, shell[0], dome);
      p.ellipse(14.5, 20.5, 10, 8, shell[1], dome);
      p.ellipse(15.5, 19.5, 8.5, 6.5, shell[2], dome);
      p.pts([[18, 15], [19, 16], [20, 17]], shell[3]);
      p.rect(6, 23, 18, 1, shell[1]);
      // cụm tinh thể Lam Thạch mọc trên mai
      if (charged) {
        // phình to + trắng rực: tinh thể cao / bè hơn, tông dời về trắng, tia sáng tỏa 4 hướng quanh cụm
        const hot = ['#7dd3fc', '#c4ecfe', '#f0f9ff', '#ffffff']; // thân lam sáng, lõi + mép trắng: Bloom vẫn giữ hình tinh thể
        crystal(p, 11, 1, 15, (y) => 1.5 + (y - 1) * 0.3, hot);
        crystal(p, 17, 4, 15, (y) => 1.5 + (y - 4) * 0.28, hot);
        crystal(p, 6, 7, 16, (y) => 1.5 + (y - 7) * 0.25, hot);
        p.glow(() => {
          p.pts([[11, 0], [18, 2], [5, 5], [2, 9], [22, 7], [23, 6], [1, 8]], '#ffffff');
          p.pts([[8, 2], [14, 1], [20, 4], [3, 12]], '#bae6fd');
        });
      } else {
        crystal(p, 11, 5, 15, (y) => 1 + (y - 5) * 0.22, gem);
        crystal(p, 16, 8, 15, (y) => 1 + (y - 8) * 0.2, gem);
        crystal(p, 7, 10, 16, (y) => 1 + (y - 10) * 0.18, gem);
        p.glow(() => p.pts([[13, 4], [18, 7], [5, 9]], '#e0f2fe'));
      }
      // đầu, mắt lam, hàm
      p.ellipse(26, 21.5, 3.5, 3, '#1f2937');
      p.rect(25, 19, 3, 1, '#374151');
      p.glow(() => {
        p.rect(27, 20, 2, 2, charged ? '#e0f2fe' : '#38bdf8');
        p.px(28, 20, '#f0f9ff');
      });
      p.pts([[29, 23], [30, 23], [31, 24], [30, 25], [29, 25]], '#475569');
      for (const x of [7, 13, 19]) {
        p.rect(x, 24, 1, 3, leg[1]);
        p.rect(x - 1, 27, 1, 2, leg[1]);
        p.px(x - 2, 29, leg[2]);
        p.px(x - 1, 29, leg[1]);
        p.px(x, 24, leg[2]);
      }
    },
  },
  // Sát Thủ Sương Tím: bóng người gầy khom rạp về trước (khác áo choàng loe rộng của Pháp Sư), khăn hồng tím dài bay
  // ngược ra sau, mắt hồng sáng, đôi vuốt dài chìa ra trước
  stalker: {
    w: 32,
    h: 32,
    frames: { kind: 'beast', legRow: 25, lift: 1, attack: { rect: [16, 6, 32, 25], windup: [-2, 0], strike: [3, 0] }, death: 'fall' },
    draw(p) {
      const suit = ['#120a1d', '#24133a', '#3b2160', '#5f3a91'];
      const scarf = ['#4a0d2e', '#9d174d', '#db2777', '#f9a8d4'];
      const skin = ['#0f0a14', '#231a2e', '#3a2c4a'];
      const blade = ['#4b5563', '#9ca3af', '#e5e7eb', '#ffffff'];
      const seg = (pts, w, color) => {
        for (let i = 0; i + 1 < pts.length; i++) {
          const [ax, ay] = pts[i];
          const [bx, by] = pts[i + 1];
          const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
          for (let k = 0; k <= n; k++) p.rect(Math.round(ax + ((bx - ax) * k) / n), Math.round(ay + ((by - ay) * k) / n), w, 1, color);
        }
      };
      // khăn: 2 đuôi dài bay ngược ra sau theo sóng, đuôi xa tối hơn, mép đuôi xẻ
      for (const [y0, amp, phase, tone, len] of [[10, 1.2, 1.6, 1, 13], [12, 1.6, 0, 2, 16]]) {
        for (let i = 0; i <= len; i++) {
          const x = 19 - i;
          const y = Math.round(y0 - i * 0.3 + Math.sin(i * 0.42 + phase) * amp);
          const thick = i > len - 3 ? 1 : 2; // đuôi thon dần
          p.rect(x, y, 1, thick, scarf[tone]);
          if (thick === 2) p.px(x, y + 1, scarf[tone - 1]);
          if (tone === 2 && thick === 2 && Math.sin(i * 0.42) > 0.3) p.px(x, y, scarf[3]); // gợn sáng trên nếp khăn
        }
      }
      // chân sau (tối): đùi chéo về sau, gối gập thấp, kiễng mũi chân
      seg([[13, 21], [10, 25], [11, 28]], 2, skin[1]);
      p.rect(8, 29, 4, 1, skin[0]);
      // chân trước: gối đưa ra trước, bàn chân phẳng
      seg([[15, 21], [19, 24], [18, 28]], 2, skin[2]);
      p.rect(17, 29, 5, 1, skin[1]);
      p.px(21, 28, skin[2]);
      // thân gầy rạp chéo: hông (13–16, 20) → vai (19–22, 13), bề ngang 4 px
      for (let y = 13; y <= 21; y++) {
        const x = Math.round(13 + (21 - y) * 0.75);
        p.rect(x, y, 4, 1, suit[2]);
        p.px(x, y, suit[1]);
        p.px(x + 3, y, suit[3]);
      }
      p.rect(12, 21, 5, 1, suit[0]); // vạt áo bó dưới hông
      p.pts([[13, 22], [15, 22]], suit[1]);
      // tay sau (tối) + vuốt sau
      seg([[18, 15], [21, 18]], 1, suit[1]);
      p.pts([[22, 19], [23, 19], [24, 20], [25, 20], [26, 21], [27, 21]], blade[0]);
      // đầu trùm nhỏ thò ra trước, mặt tối, mắt hồng
      p.orb(23, 10, 3.5, 3, suit);
      p.rect(23, 9, 4, 3, skin[0]);
      p.px(26, 11, skin[0]);
      p.glow(() => {
        p.pts([[24, 10], [26, 10]], '#f0abfc');
        p.px(26, 10, '#fdf4ff');
      });
      // khăn quấn cổ (đè lên vai, nối 2 đuôi)
      p.rect(19, 11, 4, 2, scarf[2]);
      p.rect(19, 12, 4, 1, scarf[1]);
      p.px(22, 11, scarf[3]);
      // tay trước gầy + đôi vuốt dài (đón nắng)
      seg([[21, 14], [24, 16]], 2, suit[3]);
      p.rect(25, 16, 1, 2, skin[2]);
      p.pts([[26, 15], [27, 14], [28, 14], [29, 13], [30, 13], [31, 12]], blade[2]);
      p.pts([[26, 17], [27, 17], [28, 17], [29, 17], [30, 17], [31, 17]], blade[1]);
      p.pts([[30, 13], [31, 17]], blade[3]);
      // sương tím vương dưới chân
      p.pts([[6, 29], [7, 28], [23, 29], [24, 28]], '#c084fc');
    },
  },
  // Pháp Sư Sương Mù: hồn sương trùm áo, không chân (vạt áo tan thành sương), gậy cong gắn cầu tím phát sáng
  mistShaman: {
    w: 32,
    h: 32,
    frames: { kind: 'beast', legRow: 25, lift: 1, sway: 22, attack: { rect: [19, 0, 32, 30], windup: [0, -2], strike: [1, 1] }, death: 'fall' },
    draw(p) {
      const robe = ['#1d1830', '#3a3160', '#574b8a', '#8073b8'];
      const mist = ['#a78bfa', '#c4b5fd', '#ede9fe'];
      const wood = ['#1c120a', '#3b2a1a', '#5b4331'];
      // vạt áo tan thành sương (lốm đốm ở đáy)
      p.pts([[9, 26], [11, 27], [13, 26], [15, 28], [17, 27], [19, 26], [10, 29], [14, 30], [18, 29], [12, 28]], mist[0]);
      p.pts([[11, 30], [16, 30], [20, 28]], mist[1]);
      // áo choàng loe
      for (let y = 12; y <= 26; y++) {
        const half = 3 + (y - 12) * 0.38;
        const x0 = Math.round(15 - half);
        const w = Math.round(half * 2);
        p.rect(x0, y, w, 1, robe[2]);
        p.rect(x0, y, Math.max(1, Math.round(w * 0.35)), 1, robe[1]);
        p.px(x0 + w - 1, y, robe[3]);
      }
      p.pts([[9, 26], [12, 25], [16, 26], [20, 25]], robe[0]);
      // dải trang sức tím trước ngực
      p.rect(13, 17, 5, 1, robe[0]);
      p.glow(() => p.px(15, 17, '#e879f9'));
      // mũ trùm nhọn, mặt tối, hai mắt
      p.orb(15, 9, 5, 4.5, robe);
      p.pts([[13, 4], [14, 3], [15, 2], [16, 3]], robe[2]);
      p.px(14, 2, robe[1]);
      p.rect(14, 8, 5, 4, robe[0]);
      p.glow(() => p.pts([[15, 9], [17, 9]], '#f5d0fe'));
      // tay phải cầm gậy cong
      p.rect(19, 16, 4, 3, robe[2]);
      p.rect(22, 16, 2, 2, '#4c4370');
      for (let y = 8; y <= 28; y++) p.px(24 + (y < 11 ? 1 : 0), y, y % 5 === 0 ? wood[0] : wood[1]);
      p.pts([[25, 7], [26, 6], [26, 5]], wood[2]);
      // cầu sương tím phát sáng ở đầu gậy
      p.glow(() => {
        p.orb(26.5, 4.5, 2.6, 2.6, ['#701a75', '#a21caf', '#d946ef', '#fae8ff']);
      });
      p.pts([[29, 2], [23, 3], [29, 7]], mist[2]);
    },
  },
  // Tiểu Boss Golem Đá (64x64): khối đá phủ rêu, lõi Lam Thạch phát sáng ở ngực, quay phải như quái khác
  golem: {
    w: 64,
    h: 64,
    // khung: bước nặng (thân hạ 1 px), đập đất = giơ / nện nửa trên, chết vỡ vụn
    frames: { kind: 'beast', legRow: 48, lift: 2, heavy: true, attack: { rect: [0, 0, 64, 47], windup: [0, -3], strike: [0, 2] }, death: 'crumble' },
    draw(p) {
      const stone = ['#1c1917', '#57534e', '#78716c', '#a8a29e'];
      const back = ['#1c1917', '#3f3a36', '#57534e', '#6f6a65'];
      const moss = ['#1a2e05', '#365314', '#4d7c0f', '#84cc16'];
      const crack = '#292524';
      // chân cột đá + bàn chân phiến
      p.block(20, 48, 9, 13, stone);
      p.block(36, 48, 9, 13, stone);
      p.block(18, 59, 12, 4, stone, { top: true });
      p.block(35, 59, 12, 4, stone, { top: true });
      p.pts([[23, 53], [24, 54], [40, 52], [41, 53]], crack);
      // tay trái (phía sau, trong bóng) + nắm đấm
      p.block(8, 24, 10, 21, back);
      p.rect(8, 33, 10, 1, stone[0]);
      p.orb(12.5, 49, 6.5, 5.5, back);
      // thân: tảng đá lớn chia phiến
      p.orb(32, 35, 17, 15, stone);
      p.ellipse(32, 35, 17, 15, stone[0], (x, y) => y >= 48);
      for (const [x, y] of [[20, 30], [21, 31], [22, 31], [23, 32], [24, 32], [24, 33], [25, 34], [41, 24], [41, 25], [42, 26], [42, 27], [43, 28], [44, 28], [36, 42], [37, 43], [37, 44], [38, 45], [26, 41], [27, 42], [27, 43]]) p.px(x, y, crack);
      p.pts([[25, 31], [25, 33], [43, 27], [38, 43]], stone[3]); // mép sáng dưới vết nứt
      // rêu trùm vai, rủ xuống
      p.orb(23, 22.5, 7, 3.5, moss);
      p.orb(42, 22.5, 7, 3.5, moss);
      for (const [x, y, h] of [[18, 24, 3], [21, 25, 4], [26, 25, 2], [38, 25, 3], [44, 25, 5], [47, 24, 2]]) p.rect(x, y, 1, h, moss[1]);
      p.pts([[24, 20], [26, 21], [42, 20], [45, 21]], '#a3e635');
      // lõi Lam Thạch ở ngực, quầng sáng lốm đốm
      for (const [x, y] of [[29, 31], [37, 31], [28, 35], [38, 35], [29, 39], [37, 39], [33, 29], [33, 41]]) p.px(x, y, '#7dd3fc');
      p.rect(31, 31, 4, 8, '#0369a1');
      p.rect(30, 33, 6, 4, '#0369a1');
      p.rect(32, 32, 2, 6, '#38bdf8');
      p.rect(31, 34, 4, 2, '#38bdf8');
      p.rect(33, 32, 1, 3, '#bae6fd');
      p.px(33, 33, '#ffffff');
      // đầu: tảng đá nhỏ, gờ mày, mắt sáng
      p.orb(35, 15.5, 8, 7, stone);
      p.rect(29, 12, 12, 2, stone[3]);
      p.rect(29, 13, 12, 1, stone[1]);
      p.rect(37, 15, 4, 2, '#38bdf8');
      p.rect(38, 15, 2, 1, '#e0f2fe');
      p.px(42, 16, '#7dd3fc');
      p.rect(33, 20, 6, 1, crack); // miệng
      p.orb(33, 9.5, 4, 2, moss);
      p.px(35, 8, '#a3e635');
      // tay phải (phía trước, đón nắng) + nắm đấm
      p.block(46, 24, 10, 21, stone);
      p.rect(49, 25, 2, 18, stone[3]);
      p.rect(46, 33, 10, 1, stone[0]);
      p.rect(46, 34, 10, 1, stone[1]);
      p.orb(51.5, 49, 7, 6, stone);
      p.pts([[49, 47], [50, 46], [53, 47]], '#d6d3d1');
      p.pts([[48, 51], [51, 52], [54, 51]], crack); // khe ngón tay
    },
  },
  // Boss Cổ Thụ Hắc Ám (64x64): thân cây xoắn tối, tán tím sương, mắt tím phát sáng, rễ bò ra hai bên; quay phải
  ancientTree: {
    w: 64,
    h: 64,
    // khung: rễ bò, tán lắc khi đứng, quét / triệu hồi = tán vươn lên rồi rủ xuống, chết đổ ngửa
    frames: { kind: 'beast', legRow: 56, lift: 1, sway: 31, attack: { rect: [0, 0, 64, 31], windup: [0, -2], strike: [1, 1] }, death: 'fall' },
    draw(p) {
      const bark = ['#120c08', '#2a1c13', '#3b2a1f', '#5b4331'];
      const leaf = ['#1e0b45', '#2e1065', '#4c1d95', '#7c3aed'];
      // rễ bò hai bên
      p.rect(4, 60, 7, 2, bark[1]);
      p.rect(8, 58, 14, 3, bark[2]);
      p.rect(12, 56, 9, 2, bark[2]);
      p.rect(8, 58, 14, 1, bark[3]);
      p.rect(42, 58, 15, 3, bark[2]);
      p.rect(44, 56, 9, 2, bark[3]);
      p.rect(54, 60, 8, 2, bark[2]);
      p.rect(42, 60, 15, 1, bark[1]);
      // thân xoắn: vân gỗ dọc cong
      p.block(22, 30, 20, 30, bark);
      p.rect(22, 30, 3, 30, bark[1]);
      p.rect(38, 30, 3, 29, bark[3]);
      for (let y = 30; y < 59; y++) {
        const s = Math.round(2 * Math.sin(y / 5));
        p.px(28 + s, y, bark[1]);
        if (y % 2) p.px(34 - s, y, bark[1]);
      }
      // tay cành vươn
      p.block(10, 30, 14, 4, bark);
      p.block(7, 25, 4, 8, bark);
      p.pts([[6, 24], [9, 23], [5, 26]], bark[2]);
      p.block(40, 32, 16, 4, bark);
      p.block(54, 27, 4, 8, bark);
      p.pts([[56, 26], [58, 25], [59, 27]], bark[3]);
      // tán: nhiều chùm lá chồng lên nhau
      p.orb(32, 19, 24, 13, leaf);
      p.orb(18, 16, 10, 8, leaf);
      p.orb(45, 17, 10, 8, leaf);
      p.orb(31, 10, 12, 7, leaf);
      p.orb(39, 23, 9, 5, leaf);
      p.orb(22, 24, 9, 5, leaf);
      // dây leo rủ xuống
      for (const [x, y, h] of [[13, 26, 6], [19, 29, 4], [44, 27, 7], [50, 24, 5]]) {
        p.rect(x, y, 1, h, leaf[1]);
        p.px(x, y + h, '#e879f9');
      }
      // đom sáng sương tím trong tán
      p.pts([[14, 20], [26, 7], [36, 9], [47, 13], [52, 20], [20, 12], [33, 22]], '#c4b5fd');
      p.pts([[27, 6], [48, 12]], '#f5f3ff');
      // mặt: hốc mắt + mắt tím phát sáng, miệng méo
      p.rect(27, 37, 6, 4, bark[0]);
      p.rect(35, 37, 6, 4, bark[0]);
      p.rect(28, 38, 4, 2, '#c026d3');
      p.rect(36, 38, 4, 2, '#c026d3');
      p.rect(29, 38, 2, 1, '#f0abfc');
      p.rect(37, 38, 2, 1, '#f0abfc');
      p.px(38, 38, '#fdf4ff');
      p.rect(26, 36, 7, 1, bark[3]); // gờ mày
      p.rect(35, 36, 7, 1, bark[3]);
      p.rect(29, 45, 11, 3, bark[0]);
      p.pts([[31, 45], [34, 45], [37, 45], [32, 47], [36, 47]], bark[2]); // răng gỗ
      p.rect(30, 48, 9, 1, bark[3]);
    },
  },
  // ----- Đồ rơi (16x16) -----
  lootStone: {
    w: 16,
    h: 16,
    draw(p) {
      p.ellipse(8, 10, 5.5, 4.5, '#6b7280');
      p.ellipse(7, 9, 3.5, 2.5, '#9ca3af');
      p.px(5, 8, '#d1d5db');
      p.rect(8, 6, 3, 1, '#4d7c3a');
      p.px(10, 7, '#84cc16');
    },
  },
  lootFood: {
    w: 16,
    h: 16,
    draw(p) {
      p.rect(7, 9, 2, 5, '#f5f5f4');
      p.ellipse(8, 7, 5.5, 3.5, '#dc2626', (x, y) => y <= 8);
      p.px(6, 5, '#fef2f2');
      p.px(9, 6, '#fef2f2');
      p.px(11, 7, '#fef2f2');
    },
  },
  lootWood: {
    w: 16,
    h: 16,
    draw(p) {
      p.rect(2, 9, 12, 4, '#7c4a21');
      p.rect(2, 9, 12, 1, '#9a5f2d');
      p.ellipse(3, 11, 1.5, 2, '#d6a565');
      p.rect(4, 5, 10, 4, '#6b4226');
      p.rect(4, 5, 10, 1, '#8b5a2b');
      p.ellipse(5, 7, 1.5, 2, '#c8955a');
    },
  },
  lootCopper: { w: 16, h: 16, draw: (p) => oreChunk(p, ['#9a3412', '#ea580c', '#fdba74']) },
  lootBluestone: { w: 16, h: 16, draw: (p) => oreChunk(p, ['#0369a1', '#38bdf8', '#e0f2fe']) },
  lootAmber: { w: 16, h: 16, draw: (p) => oreChunk(p, ['#b45309', '#fbbf24', '#fef3c7']) },

  // ----- Mỏ quặng trong vùng sương (32x32) -----
  copperMine: { w: 32, h: 32, draw: (p) => oreMine(p, ['#9a3412', '#ea580c', '#fdba74']) },
  bluestoneMine: { w: 32, h: 32, draw: (p) => oreMine(p, ['#0369a1', '#38bdf8', '#e0f2fe']) },
  amberMine: { w: 32, h: 32, draw: (p) => oreMine(p, ['#b45309', '#fbbf24', '#fef3c7']) },

  // ----- Lồng Giam Dân Làng -----
  cage: {
    w: 32,
    h: 40,
    draw(p) {
      // dân bị nhốt bên trong (vẽ trước, song lồng đè lên)
      p.rect(13, 27, 2, 6, '#3a3532');
      p.rect(17, 27, 2, 6, '#57534e');
      p.block(12, 19, 8, 9, ['#5a3108', '#854d0e', '#a16207', '#c9851a']);
      p.rect(13, 13, 6, 6, '#f1c27d');
      p.rect(13, 13, 1, 6, '#cf9465');
      p.rect(14, 15, 1, 2, '#1b1f2e');
      p.rect(17, 15, 1, 2, '#1b1f2e');
      p.px(15, 18, '#9a6a4a'); // miệng méo buồn
      p.rect(10, 11, 12, 2, '#d6b26e');
      p.rect(12, 10, 8, 1, '#ecd5a3');
      p.rect(10, 12, 12, 1, '#b8925a');
      // sàn + nóc gỗ
      planks(p, 3, 33, 26, 5, ['#2a1b0e', '#3f2a17', '#5b3a1e', '#7c4a21'], 3);
      planks(p, 3, 6, 26, 4, ['#2a1b0e', '#3f2a17', '#5b3a1e', '#7c4a21'], 3);
      // song lồng
      for (const x of [4, 9, 14, 19, 24, 27]) {
        p.rect(x, 10, 2, 23, '#78350f');
        p.rect(x + 1, 10, 1, 23, '#a0612b');
      }
      // xích + khóa
      p.rect(15, 1, 2, 5, '#6b7280');
      p.pts([[15, 2], [16, 4]], '#9ca3af');
      p.block(20, 22, 4, 4, ['#374151', '#6b7280', '#9ca3af', '#e5e7eb'], { top: true });
      p.px(21, 24, '#1f2937');
      // rêu
      p.pts([[6, 36], [12, 35], [23, 36], [8, 7], [20, 6]], '#4d7c3a');
    },
  },
  // ----- Rương Chiến Lợi Phẩm -----
  chest: {
    w: 32,
    h: 26,
    draw(p) {
      drawChest(p, { body: '#7c4a21', top: '#9a5f2d', shade: '#5b3a1e', lid: '#8b5a2b', rim: '#6b4226', band: '#ca8a04', lock: '#fbbf24', glow: '#a5f3fc' });
    },
  },
  // Rương Sương Mù: phần thưởng thắng Fog Raid — gỗ tím, đai bạc, ánh sương tím
  fogChest: {
    w: 32,
    h: 26,
    draw(p) {
      drawChest(p, { body: '#4c1d95', top: '#6d28d9', shade: '#2e1065', lid: '#5b21b6', rim: '#3b0764', band: '#cbd5e1', lock: '#e2e8f0', glow: '#f0abfc' });
    },
  },
  // Tường Đá Xếp Phủ Rêu của vành đá quanh Vùng 0 (decor.js › wallPlacements, vẽ gộp bằng InstancedMesh, không đổ
  // bóng thật — vệt bóng tiếp đất vẽ sẵn ở hàng đáy, lệch trái theo nắng). A: tường chính 3 lớp phiến đá, rêu dày trên đỉnh.
  wallStone: {
    w: 40,
    h: 30,
    draw(p) {
      const S = WALL_STONE;
      wallShadow(p, 1, 35, 29);
      // lớp đáy → lớp đỉnh (lớp trên đè mép lớp dưới); rộng hơn ô 2 m một chút để các mảnh liền nhau
      for (const [x, w] of [[2, 12], [14, 10], [24, 8], [32, 7]]) p.block(x, 21, w, 8, S, { top: true });
      for (const [x, w] of [[3, 9], [12, 13], [25, 8], [33, 5]]) p.block(x, 14, w, 8, S, { top: true });
      for (const [x, w] of [[4, 12], [16, 11], [27, 8]]) p.block(x, 8, w, 7, S, { top: true });
      // khe nứt ngang + mẻ góc
      p.pts([[5, 24], [6, 24], [7, 25], [8, 25], [9, 25], [16, 17], [17, 17], [18, 18], [19, 18], [26, 25], [27, 25], [28, 24], [34, 17], [35, 18]], S[0]);
      p.pts([[5, 23], [7, 24], [16, 16], [26, 24], [34, 16]], S[1]);
      p.pts([[22, 11], [23, 11], [24, 12]], S[0]);
      mossCap(p, 3, 36, 5, [[6, 3], [10, 4], [17, 2], [24, 3], [31, 2]]);
      // bụi cỏ chân tường
      p.pts([[3, 28], [4, 27], [5, 28], [15, 28], [16, 27], [30, 28], [31, 27], [37, 28]], WALL_MOSS[2]);
      p.pts([[4, 26], [16, 26], [31, 26]], WALL_MOSS[3]);
    },
  },
  // B: tường thấp mẻ góc, mảng rêu lớn tràn xuống thân đá, mẩu tinh thạch lam găm ở kẽ đá
  wallMossy: {
    w: 40,
    h: 26,
    draw(p) {
      const S = WALL_STONE;
      const M = WALL_MOSS;
      wallShadow(p, 1, 34, 25);
      for (const [x, w] of [[2, 13], [15, 12], [27, 11]]) p.block(x, 17, w, 8, S, { top: true });
      for (const [x, w] of [[3, 10], [13, 13], [26, 9]]) p.block(x, 10, w, 8, S, { top: true });
      p.clear(31, 10, 4, 2); // mẻ góc trên phải
      p.clear(33, 12, 2, 1);
      p.pts([[31, 12], [32, 12]], S[3]);
      p.pts([[18, 20], [19, 20], [20, 21], [21, 21], [30, 21], [31, 21], [6, 14], [7, 14], [8, 15]], S[0]);
      // tinh thạch găm kẽ đá
      crystal(p, 23, 13, 18, (y) => (y < 16 ? 1 + (y - 13) * 0.5 : 2.5 - (y - 16) * 0.6), WALL_CRYSTAL);
      mossCap(p, 3, 31, 7, [[4, 9], [6, 12], [9, 10], [12, 6], [16, 4], [27, 3]]);
      // mảng rêu tràn xuống nửa trái thân đá
      for (let x = 3; x < 13; x++) {
        const down = 13 + ((x * 5) % 4) + (x < 9 ? 4 : 0);
        p.rect(x, 10, 1, down - 10, M[2]);
        p.px(x, down, M[1]);
        if (x % 3 === 0) p.px(x, down + 1, M[1]);
      }
      p.pts([[4, 11], [5, 12], [7, 11], [9, 13], [10, 12]], M[3]);
      p.pts([[3, 24], [4, 23], [5, 24], [35, 24], [36, 23]], M[2]);
    },
  },
  // C: đoạn rào cọc gỗ cũ (xám bạc, buộc dây thừng mảnh — khác hẳn Hàng Rào Gỗ Đá nâu có thanh ngang) tựa vào đá chân tường
  wallStakes: {
    w: 40,
    h: 30,
    draw(p) {
      const S = WALL_STONE;
      const W = WALL_WOOD;
      wallShadow(p, 1, 35, 29);
      // cọc vót nhọn, hơi nghiêng: lệch 1 px mỗi |lean| hàng
      for (const [x0, top, lean] of [[7, 4, -9], [14, 2, 0], [21, 5, 11], [28, 3, 8]]) {
        for (let y = top; y < 27; y++) {
          const x = x0 + (lean ? Math.floor((27 - y) / Math.abs(lean)) * Math.sign(lean) : 0);
          const tip = y - top;
          if (tip === 0) p.px(x + 1, y, W[3]);
          else if (tip === 1) p.rect(x, y, 3, 1, W[2]);
          else {
            p.rect(x, y, 4, 1, W[2]);
            p.px(x, y, W[1]);
            p.px(x + 3, y, W[3]);
            if ((y + x0) % 7 === 0) p.px(x + 1, y, W[1]); // vân gỗ
          }
        }
      }
      // dây thừng buộc ngang, võng giữa các cọc
      for (let x = 7; x < 33; x++) p.px(x, 11 + ((x - 7) % 7 === 3 ? 1 : 0), WALL_ROPE[0]);
      for (const x of [8, 15, 22, 30]) p.rect(x, 10, 2, 3, WALL_ROPE[1]); // chỗ quấn dây
      // khối đá chân tường đè lên chân cọc
      for (const [x, w, y] of [[2, 12, 20], [14, 10, 22], [24, 9, 19], [33, 6, 21]]) p.block(x, y, w, 29 - y, S, { top: true });
      p.pts([[5, 24], [6, 24], [7, 25], [26, 23], [27, 23]], S[0]);
      p.pts([[2, 20], [3, 19], [4, 19], [5, 20], [24, 19], [25, 18], [26, 18], [31, 19], [15, 22], [16, 21], [34, 21], [35, 21]], WALL_MOSS[2]);
      p.pts([[3, 18], [25, 17], [16, 20]], WALL_MOSS[3]);
      p.pts([[3, 28], [4, 27], [19, 28], [20, 27], [36, 28]], WALL_MOSS[2]);
    },
  },
  // Trụ Đá Cổng Làng: 2 trụ ở 2 mép mỗi cửa ngõ, cao hơn tường, đỉnh gắn tinh thạch lam (lớp phát sáng 'pillarGlow'
  // chồng lên viên tinh thạch: sáng nhẹ ban ngày, đêm sáng vượt trắng → hậu kỳ Bloom tỏa quầng)
  gatePillar: {
    w: 16,
    h: 48,
    draw(p) {
      const S = WALL_STONE;
      const M = WALL_MOSS;
      wallShadow(p, 0, 13, 47);
      p.block(1, 41, 14, 6, S, { top: true }); // bệ
      for (const [y, h] of [[31, 10], [22, 9], [14, 8]]) p.block(3, y, 10, h, S, { top: true }); // 3 khối thân
      p.pts([[5, 26], [6, 27], [5, 28], [9, 34], [10, 35], [9, 36]], S[0]); // chữ khắc cổ
      p.pts([[6, 26], [10, 34]], '#2b6f73');
      p.block(1, 11, 14, 3, S, { top: true }); // mũ trụ
      crystal(p, 8, 1, 10, PILLAR_CRYSTAL_HALF, WALL_CRYSTAL);
      // rêu trên mũ trụ, bệ và kẽ thân
      p.pts([[1, 11], [2, 11], [3, 10], [4, 11], [12, 11], [13, 10], [14, 11]], M[2]);
      p.pts([[3, 9], [13, 9]], M[3]);
      p.pts([[1, 41], [2, 41], [3, 40], [12, 41], [13, 41], [3, 22], [3, 23], [4, 22], [3, 31], [12, 31]], M[2]);
      p.pts([[2, 40], [3, 21], [13, 40]], M[3]);
      p.pts([[0, 46], [1, 45], [14, 46]], M[2]);
    },
  },
  // Lớp phát sáng của tinh thạch trên Trụ Cổng (world.js › updateGlows): trùng hình viên tinh thạch + quầng lốm đốm thưa
  pillarGlow: {
    w: 12,
    h: 14,
    noOutline: true,
    draw(p) {
      crystal(p, 6, 1, 10, PILLAR_CRYSTAL_HALF, ['#22d3ee', '#67e8f9', '#cffafe', '#ffffff']);
      p.pts([[1, 4], [0, 6], [1, 8], [10, 3], [11, 6], [10, 8], [6, 0], [3, 12], [9, 12]], '#5eead4');
    },
  },
  // Mũi Tên Đỏ: báo cửa quái sắp tràn vào (Fog Raid)
  raidArrow: {
    w: 16,
    h: 20,
    draw(p) {
      p.rect(5, 1, 6, 9, '#dc2626');
      p.rect(5, 1, 2, 9, '#f87171');
      for (let y = 0; y < 8; y++) p.rect(1 + y, 10 + y, 14 - 2 * y, 1, y < 2 ? '#ef4444' : '#dc2626');
      p.rect(7, 11, 2, 4, '#fecaca');
    },
  },
  tree: {
    w: 48,
    h: 64,
    sway: { fromRow: 38, px: 2 }, // tán lắc, ngọn lệch tối đa 2 px; từ hàng 38 (đầu thân) trở xuống đứng yên
    draw(p) {
      const leaf = ['#14321a', '#2f5d2a', '#3f7a35', '#5a9a46'];
      // thân + rễ
      p.block(21, 38, 7, 24, ['#2a170c', '#4a2d18', '#6b4226', '#8b5a2b']);
      p.rect(18, 60, 13, 3, '#4a2d18');
      p.rect(18, 60, 13, 1, '#6b4226');
      p.pts([[17, 62], [31, 62]], '#4a2d18');
      p.pts([[23, 44], [23, 45], [25, 52], [24, 56]], '#4a2d18'); // vân vỏ
      // tán: các chùm lá có khối
      p.orb(17, 32, 10, 8, leaf);
      p.orb(31, 32, 10, 8, leaf);
      p.orb(24, 25, 18, 14, leaf);
      p.orb(18, 18, 9, 7, leaf);
      p.orb(31, 19, 9, 7, leaf);
      p.orb(24, 15, 8, 5, leaf);
      p.pts([[33, 14], [34, 15], [36, 20], [28, 9], [38, 27], [26, 22]], '#86c06c');
      p.pts([[12, 30], [16, 37], [22, 34], [9, 26]], leaf[1]);
    },
  },
  // ----- Cây theo vùng (sau 1.1, ZONE_FLORA): vẽ gộp bằng InstancedMesh như cây thường, nhân màu từng cây -----
  // Hang Đá: cột đá nhọn (măng đá) có cụm Lam Thạch mọc ở chân, đá tông ấm như mặt đất Hang Đá
  caveSpire: {
    w: 32,
    h: 52,
    draw(p) {
      const stone = ['#292524', '#57534e', '#78716c', '#a8a29e'];
      spire(p, 8, 26, 50, 6, ['#292524', '#44403c', '#57534e', '#78716c']); // măng đá nhỏ phía sau, tối hơn
      spire(p, 17, 3, 50, 10, stone);
      p.rect(6, 50, 22, 2, stone[1]); // chân đá loe ra
      p.rect(8, 50, 16, 1, stone[2]);
      // rêu và vết nứt
      p.pts([[13, 22], [12, 23], [13, 30], [12, 31], [11, 40], [12, 41], [7, 36], [8, 33]], '#4d7c3a');
      p.pts([[13, 21], [12, 39]], '#84cc16');
      p.pts([[19, 14], [19, 15], [18, 16], [20, 26], [21, 27], [21, 28]], stone[0]);
      // cụm Lam Thạch ở chân phải
      const blue = ['#0284c7', '#38bdf8', '#7dd3fc', '#e0f2fe'];
      crystal(p, 25, 36, 51, (y) => (y <= 41 ? (y - 35) * 0.6 : 3.2), blue);
      crystal(p, 29, 42, 51, (y) => (y <= 45 ? (y - 41) * 0.6 : 2.2), blue);
      crystal(p, 21, 44, 51, (y) => (y <= 46 ? (y - 43) * 0.7 : 1.8), blue);
      p.pts([[27, 34], [31, 40], [23, 42]], '#bae6fd'); // lấp lánh
    },
  },
  // Lõi Rừng Sương Tím: cây khô thân xoắn, tán lá tím thưa, gai Hổ Phách mọc ở gốc
  twistedTree: {
    w: 44,
    h: 60,
    sway: { fromRow: 30, px: 1 }, // cành khô lắc nhẹ hơn cây có lá
    draw(p) {
      const bark = ['#1c1210', '#2e1f1a', '#44302a', '#5e463b'];
      const leaf = ['#1e0b45', '#3b1a6b', '#5b2a8c', '#8b5cc4'];
      // rễ bò
      p.rect(9, 57, 25, 2, bark[1]);
      p.rect(12, 56, 18, 1, bark[2]);
      p.pts([[7, 58], [8, 58], [34, 58], [35, 58], [36, 59]], bark[1]);
      // thân xoắn: lệch theo sin, thon dần lên trên, vân vỏ chạy chéo
      for (let y = 56; y >= 26; y--) {
        const k = 56 - y;
        const cx = 21 + Math.round(2.2 * Math.sin(k / 6));
        const hw = Math.round(3.4 - k * 0.06);
        p.rect(cx - hw, y, hw * 2, 1, bark[2]);
        p.px(cx - hw, y, bark[1]);
        p.px(cx + hw - 1, y, bark[3]);
        p.px(cx - hw + ((k >> 1) % (hw * 2)), y, bark[1]);
      }
      // cành khô
      branch(p, [[20, 30], [15, 25], [11, 20], [8, 15]], bark);
      branch(p, [[22, 28], [27, 22], [31, 17], [35, 12]], bark);
      branch(p, [[21, 27], [22, 20], [24, 12], [24, 8]], bark);
      branch(p, [[23, 38], [29, 35], [33, 33]], bark);
      // tán lá tím thưa: mỗi chùm vài cụm nhỏ lệch nhau, rủ xuống ở mép (không tròn đều)
      for (const [cx, cy, s] of [[9, 14, 1], [35, 11, 1.1], [24, 8, 0.9], [33, 31, 0.6], [15, 22, 0.55]]) {
        p.orb(cx - 3 * s, cy + 1, 4 * s, 3 * s, leaf);
        p.orb(cx + 3 * s, cy + 1.5, 4 * s, 2.6 * s, leaf);
        p.orb(cx, cy - 1, 4.5 * s, 3 * s, leaf);
        p.pts([[Math.round(cx - 5 * s), Math.round(cy + 3 * s)], [Math.round(cx + 5 * s), Math.round(cy + 3 * s)]], leaf[1]);
      }
      p.pts([[11, 11], [37, 8], [26, 6], [35, 29]], '#c4b5fd');
      // bào tử phát sáng rủ xuống
      for (const [x, y, h] of [[6, 18, 4], [31, 15, 5], [38, 15, 3]]) {
        p.rect(x, y, 1, h, leaf[1]);
        p.px(x, y + h, '#e879f9');
      }
      // gai Hổ Phách ở gốc
      const amber = ['#b45309', '#f59e0b', '#fcd34d', '#fffbeb'];
      crystal(p, 31, 46, 58, (y) => (y <= 50 ? (y - 45) * 0.55 : 2.6), amber);
      crystal(p, 35, 51, 58, (y) => (y <= 53 ? (y - 50) * 0.6 : 1.8), amber);
      crystal(p, 11, 50, 58, (y) => (y <= 53 ? (y - 49) * 0.55 : 2), amber);
    },
  },
  // ----- Tiểu cảnh kể chuyện (sau 1.1, DECOR): vật trang trí cố định, không đổ bóng, không chọn được -----
  // Đèn Lồng Đá Rêu ở 2 bên cửa ngõ: ô cửa sổ (cột 7–9, hàng 10–14) để trống cho lớp phát sáng lanternGlow
  stoneLantern: {
    w: 17,
    h: 28,
    draw(p) {
      const stone = ['#292524', '#57534e', '#78716c', '#a8a29e'];
      p.block(2, 24, 13, 4, stone, { top: true }); // đế
      p.block(6, 16, 5, 8, stone); // trụ
      p.rect(4, 15, 9, 1, stone[1]);
      p.block(3, 9, 11, 6, stone); // hộp đèn
      p.rect(7, 10, 3, 5, '#1c1917'); // cửa sổ (kính sáng vẽ đè bằng lớp phát sáng)
      p.rect(1, 7, 15, 2, stone[1]); // mái
      p.rect(1, 7, 15, 1, stone[2]);
      p.px(15, 7, stone[3]);
      p.rect(4, 5, 9, 2, stone[2]);
      p.rect(4, 5, 3, 2, stone[1]);
      p.px(12, 5, stone[3]);
      p.rect(8, 2, 2, 3, stone[2]); // núm mái
      p.px(9, 2, stone[3]);
      // rêu
      p.pts([[1, 7], [2, 7], [3, 7], [4, 6], [5, 5], [13, 8], [2, 24], [3, 24], [6, 18], [6, 19], [12, 25]], '#4d7c3a');
      p.pts([[2, 6], [4, 5], [3, 23]], '#84cc16');
    },
  },
  // Biển Chỉ Đường & Rào Gỗ Mục: dấu tích người khai hoang cũ dọc đường mòn ra Vùng 1
  signpost: {
    w: 26,
    h: 30,
    draw(p) {
      const wood = ['#292018', '#4a3b2c', '#6b5a45', '#8c7a60']; // gỗ cũ bạc màu
      // rào gỗ mục: 2 cọc, 1 thanh ngang gãy chéo
      p.block(1, 21, 2, 9, wood);
      p.block(7, 23, 2, 7, wood);
      p.rect(1, 23, 8, 1, wood[2]);
      p.rect(1, 24, 8, 1, wood[1]);
      p.pts([[3, 27], [4, 26], [5, 26], [6, 25]], wood[1]);
      // cột biển
      p.block(12, 4, 3, 26, wood);
      p.rect(11, 28, 5, 2, wood[1]);
      // tấm chỉ phải (mũi nhọn) và tấm chỉ trái
      p.block(15, 7, 8, 4, wood, { top: true });
      p.pts([[23, 8], [23, 9], [24, 9]], wood[2]);
      p.block(4, 13, 8, 4, wood, { top: true });
      p.pts([[3, 14], [3, 15], [2, 15]], wood[1]);
      // chữ khắc mờ
      p.pts([[17, 9], [18, 9], [20, 9], [21, 8]], wood[0]);
      p.pts([[6, 15], [7, 14], [9, 15]], wood[0]);
      // rêu, cỏ quấn chân
      p.pts([[12, 4], [13, 4], [15, 7], [4, 13], [12, 27], [13, 26], [1, 21]], '#4d7c3a');
      p.pts([[13, 3], [11, 27]], '#84cc16');
    },
  },
  // Cột Đèn Lồng Gỗ dọc đường mòn (sau 1.3): cột gỗ trên chân đá, ngọn uốn cong sang phải như cán gậy, đèn lồng sắt treo ở
  // mút cong (khung `lantern` + lớp phát sáng `lanternGlow` vẽ đè ở DECOR.sprites.lanternPost.glows — móc đèn ở hàng 8)
  lanternPost: {
    w: 20,
    h: 40,
    draw(p) {
      const wood = ['#2a1a0e', '#4a2f1a', '#6b4526', '#8b5e34'];
      const stone = ['#292524', '#57534e', '#78716c', '#a8a29e'];
      wallShadow(p, 1, 11, 39);
      p.block(2, 35, 9, 4, stone, { top: true }); // chân đá
      p.block(4, 9, 4, 26, wood); // thân cột
      p.pts([[5, 14], [5, 15], [6, 21], [5, 27], [5, 28], [6, 31]], wood[1]); // vân gỗ
      // ngọn cong: vòng lên rồi uốn sang phải, mút chúc xuống chỗ treo đèn (nét 3 px: dưới tối, giữa nền, trên sáng)
      const arc = [[5, 8], [5, 7], [6, 6], [6, 5], [7, 4], [8, 3], [9, 3], [10, 3], [11, 3], [12, 3], [13, 4], [14, 5], [14, 6], [14, 7]];
      for (const [x, y] of arc) {
        p.px(x - 1, y, wood[1]);
        p.px(x, y, wood[2]);
        p.px(x, y - 1, wood[3]);
      }
      p.rect(4, 8, 4, 2, wood[2]);
      p.px(7, 8, wood[3]);
      p.px(14, 8, '#44403c'); // móc sắt
      // dây leo + rêu chân cột
      p.pts([[4, 30], [5, 29], [4, 26], [5, 24], [4, 22], [7, 33], [3, 35], [9, 35], [10, 36], [8, 4], [9, 2]], '#4d7c3a');
      p.pts([[5, 25], [4, 21], [10, 35], [10, 2]], '#84cc16');
    },
  },
  // Xe goòng hỏng (quanh hang Golem): thùng gỗ đai sắt chở Lam Thạch, 1 bánh vỡ, đoạn ray dưới
  minecart: {
    w: 28,
    h: 22,
    draw(p) {
      const wood = ['#2a170c', '#4a2d18', '#6b4226', '#8b5a2b'];
      const iron = ['#1c1917', '#292524', '#44403c', '#78716c'];
      // ray + tà vẹt
      p.rect(0, 21, 28, 1, iron[2]);
      for (const x of [2, 10, 18, 25]) p.rect(x, 20, 2, 1, wood[1]);
      // hàng chở: đá xám + Lam Thạch
      p.orb(10, 6, 5, 3, ['#292524', '#57534e', '#78716c', '#a8a29e']);
      p.orb(18, 6, 4, 3, ['#292524', '#57534e', '#78716c', '#a8a29e']);
      crystal(p, 14, 1, 7, (y) => (y <= 3 ? y * 0.7 : 2), ['#0284c7', '#38bdf8', '#7dd3fc', '#e0f2fe']);
      crystal(p, 21, 3, 7, (y) => (y <= 5 ? (y - 2) * 0.7 : 1.5), ['#0284c7', '#38bdf8', '#7dd3fc', '#e0f2fe']);
      // thùng: miệng rộng, đáy hẹp, ván ngang
      for (let y = 7; y <= 15; y++) {
        const inset = Math.round((y - 7) * 0.3);
        p.rect(3 + inset, y, 22 - inset * 2, 1, (y - 7) % 3 === 2 ? wood[1] : wood[2]);
        p.px(3 + inset, y, wood[1]);
        p.px(24 - inset, y, wood[3]);
      }
      p.rect(3, 7, 22, 1, wood[3]);
      p.rect(6, 9, 1, 6, iron[2]); // đai sắt
      p.rect(20, 9, 1, 6, iron[2]);
      p.px(20, 9, iron[3]);
      // bánh trái còn, bánh phải vỡ nằm lệch
      p.orb(9, 17, 3, 3, iron);
      p.px(9, 17, iron[3]);
      p.rect(17, 18, 5, 2, iron[1]);
      p.pts([[22, 17], [23, 18]], iron[2]);
      p.pts([[4, 16], [24, 15]], '#4d7c3a');
    },
  },
  // Cột chống mỏ: khung gỗ 2 cột + xà ngang, 1 cột nứt, đá vụn dưới chân
  mineBeam: {
    w: 26,
    h: 34,
    draw(p) {
      const wood = ['#2a170c', '#4a2d18', '#6b4226', '#8b5a2b'];
      p.block(3, 8, 4, 26, wood);
      p.block(19, 8, 4, 26, wood);
      p.block(1, 4, 24, 4, wood, { top: true });
      p.pts([[1, 4], [24, 4]], wood[1]);
      // thanh chéo giằng
      for (let k = 0; k < 9; k++) p.rect(7 + k, 9 + k, 2, 1, k % 3 === 2 ? wood[1] : wood[2]);
      // cột phải nứt
      p.pts([[20, 18], [21, 19], [20, 20], [21, 21], [22, 22]], wood[0]);
      // đá vụn
      p.orb(13, 30, 4, 3, ['#292524', '#57534e', '#78716c', '#a8a29e']);
      p.orb(24, 31, 2, 2, ['#292524', '#57534e', '#78716c', '#a8a29e']);
      p.pts([[3, 8], [4, 8], [21, 5], [22, 5], [11, 28]], '#4d7c3a');
    },
  },
  // Rễ hắc ám quanh bãi Cổ Thụ: rễ đen tím trồi lên thành vòm, đốm sương tím phát sáng
  darkRoots: {
    w: 34,
    h: 20,
    draw(p) {
      const bark = ['#1a1020', '#3b2440', '#5a3a5e', '#7d5a80']; // gỗ đen ngả tím, sáng hơn nền đất tím để đọc rõ
      for (const [x0, x1, h, t] of [[1, 18, 12, 3], [12, 32, 16, 3], [22, 33, 8, 2], [5, 14, 6, 2]]) {
        for (let x = x0; x <= x1; x++) {
          const y = Math.round(19 - h * Math.sin((Math.PI * (x - x0)) / (x1 - x0)));
          p.rect(x, y, 1, t, bark[2]);
          p.px(x, y, x > (x0 + x1) / 2 ? bark[3] : bark[2]); // mặt trên: sáng bên phải
          p.px(x, y + t - 1, bark[1]);
        }
      }
      p.rect(0, 19, 34, 1, bark[1]);
      p.pts([[8, 8], [20, 4], [27, 13], [14, 15], [30, 16], [3, 16], [17, 6]], '#a855f7');
      p.pts([[9, 7], [21, 3], [28, 12], [4, 15]], '#f0abfc');
    },
  },
  // Bia Đá Cổ: phiến đá đứng đầu tròn, khắc chữ cổ phát sáng tím mờ, rêu chân
  runeStone: {
    w: 18,
    h: 30,
    draw(p) {
      const stone = ['#1e1b24', '#3f3a4a', '#57506a', '#7a7290'];
      p.block(1, 27, 16, 3, stone, { top: true });
      p.block(3, 8, 12, 19, stone);
      p.orb(9, 9, 6, 5, stone, (x, y) => y <= 9);
      p.rect(6, 4, 7, 1, stone[3]);
      // vết nứt + mảnh mẻ
      p.pts([[5, 12], [6, 13], [6, 14], [7, 15]], stone[0]);
      p.clear(14, 8, 1, 3);
      // chữ cổ
      for (const [x, y] of [[8, 11], [10, 11], [9, 12], [8, 14], [9, 14], [10, 15], [8, 17], [10, 17], [9, 18], [9, 20], [8, 21], [10, 22]]) p.px(x, y, '#c084fc');
      p.pts([[9, 12], [9, 18]], '#f5d0fe');
      // rêu tím
      p.pts([[3, 25], [4, 26], [5, 26], [13, 24], [14, 25], [3, 21], [2, 27]], '#5b3a8a');
      p.pts([[4, 25], [14, 24]], '#a78bfa');
    },
  },
  // ----- Nấm Khổng Lồ & Tượng Đá Cổ Phủ Rêu (sau 1.3, DECOR.scatter): rải ở Vùng 1–3, cụm nấm cao ~3 m -----
  giantMushroomPink: {
    w: 44,
    h: 50,
    sway: { fromRow: 22, px: 1 },
    draw(p) {
      giantMushroom(p, ['#831843', '#be185d', '#ec4899', '#f9a8d4'], (cx, cy, k) => {
        // đốm nhạt trên mũ
        for (const [dx, dy] of [[-9, 1], [-3, -3], [4, -2], [10, 1], [-13, 3], [0, 2]]) p.px(Math.round(cx + dx * k), Math.round(cy + dy * k), '#fbcfe8');
      });
    },
  },
  giantMushroomTeal: {
    w: 44,
    h: 50,
    sway: { fromRow: 22, px: 1 },
    draw(p) {
      giantMushroom(p, ['#134e4a', '#0f766e', '#14b8a6', '#5eead4'], (cx, cy, k) => {
        // đốm bào tử phát quang (đánh dấu phát sáng → bắt Bloom nhẹ)
        p.glow(() => {
          for (const [dx, dy] of [[-9, 1], [-3, -3], [4, -2], [10, 2], [-13, 3], [1, 2]]) p.px(Math.round(cx + dx * k), Math.round(cy + dy * k), '#ccfbf1');
        });
      }, true);
    },
  },
  giantMushroomRed: {
    w: 44,
    h: 50,
    sway: { fromRow: 22, px: 1 },
    draw(p) {
      const spot = ['#a8a29e', '#d6d3d1', '#f5f5f4', '#ffffff'];
      giantMushroom(p, ['#7f1d1d', '#b91c1c', '#dc2626', '#f87171'], (cx, cy, k) => {
        for (const [dx, dy, r] of [[-9, 0, 2.2], [-1, -4, 2.6], [7, -2, 2.2], [13, 2, 1.6], [-15, 3, 1.5], [2, 2, 1.8]]) {
          if (k < 1 && r < 2.2) continue;
          p.orb(cx + dx * k, cy + dy * k, Math.max(1, r * k * 1.3), Math.max(1, r * k), spot);
        }
      });
    },
  },
  // Tượng hộ vệ cổ trùm mũ, hai tay chống kiếm, mắt tinh thạch lam ngọc; sứt mẻ, nứt, rêu phủ vai và bệ
  mossStatue: {
    w: 26,
    h: 44,
    draw(p) {
      const S = WALL_STONE;
      wallShadow(p, 2, 22, 43);
      p.block(3, 36, 20, 7, S, { top: true }); // bệ
      p.block(5, 33, 16, 3, S, { top: true });
      // thân áo choàng: loe dần xuống bệ
      for (let y = 15; y < 33; y++) {
        const half = 5 + (y - 15) * 0.17;
        const x0 = Math.round(13 - half);
        const w = Math.round(13 + half) - x0;
        p.rect(x0, y, w, 1, S[2]);
        p.rect(x0, y, Math.max(1, Math.round(w * 0.35)), 1, S[1]);
        p.px(x0 + w - 1, y, S[3]);
      }
      p.pts([[9, 22], [9, 23], [10, 27], [9, 28], [16, 24], [16, 25], [17, 30]], S[1]); // nếp áo
      // mũ trùm + khoảng mặt tối
      p.orb(13, 10, 6, 6.5, S);
      p.rect(10, 9, 6, 5, S[0]);
      p.rect(11, 14, 4, 1, S[0]);
      p.glow(() => p.pts([[11, 11], [14, 11]], '#5eead4')); // mắt tinh thạch
      p.clear(7, 5, 2, 2); // mẻ đỉnh mũ
      p.px(9, 5, S[1]);
      // kiếm chống trước ngực: chuôi ở tay, mũi chạm bệ
      p.rect(12, 16, 3, 2, '#44403c'); // đôi tay đá
      p.rect(10, 18, 7, 1, S[0]); // chắn kiếm
      p.rect(13, 19, 1, 14, S[3]);
      p.rect(12, 19, 1, 14, S[1]);
      // vết nứt
      p.pts([[17, 18], [18, 19], [18, 20], [19, 21], [7, 29], [8, 30], [8, 31], [20, 38], [19, 39], [19, 40]], S[0]);
      // rêu: vai, đỉnh mũ, bệ
      mossCap(p, 7, 20, 14, [[8, 3], [18, 4]]);
      p.pts([[10, 4], [11, 3], [12, 3], [13, 3], [15, 4], [16, 4]], WALL_MOSS[2]);
      p.pts([[12, 2], [14, 3]], WALL_MOSS[3]);
      p.pts([[3, 36], [4, 36], [5, 35], [6, 37], [21, 36], [22, 37], [4, 41], [5, 41], [21, 41]], WALL_MOSS[2]);
      p.pts([[4, 35], [21, 35]], WALL_MOSS[3]);
    },
  },
  altar: {
    w: 48,
    h: 48,
    draw(p) {
      const stone = ['#292524', '#57534e', '#78716c', '#a8a29e'];
      // bậc đá
      stoneWall(p, 5, 41, 38, 7, stone, 9, 6);
      p.rect(5, 41, 38, 1, stone[3]);
      stoneWall(p, 9, 35, 30, 6, stone, 7, 5);
      p.rect(9, 35, 30, 1, '#d6d3d1');
      // cột có gờ
      p.block(18, 21, 12, 14, ['#57534e', '#78716c', '#a8a29e', '#d6d3d1']);
      p.rect(21, 22, 1, 12, '#78716c');
      p.rect(26, 22, 1, 12, '#d6d3d1');
      p.rect(16, 19, 16, 2, stone[1]);
      p.rect(16, 19, 16, 1, stone[3]);
      p.rect(17, 33, 14, 2, stone[1]);
      // rêu
      p.pts([[6, 41], [7, 41], [12, 35], [13, 35], [36, 35], [40, 41], [18, 26], [18, 27], [29, 31], [17, 19]], '#4d7c3a');
      p.pts([[7, 42], [13, 36], [18, 28]], '#84cc16');
      // tinh thể
      crystal(p, 24, 1, 18, (y) => (y <= 7 ? y * 0.85 + 0.5 : (19 - y) * 0.55 + 0.5), ['#0284c7', '#38bdf8', '#7dd3fc', '#e0f2fe']);
    },
  },

  // ----- Điểm khai thác Vùng 0 -----
  woodNode: {
    w: 32,
    h: 32,
    draw(p) {
      // đống gỗ sồi 3 tầng + rìu cắm
      p.rect(4, 23, 24, 6, '#7c4a21');
      p.rect(4, 23, 24, 1, '#9a5f2d');
      p.ellipse(5, 26, 2.5, 3, '#d6a565');
      p.px(5, 26, '#9a5f2d');
      p.rect(8, 17, 18, 6, '#6b4226');
      p.rect(8, 17, 18, 1, '#8b5a2b');
      p.ellipse(9, 20, 2.5, 3, '#c8955a');
      p.px(9, 20, '#8b5a2b');
      p.rect(12, 11, 12, 6, '#7c4a21');
      p.rect(12, 11, 12, 1, '#9a5f2d');
      p.ellipse(13, 14, 2.5, 3, '#d6a565');
      for (const [x, y] of [[18, 23], [19, 23], [22, 17], [16, 11], [26, 25]]) p.px(x, y, '#4d7c3a');
      p.rect(25, 5, 1, 9, '#5b3a1e');
      p.rect(26, 5, 3, 3, '#9ca3af');
      p.px(28, 5, '#e5e7eb');
    },
  },
  stoneNode: {
    w: 32,
    h: 32,
    draw(p) {
      const bottom = (x, y) => y <= 30;
      p.orb(16, 22, 13, 9, ['#292524', '#57534e', '#78716c', '#a8a29e'], bottom);
      p.pts([[13, 14], [14, 14], [15, 14], [16, 15], [10, 16], [9, 17], [8, 18]], '#4d7c3a');
      p.pts([[14, 13], [9, 16]], '#84cc16');
      p.pts([[12, 21], [13, 22], [13, 23], [14, 24]], '#292524');
      p.pts([[14, 21], [15, 23]], '#a8a29e');
    },
  },

  // ----- Làng -----
  // Rùa Đá Thồ Hàng (sau 1.3, 40×28): mai đá xám phủ rêu, thồ thùng gỗ + bao tải buộc dây, mẩu Lam Thạch trên mai,
  // đầu ô liu thò ra bên phải, 4 chân ngắn. Khung: bước chậm nặng nề (thân hạ 1 px), không đánh, không chết (như dân).
  packTurtle: {
    w: 40,
    h: 28,
    frames: { kind: 'beast', legRow: 22, lift: 1, heavy: true, attack: { rect: [30, 10, 40, 22], windup: [-1, 0], strike: [1, 0] }, death: 'flip' },
    draw(p) {
      const skin = ['#1f2a14', '#3f5a2a', '#5f7d3a', '#8aa856'];
      const stone = ['#1c1917', '#57534e', '#78716c', '#a8a29e'];
      const moss = ['#1a2e05', '#365314', '#4d7c0f', '#84cc16'];
      const wood = ['#3a2410', '#6b4423', '#8b5a2b', '#b07a3e'];
      const sack = ['#4a3b22', '#8a7048', '#b0925c', '#d6bb85'];
      const rope = '#c49a5a';
      // chân phía xa (tối), đuôi ngắn
      p.block(9, 20, 4, 5, [skin[0], skin[0], skin[1], skin[1]]);
      p.block(24, 20, 4, 5, [skin[0], skin[0], skin[1], skin[1]]);
      p.pts([[3, 20], [4, 20], [4, 21], [5, 21], [5, 19]], skin[1]);
      // cổ + đầu (bên phải, đón nắng)
      p.block(29, 15, 4, 5, skin);
      p.orb(34.5, 15.5, 4.5, 3.6, skin);
      p.rect(35, 17, 4, 1, skin[0]); // miệng
      p.rect(35, 14, 2, 2, '#14100d'); // mắt
      p.px(36, 14, '#f5f5dc');
      p.pts([[33, 13], [34, 12], [37, 12]], skin[3]);
      // mai đá: vòm lớn, chân mai tối
      const dome = (x, y) => y <= 21;
      p.orb(18, 17, 14, 8.5, stone, dome);
      p.rect(5, 20, 27, 2, stone[1]);
      p.rect(5, 21, 27, 1, stone[0]);
      for (const x of [9, 15, 21, 27]) p.rect(x, 19, 1, 2, stone[0]); // rãnh phiến chân mai
      // vết nứt chia phiến trên mai
      p.pts([[11, 14], [12, 15], [12, 16], [20, 12], [21, 13], [21, 14], [26, 15], [27, 16]], stone[0]);
      p.pts([[13, 15], [22, 13], [28, 15]], stone[3]);
      // rêu phủ mép trên mai, rủ xuống vài sợi
      p.orb(9.5, 13, 4, 2, moss);
      p.orb(28, 13.5, 4, 2, moss);
      for (const [x, y, h] of [[6, 14, 3], [8, 15, 2], [29, 15, 2], [31, 15, 3]]) p.rect(x, y, 1, h, moss[1]);
      p.pts([[9, 11], [27, 12]], moss[3]);
      // mẩu Lam Thạch mọc trên mai (phát sáng khi bật Bloom)
      crystal(p, 31, 9, 13, (y) => 1 + (y - 9) * 0.3, ['#0c4a6e', '#38bdf8', '#7dd3fc', '#e0f2fe']);
      // hàng thồ: thùng gỗ + bao tải, dây buộc vắt qua mai
      p.block(10, 4, 9, 7, wood, { top: true });
      p.rect(10, 7, 9, 1, wood[1]);
      p.pts([[11, 5], [17, 9]], wood[0]);
      p.orb(23, 8, 4.5, 3.8, sack);
      p.rect(22, 4, 2, 1, sack[1]); // miệng bao buộc túm
      p.px(23, 3, sack[3]);
      p.rect(14, 11, 1, 9, rope);
      p.rect(23, 11, 1, 8, rope);
      p.rect(10, 9, 9, 1, rope);
      // chân phía gần: chân cột, móng sáng
      p.block(7, 21, 5, 6, skin);
      p.block(22, 21, 5, 6, skin);
      p.pts([[7, 26], [9, 26], [22, 26], [24, 26]], skin[3]);
    },
  },
  villager: {
    w: 32,
    h: 32,
    frames: { kind: 'humanoid', work: true },
    draw(p) {
      humanoid(p, {
        tunic: ['#5a3108', '#854d0e', '#a16207', '#c9851a'],
        pants: ['#1c1917', '#3a3532', '#57534e', '#78716c'],
        boots: ['#3a2a14', '#6b4c2e', '#8b6a42', '#a8875a'],
        belt: '#4d7c3a',
        grip: false,
      });
      p.rect(13, 16, 6, 1, '#ca8a04'); // cổ áo
      // nón lá: hình nón rộng, nan tre đổ bóng
      const straw = ['#7a5a2c', '#b8925a', '#d6b26e', '#f0dcaa'];
      for (let y = 1; y <= 8; y++) {
        const half = 1 + (y - 1) * 1.15;
        const x0 = Math.round(16 - half);
        const w = Math.round(half * 2);
        p.rect(x0, y, w, 1, straw[2]);
        p.rect(x0, y, Math.max(1, Math.round(w * 0.3)), 1, straw[1]);
        p.px(x0 + w - 1, y, straw[3]);
      }
      p.rect(7, 9, 18, 1, straw[1]);
      p.rect(8, 9, 2, 1, straw[0]);
      p.pts([[17, 3], [18, 5], [20, 7]], straw[3]);
      p.rect(11, 10, 10, 1, '#cf9465'); // bóng nón trên trán
      p.pts([[12, 11], [12, 12]], '#cf9465');
    },
  },
  // Hàng Rào Gỗ Đá: 1 đoạn 2 m (mỗi rào 3 đoạn dọc theo cửa) — cọc gỗ vót nhọn trên chân đá
  fence: {
    w: 32,
    h: 24,
    draw(p) {
      for (let i = 0; i < 6; i++) {
        const x = 1 + i * 5;
        const top = i % 2 === 0 ? 2 : 4;
        p.block(x, top + 2, 4, 20 - top, ['#3f2410', '#6b4423', '#8b5a2b', '#a8743f']);
        p.rect(x + 1, top, 2, 2, '#a16207'); // đầu cọc vót nhọn
        p.px(x + 2, top, '#d6a565');
        p.px(x + 1, top - 1, '#d6a565');
      }
      for (const y of [9, 15]) {
        p.rect(0, y, 32, 2, '#57391c'); // thanh ngang buộc cọc
        p.rect(0, y, 32, 1, '#7c4a21');
      }
      // chân đá rêu
      stoneWall(p, 0, 19, 32, 5, ['#292524', '#57534e', '#78716c', '#a8a29e'], 7, 4);
      p.pts([[5, 19], [14, 19], [23, 19], [29, 19]], '#84cc16');
    },
  },
  // Chòi Canh Tinh Thể: chòi gỗ chân cao, lõi tinh thể trên đỉnh (lõi là sprite con 'towerCore', đổi màu theo bậc)
  watchtower: {
    w: 32,
    h: 64,
    draw(p) {
      const wood = ['#3f2410', '#57391c', '#7c4a21', '#9a5f2d'];
      // 2 chân sau (tối) + giằng chéo
      for (const x of [11, 19]) p.rect(x, 30, 2, 34, wood[1]);
      for (let i = 0; i < 18; i++) {
        p.px(8 + i, 36 + Math.floor(i * 0.9), wood[2]);
        p.px(24 - i, 36 + Math.floor(i * 0.9), wood[1]);
      }
      p.rect(4, 50, 25, 2, wood[1]);
      p.rect(4, 50, 25, 1, wood[2]);
      // 2 chân trước
      for (const x of [5, 25]) p.block(x, 28, 3, 36, wood);
      // sàn + lan can
      planks(p, 2, 24, 28, 5, ['#3f2410', '#6b4423', '#8b5a2b', '#a8743f'], 3);
      p.rect(2, 28, 28, 1, wood[0]);
      for (const x of [3, 9, 15, 21, 27]) p.block(x, 18, 2, 6, wood);
      p.rect(2, 18, 28, 2, '#a16207');
      p.rect(2, 18, 28, 1, '#ca8a04');
      // bệ đá giữ lõi
      p.block(12, 14, 8, 4, ['#44403c', '#57534e', '#78716c', '#a8a29e'], { top: true });
      // mái rêu
      roof(p, 16, 1, 9, (y) => 3 + y * 1.6, ['#1a2e05', '#3f6212', '#4d7c0f', '#6ea521']);
      p.rect(15, 0, 2, 2, '#57534e');
    },
  },
  towerCore: {
    w: 32,
    h: 64,
    motion: { rect: [10, 5, 22, 19], bob: 1 },
    draw(p) {
      p.rect(14, 9, 4, 6, '#cbd5c0');
      p.rect(15, 8, 2, 8, '#cbd5c0');
      p.px(15, 10, '#ffffff');
    },
  },
  house: {
    w: 32,
    h: 40,
    draw(p) {
      const wood = ['#3f2410', '#6b4423', '#8b5a2b', '#a8743f'];
      const moss = ['#1a2e05', '#3f6212', '#4d7c0f', '#6ea521'];
      // ống khói đá (sau mái)
      p.block(20, 2, 4, 10, ['#292524', '#44403c', '#57534e', '#78716c']);
      p.rect(19, 1, 6, 2, '#78716c');
      p.rect(19, 2, 6, 1, '#57534e');
      // tường ván + chân đá
      planks(p, 4, 22, 24, 16, wood);
      p.rect(4, 37, 24, 3, '#57534e');
      p.rect(4, 37, 24, 1, '#78716c');
      for (const x of [9, 16, 23]) p.px(x, 38, '#44403c');
      // cửa: khung, ván dọc, tay nắm
      p.rect(12, 28, 8, 10, '#5b3a1e');
      p.rect(13, 29, 6, 9, '#3f2a17');
      p.rect(15, 29, 1, 9, '#2a1b0e');
      p.rect(18, 29, 1, 9, '#523620');
      p.px(17, 33, '#fbbf24');
      // cửa sổ sáng đèn, song gỗ, bậu cửa
      p.rect(21, 26, 5, 5, '#5b3a1e');
      p.rect(22, 27, 3, 3, '#fde68a');
      p.px(22, 27, '#fffbeb');
      p.rect(23, 27, 1, 3, '#7c4a21');
      p.rect(21, 31, 5, 1, '#a8743f');
      // mái rêu dày, mép hiên nhô
      roof(p, 16, 5, 22, (y) => Math.min(16, 2 + (y - 5)), moss);
      p.pts([[10, 13], [18, 9], [22, 17], [7, 20], [25, 21], [14, 18]], '#a3e635');
      p.pts([[16, 5], [15, 6]], moss[3]);
    },
  },
  storehouse: {
    w: 64,
    h: 56,
    draw(p) {
      const wood = ['#3f2410', '#5b3a1e', '#7c4a21', '#9a5f2d'];
      const slate = ['#292524', '#44403c', '#57534e', '#78716c'];
      planks(p, 6, 26, 52, 27, wood, 6);
      p.rect(6, 52, 52, 4, '#57534e');
      p.rect(6, 52, 52, 1, '#78716c');
      // cổng lớn 2 cánh, thanh giằng chéo
      p.rect(23, 35, 18, 18, '#5b3a1e');
      p.rect(24, 36, 16, 17, '#3f2a17');
      p.rect(31, 36, 2, 17, '#2a1b0e');
      for (let i = 0; i < 15; i++) {
        p.px(25 + Math.floor(i * 0.4), 37 + i, '#6b4423');
        p.px(39 - Math.floor(i * 0.4), 37 + i, '#6b4423');
      }
      p.pts([[30, 44], [33, 44]], '#9ca3af');
      // mái ngói đá
      roof(p, 32, 7, 26, (y) => Math.min(31, 5 + (y - 7) * 1.4), slate);
      p.pts([[20, 12], [40, 14], [12, 22], [50, 24], [27, 19]], '#4d7c3a');
      // thùng hàng & đống đá trước kho
      p.block(8, 45, 9, 8, ['#713f12', '#854d0e', '#a16207', '#ca8a04'], { top: true });
      p.rect(8, 48, 9, 1, '#713f12');
      p.rect(12, 45, 1, 8, '#713f12');
      p.orb(53, 51, 5, 3.5, slate);
      p.orb(49, 52.5, 3, 2, slate);
    },
  },
  forge: {
    w: 64,
    h: 56,
    draw(p) {
      const stone = ['#292524', '#57534e', '#78716c', '#a8a29e'];
      // ống khói đá
      stoneWall(p, 42, 3, 10, 21, stone, 4, 3);
      p.rect(41, 1, 12, 2, stone[3]);
      p.rect(41, 2, 12, 1, stone[1]);
      // lò đá lớn
      stoneWall(p, 6, 24, 52, 32, stone, 7, 5);
      // mái gỗ phủ rêu
      roof(p, 30, 11, 24, (y) => Math.min(30, 7 + (y - 11) * 1.8), ['#2a1b0e', '#3f6212', '#5b3a1e', '#7c4a21']);
      p.pts([[19, 15], [36, 18], [12, 22], [46, 23]], '#84cc16');
      // miệng lò: vòm đá, lửa nhiều lớp, than hồng
      p.ellipse(32, 46, 11, 9, stone[1], (x, y) => y <= 53);
      p.ellipse(32, 46, 9, 7.5, '#1c1917', (x, y) => y <= 53);
      p.ellipse(32, 49, 7, 5, '#c2410c', (x, y) => y <= 53);
      p.ellipse(32, 50, 5, 3.5, '#f97316', (x, y) => y <= 53);
      p.ellipse(32, 51, 3, 2, '#fde047', (x, y) => y <= 53);
      p.pts([[27, 44], [36, 43], [31, 42], [34, 46]], '#f97316'); // tàn lửa
      p.rect(21, 53, 22, 3, stone[0]);
      p.rect(21, 53, 22, 1, stone[1]);
      // đe sắt bên trái
      p.rect(7, 46, 12, 3, '#4b5563');
      p.rect(7, 46, 12, 1, '#d1d5db');
      p.rect(17, 47, 2, 1, '#9ca3af');
      p.rect(11, 49, 4, 5, '#374151');
      p.rect(9, 54, 8, 2, '#1f2937');
      // tinh thể Lam Thạch trên mái
      crystal(p, 24, 4, 13, (y) => (y <= 8 ? y - 3.5 : 13.5 - y), ['#0369a1', '#38bdf8', '#7dd3fc', '#e0f2fe']);
    },
  },
  // ----- Phế tích tái thiết (sau 1.3): bản đổ nát của Chòi Canh / Lò Rèn / Kho / Nhà Gỗ, gỗ cũ sẫm + đá phủ rêu,
  // tinh thể tắt (không đánh dấu phát sáng). Thấp hơn công trình gốc để đọc ra "đã sập"; nền móng như công trình gốc.
  ruinTower: {
    w: 32,
    h: 44,
    draw(p) {
      const wood = RUIN_WOOD;
      wallShadow(p, 2, 31, 43);
      // 2 chân sau + giằng chéo gãy
      p.rect(11, 17, 2, 26, wood[1]);
      p.rect(19, 28, 2, 15, wood[1]);
      for (let i = 0; i < 8; i++) p.px(12 + i, 27 + Math.floor(i * 0.9), wood[2]);
      // chân trước: trái còn nguyên, phải gãy cụt (dằm gỗ ở mép gãy)
      p.block(5, 11, 3, 32, wood);
      p.block(24, 31, 3, 12, wood);
      p.pts([[24, 30], [26, 29], [26, 30]], wood[2]);
      // sàn sập nghiêng: cao ở chân trái, chúc xuống chân phải đã gãy
      for (let i = 0; i < 22; i++) {
        const x = 3 + i;
        const y = 12 + Math.floor(i * 0.65);
        p.rect(x, y, 1, 4, wood[2]);
        p.px(x, y, wood[3]);
        p.px(x, y + 3, wood[0]);
        if (i % 4 === 3) p.rect(x, y + 1, 1, 2, wood[1]); // khe ván
      }
      p.clear(16, 18, 2, 3); // ván thủng
      // lan can: 2 cọc còn đứng, thanh ngang gãy chúc xuống
      p.block(3, 6, 2, 6, wood);
      p.block(10, 9, 2, 7, wood);
      for (let i = 0; i < 9; i++) p.px(3 + i, 6 + Math.floor(i * 0.4), '#8a6a3c');
      // mảnh mái rêu rơi xuống đất bên phải
      fallenRoof(p, 15, 34, 41, 12, RUIN_MOSS);
      // tinh thể lõi tắt, vỡ rơi dưới chân
      p.rect(16, 40, 3, 3, RUIN_CRYSTAL[1]);
      p.px(18, 40, RUIN_CRYSTAL[2]);
      p.rect(17, 38, 1, 2, RUIN_CRYSTAL[2]);
      // đá vụn + rêu leo chân cột
      p.orb(9, 41.5, 3, 2, WALL_STONE);
      p.orb(29, 41.8, 2.4, 1.6, WALL_STONE);
      p.pts([[5, 38], [6, 36], [5, 33], [7, 30], [6, 27], [11, 40], [12, 37], [24, 40], [26, 38]], WALL_MOSS[2]);
      p.pts([[6, 35], [5, 31], [12, 36], [25, 37]], WALL_MOSS[3]);
    },
  },
  ruinHouse: {
    w: 32,
    h: 32,
    draw(p) {
      wallShadow(p, 2, 31, 31);
      // ống khói đá gãy (sau)
      p.block(21, 8, 4, 14, WALL_STONE);
      breakTop(p, 21, 25, 6, (x) => 8 + ((x * 5) % 3));
      // tường: đá bên trái còn cao, ván bên phải gãy lởm chởm
      stoneWall(p, 3, 11, 12, 17, WALL_STONE, 5, 3);
      breakTop(p, 3, 15, 10, (x) => 11 + Math.abs(x - 6) * 0.7 + ((x * 7) % 2));
      planks(p, 15, 19, 14, 9, RUIN_WOOD, 3);
      breakTop(p, 15, 29, 18, (x) => 19 + ((x * 3) % 4) + (x > 24 ? 2 : 0));
      // khung cửa trống tối
      p.rect(10, 20, 6, 8, '#1c1917');
      p.rect(10, 20, 1, 8, RUIN_WOOD[1]);
      p.rect(15, 20, 1, 8, RUIN_WOOD[2]);
      // mái sập tựa vào tường
      fallenRoof(p, 12, 22, 28, 15, RUIN_MOSS);
      // chân móng đá + đá vụn
      p.rect(2, 28, 28, 3, '#57534e');
      p.rect(2, 28, 28, 1, '#78716c');
      for (const x of [7, 14, 22]) p.px(x, 29, '#44403c');
      p.orb(4, 29.5, 2.5, 1.6, WALL_STONE);
      p.orb(28, 29.6, 2, 1.4, WALL_STONE);
      // rêu
      p.pts([[3, 16], [4, 15], [6, 15], [8, 16], [3, 22], [4, 25], [16, 21], [27, 23], [22, 9]], WALL_MOSS[2]);
      p.pts([[5, 15], [3, 21], [23, 9]], WALL_MOSS[3]);
    },
  },
  ruinStorehouse: {
    w: 64,
    h: 40,
    draw(p) {
      wallShadow(p, 3, 62, 39);
      // vách ván 2 bên, giữa sập mất cổng
      planks(p, 6, 14, 20, 20, RUIN_WOOD, 5);
      breakTop(p, 6, 26, 12, (x) => 14 + Math.max(0, x - 18) * 0.9 + ((x * 3) % 2));
      planks(p, 40, 21, 18, 13, RUIN_WOOD, 5);
      breakTop(p, 40, 58, 19, (x) => 21 + ((x * 5) % 3) + (x < 44 ? 3 : 0));
      p.rect(26, 24, 14, 10, '#1c1917'); // lòng kho tối
      p.rect(26, 24, 14, 1, '#292524');
      // mái ngói đá sập một nửa, tựa lên vách trái
      fallenRoof(p, 4, 6, 17, 26, ['#292524', '#44403c', '#57534e', '#78716c']);
      p.clear(28, 6, 12, 3); // mép mái vỡ bậc thang
      p.clear(31, 9, 9, 2);
      p.clear(34, 11, 6, 1);
      p.clear(14, 9, 4, 2); // lỗ thủng lộ rui
      p.rect(14, 10, 4, 1, RUIN_WOOD[1]);      // cánh cổng đổ nằm trước kho + đinh / đai
      for (let i = 0; i < 16; i++) {
        p.rect(24 + i, 33 + Math.floor(i * 0.2), 1, 3, RUIN_WOOD[2]);
        p.px(24 + i, 33 + Math.floor(i * 0.2), RUIN_WOOD[3]);
      }
      p.pts([[27, 34], [35, 35]], '#9ca3af');
      // chân móng đá
      p.rect(5, 34, 54, 5, '#57534e');
      p.rect(5, 34, 54, 1, '#78716c');
      p.clear(24, 36, 16, 3);
      p.rect(24, 36, 16, 3, '#44403c');
      // thùng hàng vỡ + cuốc chim dựng vách (kho thợ mỏ)
      p.block(46, 28, 8, 7, ['#5a3a10', '#6b4a14', '#8a6420', '#a87d2c'], { top: true });
      p.clear(50, 28, 4, 2);
      p.rect(49, 30, 1, 5, '#5a3a10');
      p.rect(59, 18, 1, 16, RUIN_WOOD[2]);
      p.rect(56, 17, 6, 2, '#6b7280');
      p.px(61, 17, '#d1d5db');
      // đá vụn + rêu
      p.orb(19, 37, 3.5, 2.2, WALL_STONE);
      p.orb(60, 37.5, 2.6, 1.6, WALL_STONE);
      p.pts([[6, 20], [7, 24], [6, 29], [41, 26], [57, 24], [12, 33], [44, 33], [30, 11], [16, 9]], WALL_MOSS[2]);
      p.pts([[7, 25], [41, 25], [17, 9]], WALL_MOSS[3]);
    },
  },
  ruinForge: {
    w: 64,
    h: 44,
    draw(p) {
      const stone = ['#292524', '#57534e', '#78716c', '#a8a29e'];
      wallShadow(p, 3, 62, 43);
      // lò đá lớn, đỉnh vỡ lởm chởm
      stoneWall(p, 6, 16, 52, 27, stone, 7, 5);
      breakTop(p, 6, 58, 14, (x) => 16 + Math.abs(Math.sin(x * 0.45)) * 5 + ((x * 7) % 3));
      // ống khói gãy đôi (dựng trên thân lò)
      stoneWall(p, 42, 8, 10, 16, stone, 4, 3);
      breakTop(p, 42, 52, 7, (x) => 8 + ((x * 5) % 4) + (x > 48 ? 2 : 0));
      // miệng lò nguội: vòm tối, tro xám thay lửa
      p.ellipse(32, 35, 11, 8, stone[1], (x, y) => y <= 41);
      p.ellipse(32, 35, 9, 6.5, '#1c1917', (x, y) => y <= 41);
      p.ellipse(32, 39, 6, 2.5, '#44403c', (x, y) => y <= 41);
      p.pts([[29, 38], [33, 37], [35, 39]], '#78716c');
      p.rect(21, 41, 22, 2, stone[0]);
      // xà mái cháy sém gãy đổ chéo
      for (let i = 0; i < 18; i++) {
        p.rect(8 + i, 11 + Math.floor(i * 0.5), 1, 2, '#2a1b0e');
        p.px(8 + i, 11 + Math.floor(i * 0.5), '#4a2f1a');
      }
      for (let i = 0; i < 12; i++) p.rect(46 - i, 22 + Math.floor(i * 0.9), 2, 1, '#3a2414');
      // đe sắt đổ nghiêng bên trái
      p.rect(7, 39, 10, 3, '#374151');
      p.rect(8, 38, 8, 1, '#6b7280');
      p.rect(15, 37, 3, 2, '#4b5563');
      // tinh thể trên mái rơi vỡ, tắt màu
      p.rect(48, 38, 4, 4, RUIN_CRYSTAL[1]);
      p.rect(50, 36, 2, 2, RUIN_CRYSTAL[2]);
      p.px(51, 36, RUIN_CRYSTAL[3]);
      p.rect(53, 40, 2, 2, RUIN_CRYSTAL[1]);
      // đá vụn + rêu phủ đỉnh vỡ
      p.orb(58, 41.5, 3, 1.8, WALL_STONE);
      p.orb(4, 42, 2.4, 1.5, WALL_STONE);
      p.pts([[9, 19], [10, 18], [14, 20], [20, 18], [27, 19], [38, 18], [45, 20], [55, 19], [7, 30], [56, 33], [43, 9], [45, 8]],
        WALL_MOSS[2]);
      p.pts([[10, 17], [21, 17], [39, 17], [44, 8], [56, 32]], WALL_MOSS[3]);
    },
  },
  // Đền Tinh Thạch Vỡ: nền bậc đá, cột gãy / cột đổ, tinh thể lớn nứt tắt trên bệ giữa
  ruinShrine: {
    w: 64,
    h: 44,
    draw(p) {
      const S = WALL_STONE;
      wallShadow(p, 3, 62, 43);
      shrineSteps(p, S);
      // cột sau trái còn đứng, cột sau phải gãy cụt
      shrineColumn(p, 10, 12, 32, S);
      breakTop(p, 10, 17, 11, (x) => 13 + ((x * 5) % 3));
      shrineColumn(p, 46, 25, 32, S);
      breakTop(p, 46, 53, 24, (x) => 26 + ((x * 3) % 4));
      // cột đổ nằm ngang trước bậc
      p.block(30, 37, 26, 5, S, { top: true });
      for (const x of [35, 41, 47, 53]) p.rect(x, 38, 1, 3, S[1]);
      p.orb(56, 39.5, 3, 2.6, S);
      // bệ giữa + tinh thể lớn nứt, tắt màu (không phát sáng)
      p.block(25, 24, 14, 8, S, { top: true });
      for (let y = 8; y <= 23; y++) {
        const half = Math.max(1, Math.round(y < 14 ? (y - 7) * 0.8 : 5 - (y - 14) * 0.15));
        p.rect(32 - half, y, half, 1, RUIN_CRYSTAL[1]);
        p.rect(32, y, half, 1, RUIN_CRYSTAL[2]);
        p.px(32 + half - 1, y, RUIN_CRYSTAL[3]);
      }
      p.pts([[31, 12], [32, 13], [31, 14], [33, 16], [32, 17], [33, 18], [31, 20]], RUIN_CRYSTAL[0]); // vết nứt
      p.clear(34, 8, 3, 4); // mẻ đỉnh
      p.rect(36, 29, 3, 2, RUIN_CRYSTAL[1]); // mảnh vỡ rơi
      p.px(23, 31, RUIN_CRYSTAL[2]);
      // rêu phủ bậc, đỉnh cột, chân bệ
      p.pts([[4, 33], [5, 33], [9, 32], [18, 33], [22, 32], [44, 33], [58, 33], [11, 12], [13, 13], [47, 25], [50, 26],
        [26, 24], [37, 24], [31, 37], [40, 37]], WALL_MOSS[2]);
      p.pts([[5, 32], [12, 12], [48, 25], [27, 24], [32, 37]], WALL_MOSS[3]);
    },
  },
  // Đền Tinh Thạch (đã tái thiết): 4 cột đỡ mái đá, tinh thể lam ngọc sáng trên bệ giữa (bắt Bloom)
  crystalShrine: {
    w: 64,
    h: 64,
    draw(p) {
      const S = WALL_STONE;
      wallShadow(p, 3, 62, 63);
      // bậc đá như đền vỡ nhưng lùi xuống 20 px (sprite cao hơn)
      shrineSteps(p, S, 20);
      for (const x of [6, 18, 39, 51]) shrineColumn(p, x, 14, 40, S);
      // mái đá: dầm ngang + mái dốc phủ rêu
      p.block(3, 10, 58, 5, S, { top: true });
      roof(p, 32, 1, 9, (y) => 6 + y * 2.9, RUIN_MOSS);
      p.rect(30, 0, 4, 2, S[2]);
      // bệ giữa + tinh thể lớn
      p.block(25, 44, 14, 8, S, { top: true });
      crystal(p, 32, 22, 43, (y) => (y < 30 ? (y - 21) * 0.75 : 6 - (y - 30) * 0.15), ['#0e7490', '#22d3ee', '#a5f3fc', '#ecfeff']);
      p.glow(() => p.pts([[24, 30], [41, 27], [27, 24], [38, 34]], '#a5f3fc')); // đốm sáng lơ lửng
      // rêu chân cột
      p.pts([[6, 53], [8, 52], [19, 53], [40, 53], [52, 53], [54, 52], [4, 59], [60, 59]], WALL_MOSS[2]);
    },
  },
  // Dấu "!" vàng trên phế tích (lớp phát sáng, nhấp nháy theo RUINS.mark.pulse — không mờ alpha)
  ruinMark: {
    w: 9,
    h: 16,
    draw(p) {
      for (let y = 1; y < 11; y++) {
        const half = y < 7 ? 2 : 1;
        p.rect(4 - half + 1, y, half * 2 - 1, 1, '#fbbf24');
        p.px(4 - half + 1, y, '#f59e0b');
      }
      p.rect(4, 1, 1, 6, '#fde68a');
      p.rect(3, 12, 3, 3, '#fbbf24');
      p.px(3, 14, '#f59e0b');
      p.px(5, 12, '#fef3c7');
    },
  },
  // Đèn lồng treo trên công trình (M6): khung sắt không phát sáng + lớp kính phát sáng riêng (lanternGlow, cùng khung 11×12,
  // đèn nằm giữa, chừa chỗ cho quầng sáng lốm đốm quanh kính)
  // ----- Bụi cỏ / hoa (M6 đợt 6C): rải bằng InstancedMesh, nhân màu theo vùng, lắc theo gió, rạp khi bị giẫm -----
  grassTuft: {
    w: 12,
    h: 10,
    noOutline: true, // lá cỏ 1 px: viền 2 bên sẽ nuốt hết màu lá
    sway: { fromRow: 9, px: 1 },
    draw(p) {
      grassBlades(p, [[2, 5, -1], [4, 8, 0], [5, 6, 1], [7, 9, 0], [8, 5, 1], [10, 6, 1]]);
    },
  },
  flowerTuft: {
    w: 12,
    h: 10,
    noOutline: true,
    sway: { fromRow: 9, px: 1 },
    draw(p) {
      grassBlades(p, [[2, 4, -1], [4, 6, 0], [6, 5, 1], [8, 7, 0], [10, 4, 1]]);
      for (const [x, y, c, l] of [[4, 2, '#fde047', '#fef9c3'], [8, 1, '#f9a8d4', '#fdf2f8'], [6, 4, '#e0f2fe', '#ffffff']]) {
        p.pts([[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]], c);
        p.px(x, y, l);
      }
    },
  },
  // Hoa dại nhiều màu (sau 1.3): tím, trắng nhụy vàng, cam, đỏ — rải cùng bụi cỏ (nhân màu theo vùng), viền đường / bờ suối
  wildflowerTuft: {
    w: 12,
    h: 10,
    noOutline: true,
    sway: { fromRow: 9, px: 1 },
    draw(p) {
      grassBlades(p, [[1, 4, -1], [3, 6, 0], [5, 3, 0], [7, 7, 1], [9, 5, 0], [11, 3, 1]]);
      for (const [x, y, c, l] of [[2, 4, '#a78bfa', '#ede9fe'], [5, 2, '#f8fafc', '#fde047'], [8, 3, '#fb923c', '#fed7aa'], [10, 5, '#f43f5e', '#fecdd3']]) {
        p.pts([[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]], c);
        p.px(x, y, l);
      }
    },
  },
  lantern: {
    w: 11,
    h: 12,
    draw(p) {
      const iron = ['#1c1917', '#292524', '#44403c', '#78716c'];
      p.px(5, 1, iron[2]); // móc treo
      p.rect(3, 2, 5, 1, iron[1]);
      p.rect(2, 3, 7, 1, iron[2]);
      p.px(8, 3, iron[3]);
      p.rect(3, 4, 1, 5, iron[1]); // song sắt trái (tối, khuất nắng)
      p.rect(7, 4, 1, 5, iron[2]);
      p.rect(4, 4, 3, 5, '#a16207'); // kính lúc tắt: hổ phách sẫm
      p.rect(5, 5, 1, 3, '#ca8a04');
      p.rect(3, 9, 5, 1, iron[2]);
      p.rect(4, 10, 3, 1, iron[1]);
    },
  },
  lanternGlow: {
    w: 11,
    h: 12,
    noOutline: true,
    draw(p) {
      p.rect(4, 4, 3, 5, '#f59e0b');
      p.rect(4, 5, 3, 3, '#fbbf24');
      p.rect(5, 5, 1, 3, '#fef3c7'); // lõi lửa
      // quầng sáng: lốm đốm thưa quanh đèn (không alpha mờ)
      p.pts([[1, 4], [0, 6], [1, 8], [9, 4], [10, 6], [9, 8], [3, 11], [7, 11], [2, 10], [8, 10]], '#fcd34d');
    },
  },
  // Hạt không khí (M6, đợt 6B — ambient.js): atlas 8 ô 8×8 theo thứ tự MOTES.cells: lá (2 khung lật), bụi đá, bào tử,
  // khói (nhỏ / vừa / to theo tuổi), tàn lửa. Không viền (hạt nhỏ, viền làm bẩn hình).
  motes: {
    w: 64,
    h: 8,
    noOutline: true,
    draw(p) {
      // 0, 1: lá rụng (nghiêng 2 phía)
      p.pts([[2, 3], [3, 3], [4, 4], [3, 4], [5, 5]], '#c2410c');
      p.pts([[2, 4], [4, 5]], '#7c2d12');
      p.pts([[3, 2]], '#fb923c');
      p.pts([[13, 3], [12, 3], [11, 4], [12, 4], [10, 5]], '#a8743f');
      p.pts([[13, 4], [11, 5]], '#5b3a1e');
      p.pts([[12, 2]], '#d6a35c');
      // 2: bụi đá (2 hạt)
      p.pts([[19, 3], [20, 3]], '#a8a29e');
      p.pts([[19, 4]], '#78716c');
      p.pts([[21, 5]], '#d6d3d1');
      // 3: bào tử tím có quầng lốm đốm
      p.rect(27, 3, 2, 2, '#e9d5ff');
      p.pts([[27, 2], [29, 3], [26, 4], [28, 5]], '#c084fc');
      p.pts([[25, 1], [30, 1], [25, 6], [30, 6]], '#a855f7');
      // 4, 5, 6: khói nhỏ → to
      p.rect(35, 3, 2, 2, '#d6d3d1');
      p.px(36, 3, '#fafaf9');
      p.rect(42, 2, 4, 3, '#d6d3d1');
      p.rect(43, 2, 2, 1, '#fafaf9');
      p.px(42, 4, '#a8a29e');
      p.rect(49, 1, 6, 5, '#d6d3d1');
      p.rect(50, 1, 4, 2, '#fafaf9');
      p.rect(49, 5, 2, 1, '#a8a29e');
      p.clear(49, 1);
      p.clear(54, 1);
      p.clear(54, 5);
      // 7: tàn lửa
      p.px(59, 3, '#fde047');
      p.px(60, 3, '#f97316');
      p.px(59, 4, '#f97316');
    },
  },
  // Lửa trong miệng Lò Rèn (cùng khung 64×56 với forge, chồng khít lên): phát sáng & nhấp nháy ban đêm
  forgeFire: {
    w: 64,
    h: 56,
    noOutline: true,
    draw(p) {
      p.ellipse(32, 49, 7, 5, '#c2410c', (x, y) => y <= 52);
      p.ellipse(32, 50, 5, 3.5, '#f97316', (x, y) => y <= 52);
      p.ellipse(32, 51, 3, 2, '#fde047', (x, y) => y <= 52);
      p.pts([[27, 44], [36, 43], [31, 42], [34, 46]], '#f97316');
    },
  },
  trainingCamp: {
    w: 64,
    h: 56,
    motion: { rect: [31, 2, 41, 11], wave: 1 }, // cờ rêu bay (vùng [x0, y0, x1, y1) pixel)
    draw(p) {
      const canvas = ['#713f12', '#a16207', '#ca8a04', '#eab308'];
      // cột cờ + cờ rêu
      p.rect(29, 3, 2, 9, '#5b3a1e');
      p.px(30, 3, '#7c4a21');
      p.rect(31, 4, 9, 5, '#4d7c0f');
      p.rect(31, 8, 9, 1, '#365314');
      p.rect(38, 4, 2, 4, '#65a30d');
      p.rect(33, 5, 3, 2, '#a3e635');
      // lều vải: nếp vải dọc, cửa lều vén
      for (let y = 10; y <= 34; y++) {
        const half = Math.min(20, 1 + Math.round((y - 10) * 0.8));
        p.rect(30 - half, y, half * 2, 1, canvas[2]);
        p.rect(30 - half, y, Math.round(half * 0.6), 1, canvas[1]);
        p.px(30 + half - 1, y, canvas[3]);
        if (half > 6) for (const k of [0.45, 0.75]) p.px(30 + Math.round(half * k), y, canvas[1]); // nếp vải
      }
      p.rect(10, 34, 40, 1, canvas[0]);
      p.rect(27, 24, 6, 11, '#3f2a17');
      p.pts([[27, 24], [28, 25], [32, 24], [31, 25]], canvas[3]);
      // hàng rào cọc gỗ phía trước
      for (let x = 2; x <= 58; x += 6) {
        p.block(x, 38, 4, 16, ['#3f2410', '#5b3a1e', '#7c4a21', '#9a5f2d']);
        p.rect(x + 1, 36, 2, 2, '#9a5f2d');
        p.px(x + 2, 36, '#c68642');
      }
      p.rect(2, 42, 60, 2, '#5b3a1e');
      p.rect(2, 42, 60, 1, '#7c4a21');
      p.rect(2, 49, 60, 2, '#5b3a1e');
      p.rect(2, 49, 60, 1, '#7c4a21');
      // hình nộm rơm tập đánh (bên trái)
      p.rect(10, 22, 2, 16, '#6b4226');
      p.rect(5, 25, 12, 2, '#6b4226');
      p.orb(11, 20, 3.5, 3.5, ['#a8843e', '#c9a35a', '#e2c48a', '#f3e0b5']);
      p.block(8, 27, 6, 8, ['#a8843e', '#c9a35a', '#e2c48a', '#f3e0b5']);
      p.rect(8, 30, 6, 1, '#7c4a21');
      p.rect(10, 31, 2, 2, '#b91c1c'); // hồng tâm
      p.px(12, 19, '#5b3a1e');
      // giá vũ khí (bên phải): giáo, kiếm, cung
      p.rect(46, 34, 14, 2, '#5b3a1e');
      p.rect(46, 34, 14, 1, '#7c4a21');
      p.rect(48, 16, 1, 20, '#8b5a2b');
      p.rect(47, 13, 3, 3, '#9ca3af');
      p.px(48, 12, '#e5e7eb');
      p.rect(52, 21, 1, 12, '#d1d5db');
      p.px(52, 20, '#f3f4f6');
      p.rect(51, 31, 3, 1, '#a16207');
      p.rect(56, 18, 1, 16, '#78350f');
      p.pts([[57, 19], [58, 21], [58, 30], [57, 32]], '#78350f');
      p.pts([[4, 53], [20, 52], [40, 53], [58, 52], [14, 13]], '#84cc16');
    },
  },
  // Vườn Nấm theo lượng còn lại (ENTITIES.mushroomGarden.stockSprites): mầm → nấm vừa → cụm nấm chín (đốm mũ phát sáng)
  mushroomSprout: {
    w: 32,
    h: 24,
    draw(p) {
      mushroomBed(p);
      for (const [x, y] of [[8, 16], [15, 15], [22, 16], [26, 18], [12, 18], [19, 18]]) {
        p.rect(x, y, 1, 2, '#d6d3d1');
        p.rect(x - 1, y - 1, 2, 1, '#b91c1c');
        p.px(x, y - 1, '#ef4444');
      }
      p.pts([[5, 17], [6, 16], [28, 17], [17, 19]], '#65a30d'); // lá rêu non
    },
  },
  mushroomGrowing: {
    w: 32,
    h: 24,
    draw(p) {
      mushroomBed(p);
      for (const [x, y, cap] of [[9, 12, MUSH_RED], [16, 10, MUSH_RED], [23, 12, MUSH_ORANGE], [13, 15, MUSH_ORANGE], [20, 15, MUSH_RED]]) {
        mushroom(p, x, y, 2.5, 2, 3, cap);
      }
      p.pts([[5, 17], [28, 17], [19, 19]], '#65a30d');
    },
  },
  mushroomGarden: {
    w: 32,
    h: 24,
    draw(p) {
      mushroomBed(p);
      for (const [x, y, cap] of [[8, 9, MUSH_RED], [16, 6, MUSH_RED], [24, 9, MUSH_ORANGE], [12, 13, MUSH_ORANGE], [21, 13, MUSH_RED]]) {
        mushroom(p, x, y, 3.5, 3, 4, cap, true);
      }
    },
  },

  // ----- Hiệu ứng vẽ sẵn (fx.js) -----
  emoteAlert: {
    w: 16,
    h: 16,
    draw(p) {
      bubble(p);
      p.rect(7, 3, 2, 4, '#ef4444');
      p.px(8, 3, '#fca5a5');
      p.rect(7, 6, 2, 1, '#b91c1c');
      p.rect(7, 8, 2, 2, '#ef4444');
      p.px(7, 9, '#b91c1c');
    },
  },
  emoteHeart: {
    w: 16,
    h: 16,
    draw(p) {
      bubble(p);
      const rows = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
      rows.forEach((row, j) => [...row].forEach((ch, i) => ch === 'X' && p.px(5 + i, 3 + j, i < 2 || j >= 3 ? '#be123c' : '#f43f5e')));
      p.pts([[9, 4], [10, 4], [9, 5]], '#fecdd3');
    },
  },
  emoteSleep: {
    w: 16,
    h: 16,
    draw(p) {
      const big = ['XXXXX', '...X.', '..X..', '.X...', 'XXXXX'];
      big.forEach((row, j) => [...row].forEach((ch, i) => ch === 'X' && p.px(2 + i, 9 + j, j === 4 || i === 0 ? '#60a5fa' : '#dbeafe')));
      const small = ['XXX', '.X.', 'XXX'];
      small.forEach((row, j) => [...row].forEach((ch, i) => ch === 'X' && p.px(9 + i, 4 + j, j === 2 ? '#60a5fa' : '#dbeafe')));
      p.px(13, 1, '#dbeafe');
    },
  },
  trailArc0: { w: 24, h: 24, noOutline: true, draw: (p) => trailArc(p, 0) },
  trailArc1: { w: 24, h: 24, noOutline: true, draw: (p) => trailArc(p, 1) },
  trailArc2: { w: 24, h: 24, noOutline: true, draw: (p) => trailArc(p, 2) },
  trailStab0: { w: 24, h: 24, noOutline: true, draw: (p) => trailStab(p, 0) },
  trailStab1: { w: 24, h: 24, noOutline: true, draw: (p) => trailStab(p, 1) },
  trailStab2: { w: 24, h: 24, noOutline: true, draw: (p) => trailStab(p, 2) },
  // Mảnh ván gỗ vụn khi Hàng Rào vỡ
  debrisPlank: {
    w: 10,
    h: 6,
    draw(p) {
      p.block(1, 1, 8, 3, ['#3f2a17', '#7c4a21', '#a8713a', '#d6a565']);
      p.px(4, 2, '#5b3a1e'); // vân gỗ
      p.clear(8, 3);
    },
  },
  // Vết chiến trường (decal mặt đất, createScarDecal): không viền, tự vẽ mép tối / sáng
  scarCrack: { w: 96, h: 96, noOutline: true, draw: scarCrack },
  scarScorch: { w: 128, h: 128, noOutline: true, draw: (p) => scarScorch(p, 128, FX.scars.scorch.angleDeg) },
  // Tia lửa búa gõ đe Lò Rèn (lớp phát sáng chồng khung 64×56 của forge, chỉ chớp theo nhịp — ENTITIES.forge.glows.pulse)
  anvilSpark: {
    w: 64,
    h: 56,
    noOutline: true,
    draw(p) {
      p.rect(8, 46, 10, 1, '#fde68a'); // mặt đe lóe sáng
      p.pts([[13, 45], [12, 45], [14, 45], [13, 44]], '#fffbeb');
      p.pts([[11, 43], [16, 43], [10, 41], [17, 41], [15, 39], [19, 44], [8, 44]], '#fde047');
      p.pts([[9, 39], [12, 38], [18, 38], [20, 41], [6, 42], [21, 45]], '#fb923c');
    },
  },

  // ----- Cổ Vật Tinh Thạch -----
  // Cọc Tiêu Hồi Phục (phím E): cọc gỗ sồi quấn đai đồng, cắm xuống đất, đỉnh gắn tinh thể lam ngọc phát sáng
  relicTotem: {
    w: 14,
    h: 30,
    draw(p) {
      const oak = ['#3b2414', '#5c3a1e', '#8b5a2b', '#b07a45'];
      const copper = ['#7c2d12', '#c2410c', '#ea580c', '#fdba74'];
      const stone = ['#292524', '#57534e', '#78716c', '#a8a29e'];
      p.block(3, 26, 8, 3, stone, { top: true }); // đất đá đắp quanh chân cọc
      p.block(5, 13, 4, 14, oak); // thân cọc
      p.rect(5, 17, 4, 2, copper[1]); // đai đồng
      p.rect(5, 17, 4, 1, copper[2]);
      p.px(8, 17, copper[3]);
      p.rect(5, 22, 4, 1, copper[1]);
      p.px(8, 22, copper[2]);
      p.pts([[6, 20], [7, 24]], oak[0]); // vân gỗ
      p.rect(4, 12, 6, 2, oak[2]); // ngàm giữ tinh thể
      p.rect(4, 12, 2, 2, oak[1]);
      p.px(9, 12, oak[3]);
      crystal(p, 7, 1, 11, (y) => (y <= 4 ? y * 0.7 + 0.5 : (12 - y) * 0.42 + 0.5), ['#0f766e', '#14b8a6', '#5eead4', '#ccfbf1']);
      p.pts([[3, 26], [10, 27]], '#4d7c3a'); // rêu
    },
  },

  // ----- Bệ Đá Cổ & Trụ Ánh Sáng -----
  pedestal: {
    w: 48,
    h: 48,
    draw(p) {
      drawPedestal(p, 0);
    },
  },
  tower: {
    w: 48,
    h: 64,
    motion: { rect: [12, 0, 37, 16], bob: 1 }, // tinh thể lơ lửng: cách đầu cột 1 px, nhích xuống 1 px nửa chu kỳ
    draw(p) {
      drawPedestal(p, 16);
      // cột đá có rune phát sáng
      p.block(19, 18, 10, 24, ['#57534e', '#78716c', '#a8a29e', '#d6d3d1']);
      p.rect(17, 17, 14, 2, '#57534e');
      p.rect(17, 17, 14, 1, '#a8a29e');
      p.glow(() => {
        for (const y of [24, 30, 36]) {
          p.rect(23, y, 2, 2, '#22d3ee');
          p.px(24, y, '#cffafe');
          p.pts([[22, y], [25, y + 1]], '#67e8f9');
        }
      });
      // tinh thể lớn
      crystal(p, 24, 0, 13, (y) => (y <= 5 ? y * 1.1 + 1.5 : (14 - y) * 0.75 + 0.5), ['#0891b2', '#67e8f9', '#a5f3fc', '#ecfeff']);
    },
  },
};

// Vườn Nấm: luống đất (nắng từ phải → mép phải sáng) và một cây nấm: mũ nửa elip [tối, bóng, nền, sáng], thân ngà.
// spots = true: đốm trắng trên mũ phát sáng nhẹ khi hậu kỳ bật (nấm chín, sẵn sàng thu hoạch).
const MUSH_RED = ['#7f1d1d', '#b91c1c', '#dc2626', '#f87171'];
const MUSH_ORANGE = ['#7c2d12', '#c2410c', '#ea580c', '#fb923c'];
function mushroomBed(p) {
  p.ellipse(16, 19, 15, 5, '#3f2a17');
  p.ellipse(16.5, 18.5, 13, 4, '#57412a');
  p.ellipse(19, 18, 8, 2.2, '#6b4f33');
  p.pts([[6, 20], [12, 21], [24, 21], [9, 18]], '#2a1b0e');
}
function mushroom(p, cx, top, rx, ry, stemH, [dark, shade, base, light], spots = false) {
  const capY = Math.round(top + ry); // hàng ngay dưới mũ
  p.rect(cx - 1, capY, 2, stemH, '#e7e5e4');
  p.rect(cx - 1, capY, 1, stemH, '#a8a29e');
  p.rect(cx - 1, capY, 2, 1, '#78716c'); // bóng mũ đổ xuống thân
  const cap = (x, y) => y < capY;
  p.ellipse(cx, capY, rx + 0.5, ry + 0.6, shade, cap);
  p.ellipse(cx + 0.5, capY - 0.4, rx, ry, base, cap);
  p.ellipse(cx + rx * 0.45, capY - ry * 0.6, rx * 0.45, ry * 0.4, light, cap);
  p.rect(Math.round(cx - rx), capY - 1, Math.round(rx), 1, dark); // vành dưới mũ bên trái khuất nắng
  if (spots) {
    p.glow(() => {
      p.pts([[cx, capY - Math.round(ry) - 0], [cx + 2, capY - 2], [cx - 2, capY - 2]], '#fef9c3');
    });
  }
}

// Một cây nấm: mũ vòm dẹt (ramp = [tối, bóng, nền, sáng]) có hàng phiến dưới mũ, thân kem từ capBottom xuống stemBottom.
const MUSH_STEM = ['#8a7f72', '#b8ad9c', '#e4dccb', '#f7f2e6'];
function bigMushroom(p, cx, capBottom, rx, ry, stemHalf, stemBottom, ramp, gill, glowGills) {
  const stem = MUSH_STEM;
  p.block(cx - stemHalf, capBottom, stemHalf * 2, stemBottom - capBottom, stem);
  p.rect(cx - stemHalf, capBottom, stemHalf * 2, 1, stem[0]); // bóng mũ đổ xuống thân
  p.orb(cx, capBottom - ry * 0.55, rx, ry, ramp, (x, y) => y < capBottom);
  p.rect(Math.round(cx - rx) + 1, capBottom - 2, Math.round(rx * 2) - 1, 2, ramp[1]); // mép dưới mũ
  p.rect(Math.round(cx - rx) + 1, capBottom - 2, 2, 1, ramp[0]);
  const paintGills = () => {
    for (let x = Math.round(cx - rx) + 3; x < cx + rx - 1; x += 2) p.px(x, capBottom - 1, gill);
  };
  if (glowGills) p.glow(paintGills);
  else paintGills();
}

// Cụm Nấm Khổng Lồ 44×50: 1 cây lớn mũ dẹt rộng, 1 cây vừa phía sau bên trái, 1 cây con bên phải, rêu quanh gốc.
// decorate(cx, cy, rx): vẽ thêm hoa văn lên mũ (cy ≈ giữa mũ). glowGills: phiến dưới mũ phát quang (nấm xanh ngọc).
function giantMushroom(p, ramp, decorate, glowGills = false) {
  const gill = glowGills ? '#99f6e4' : MUSH_STEM[1];
  p.ellipse(22, 48, 19, 2.2, '#2c4420'); // rêu quanh gốc
  p.ellipse(23, 47.5, 15, 1.5, '#3a5a26');
  bigMushroom(p, 9, 30, 8, 5, 2, 48, ramp, gill, glowGills); // cây vừa, phía sau bên trái
  decorate(9, 26, 0.45);
  bigMushroom(p, 23, 21, 19, 9, 4, 48, ramp, gill, glowGills); // cây lớn
  p.rect(19, 44, 8, 3, MUSH_STEM[2]); // chân loe
  p.rect(19, 44, 2, 3, MUSH_STEM[1]);
  p.rect(19, 47, 8, 1, MUSH_STEM[0]);
  p.rect(20, 27, 6, 2, MUSH_STEM[1]); // vòng khoen
  p.rect(21, 27, 4, 1, MUSH_STEM[3]);
  decorate(23, 14, 1);
  bigMushroom(p, 36, 42, 5, 3, 1, 48, ramp, gill, glowGills); // cây con bên phải
}

// ---------- Hiệu ứng vẽ sẵn (fx.js / world.js): bong bóng biểu cảm, vệt chém, mảnh vụn, vết chiến trường ----------

// Bong bóng nói 16×16: nền trắng ngà, bóng trái-dưới, đuôi trái-dưới chỉ xuống đầu nhân vật
function bubble(p) {
  p.rect(2, 1, 12, 10, '#f1f5f9');
  p.rect(2, 2, 1, 8, '#cbd5e1');
  p.rect(3, 10, 10, 1, '#cbd5e1');
  p.rect(13, 2, 1, 8, '#ffffff');
  p.clear(2, 1);
  p.clear(13, 1);
  p.clear(2, 10);
  p.clear(13, 10);
  p.rect(5, 11, 3, 1, '#cbd5e1');
  p.rect(5, 12, 2, 1, '#cbd5e1');
  p.px(5, 13, '#94a3b8');
}

// Vệt chém cong (đòn chém): cung tròn quét từ trên xuống bên phải; đầu cung (mép đang chém) dày, đuôi mảnh lốm đốm.
// frame 0 → 2: đang vung, trọn vệt, tàn. Trắng để fx.js nhân màu theo bậc vũ khí.
function trailArc(p, frame) {
  const [from, to] = [[-80, -15], [-80, 75], [10, 75]][frame];
  const cx = 5;
  const cy = 12;
  const outer = 11.5;
  for (let y = 0; y < 24; y++) {
    for (let x = 0; x < 24; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const r = Math.hypot(dx, dy);
      const a = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (a < from || a > to) continue;
      const u = (a - from) / (to - from); // 0 đuôi → 1 đầu
      const thick = frame === 2 ? 1 + u * 2 : 1.5 + u * 4.5;
      if (r > outer || r < outer - thick) continue;
      if (u < 0.35 && (x + y) % 2 === 1) continue; // đuôi lốm đốm (không mờ alpha)
      p.px(x, y, r > outer - 1.2 ? '#ffffff' : '#d4d4d8');
    }
  }
}

// Vệt đâm (đòn giáo): luồng thẳng sang phải giữa khung 24×24 (cùng cỡ vệt chém), mũi sáng nhọn; tàn thành vạch đứt.
function trailStab(p, frame) {
  if (frame === 0) {
    p.rect(3, 11, 9, 2, '#d4d4d8');
    p.rect(8, 11, 4, 2, '#ffffff');
    p.px(12, 11, '#ffffff');
  } else if (frame === 1) {
    for (let x = 1; x < 9; x += 2) p.px(x, 12, '#d4d4d8');
    p.rect(9, 11, 11, 2, '#d4d4d8');
    p.rect(13, 11, 7, 1, '#ffffff');
    p.rect(20, 10, 2, 4, '#ffffff');
    p.rect(22, 11, 1, 2, '#ffffff');
    p.pts([[16, 9], [18, 14]], '#d4d4d8');
  } else {
    for (let x = 9; x < 22; x += 3) p.rect(x, 11 + (x % 2), 2, 1, '#d4d4d8');
    p.px(22, 11, '#ffffff');
  }
}

// Bộ số giả ngẫu nhiên cố định cho hình vẽ (vết nứt, vết cháy luôn giống nhau)
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Vết nứt đá sau cú đập đất (nhìn từ trên xuống): hố lõm có gờ đá vỡ, vài đường nứt răng cưa tỏa ra và rẽ nhánh,
// mép nứt hắt sáng phía phải (nắng từ phải).
function scarCrack(p) {
  const rand = seeded(7);
  const c = 48;
  const crack = (x, y, a, len, w) => {
    for (let k = 0; k < len; k++) {
      a += (rand() - 0.5) * 0.9;
      x += Math.cos(a);
      y += Math.sin(a);
      const ww = k < len * 0.35 ? w : 1;
      p.rect(Math.round(x), Math.round(y), ww, ww, '#1c1917');
      p.px(Math.round(x) + ww, Math.round(y), '#57534e');
      if (k > 4 && k < len - 4 && rand() < 0.07 && len > 10) crack(x, y, a + (rand() < 0.5 ? -1 : 1) * 0.9, len * 0.4, 1);
    }
  };
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rand() * 0.6;
    crack(c + Math.cos(a) * 6, c + Math.sin(a) * 5, a, 14 + rand() * 18, 2);
  }
  // hố giữa: gờ đá sáng phải / tối trái, lòng hố tối
  p.ellipse(c, c, 9, 7.5, '#57534e');
  p.ellipse(c + 1, c - 0.5, 8, 6.5, '#78716c');
  p.ellipse(c - 0.5, c + 0.5, 6.5, 5, '#44403c');
  p.ellipse(c - 1, c + 1, 4.5, 3.5, '#292524');
  p.pts([[c + 6, c - 4], [c + 7, c - 2], [c + 4, c - 5]], '#a8a29e');
  for (let i = 0; i < 10; i++) {
    const a = rand() * Math.PI * 2;
    const r = 10 + rand() * 6;
    const x = Math.round(c + Math.cos(a) * r);
    const y = Math.round(c + Math.sin(a) * r * 0.85);
    p.rect(x, y, 2, 1, '#78716c'); // đá vụn văng ra
    p.px(x + 1, y, '#a8a29e');
  }
}

// Vết cháy tím sau tia quét (nhìn từ trên xuống): quạt hướng lên trên texture, tâm ở giữa (như createGroundFan).
// Các vệt cháy tỏa theo tia từ gốc ra mép quạt (lõi tối, mép tím), đứt quãng; vài tàn tím sáng (bắt Bloom).
function scarScorch(p, w, angleDeg) {
  const rand = seeded(11);
  const c = w / 2;
  const half = (angleDeg * Math.PI) / 360;
  const rays = 11;
  for (let i = 0; i < rays; i++) {
    let a = -half * 0.9 + (i / (rays - 1)) * half * 1.8 + (rand() - 0.5) * 0.08;
    let r = 4 + rand() * 6;
    const end = c * (0.55 + rand() * 0.4);
    while (r < end) {
      a += (rand() - 0.5) * 0.03;
      const x = Math.round(c + Math.sin(a) * r);
      const y = Math.round(c - Math.cos(a) * r);
      const thick = r < end * 0.6 && rand() < 0.7;
      if (rand() < 0.88) {
        p.px(x, y, '#1e1030');
        if (thick) p.px(x + 1, y, '#3b0764');
        if (rand() < 0.25) p.px(x - 1, y, '#581c87');
      }
      r += 1;
    }
  }
  // sém lốm đốm quanh gốc quạt
  for (let i = 0; i < 70; i++) {
    const a = (rand() * 2 - 1) * half;
    const r = 3 + rand() * rand() * c * 0.5;
    p.px(Math.round(c + Math.sin(a) * r), Math.round(c - Math.cos(a) * r), i % 3 ? '#2e1065' : '#4c1d95');
  }
  for (let i = 0; i < 22; i++) {
    const a = (rand() * 2 - 1) * half * 0.85;
    const r = 8 + rand() * (c * 0.8);
    const x = Math.round(c + Math.sin(a) * r);
    const y = Math.round(c - Math.cos(a) * r);
    p.glow(() => p.px(x, y, i % 3 ? '#a855f7' : '#e9d5ff'));
  }
}

// Rương (Chiến Lợi Phẩm / Sương Mù), c: bảng màu
function drawChest(p, c) {
  // thân rương: ván ngang, mặt phải sáng
  p.rect(4, 13, 24, 12, c.body);
  p.rect(4, 13, 3, 12, c.shade);
  p.rect(26, 14, 2, 10, c.top);
  p.rect(4, 18, 24, 1, c.shade);
  p.rect(4, 24, 24, 1, c.rim);
  // nắp cong có khối
  p.ellipse(16, 12, 12, 6, c.lid, (x, y) => y <= 12);
  p.ellipse(16, 12, 12, 6, c.shade, (x, y) => y <= 12 && x < 9);
  p.ellipse(19, 9, 6, 2, c.top, (x, y) => y <= 9);
  p.rect(4, 11, 24, 2, c.rim);
  p.rect(4, 11, 24, 1, c.lid);
  // đai kim loại + ổ khóa
  for (const x of [7, 23]) {
    p.rect(x, 6, 2, 19, c.band);
    p.rect(x + 1, 6, 1, 19, c.lock);
  }
  p.block(14, 12, 4, 5, [c.band, c.band, c.lock, '#ffffff'], { top: true });
  p.rect(15, 14, 2, 2, '#3f2410');
  // ánh sáng lọt qua khe nắp + rêu
  p.rect(10, 12, 3, 1, c.glow);
  p.rect(19, 12, 3, 1, c.glow);
  p.px(20, 13, c.glow);
  p.pts([[5, 24], [12, 24], [26, 23], [11, 7], [21, 6]], '#4d7c3a');
}

// Cục quặng nhỏ (icon 16x16). c = [tối, vừa, sáng]
function oreChunk(p, c) {
  p.ellipse(8, 10, 5.5, 4.5, '#57534e');
  p.ellipse(7, 9, 3.5, 2.5, '#78716c');
  p.rect(6, 6, 3, 4, c[1]);
  p.rect(9, 8, 3, 3, c[0]);
  p.px(6, 6, c[2]);
  p.px(10, 8, c[2]);
}

// Mỏ quặng: tảng đá lớn có tinh thể nhô lên. c = [tối, vừa, sáng]
function oreMine(p, c) {
  const bottom = (x, y) => y <= 30;
  p.orb(16, 22, 14, 9, ['#1c1917', '#44403c', '#57534e', '#78716c'], bottom);
  // các cụm tinh thể: mặt trái tối, mặt phải sáng, đỉnh nhọn
  p.glow(() => {
    for (const [x, top, h] of [[8, 13, 8], [14, 7, 13], [20, 10, 10], [25, 16, 6]]) {
      p.rect(x, top, 2, h, c[0]);
      p.rect(x + 2, top, 2, h, c[1]);
      p.rect(x + 2, top + 1, 1, h - 3, c[2]);
      p.px(x + 1, top - 1, c[0]);
      p.px(x + 2, top - 1, c[1]);
      p.px(x + 2, top - 2, c[2]);
    }
  });
  p.pts([[6, 24], [27, 25], [18, 26], [11, 27]], c[1]);
  p.pts([[5, 19], [24, 21], [4, 22]], '#4d7c3a');
}

// Bệ đá cổ dùng chung cho 'pedestal' (bệ trống) và 'tower' (bệ có trụ). oy: dịch xuống bao nhiêu px.
function drawPedestal(p, oy) {
  const stone = ['#292524', '#57534e', '#78716c', '#a8a29e'];
  stoneWall(p, 4, 38 + oy, 40, 10, stone, 9, 4);
  p.rect(4, 38 + oy, 40, 1, stone[3]);
  stoneWall(p, 10, 31 + oy, 28, 7, stone, 6, 6);
  p.rect(10, 31 + oy, 28, 1, '#d6d3d1');
  p.block(20, 27 + oy, 8, 4, ['#1c1917', '#292524', '#44403c', '#57534e'], { top: true });
  for (const x of [8, 14, 34, 40]) p.px(x, 43 + oy, '#22d3ee'); // rune cổ
  for (const x of [15, 24, 32]) p.px(x, 34 + oy, '#22d3ee');
  p.pts([[5, 38], [6, 38], [11, 31], [12, 31], [36, 31], [42, 38]].map(([x, y]) => [x, y + oy]), '#4d7c3a');
}

// ---------- Texture & mesh ----------

const textureCache = new Map();
const alphaCache = new Map(); // name → { w, h, data } để raycast bỏ qua pixel trong suốt
const glowCache = new Map(); // name → texture chỉ chứa điểm ảnh tinh thể (hậu kỳ bloom)
const geometryCache = new Map();
const sharedMaterials = new Map();
const billboards = [];

export function applyPixelRules(texture) {
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  return texture;
}

export function getTexture(name) {
  if (textureCache.has(name)) return textureCache.get(name);
  const def = SPRITES[name];
  const canvas = document.createElement('canvas');
  canvas.width = def.w;
  canvas.height = def.h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const mask = new Uint8Array(def.w * def.h);
  def.draw(painter(ctx, mask));
  if (!def.noOutline) addOutline(ctx, def.w, def.h); // lớp phát sáng chồng lên sprite khác thì không viền
  const img = ctx.getImageData(0, 0, def.w, def.h);
  alphaCache.set(name, { w: def.w, h: def.h, data: img.data });
  const texture = applyPixelRules(new THREE.CanvasTexture(canvas));
  textureCache.set(name, texture);
  // Ảnh phát sáng (hậu kỳ bloom): chỉ giữ điểm ảnh tinh thể đã đánh dấu. Sprite có khung diễn hoạt thì bỏ (mask chỉ khớp khung đầu).
  // Sprite có khung chỉ có ảnh phát sáng khi khai báo frames.glow (ảnh phát sáng từng khung đổi theo khung, xem getFrames).
  if ((!def.frames || def.frames.glow) && mask.includes(1)) glowCache.set(name, imageTexture(glowImage(img, mask)));
  return texture;
}

// Ảnh phát sáng: chỉ giữ điểm ảnh đặc đã đánh dấu p.glow (mask), còn lại trong suốt.
function glowImage(img, mask) {
  const glow = new ImageData(img.width, img.height);
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i] || img.data[i * 4 + 3] < 128) continue;
    for (let c = 0; c < 4; c++) glow.data[i * 4 + c] = img.data[i * 4 + c];
  }
  return glow;
}

function imageTexture(img) {
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  canvas.getContext('2d').putImageData(img, 0, 0);
  return applyPixelRules(new THREE.CanvasTexture(canvas));
}

// Ảnh phát sáng của sprite (null nếu sprite không có tinh thể đánh dấu)
function getGlowTexture(name) {
  getTexture(name);
  return glowCache.get(name) ?? null;
}

// ---------- Khung hình diễn hoạt (M6 đợt 6D) ----------
// Mỗi sprite đơn vị khai báo frames: { kind: 'humanoid' | 'beast', … }. Khung người vẽ lại từ cùng hàm draw() với tư thế
// POSE (chân, tay, dụng cụ); khung quái (trừ khung đánh khai báo attack.posed) và các khung chết là phép dời / xoay / lật ô pixel trên ảnh đã có viền, nên vẫn
// sắc nét và đúng luật vẽ. Mọi khung cùng kích thước ảnh gốc; khung đứng đầu tiên chính là getTexture(name).

function frameCanvas(name, pose, glowMask = null) {
  const def = SPRITES[name];
  const canvas = document.createElement('canvas');
  canvas.width = def.w;
  canvas.height = def.h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  POSE = pose;
  try {
    def.draw(painter(ctx, glowMask));
  } finally {
    POSE = null;
  }
  if (!def.noOutline) addOutline(ctx, def.w, def.h);
  return ctx.getImageData(0, 0, def.w, def.h);
}

function blankLike(img) {
  return new ImageData(img.width, img.height);
}

function copyPx(dst, di, src, si) {
  dst.data[di] = src.data[si];
  dst.data[di + 1] = src.data[si + 1];
  dst.data[di + 2] = src.data[si + 2];
  dst.data[di + 3] = src.data[si + 3];
}

// Dời vùng rect [x0, y0, x1, y1) đi (dx, dy) px. smear: chỗ trống kéo dài mép vùng (thân kéo giãn) thay vì trong suốt.
function shiftRegion(img, [x0, y0, x1, y1], dx, dy, smear = false) {
  const out = new ImageData(new Uint8ClampedArray(img.data), img.width, img.height);
  const w = img.width;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      let sx = x - dx;
      let sy = y - dy;
      const di = (y * w + x) * 4;
      if (sx < x0 || sx >= x1 || sy < y0 || sy >= y1) {
        if (!smear) {
          out.data.fill(0, di, di + 4);
          continue;
        }
        sx = Math.min(x1 - 1, Math.max(x0, sx));
        sy = Math.min(y1 - 1, Math.max(y0, sy));
      }
      copyPx(out, di, img, (sy * w + sx) * 4);
    }
  }
  return out;
}

// Dời ảnh sao cho hàng có pixel thấp nhất chạm đáy khung và giữa theo chiều ngang (sau khi xoay / lật).
function groundAlign(img) {
  const { width: w, height: h, data } = img;
  let minX = w;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] < 128) continue;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }
  if (maxY < 0) return img;
  const dx = Math.round((w - 1) / 2 - (minX + maxX) / 2);
  return shiftRegion(img, [0, 0, w, h], dx, h - 1 - maxY);
}

// Xoay quanh tâm ảnh theo góc angle (rad, âm = ngả ra sau khi nhìn quay phải), lấy mẫu ô gần nhất, rồi chạm đáy.
function rotateImg(img, angle) {
  const { width: w, height: h } = img;
  const out = blankLike(img);
  const cx = w / 2;
  const cy = h / 2;
  const c = Math.cos(-angle);
  const sn = Math.sin(-angle);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const rx = x + 0.5 - cx;
      const ry = y + 0.5 - cy;
      const sx = Math.floor(cx + rx * c - ry * sn);
      const sy = Math.floor(cy + rx * sn + ry * c);
      if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
      copyPx(out, (y * w + x) * 4, img, (sy * w + sx) * 4);
    }
  }
  return groundAlign(out);
}

function flipVertical(img) {
  const { width: w, height: h } = img;
  const out = blankLike(img);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) copyPx(out, (y * w + x) * 4, img, ((h - 1 - y) * w + x) * 4);
  return groundAlign(out);
}

// Nén chiều cao còn 1/2 (bỏ hàng lẻ) rồi chạm đáy — đống đá vụn.
function crumble(img) {
  const { width: w, height: h } = img;
  const out = blankLike(img);
  for (let y = 0; y < h; y++) {
    const sy = y * 2 - (h - 1);
    if (sy < 0) continue;
    for (let x = 0; x < w; x++) copyPx(out, (y * w + x) * 4, img, (sy * w + x) * 4);
  }
  return groundAlign(out);
}

// Khung chết: khuỵu (nửa trên sụp xuống), ngã, nằm / lật / vỡ.
function deathFrames(base, waist, style) {
  const { width: w } = base;
  const kneel = shiftRegion(base, [0, 0, w, waist], 0, Math.max(2, Math.round(base.height * 0.08)));
  if (style === 'flip') return [kneel, rotateImg(base, -Math.PI / 4), flipVertical(base)]; // bọ lật ngửa
  if (style === 'crumble') return [kneel, shiftRegion(base, [0, 0, w, waist], 0, Math.round(base.height * 0.18)), crumble(kneel)];
  return [kneel, rotateImg(kneel, -Math.PI / 4), rotateImg(base, -Math.PI / 2)];
}

function humanoidFrames(name, def, swing) {
  const base = frameCanvas(name, null);
  const step = (pose) => frameCanvas(name, pose);
  const rise = (img) => shiftRegion(img, [0, 0, def.w, 25], 0, -1); // khung chụm chân: thân nhô lên 1 px
  const sets = {
    idle: [base, shiftRegion(base, [0, 0, def.w, 16], 0, 1)], // đầu hạ 1 px khi thở ra
    walk: [step({ lLeg: 2, lArm: -1 }), rise(base), step({ rLeg: 2, lArm: 1 }), rise(base)],
    death: deathFrames(base, 25, 'fall'),
  };
  const sw = swing && ANIM.swings[swing];
  sets.attack = sw ? sw.frames.map((f) => frameCanvas(name, { fist: f.fist })) : [base, base, base];
  if (def.frames.work) {
    const carry = { carry: true };
    sets.carry = [frameCanvas(name, { ...carry, lLeg: 1 }), rise(frameCanvas(name, carry)), frameCanvas(name, { ...carry, rLeg: 1 }), rise(frameCanvas(name, carry))];
    // 3 khung: gồng (giơ cao sau đầu), ra đòn (bổ xuống trước), thu (đưa ngang)
    const swingTool = [{ fist: [20, 12], dir: [-0.5, -1] }, { fist: [25, 21], dir: [1, 0.7] }, { fist: [24, 16], dir: [1, -0.5] }];
    for (const kind of ['axe', 'pick', 'sickle']) {
      sets[`work_${kind}`] = swingTool.map(({ fist, dir }) => frameCanvas(name, { fist, tool: { kind, dir } }));
    }
  }
  return sets;
}

// Khung quái: mỗi khung là { img, glow } — glow (ảnh phát sáng Bloom, chỉ khi frames.glow) chịu đúng phép dời như img;
// khung chết không phát sáng (xoay / lật / kéo chạm đất làm lệch mask).
function beastFrames(name, def) {
  const f = def.frames;
  const { w, h } = def;
  const layer = (pose) => {
    const mask = f.glow ? new Uint8Array(w * h) : null;
    const img = frameCanvas(name, pose, mask);
    return { img, glow: mask ? glowImage(img, mask) : null };
  };
  const map = (src, fn) => ({ img: fn(src.img), glow: src.glow && fn(src.glow) });
  const base = layer(null);
  const lift = (half) => map(base, (im) => shiftRegion(im, half === 0 ? [0, f.legRow, w >> 1, h] : [w >> 1, f.legRow, w, h], 0, -f.lift));
  const plant = f.heavy ? map(base, (im) => shiftRegion(im, [0, 0, w, f.legRow], 0, 1, true)) : base;
  const a = f.attack;
  // attack.posed: khung đánh (0 gồng, 1 ra đòn) vẽ lại bằng draw() với POSE = { attack: i } (vd. Nhện ngẩng đầu nhả tơ,
  // tinh thể Bọ Nổ phình sáng) rồi vẫn dời theo windup / strike; khung khác dời thẳng từ ảnh đứng.
  const posed = (i) => (a.posed?.includes(i) ? layer({ attack: i }) : base);
  return {
    idle: [base, map(base, (im) => (f.sway ? shiftRegion(im, [0, 0, w, f.sway], 1, 0, true) : shiftRegion(im, [0, 0, w, f.legRow], 0, 1)))],
    walk: [lift(0), plant, lift(1), plant],
    attack: [map(posed(0), (im) => shiftRegion(im, a.rect, ...a.windup, true)), map(posed(1), (im) => shiftRegion(im, a.rect, ...a.strike, true)), base],
    death: deathFrames(base.img, f.legRow, f.death).map((img) => ({ img, glow: null })),
  };
}

const frameCache = new Map();

// Bộ khung của sprite đơn vị: { idle: [2], walk: [4], attack: [3], death: [3] } (+ dân: carry [4], work_axe / work_pick /
// work_sickle [3]) — mỗi phần tử là texture; khung đứng đầu là getTexture(name). swing: kiểu ra đòn (ENTITIES.swing).
// Không có frames → null (sprite không diễn hoạt theo khung).
export function getFrames(name, swing = null) {
  const key = `${name}|${swing ?? ''}`;
  if (frameCache.has(key)) return frameCache.get(key);
  const def = SPRITES[name];
  if (!def.frames) {
    frameCache.set(key, null);
    return null;
  }
  const sets = def.frames.kind === 'humanoid' ? humanoidFrames(name, def, swing) : beastFrames(name, def);
  const base = getTexture(name);
  const out = {};
  const glow = {}; // frames.glow: ảnh phát sáng từng khung (cùng chỉ số), combat.js đổi uGlowMap cùng lúc đổi map
  for (const [set, frames] of Object.entries(sets)) {
    const pairs = frames.map((fr) => (fr instanceof ImageData ? { img: fr, glow: null } : fr));
    out[set] = pairs.map(({ img }, i) => (set === 'idle' && i === 0 ? base : imageTexture(img)));
    glow[set] = pairs.map((pr, i) => (set === 'idle' && i === 0 ? getGlowTexture(name) : pr.glow && imageTexture(pr.glow)) ?? NO_GLOW);
  }
  if (def.frames.glow) Object.defineProperty(out, 'glow', { value: glow }); // không liệt kê như một bộ khung
  frameCache.set(key, out);
  return out;
}

// true nếu điểm trúng (uv từ Raycaster) rơi vào pixel đặc của sprite.
export function isOpaqueAt(mesh, uv) {
  const a = alphaCache.get(mesh.userData.spriteName);
  if (!a || !uv) return true;
  const x = Math.min(a.w - 1, Math.floor(uv.x * a.w));
  const y = Math.min(a.h - 1, Math.floor((1 - uv.y) * a.h));
  return a.data[(y * a.w + x) * 4 + 3] > 127;
}

function getGeometry(name) {
  if (geometryCache.has(name)) return geometryCache.get(name);
  const { w, h } = SPRITES[name];
  const width = w / PIXELS_PER_METER;
  const height = h / PIXELS_PER_METER;
  const geometry = new THREE.PlaneGeometry(width, height);
  geometry.translate(0, height / 2, 0); // chân chạm y = 0
  geometryCache.set(name, geometry);
  return geometry;
}

// ---------- Chuyển động pixel trong shader (M6 đợt 6C) ----------
// Mọi material sprite (MeshStandardMaterial) dùng chung 1 đoạn shader: lấy mẫu texture theo ô pixel rồi dời nguyên ô
// (bước 1 pixel, không kéo méo): cây / cỏ lắc theo hàng (sway), cờ bay theo cột (motion.wave), tinh thể lơ lửng
// (motion.bob), bụi cỏ rạp khi bị giẫm (press). Sprite không khai báo gì thì ra đúng như cũ. Cùng 1 chương trình shader
// cho mọi sprite thường → công trình xây lúc chơi không phải biên dịch shader mới. Thời gian và gió là uniform dùng chung,
// world.js đặt 1 lần mỗi frame qua setSpriteMotion().
const motionShared = {
  uMotionTime: { value: 0 },
  uSwayAmp: { value: 0 },
  uSwayWobble: { value: ENV_MOTION.sway.wobble },
  uSwaySpeed: { value: ENV_MOTION.sway.speed },
  uWaveSpeed: { value: ENV_MOTION.waveSpeed },
  uWaveRipple: { value: ENV_MOTION.waveRipple },
  uBobSeconds: { value: ENV_MOTION.bobSeconds },
  uPressRecover: { value: ENV_MOTION.grass.recoverSeconds },
  uPressSquash: { value: ENV_MOTION.grass.squash },
  uGlowBoost: { value: 0 },
  uHintColor: { value: new THREE.Color(HARVEST_HINT.color) },
  uSparkleColor: { value: new THREE.Color(HARVEST_HINT.sparkleColor) },
  uSparkleRate: { value: HARVEST_HINT.sparkleRate },
};

// time: thời gian chạy (state.time); swayAmp: −1…1, hướng & độ mạnh gió theo chiều ngang màn hình.
export function setSpriteMotion(time, swayAmp) {
  motionShared.uMotionTime.value = time;
  motionShared.uSwayAmp.value = swayAmp;
}

// Hậu kỳ bloom: điểm ảnh tinh thể cộng thêm màu của chính nó × boost (0 = tắt, nhìn y như không có hậu kỳ).
// postfx.js đặt khi đổi kiểu hậu kỳ; từng material nhân thêm material.userData.glowGain (world.js tắt khi trụ / mỏ tắt).
const NO_GLOW = (() => {
  const t = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat);
  t.needsUpdate = true;
  return t;
})();
export function setSpriteGlowBoost(boost) {
  motionShared.uGlowBoost.value = boost;
}

const MOTION_VERTEX_HEAD = /* glsl */ `
uniform float uMotionTime;
uniform float uSwayAmp;
uniform float uSwayPx;
uniform float uSwayWobble;
uniform float uSwaySpeed;
varying float vSway;
varying float vPhase;
#ifdef PIXEL_PRESS
attribute float aPressTime;
uniform float uPressRecover;
varying float vPress;
#endif
`;
const MOTION_VERTEX_BODY = /* glsl */ `
#include <begin_vertex>
#ifdef USE_INSTANCING
  vec4 motionOrigin = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
#else
  vec4 motionOrigin = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
#endif
  vPhase = dot(motionOrigin.xz, vec2(0.37, 0.61));
  vSway = uSwayAmp * uSwayPx * (1.0 - uSwayWobble + uSwayWobble * sin(uMotionTime * uSwaySpeed + vPhase));
#ifdef PIXEL_PRESS
  float pressedFor = uMotionTime - aPressTime;
  vPress = pressedFor >= 0.0 ? clamp(1.0 - pressedFor / uPressRecover, 0.0, 1.0) : 0.0;
#endif
`;
const MOTION_FRAGMENT_HEAD = /* glsl */ `
uniform float uMotionTime;
uniform vec2 uTexSize;
uniform float uSwayRow;
uniform vec4 uMotionRect;
uniform float uWave;
uniform float uBob;
uniform float uWaveSpeed;
uniform float uWaveRipple;
uniform float uBobSeconds;
uniform float uDissolve;
uniform sampler2D uGlowMap;
uniform float uGlowBoost;
uniform float uGlowGain;
uniform float uHint;
uniform float uHintSparkle;
uniform vec3 uHintColor;
uniform vec3 uSparkleColor;
uniform float uSparkleRate;
varying float vSway;
varying float vPhase;
const float SPRITE_BAYER[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
#ifdef PIXEL_PRESS
uniform float uPressSquash;
varying float vPress;
#endif
`;
const MOTION_MAP_FRAGMENT = /* glsl */ `
float hintPix = 0.0; // điểm thu hoạch: 1 = ô viền làm nổi bật, 2 = ô đốm lấp lánh (tô ở GLOW_OPAQUE_FRAGMENT)
#ifdef USE_MAP
  // ô pixel đang tô (tx, ty), ty đếm từ hàng trên cùng của ảnh như lúc vẽ
  float tx = floor(vMapUv.x * uTexSize.x);
  float ty = floor((1.0 - vMapUv.y) * uTexSize.y);
  float sx = tx;
  float sy = ty;
  if (uSwayRow > 0.0 && ty < uSwayRow) sx -= floor(vSway * (uSwayRow - ty) / uSwayRow + 0.5);
#ifdef PIXEL_PRESS
  float keep = 1.0 - uPressSquash * ceil(vPress * 3.0) / 3.0; // rạp xuống theo 3 bậc
  sy = uTexSize.y - 1.0 - floor((uTexSize.y - 1.0 - ty) / keep);
#endif
  bool motionOut = false;
  if (tx >= uMotionRect.x && tx < uMotionRect.z && ty >= uMotionRect.y && ty < uMotionRect.w) {
    float col = tx - uMotionRect.x;
    float dy = uBob * step(0.0, sin(uMotionTime * 6.2831853 / uBobSeconds + vPhase));
    dy += floor(uWave * sin(uMotionTime * uWaveSpeed - col * uWaveRipple + vPhase) * (col + 1.0) / (uMotionRect.z - uMotionRect.x) + 0.5);
    sy = ty - dy;
    motionOut = sy < uMotionRect.y || sy >= uMotionRect.w; // không lấy pixel ngoài vùng (vd. thân lều dưới cờ)
  }
  motionOut = motionOut || sx < 0.0 || sx >= uTexSize.x || sy < 0.0 || sy >= uTexSize.y;
  vec4 sampledDiffuseColor = motionOut ? vec4(0.0) : texture2D(map, vec2((sx + 0.5) / uTexSize.x, 1.0 - (sy + 0.5) / uTexSize.y));
  // tan biến theo lốm đốm Bayer 4×4 (đơn vị chết, M6 đợt 6D) — không làm mờ alpha
  if (uDissolve > 0.0 && SPRITE_BAYER[int(mod(ty, 4.0)) * 4 + int(mod(tx, 4.0))] < uDissolve * 16.0) sampledDiffuseColor.a = 0.0;
  // Làm nổi bật điểm thu hoạch (uHint > 0, world.js đặt): ô trong suốt kề hình theo 4 hướng thành viền 1 px; ô của hình
  // thỉnh thoảng lóe đốm lấp lánh (chấm → dấu cộng → tắt) ở vị trí giả ngẫu nhiên theo từng lượt.
  if (uHint > 0.0 && !motionOut) {
    if (sampledDiffuseColor.a < 0.5) {
      for (int k = 0; k < 4; k++) {
        vec2 q = vec2(sx, sy) + (k == 0 ? vec2(1.0, 0.0) : k == 1 ? vec2(-1.0, 0.0) : k == 2 ? vec2(0.0, 1.0) : vec2(0.0, -1.0));
        if (q.x >= 0.0 && q.y >= 0.0 && q.x < uTexSize.x && q.y < uTexSize.y &&
            texture2D(map, vec2((q.x + 0.5) / uTexSize.x, 1.0 - (q.y + 0.5) / uTexSize.y)).a >= 0.5) hintPix = 1.0;
      }
      if (hintPix > 0.5) sampledDiffuseColor = vec4(1.0);
    } else if (uHintSparkle > 0.0) {
      for (int k = 0; k < 2; k++) {
        float st = uMotionTime * uSparkleRate + vPhase * 3.1 + float(k) * 0.5;
        float slot = floor(st);
        float f = st - slot;
        vec2 h = fract(sin(vec2(slot * 12.9898 + vPhase, slot * 78.233 + float(k) * 4.1)) * 43758.5453);
        vec2 c = floor(vec2(0.2 + 0.6 * h.x, 0.35 + 0.5 * h.y) * uTexSize);
        vec2 d = abs(vec2(tx, ty) - c);
        float arm = f < 0.3 ? 0.0 : (f < 0.65 ? 1.0 : -1.0);
        if (arm >= 0.0 && min(d.x, d.y) == 0.0 && max(d.x, d.y) <= arm) hintPix = 2.0;
      }
    }
  }
  diffuseColor *= sampledDiffuseColor;
#endif
`;
// Hậu kỳ bloom (uGlowBoost > 0): phần chịu sáng của sprite kẹp dưới trắng (chớp trắng trúng đòn không lóa quầng), rồi
// điểm ảnh tinh thể (cùng ô pixel đã dời ở trên) cộng thêm màu của chính nó → vượt trắng → chỉ tinh thể tỏa quầng.
// uGlowBoost = 0 (hậu kỳ tắt): không đổi gì.
const GLOW_OPAQUE_FRAGMENT = /* glsl */ `
#include <opaque_fragment>
// viền / đốm lấp lánh của điểm thu hoạch: màu phẳng không chịu ánh sáng (đêm vẫn rõ), kẹp dưới trắng như sprite → không lóa
if (hintPix > 0.5) gl_FragColor.rgb = hintPix > 1.5 ? uSparkleColor : uHintColor * uHint;
if (uGlowBoost > 0.0) {
  gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(0.98));
#ifdef USE_MAP
  if (uGlowGain > 0.0 && !motionOut) {
    vec4 glowTexel = texture2D(uGlowMap, vec2((sx + 0.5) / uTexSize.x, 1.0 - (sy + 0.5) / uTexSize.y));
    gl_FragColor.rgb += glowTexel.rgb * glowTexel.a * uGlowBoost * uGlowGain;
  }
#endif
}
`;

function makeMaterial(name, { press = false } = {}) {
  const def = SPRITES[name];
  const material = new THREE.MeshStandardMaterial({
    map: getTexture(name),
    alphaTest: 0.5,
    transparent: false,
    roughness: 1,
    metalness: 0,
    shadowSide: THREE.DoubleSide, // nắng có thể chiếu vào mặt sau của plane
  });
  const rect = def.motion?.rect ?? [0, 0, 0, 0];
  const own = {
    uTexSize: { value: new THREE.Vector2(def.w, def.h) },
    uSwayRow: { value: def.sway?.fromRow ?? 0 },
    uSwayPx: { value: def.sway?.px ?? 0 },
    uMotionRect: { value: new THREE.Vector4(...rect) },
    uWave: { value: def.motion?.wave ?? 0 },
    uBob: { value: def.motion?.bob ?? 0 },
    uDissolve: { value: 0 }, // 0 → 1: tan biến lốm đốm (combat.js đặt qua material.userData.dissolve)
    uGlowMap: { value: getGlowTexture(name) ?? NO_GLOW },
    uGlowGain: { value: GRAPHICS.postProcessing.glow.spriteGain[name] ?? 1 }, // world.js nhân thêm theo trạng thái
    uHint: { value: 0 }, // làm nổi bật điểm thu hoạch: độ sáng viền 0–1 (world.js đặt qua material.userData.hint)
    uHintSparkle: { value: 0 }, // 1 = lấp lánh (trong tầm khai thác)
  };
  material.userData.dissolve = own.uDissolve;
  material.userData.glowMap = own.uGlowMap; // combat.js đổi theo khung (sprite có frames.glow)
  material.userData.glowGain = own.uGlowGain;
  material.userData.glowGainBase = own.uGlowGain.value;
  material.userData.hint = own.uHint;
  material.userData.hintSparkle = own.uHintSparkle;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, motionShared, own);
    if (press) shader.defines = { ...shader.defines, PIXEL_PRESS: '' };
    shader.vertexShader = MOTION_VERTEX_HEAD + shader.vertexShader.replace('#include <begin_vertex>', MOTION_VERTEX_BODY);
    shader.fragmentShader = MOTION_FRAGMENT_HEAD + shader.fragmentShader
      .replace('#include <map_fragment>', MOTION_MAP_FRAGMENT)
      .replace('#include <opaque_fragment>', GLOW_OPAQUE_FRAGMENT);
  };
  material.customProgramCacheKey = () => (press ? 'pixel-motion-press' : 'pixel-motion');
  return material;
}

// unique = true: material riêng cho thực thể cần chớp sáng/đổi màu (texture vẫn dùng chung).
// billboard = false: sprite con (vũ khí) — xoay theo mesh cha, không tự xoay theo camera.
export function createSpriteMesh(name, { castShadow = true, unique = true, billboard = true } = {}) {
  let material;
  if (unique) {
    material = makeMaterial(name);
  } else {
    if (!sharedMaterials.has(name)) sharedMaterials.set(name, makeMaterial(name));
    material = sharedMaterials.get(name);
  }
  const mesh = new THREE.Mesh(getGeometry(name), material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = false;
  mesh.userData.spriteName = name;
  mesh.userData.uniqueMaterial = unique;
  if (billboard) billboards.push(mesh);
  return mesh;
}

// Gỡ mesh sprite khi thực thể biến mất: bỏ khỏi danh sách billboard, giải phóng material riêng
// (texture và geometry dùng chung nên giữ lại).
export function releaseSpriteMesh(mesh) {
  mesh.removeFromParent();
  mesh.traverse((m) => {
    const i = billboards.indexOf(m);
    if (i >= 0) billboards.splice(i, 1);
    if (m.isMesh && m.userData.uniqueMaterial) m.material.dispose();
  });
}

// Nhiều sprite giống hệt nhau (cây) vẽ gộp 1 draw call. Vị trí/cỡ/góc xoay đặt qua setSpriteInstances.
// glow = true (M6, lớp phát sáng đèn lồng / lửa lò): MeshBasicMaterial + alphaTest, không chịu ánh sáng; độ sáng từng
// thể hiện đặt qua setColorAt (instanceColor khởi tạo sẵn để shader biên dịch ngay lúc tạo).
// press = true (M6 đợt 6C, bụi cỏ): geometry riêng có thuộc tính aPressTime (lúc bị giẫm, mesh.userData.pressTime) để
// rạp xuống; màu nhân từng bụi qua setColorAt.
export function createSpriteInstances(name, count, { glow = false, press = false } = {}) {
  let material;
  let geometry = getGeometry(name);
  if (glow) {
    material = new THREE.MeshBasicMaterial({ map: getTexture(name), alphaTest: 0.5, transparent: false });
  } else if (press) {
    material = makeMaterial(name, { press: true });
    geometry = geometry.clone();
    const attr = new THREE.InstancedBufferAttribute(new Float32Array(count).fill(-1e6), 1);
    attr.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aPressTime', attr);
  } else {
    if (!sharedMaterials.has(name)) sharedMaterials.set(name, makeMaterial(name));
    material = sharedMaterials.get(name);
  }
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.name = name; // để đếm draw call theo loại khi đo hiệu năng
  if (glow || press) mesh.setColorAt(0, new THREE.Color(1, 1, 1));
  if (press) mesh.userData.pressTime = geometry.getAttribute('aPressTime');
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false; // bao phủ cả bản đồ
  return mesh;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

// items: [{ x, z, scale, scaleX? }] — gọi lại mỗi khi cameraYaw đổi để mọi cây quay về phía camera.
// scaleX (tùy chọn): nhân thêm bề ngang (vd. tường vành đai thu hẹp để hai sườn vòng tròn không chồng mép).
export function setSpriteInstances(mesh, items, yaw) {
  _q.setFromAxisAngle(_up, yaw);
  items.forEach((it, i) => {
    _p.set(it.x, 0, it.z);
    _s.setScalar(it.scale);
    if (it.scaleX) _s.x *= it.scaleX;
    mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
  });
  mesh.instanceMatrix.needsUpdate = true;
}

// Decal hình quạt (cảnh báo tia quét của Boss): quạt hướng về -z (lên trên texture), tâm ở giữa plane.
// fill = false: viền quạt; fill = true: quạt đặc kiểu lốm đốm bàn cờ (không dùng alpha mờ). Màu lấy từ material.color.
export function createGroundFan({ size = 64, angleDeg = 70, thickness = 3, fill = false } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const c = size / 2;
  const outer = c - 1.5;
  const half = (angleDeg * Math.PI) / 360;
  ctx.fillStyle = '#ffffff';
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - c;
      const dy = c - (y + 0.5); // lên trên là dương
      const r = Math.hypot(dx, dy);
      if (r > outer) continue;
      const a = Math.atan2(Math.abs(dx), dy); // góc lệch khỏi trục quạt
      if (a > half) continue;
      const edge = r >= outer - thickness || (half - a) * r < thickness || r < thickness;
      if (fill ? (x + y) % 2 === 0 : edge) ctx.fillRect(x, y, 1, 1);
    }
  }
  if (!fill) addOutline(ctx, size, size);
  const material = new THREE.MeshBasicMaterial({
    map: applyPixelRules(new THREE.CanvasTexture(canvas)),
    alphaTest: 0.5,
    transparent: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    fog: false,
  });
  const geometry = new THREE.PlaneGeometry(1, 1);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.visible = false;
  return mesh;
}

// Decal mặt đất (vòng chọn, vòng phản hồi click): nằm phẳng, không billboard, không đổ bóng.
// Texture vòng trắng viền tối; màu thật lấy từ material.color.
export function createGroundRing({ size = 32, thickness = 3 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const c = size / 2;
  const outer = c - 1.5;
  const inner = outer - thickness;
  ctx.fillStyle = '#ffffff';
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x + 0.5 - c, y + 0.5 - c);
      if (d <= outer && d >= inner) ctx.fillRect(x, y, 1, 1);
    }
  }
  addOutline(ctx, size, size);
  const material = new THREE.MeshBasicMaterial({
    map: applyPixelRules(new THREE.CanvasTexture(canvas)),
    alphaTest: 0.5,
    transparent: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    fog: false,
  });
  const geometry = new THREE.PlaneGeometry(1, 1);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.visible = false;
  return mesh;
}

// Vết chiến trường (decal mặt đất, sau 1.2): plane 1×1 m nằm phẳng (fx.js đặt scale), ảnh vẽ sẵn của sprite name, tan
// biến theo lốm đốm Bayer 4×4 trên ô pixel của ảnh qua material.userData.dissolve (0 → 1) — không mờ alpha.
// Mọi vết dùng chung 1 chương trình shader (customProgramCacheKey cố định), mỗi vết material riêng (độ tan riêng).
const SCAR_FRAGMENT = /* glsl */ `
#include <map_fragment>
#ifdef USE_MAP
  float scarX = floor(vMapUv.x * uScarSize.x);
  float scarY = floor((1.0 - vMapUv.y) * uScarSize.y);
  if (SCAR_BAYER[int(mod(scarY, 4.0)) * 4 + int(mod(scarX, 4.0))] < uScarDissolve * 16.0) discard;
#endif
`;
export function createScarDecal(name) {
  const def = SPRITES[name];
  const material = new THREE.MeshBasicMaterial({
    map: getTexture(name),
    alphaTest: 0.5,
    transparent: false,
    polygonOffset: true,
    polygonOffsetFactor: -1, // dưới vòng cảnh báo (-2) và khung xây (-3)
    polygonOffsetUnits: -1,
  });
  const own = { uScarSize: { value: new THREE.Vector2(def.w, def.h) }, uScarDissolve: { value: 0 } };
  material.userData.dissolve = own.uScarDissolve;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, own);
    shader.fragmentShader =
      'uniform vec2 uScarSize;\nuniform float uScarDissolve;\n' +
      'const float SCAR_BAYER[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);\n' +
      shader.fragmentShader.replace('#include <map_fragment>', SCAR_FRAGMENT);
  };
  material.customProgramCacheKey = () => 'scar-dissolve';
  const geometry = new THREE.PlaneGeometry(1, 1);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.visible = false;
  return mesh;
}

// Bóng lướt tô một màu: giữ độ sáng tối của ảnh gốc (đọc rõ dáng người), màu lấy từ material.color (diffuse đã nhân
// texel nên chia lại theo độ sáng)
const GHOST_TINT = /* glsl */ `
#ifdef USE_MAP
  float ghostLuma = dot(sampledDiffuseColor.rgb, vec3(0.299, 0.587, 0.114));
  diffuseColor.rgb = diffuse * (0.35 + 1.1 * ghostLuma);
#endif
`;

// Bóng mờ lướt (Giày Lướt, fx.js): billboard dựng đứng chân chạm đất (geometry của sprite name), không chịu ánh sáng,
// màu nhân qua material.color, đổi khung bằng material.map; tan lốm đốm Bayer qua material.userData.dissolve như vết
// chiến trường (cùng đoạn shader, chương trình riêng 'ghost-dissolve'). Không đổ / nhận bóng.
export function createGhostSprite(name) {
  const def = SPRITES[name];
  const material = new THREE.MeshBasicMaterial({ map: getTexture(name), alphaTest: 0.5, transparent: false });
  const own = { uScarSize: { value: new THREE.Vector2(def.w, def.h) }, uScarDissolve: { value: 0 } };
  material.userData.dissolve = own.uScarDissolve;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, own);
    shader.fragmentShader =
      'uniform vec2 uScarSize;\nuniform float uScarDissolve;\n' +
      'const float SCAR_BAYER[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);\n' +
      shader.fragmentShader.replace('#include <map_fragment>', SCAR_FRAGMENT + GHOST_TINT);
  };
  material.customProgramCacheKey = () => 'ghost-dissolve';
  const mesh = new THREE.Mesh(getGeometry(name), material);
  mesh.visible = false;
  billboards.push(mesh);
  return mesh;
}

// Billboard hiệu ứng vẽ sẵn không chịu ánh sáng (vệt chém): MeshBasicMaterial + alphaTest, material riêng để nhân màu;
// tâm plane ở giữa (fx.js đặt độ cao). Đổi khung bằng material.map = getTexture(tên khung).
export function createFxBillboard(name) {
  const { w, h } = SPRITES[name];
  const material = new THREE.MeshBasicMaterial({ map: getTexture(name), alphaTest: 0.5, transparent: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w / PIXELS_PER_METER, h / PIXELS_PER_METER), material);
  mesh.visible = false;
  return mesh;
}

// Khung ô lưới (decal mặt đất) cho bóng mờ xem trước khi xây: viền vuông + đường chia ô 2 m.
// Mesh cỡ 1×1 m, đặt scale theo kích thước công trình; màu lấy từ material.color.
export function createFootprintDecal(px = 32) {
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, px, 2);
  ctx.fillRect(0, px - 2, px, 2);
  ctx.fillRect(0, 0, 2, px);
  ctx.fillRect(px - 2, 0, 2, px);
  for (let i = 4; i < px - 4; i += 4) ctx.fillRect(i, i, 2, 2); // vạch chéo lốm đốm cho dễ nhìn
  const material = new THREE.MeshBasicMaterial({
    map: applyPixelRules(new THREE.CanvasTexture(canvas)),
    alphaTest: 0.5,
    transparent: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
    fog: false,
  });
  const geometry = new THREE.PlaneGeometry(1, 1);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.visible = false;
  return mesh;
}

// Một giá trị yaw cho mọi sprite mỗi frame (CLAUDE.md mục 3.3).
export function updateBillboards(yaw) {
  for (const mesh of billboards) mesh.rotation.y = yaw;
}

// Texture cỏ rêu lặp lại cho mặt đất.
// Mặt đất (M6, đợt 6B): atlas 4 ô ngang, mỗi ô là chất đất của 1 vùng (ZONE_ATMOSPHERE.zones[i].ground), cùng cách vẽ:
// nền + lốm đốm 4 tông + đốm 2 điểm ảnh (sáng trên, tối dưới). rands[i]: bộ số ngẫu nhiên của ô i — ô 0 dùng đúng bộ số
// của thế giới như trước M6 (cùng thứ tự gọi) nên Thung Lũng và vị trí cây giữ nguyên.
export function createGroundAtlas(rands, grounds, size = 64) {
  const canvas = document.createElement('canvas');
  canvas.width = size * grounds.length;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const p = painter(ctx);
  grounds.forEach((g, i) => {
    const rand = rands[i];
    const ox = i * size;
    p.rect(ox, 0, size, size, g.base);
    for (let k = 0; k < size * size * 0.35; k++) {
      p.px(ox + Math.floor(rand() * size), Math.floor(rand() * size), g.tones[Math.floor(rand() * g.tones.length)]);
    }
    for (const [top, bottom, count] of g.specks) {
      for (let k = 0; k < count; k++) {
        const x = Math.floor(rand() * size);
        const y = Math.floor(rand() * size);
        p.px(ox + x, y, top);
        p.px(ox + x, (y + 1) % size, bottom);
      }
    }
  });
  return applyPixelRules(new THREE.CanvasTexture(canvas));
}
