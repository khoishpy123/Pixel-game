// Bộ tạo Procedural Pixel Canvas + mesh billboard (tuân thủ CLAUDE.md mục 3).
import * as THREE from 'three';
import { PIXELS_PER_METER } from './config.js';

const OUTLINE = [22, 26, 34, 255];

// ---------- Vẽ pixel ----------

function painter(ctx) {
  return {
    rect(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    },
    px(x, y, color) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    },
    ellipse(cx, cy, rx, ry, color, clip = null) {
      ctx.fillStyle = color;
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          const dx = (x + 0.5 - cx) / rx;
          const dy = (y + 0.5 - cy) / ry;
          if (dx * dx + dy * dy <= 1 && (!clip || clip(x, y))) ctx.fillRect(x, y, 1, 1);
        }
      }
    },
  };
}

// Viền tối 1 px quanh mọi pixel đặc — cho cảm giác pixel art rõ nét.
function addOutline(ctx, w, h) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 127;
  const marks = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (solid(x, y)) continue;
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) marks.push(y * w + x);
    }
  }
  for (const i of marks) d.set(OUTLINE, i * 4);
  ctx.putImageData(img, 0, 0);
}

// Khung người chung cho binh chủng: chân, thân, tay, đầu.
const SKIN = '#f1c27d';
const EYE = '#1f2937';
function humanoid(p, { tunic, shade, legs, belt, robe = false }) {
  const bodyH = robe ? 13 : 11;
  p.rect(12, 27, 3, 4, legs);
  p.rect(17, 27, 3, 4, legs);
  p.rect(11, 16, 10, bodyH, tunic);
  p.rect(11, 16, 2, bodyH, shade);
  p.rect(11, 22, 10, 1, belt);
  p.rect(9, 17, 2, 6, shade);
  p.rect(21, 17, 2, 4, tunic);
  p.rect(21, 21, 2, 2, SKIN);
  p.rect(12, 9, 8, 7, SKIN);
  p.px(14, 12, EYE);
  p.px(17, 12, EYE);
}

const SPRITES = {
  chief: {
    w: 32,
    h: 32,
    draw(p) {
      // (gậy tinh thể là sprite vũ khí riêng: 'staff')
      // chân
      p.rect(12, 28, 3, 3, '#3b2a1a');
      p.rect(17, 28, 3, 3, '#3b2a1a');
      // áo choàng
      p.rect(10, 16, 12, 12, '#4d7c3a');
      p.rect(10, 16, 3, 12, '#3a5f2c');
      p.rect(10, 22, 12, 1, '#a16207');
      p.rect(8, 17, 2, 7, '#3a5f2c');
      p.rect(22, 17, 2, 4, '#4d7c3a');
      p.rect(23, 20, 2, 2, '#f1c27d');
      // mặt + râu
      p.rect(12, 8, 8, 7, '#f1c27d');
      p.px(14, 11, '#1f2937');
      p.px(17, 11, '#1f2937');
      p.rect(12, 13, 8, 5, '#e5e7eb');
      p.rect(13, 18, 6, 2, '#e5e7eb');
      p.rect(14, 20, 4, 1, '#d1d5db');
      // mũ trùm
      p.rect(11, 5, 10, 4, '#3a5f2c');
      p.rect(13, 3, 6, 2, '#3a5f2c');
      p.rect(10, 7, 2, 7, '#3a5f2c');
      p.rect(20, 7, 2, 7, '#3a5f2c');
      p.rect(13, 4, 3, 1, '#5b8f45');
    },
  },
  // ----- 4 binh chủng (thân không cầm vũ khí — vũ khí là sprite con riêng) -----
  guard: {
    w: 32,
    h: 32,
    draw(p) {
      humanoid(p, { tunic: '#3b6ea5', shade: '#2f5785', legs: '#374151', belt: '#78350f' });
      p.rect(12, 17, 8, 5, '#9ca3af');
      p.rect(12, 17, 8, 1, '#d1d5db');
      // mũ sắt + chùm lông
      p.rect(11, 6, 10, 4, '#6b7280');
      p.rect(11, 9, 2, 4, '#6b7280');
      p.rect(19, 9, 2, 4, '#6b7280');
      p.rect(12, 6, 8, 1, '#9ca3af');
      p.rect(15, 3, 2, 3, '#dc2626');
      // khiên sồi
      p.rect(6, 16, 6, 9, '#92400e');
      p.rect(7, 17, 4, 7, '#b45309');
      p.px(9, 20, '#fbbf24');
    },
  },
  swordsman: {
    w: 32,
    h: 32,
    draw(p) {
      humanoid(p, { tunic: '#9a3412', shade: '#7c2d12', legs: '#44403c', belt: '#facc15' });
      p.rect(19, 16, 4, 2, '#9ca3af'); // giáp vai
      // tóc + băng đô
      p.rect(12, 7, 8, 3, '#4a2d18');
      p.rect(11, 8, 1, 5, '#4a2d18');
      p.rect(12, 10, 8, 1, '#dc2626');
    },
  },
  archer: {
    w: 32,
    h: 32,
    draw(p) {
      // ống tên sau lưng
      p.rect(8, 13, 3, 9, '#78350f');
      p.px(8, 12, '#e5e7eb');
      p.px(10, 11, '#e5e7eb');
      humanoid(p, { tunic: '#8b5a2b', shade: '#6b4423', legs: '#3f3f46', belt: '#3f6212' });
      // mũ trùm xanh rêu
      p.rect(13, 6, 6, 1, '#3f6212');
      p.rect(11, 7, 10, 3, '#3f6212');
      p.rect(11, 9, 2, 5, '#3f6212');
      p.rect(19, 9, 2, 5, '#3f6212');
      p.rect(13, 7, 3, 1, '#65a30d');
    },
  },
  mage: {
    w: 32,
    h: 32,
    draw(p) {
      humanoid(p, { tunic: '#3730a3', shade: '#312e81', legs: '#1e1b4b', belt: '#a78bfa', robe: true });
      // mũ nhọn
      p.rect(10, 8, 12, 2, '#1e3a8a');
      p.rect(12, 5, 8, 3, '#1e3a8a');
      p.rect(14, 2, 5, 3, '#1e3a8a');
      p.rect(16, 0, 3, 2, '#1e3a8a');
      p.px(15, 6, '#fde047');
    },
  },

  // ----- Vũ khí (cùng khung 32x32 với thân, vẽ ở vị trí tay phải) -----
  staff: {
    w: 32,
    h: 32,
    draw(p) {
      p.rect(24, 7, 2, 25, '#7c4a21');
      p.rect(24, 7, 1, 25, '#9a5f2d');
      p.rect(23, 2, 4, 5, '#2dd4bf');
      p.rect(24, 1, 2, 7, '#2dd4bf');
      p.px(24, 3, '#ccfbf1');
    },
  },
  spear: {
    w: 32,
    h: 32,
    draw(p) {
      p.rect(24, 5, 1, 25, '#7c4a21');
      p.rect(23, 2, 3, 3, '#d1d5db');
      p.px(24, 1, '#f3f4f6');
      p.px(24, 4, '#9ca3af');
    },
  },
  sword: {
    w: 32,
    h: 32,
    draw(p) {
      p.rect(24, 8, 2, 13, '#d1d5db');
      p.px(24, 8, '#f3f4f6');
      p.rect(22, 21, 6, 1, '#78350f');
      p.rect(24, 22, 2, 3, '#78350f');
    },
  },
  bow: {
    w: 32,
    h: 32,
    draw(p) {
      for (let y = 8; y <= 26; y++) {
        const off = Math.round(3 * Math.sin((Math.PI * (y - 8)) / 18));
        p.px(24 + off, y, '#7c4a21');
      }
      p.rect(24, 9, 1, 17, '#e5e7eb');
    },
  },
  wand: {
    w: 32,
    h: 32,
    draw(p) {
      p.rect(24, 10, 1, 20, '#5b3a1e');
      p.rect(23, 6, 3, 4, '#a78bfa');
      p.px(23, 6, '#ede9fe');
      p.px(24, 5, '#c4b5fd');
    },
  },
  beetle: {
    w: 32,
    h: 32,
    draw(p) {
      // chân
      for (const x of [7, 13, 19]) {
        p.rect(x, 25, 1, 4, '#1c1917');
        p.rect(x - 1, 29, 2, 1, '#1c1917');
      }
      // bụng
      p.rect(5, 23, 19, 3, '#292524');
      // mai
      const dome = (x, y) => y <= 23;
      p.ellipse(14, 22, 11, 9, '#1a2e05', dome);
      p.ellipse(14, 21.5, 10, 8, '#3f6212', dome);
      p.ellipse(11, 18, 5, 3, '#4d7c0f');
      p.rect(14, 14, 1, 10, '#1a2e05');
      // rêu phủ trên mai
      for (const [x, y] of [[8, 16], [9, 15], [10, 15], [12, 14], [17, 15], [18, 15], [19, 16], [16, 17], [6, 19], [21, 19]]) {
        p.px(x, y, '#84cc16');
      }
      p.px(11, 14, '#a3e635');
      // đầu, mắt, càng, râu
      p.ellipse(26, 22, 3.5, 3, '#292524');
      p.px(27, 21, '#fde047');
      p.px(29, 23, '#57534e');
      p.px(30, 24, '#57534e');
      p.px(29, 25, '#57534e');
      p.px(27, 18, '#44403c');
      p.px(28, 17, '#44403c');
      p.px(29, 16, '#44403c');
    },
  },
  // Tiểu Boss Golem Đá (64x64): khối đá phủ rêu, lõi Lam Thạch phát sáng ở ngực, quay phải như quái khác
  golem: {
    w: 64,
    h: 64,
    draw(p) {
      const dark = '#44403c';
      const mid = '#78716c';
      const light = '#a8a29e';
      const moss = '#4d7c0f';
      // chân
      p.rect(20, 49, 9, 13, dark);
      p.rect(21, 49, 7, 12, mid);
      p.rect(36, 49, 9, 13, dark);
      p.rect(37, 49, 7, 12, mid);
      p.rect(19, 60, 11, 3, dark);
      p.rect(35, 60, 11, 3, dark);
      // tay trái (phía sau) + nắm đấm
      p.rect(8, 24, 10, 22, dark);
      p.rect(9, 25, 7, 20, mid);
      p.ellipse(12.5, 49, 6, 5, dark);
      p.ellipse(12, 48.5, 4.5, 3.5, mid);
      // thân
      p.ellipse(32, 36, 17, 15, dark);
      p.ellipse(32, 35, 16, 14, mid);
      p.ellipse(28, 30, 9, 7, light);
      p.ellipse(32, 35, 16, 14, mid, (x, y) => x > 38 && y > 36);
      // vết nứt
      for (const [x, y] of [[22, 40], [23, 41], [23, 42], [24, 43], [40, 28], [41, 29], [41, 30], [42, 31], [35, 45], [36, 46]]) p.px(x, y, '#292524');
      // rêu trên vai
      p.ellipse(22, 23, 6, 3, moss);
      p.ellipse(42, 23, 6, 3, moss);
      for (const [x, y] of [[18, 22], [21, 21], [25, 22], [39, 21], [43, 21], [46, 23], [20, 26], [44, 26]]) p.px(x, y, '#84cc16');
      // lõi Lam Thạch ở ngực
      p.rect(31, 31, 4, 8, '#0369a1');
      p.rect(30, 33, 6, 4, '#0369a1');
      p.rect(32, 32, 2, 6, '#38bdf8');
      p.rect(31, 34, 4, 2, '#38bdf8');
      p.px(32, 33, '#e0f2fe');
      // đầu
      p.ellipse(35, 16, 8, 7, dark);
      p.ellipse(35, 15.5, 7, 6, mid);
      p.rect(30, 11, 8, 2, light);
      p.rect(37, 15, 3, 2, '#7dd3fc'); // mắt
      p.px(39, 15, '#e0f2fe');
      p.rect(32, 9, 5, 2, moss);
      // tay phải (phía trước) + nắm đấm
      p.rect(46, 24, 10, 22, dark);
      p.rect(47, 25, 8, 20, mid);
      p.rect(48, 25, 3, 18, light);
      p.ellipse(51.5, 49, 6.5, 5.5, dark);
      p.ellipse(51.5, 48.5, 5, 4, mid);
      p.px(49, 47, light);
      p.px(50, 46, light);
    },
  },
  // Boss Cổ Thụ Hắc Ám (64x64): thân cây xoắn tối, tán tím sương, mắt tím phát sáng, rễ bò ra hai bên; quay phải
  ancientTree: {
    w: 64,
    h: 64,
    draw(p) {
      const bark = '#3b2a1f';
      const barkDark = '#1f1510';
      const barkLight = '#5b4331';
      const leaf = '#4c1d95';
      const leafDark = '#2e1065';
      const leafLight = '#7c3aed';
      // rễ
      p.rect(8, 58, 14, 3, barkDark);
      p.rect(42, 58, 15, 3, barkDark);
      p.rect(12, 56, 8, 2, bark);
      p.rect(44, 56, 9, 2, bark);
      p.rect(4, 60, 6, 2, barkDark);
      p.rect(54, 60, 7, 2, barkDark);
      // thân xoắn
      p.rect(22, 30, 20, 30, barkDark);
      p.rect(24, 30, 16, 29, bark);
      p.rect(26, 32, 3, 24, barkLight);
      for (const [x, y] of [[31, 36], [32, 37], [33, 38], [30, 46], [31, 47], [36, 50], [37, 51]]) p.px(x, y, barkDark);
      // tay cành
      p.rect(10, 30, 14, 4, barkDark);
      p.rect(11, 31, 12, 2, bark);
      p.rect(8, 26, 4, 6, barkDark);
      p.rect(40, 32, 16, 4, barkDark);
      p.rect(41, 33, 14, 2, bark);
      p.rect(54, 28, 4, 6, barkDark);
      // tán
      p.ellipse(32, 18, 24, 14, leafDark);
      p.ellipse(31, 17, 22, 12, leaf);
      p.ellipse(24, 13, 9, 5, leafLight);
      p.ellipse(42, 20, 6, 4, leafLight);
      for (const [x, y] of [[14, 20], [18, 25], [46, 24], [50, 16], [28, 8], [36, 9], [20, 10]]) p.px(x, y, '#c4b5fd');
      // mặt: hốc mắt + mắt tím phát sáng, miệng
      p.rect(28, 38, 5, 3, barkDark);
      p.rect(35, 38, 5, 3, barkDark);
      p.rect(29, 39, 3, 1, '#e879f9');
      p.rect(36, 39, 3, 1, '#e879f9');
      p.px(38, 39, '#fdf4ff');
      p.rect(30, 45, 9, 2, barkDark);
      p.px(32, 47, barkDark);
      p.px(36, 47, barkDark);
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
      p.rect(13, 27, 2, 6, '#57534e');
      p.rect(17, 27, 2, 6, '#57534e');
      p.rect(12, 19, 8, 9, '#a16207');
      p.rect(13, 13, 6, 6, '#f1c27d');
      p.px(14, 15, '#1f2937');
      p.px(17, 15, '#1f2937');
      p.rect(11, 11, 10, 2, '#d6b26e');
      // sàn + nóc gỗ
      p.rect(3, 33, 26, 5, '#5b3a1e');
      p.rect(3, 33, 26, 1, '#7c4a21');
      p.rect(3, 6, 26, 4, '#5b3a1e');
      p.rect(3, 6, 26, 1, '#7c4a21');
      // song lồng
      for (const x of [4, 9, 14, 19, 24, 27]) p.rect(x, 10, 2, 23, '#78350f');
      for (const x of [4, 14, 24]) p.rect(x, 10, 1, 23, '#92400e');
      // xích + khóa
      p.rect(15, 2, 2, 4, '#6b7280');
      p.rect(20, 22, 4, 4, '#9ca3af');
      p.px(21, 23, '#374151');
      // rêu
      for (const [x, y] of [[6, 36], [12, 35], [23, 36], [8, 7], [20, 6]]) p.px(x, y, '#4d7c3a');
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
  // Tảng đá của vành đá quanh Vùng 0 (vẽ gộp bằng InstancedMesh)
  boulder: {
    w: 32,
    h: 26,
    draw(p) {
      const bottom = (x, y) => y <= 25;
      p.ellipse(16, 17, 15, 10, '#44403c', bottom);
      p.ellipse(14, 15, 12, 8.5, '#57534e', bottom);
      p.ellipse(11, 12, 6, 4, '#78716c');
      p.ellipse(22, 19, 5, 4, '#3f3a36');
      p.rect(9, 10, 4, 1, '#a8a29e');
      for (const [x, y] of [[6, 13], [7, 12], [18, 8], [19, 8], [20, 9], [26, 14], [4, 18]]) p.px(x, y, '#4d7c3a');
      for (const [x, y] of [[8, 21], [15, 22], [24, 23]]) p.px(x, y, '#292524');
    },
  },
  boulderSmall: {
    w: 20,
    h: 16,
    draw(p) {
      const bottom = (x, y) => y <= 15;
      p.ellipse(10, 10, 9, 6, '#44403c', bottom);
      p.ellipse(9, 9, 7, 4.5, '#57534e', bottom);
      p.ellipse(7, 7, 3, 2, '#78716c');
      for (const [x, y] of [[4, 8], [12, 5], [13, 5]]) p.px(x, y, '#4d7c3a');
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
    draw(p) {
      p.rect(21, 38, 7, 26, '#6b4226');
      p.rect(21, 38, 2, 26, '#4a2d18');
      p.rect(18, 61, 13, 3, '#4a2d18');
      p.ellipse(24, 26, 18, 15, '#2f5d2a');
      p.ellipse(17, 32, 10, 8, '#2f5d2a');
      p.ellipse(31, 32, 10, 8, '#2f5d2a');
      p.ellipse(23, 22, 14, 11, '#3f7a35');
      p.ellipse(18, 17, 8, 6, '#5a9a46');
      p.ellipse(30, 26, 6, 5, '#4a8a3c');
      p.px(15, 15, '#86c06c');
      p.px(16, 14, '#86c06c');
      p.px(22, 40, '#5a9a46');
      p.px(23, 44, '#5a9a46');
    },
  },
  altar: {
    w: 48,
    h: 48,
    draw(p) {
      // bậc đá
      p.rect(5, 41, 38, 7, '#57534e');
      p.rect(5, 41, 38, 1, '#78716c');
      p.rect(9, 35, 30, 6, '#78716c');
      p.rect(9, 35, 30, 1, '#a8a29e');
      // cột
      p.rect(18, 20, 12, 15, '#a8a29e');
      p.rect(18, 20, 3, 15, '#78716c');
      p.rect(16, 19, 16, 2, '#57534e');
      // rêu
      for (const [x, y] of [[6, 41], [7, 41], [12, 35], [13, 35], [36, 35], [40, 41], [19, 26], [19, 27], [29, 31]]) {
        p.px(x, y, '#4d7c3a');
      }
      // tinh thể
      for (let y = 1; y <= 18; y++) {
        const half = y <= 7 ? Math.ceil(y * 0.85) : Math.max(1, Math.ceil((19 - y) * 0.55));
        p.rect(24 - half, y, half * 2, 1, '#38bdf8');
        p.rect(24 - half, y, Math.max(1, Math.floor(half * 0.6)), 1, '#7dd3fc');
      }
      p.rect(22, 4, 1, 6, '#e0f2fe');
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
      p.ellipse(16, 23, 13, 9, '#57534e', bottom);
      p.ellipse(15, 21, 11, 7.5, '#78716c', bottom);
      p.ellipse(11, 18, 4, 2.5, '#a8a29e');
      for (const [x, y] of [[13, 14], [14, 14], [15, 14], [16, 15], [20, 15], [21, 16], [9, 16], [24, 18]]) p.px(x, y, '#4d7c3a');
      p.px(14, 13, '#84cc16');
      p.px(21, 15, '#84cc16');
      for (const [x, y] of [[18, 21], [19, 22], [19, 23], [20, 24]]) p.px(x, y, '#44403c');
    },
  },

  // ----- Làng -----
  villager: {
    w: 32,
    h: 32,
    draw(p) {
      humanoid(p, { tunic: '#a16207', shade: '#854d0e', legs: '#57534e', belt: '#4d7c3a' });
      p.rect(12, 17, 8, 1, '#ca8a04');
      // nón lá
      p.rect(9, 8, 14, 2, '#d6b26e');
      p.rect(11, 6, 10, 2, '#e2c48a');
      p.rect(13, 4, 6, 2, '#ecd5a3');
      p.rect(15, 3, 2, 1, '#f5e6c4');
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
        p.rect(x, top + 2, 4, 20 - top, '#8b5a2b');
        p.rect(x, top + 2, 1, 20 - top, '#6b4423');
        p.rect(x + 1, top, 2, 2, '#a16207'); // đầu cọc vót nhọn
        p.px(x + 1, top - 1, '#d6a565');
      }
      p.rect(0, 9, 32, 2, '#57391c'); // thanh ngang buộc cọc
      p.rect(0, 15, 32, 2, '#57391c');
      // chân đá rêu
      p.rect(0, 19, 32, 5, '#78716c');
      for (const x of [3, 11, 19, 27]) p.rect(x, 19, 1, 5, '#57534e');
      for (const [x, y] of [[5, 19], [14, 20], [23, 19], [29, 21]]) p.px(x, y, '#84cc16');
    },
  },
  // Chòi Canh Tinh Thể: chòi gỗ chân cao, lõi tinh thể trên đỉnh (lõi là sprite con 'towerCore', đổi màu theo bậc)
  watchtower: {
    w: 32,
    h: 64,
    draw(p) {
      // 4 chân cột + giằng chéo
      for (const x of [5, 25]) {
        p.rect(x, 28, 3, 36, '#6b4423');
        p.rect(x, 28, 1, 36, '#8b5a2b');
      }
      for (const x of [11, 19]) p.rect(x, 30, 2, 34, '#57391c');
      for (let i = 0; i < 18; i++) {
        p.px(8 + i, 36 + Math.floor(i * 0.9), '#7c4a21');
        p.px(24 - i, 36 + Math.floor(i * 0.9), '#7c4a21');
      }
      p.rect(4, 50, 25, 2, '#57391c');
      // sàn + lan can
      p.rect(2, 24, 28, 5, '#8b5a2b');
      p.rect(2, 28, 28, 1, '#57391c');
      for (const x of [3, 9, 15, 21, 27]) p.rect(x, 18, 2, 6, '#7c4a21');
      p.rect(2, 18, 28, 2, '#a16207');
      // bệ đá giữ lõi
      p.rect(12, 14, 8, 4, '#78716c');
      p.rect(12, 14, 8, 1, '#a8a29e');
      // mái rêu
      for (let y = 1; y <= 8; y++) {
        const half = 4 + y * 1.6;
        p.rect(Math.round(16 - half), y, Math.round(half * 2), 1, y % 3 === 0 ? '#3f6212' : '#4d7c0f');
      }
      p.rect(15, 0, 2, 2, '#57534e');
    },
  },
  towerCore: {
    w: 32,
    h: 64,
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
      // tường gỗ
      p.rect(4, 22, 24, 18, '#8b5a2b');
      for (const y of [26, 31, 36]) p.rect(4, y, 24, 1, '#6b4423');
      p.rect(4, 22, 2, 18, '#6b4423');
      // cửa + cửa sổ
      p.rect(13, 30, 6, 10, '#3f2a17');
      p.px(17, 35, '#fbbf24');
      p.rect(21, 27, 4, 4, '#fde68a');
      p.rect(22, 28, 2, 2, '#f59e0b');
      // mái rêu
      for (let y = 6; y <= 22; y++) {
        const half = Math.min(16, 3 + (y - 6));
        p.rect(16 - half, y, half * 2, 1, y % 3 === 0 ? '#3f6212' : '#4d7c0f');
      }
      for (const [x, y] of [[10, 13], [18, 10], [22, 17], [7, 20], [25, 21]]) p.px(x, y, '#84cc16');
      p.rect(21, 4, 3, 6, '#57534e'); // ống khói
    },
  },
  storehouse: {
    w: 64,
    h: 56,
    draw(p) {
      // nhà kho gỗ lớn
      p.rect(6, 26, 52, 30, '#7c4a21');
      for (const y of [32, 38, 44, 50]) p.rect(6, y, 52, 1, '#5b3a1e');
      p.rect(6, 26, 3, 30, '#5b3a1e');
      p.rect(24, 36, 16, 20, '#3f2a17'); // cổng lớn
      p.rect(31, 36, 2, 20, '#2a1b0e');
      // mái
      for (let y = 8; y <= 26; y++) {
        const half = Math.min(31, 6 + Math.round((y - 8) * 1.4));
        p.rect(32 - half, y, half * 2, 1, y % 3 === 0 ? '#57534e' : '#78716c');
      }
      // thùng hàng & đống đá trước kho
      p.rect(8, 46, 8, 8, '#a16207');
      p.rect(8, 46, 8, 1, '#ca8a04');
      p.rect(9, 49, 6, 1, '#854d0e');
      p.ellipse(53, 52, 5, 3.5, '#a8a29e');
      p.ellipse(52, 51, 3, 2, '#d6d3d1');
      for (const [x, y] of [[20, 12], [40, 14], [12, 22], [50, 24]]) p.px(x, y, '#4d7c3a');
    },
  },
  forge: {
    w: 64,
    h: 56,
    draw(p) {
      // ống khói đá
      p.rect(42, 2, 10, 22, '#57534e');
      p.rect(42, 2, 3, 22, '#44403c');
      p.rect(41, 1, 12, 2, '#78716c');
      // lò đá lớn
      p.rect(6, 24, 52, 32, '#78716c');
      for (const y of [30, 37, 44, 51]) p.rect(6, y, 52, 1, '#57534e');
      for (const [x, y] of [[14, 24], [30, 31], [46, 24], [22, 38], [38, 45], [12, 45], [50, 38]]) p.rect(x, y, 1, 6, '#57534e');
      p.rect(6, 24, 3, 32, '#57534e');
      // mái gỗ phủ rêu
      for (let y = 12; y <= 24; y++) {
        const half = Math.min(30, 8 + Math.round((y - 12) * 1.8));
        p.rect(30 - half, y, half * 2, 1, y % 3 === 0 ? '#3f6212' : '#5b3a1e');
      }
      // miệng lò cháy sáng
      p.ellipse(32, 46, 10, 8, '#1c1917', (x, y) => y <= 52);
      p.ellipse(32, 48, 7, 5, '#ea580c', (x, y) => y <= 52);
      p.ellipse(32, 49, 4, 3, '#fbbf24', (x, y) => y <= 52);
      p.rect(22, 52, 20, 4, '#44403c');
      // đe sắt bên trái + tinh thể trên mái
      p.rect(8, 47, 10, 3, '#4b5563');
      p.rect(11, 50, 4, 6, '#374151');
      p.rect(8, 47, 10, 1, '#9ca3af');
      for (let y = 5; y <= 13; y++) {
        const half = y <= 8 ? y - 4 : Math.max(1, 14 - y);
        p.rect(24 - half, y, half * 2, 1, '#38bdf8');
      }
      p.px(23, 7, '#e0f2fe');
      for (const [x, y] of [[10, 25], [52, 27], [19, 15], [36, 18]]) p.px(x, y, '#84cc16');
    },
  },
  trainingCamp: {
    w: 64,
    h: 56,
    draw(p) {
      // lều vải phía sau
      for (let y = 10; y <= 34; y++) {
        const half = Math.min(20, 2 + Math.round((y - 10) * 0.8));
        p.rect(30 - half, y, half * 2, 1, y % 4 === 0 ? '#a16207' : '#ca8a04');
      }
      p.rect(27, 24, 6, 11, '#3f2a17'); // cửa lều
      p.rect(29, 4, 2, 8, '#5b3a1e'); // cột cờ
      p.rect(31, 4, 9, 5, '#4d7c0f'); // cờ rêu
      p.rect(33, 6, 3, 1, '#a3e635');
      // hàng rào cọc gỗ phía trước
      for (let x = 2; x <= 58; x += 6) {
        p.rect(x, 38, 4, 16, '#7c4a21');
        p.rect(x, 38, 1, 16, '#5b3a1e');
        p.rect(x + 1, 36, 2, 2, '#9a5f2d');
      }
      p.rect(2, 42, 60, 2, '#5b3a1e');
      p.rect(2, 49, 60, 2, '#5b3a1e');
      // hình nộm tập đánh (bên trái)
      p.rect(10, 22, 2, 16, '#6b4226');
      p.rect(6, 25, 10, 2, '#6b4226');
      p.ellipse(11, 20, 3.5, 3.5, '#d6b26e');
      p.rect(8, 27, 6, 7, '#e2c48a');
      p.px(10, 30, '#b91c1c');
      p.px(11, 30, '#b91c1c');
      // giá vũ khí (bên phải): giáo, kiếm, cung
      p.rect(46, 34, 14, 2, '#5b3a1e');
      p.rect(48, 16, 1, 20, '#8b5a2b');
      p.rect(47, 14, 3, 3, '#9ca3af');
      p.rect(52, 22, 1, 13, '#d1d5db');
      p.rect(51, 31, 3, 1, '#78350f');
      p.rect(56, 18, 1, 16, '#78350f');
      p.px(57, 19, '#78350f');
      p.px(57, 32, '#78350f');
      for (const [x, y] of [[4, 53], [20, 52], [40, 53], [58, 52], [14, 13]]) p.px(x, y, '#84cc16');
    },
  },
  mushroomGarden: {
    w: 32,
    h: 24,
    draw(p) {
      p.ellipse(16, 19, 15, 5, '#3f2a17'); // luống đất
      p.ellipse(16, 18.5, 13, 4, '#57412a');
      for (const [x, y, c] of [[7, 12, '#dc2626'], [14, 10, '#b91c1c'], [21, 12, '#dc2626'], [26, 15, '#ea580c'], [11, 15, '#ea580c']]) {
        p.rect(x, y + 2, 2, 4, '#f5f5f4');
        p.ellipse(x + 1, y + 1.5, 3, 2, c, (xx, yy) => yy <= y + 2);
        p.px(x, y, '#fef2f2');
      }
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
    draw(p) {
      drawPedestal(p, 16);
      // cột đá
      p.rect(19, 18, 10, 24, '#a8a29e');
      p.rect(19, 18, 3, 24, '#78716c');
      p.rect(17, 17, 14, 2, '#57534e');
      for (const y of [24, 30, 36]) p.rect(23, y, 2, 2, '#22d3ee'); // rune phát sáng
      // tinh thể lớn
      for (let y = 0; y <= 16; y++) {
        const half = y <= 6 ? Math.ceil(y * 1.1) + 1 : Math.max(1, Math.ceil((17 - y) * 0.7));
        p.rect(24 - half, y, half * 2, 1, '#67e8f9');
        p.rect(24 - half, y, Math.max(1, Math.floor(half * 0.6)), 1, '#a5f3fc');
      }
      p.rect(21, 3, 1, 8, '#ecfeff');
    },
  },
};

// Rương (Chiến Lợi Phẩm / Sương Mù), c: bảng màu
function drawChest(p, c) {
  // thân rương
  p.rect(4, 13, 24, 12, c.body);
  p.rect(4, 13, 24, 1, c.top);
  p.rect(4, 13, 2, 12, c.shade);
  p.rect(4, 19, 24, 1, c.shade);
  // nắp cong
  p.ellipse(16, 12, 12, 6, c.lid, (x, y) => y <= 12);
  p.rect(4, 11, 24, 2, c.rim);
  // đai + ổ khóa
  for (const x of [7, 23]) p.rect(x, 6, 2, 19, c.band);
  p.rect(14, 12, 4, 5, c.lock);
  p.px(15, 14, '#78350f');
  p.px(16, 14, '#78350f');
  // ánh sáng lọt qua khe nắp + rêu
  p.rect(10, 12, 3, 1, c.glow);
  p.rect(19, 12, 3, 1, c.glow);
  for (const [x, y] of [[5, 24], [12, 24], [26, 23], [11, 7], [21, 6]]) p.px(x, y, '#4d7c3a');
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
  p.ellipse(16, 23, 14, 9, '#44403c', bottom);
  p.ellipse(15, 21, 12, 7.5, '#57534e', bottom);
  p.ellipse(11, 19, 4, 2.5, '#78716c');
  // các cụm tinh thể
  for (const [x, top, h] of [[9, 12, 8], [15, 7, 12], [21, 11, 9], [25, 16, 6]]) {
    p.rect(x, top, 3, h, c[1]);
    p.rect(x, top, 1, h, c[2]);
    p.rect(x + 2, top + 1, 1, h - 1, c[0]);
    p.px(x + 1, top - 1, c[1]);
  }
  for (const [x, y] of [[6, 24], [27, 25], [18, 26]]) p.px(x, y, c[1]);
  for (const [x, y] of [[5, 19], [24, 21]]) p.px(x, y, '#4d7c3a');
}

// Bệ đá cổ dùng chung cho 'pedestal' (bệ trống) và 'tower' (bệ có trụ). oy: dịch xuống bao nhiêu px.
function drawPedestal(p, oy) {
  p.rect(4, 38 + oy, 40, 10, '#57534e');
  p.rect(4, 38 + oy, 40, 1, '#78716c');
  p.rect(10, 31 + oy, 28, 7, '#78716c');
  p.rect(10, 31 + oy, 28, 1, '#a8a29e');
  p.rect(20, 27 + oy, 8, 4, '#44403c');
  for (const x of [8, 14, 34, 40]) p.px(x, 42 + oy, '#155e75'); // rune cổ
  for (const x of [15, 24, 32]) p.px(x, 34 + oy, '#155e75');
  for (const [x, y] of [[5, 38], [6, 38], [11, 31], [12, 31], [36, 31], [42, 38]]) p.px(x, y + oy, '#4d7c3a');
}

// ---------- Texture & mesh ----------

const textureCache = new Map();
const alphaCache = new Map(); // name → { w, h, data } để raycast bỏ qua pixel trong suốt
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
  def.draw(painter(ctx));
  addOutline(ctx, def.w, def.h);
  alphaCache.set(name, { w: def.w, h: def.h, data: ctx.getImageData(0, 0, def.w, def.h).data });
  const texture = applyPixelRules(new THREE.CanvasTexture(canvas));
  textureCache.set(name, texture);
  return texture;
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

function makeMaterial(name) {
  return new THREE.MeshStandardMaterial({
    map: getTexture(name),
    alphaTest: 0.5,
    transparent: false,
    roughness: 1,
    metalness: 0,
    shadowSide: THREE.DoubleSide, // nắng có thể chiếu vào mặt sau của plane
  });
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
export function createSpriteInstances(name, count) {
  if (!sharedMaterials.has(name)) sharedMaterials.set(name, makeMaterial(name));
  const mesh = new THREE.InstancedMesh(getGeometry(name), sharedMaterials.get(name), count);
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

// items: [{ x, z, scale }] — gọi lại mỗi khi cameraYaw đổi để mọi cây quay về phía camera.
export function setSpriteInstances(mesh, items, yaw) {
  _q.setFromAxisAngle(_up, yaw);
  items.forEach((it, i) => {
    _p.set(it.x, 0, it.z);
    _s.setScalar(it.scale);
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
export function createGroundTexture(rand, size = 64) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const p = painter(ctx);
  p.rect(0, 0, size, size, '#4a6b33');
  const tones = ['#3f5e2b', '#55783a', '#5f8541', '#44652f'];
  for (let i = 0; i < size * size * 0.35; i++) {
    p.px(Math.floor(rand() * size), Math.floor(rand() * size), tones[Math.floor(rand() * tones.length)]);
  }
  for (let i = 0; i < 18; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    p.px(x, y, '#7aa552');
    p.px(x, (y + 1) % size, '#3a5527');
  }
  return applyPixelRules(new THREE.CanvasTexture(canvas));
}
