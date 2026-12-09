// Icon pixel 9×9 cho HUD (tài nguyên, vật phẩm, ô Action Bar) — vẽ bằng code như sprite, không dùng emoji
// (emoji 🪵 🪨 không có trên Windows 10) hay file ảnh. Chỉ DOM: canvas 2D → data URL, ui.js gọi.
// Luật vẽ như sprites.js: nắng từ phải (mép phải sáng, trái / đáy tối), viền 1 px tự thêm quanh hình.
// Mỗi icon: { palette: { ký tự: màu }, rows: 9 chuỗi × 9 ký tự, '.' = trong suốt }.

export const ICON_SIZE = 9;
const OUTLINE = '#0b1410';

export const HUD_ICONS = {
  wood: {
    palette: { a: '#6b4423', b: '#9a6434', c: '#d9a066', d: '#f0d29a' },
    rows: [
      '.........',
      '.........',
      '.bbbbbcc.',
      'abbbbbcdc',
      'abccbbcdc',
      'aaabbbcdc',
      '.aaaaacc.',
      '.........',
      '.........',
    ],
  },
  stone: {
    palette: { a: '#4b5547', b: '#6f7a68', c: '#9aa592', d: '#c8d0bf' },
    rows: [
      '.........',
      '...cc....',
      '..ccdc...',
      '.bcccdc..',
      '.bbcccdc.',
      'abbbcccdc',
      'aabbbbccc',
      '.aaaaaaa.',
      '.........',
    ],
  },
  food: {
    palette: { a: '#8f2d2a', b: '#c2413b', c: '#e8655d', d: '#fde2e2', e: '#b9a98a', f: '#efe6cf' },
    rows: [
      '.........',
      '...bcc...',
      '.bbcdccc.',
      'bdbccccdc',
      'aaaaaaaaa',
      '...eff...',
      '...eff...',
      '...eef...',
      '.........',
    ],
  },
  copper: {
    palette: { a: '#7c2d12', b: '#c2410c', c: '#ea580c', d: '#fdba74' },
    rows: [
      '.........',
      '....c....',
      '...bcd...',
      '..bbccd..',
      '.abbcccd.',
      '.abbbccc.',
      '..aabbc..',
      '...aab...',
      '.........',
    ],
  },
  bluestone: {
    palette: { a: '#0c4a6e', b: '#0369a1', c: '#38bdf8', d: '#e0f2fe' },
    rows: [
      '....d....',
      '...bcd...',
      '...bcd...',
      '..abccd..',
      '..abccd..',
      '..abccd..',
      '..abbcc..',
      '...abc...',
      '....a....',
    ],
  },
  amber: {
    palette: { a: '#78350f', b: '#b45309', c: '#fbbf24', d: '#fef3c7' },
    rows: [
      '....c....',
      '...bcd...',
      '..bbccd..',
      '.bbcccdc.',
      '.bbccccd.',
      '.abbcccc.',
      '..abbbc..',
      '...aaa...',
      '.........',
    ],
  },
  reviveCrystal: {
    palette: { a: '#0e7490', b: '#0891b2', c: '#67e8f9', d: '#ecfeff' },
    rows: [
      '....d....',
      '...bcd...',
      '..bbccd..',
      '..abccd..',
      '..abccc..',
      '..abbcc..',
      '...abc...',
      '....a....',
      '.........',
    ],
  },
  blueprint: {
    palette: { a: '#1e3a8a', b: '#3b82f6', c: '#93c5fd', d: '#dbeafe' },
    rows: [
      '.........',
      '.aaaaaaa.',
      '.bddddcb.',
      '.bdbbbcb.',
      '.bddddcb.',
      '.bdbbdcb.',
      '.bddddcb.',
      '.aaaaaaa.',
      '.........',
    ],
  },
  ancientCore: {
    palette: { a: '#3b0764', b: '#6b21a8', c: '#a855f7', d: '#e9d5ff', g: '#4ade80' },
    rows: [
      '....g....',
      '...bgb...',
      '..bccdb..',
      '.bcccdcb.',
      '.bccccdb.',
      '.abcccdb.',
      '..abccb..',
      '...aaa...',
      '.........',
    ],
  },
  // ---------- Action Bar ----------
  horn: {
    palette: { a: '#78350f', b: '#b45309', c: '#fbbf24', d: '#fef3c7' },
    rows: [
      '.........',
      'cd.......',
      'bcd......',
      '.bcc.....',
      '.abccccd.',
      '..abbccdd',
      '...abbcdd',
      '....aa.d.',
      '.........',
    ],
  },
  follow: {
    palette: { a: '#166534', b: '#22c55e', c: '#bbf7d0' },
    rows: [
      '....c....',
      '...bbc...',
      '..bb.bc..',
      '.ab...bc.',
      '....c....',
      '...bbc...',
      '..bb.bc..',
      '.ab...bc.',
      '.........',
    ],
  },
  hold: {
    palette: { a: '#365314', b: '#4d7c0f', c: '#84cc16', d: '#d9f99d' },
    rows: [
      '.aaaaaaa.',
      '.bcccddb.',
      '.bccccdb.',
      '.bccccdb.',
      '.bccccdb.',
      '..bcccb..',
      '..bccdb..',
      '...bcb...',
      '....b....',
    ],
  },
  dash: {
    palette: { a: '#0c4a6e', b: '#0369a1', c: '#38bdf8', d: '#e0f2fe', s: '#99f6e4' },
    rows: [
      '.........',
      '....bccd.',
      '....bccd.',
      's...bcc..',
      '.s.bbccc.',
      's..bbcccd',
      '.s.bbbccd',
      '...aaaaaa',
      '.........',
    ],
  },
  totem: {
    palette: { a: '#78350f', b: '#b45309', c: '#fbbf24', g: '#22c55e', h: '#bbf7d0' },
    rows: [
      '....g....',
      '...ghh...',
      '....g....',
      '....b....',
      '...bbc...',
      '....b....',
      '....bc...',
      '...abc...',
      '..aaabb..',
    ],
  },
  build: {
    palette: { a: '#4b5547', b: '#9aa592', c: '#d6ddd0', e: '#6b4423', f: '#b07a46' },
    rows: [
      '.........',
      '.aabbbc..',
      '.aabbbcc.',
      '....ef...',
      '....ef...',
      '....ef...',
      '....ef...',
      '....ef...',
      '.........',
    ],
  },
};

const urls = new Map();

// Data URL của icon (vẽ 1 lần, lưu lại). Ảnh 11×11 (9×9 + viền 1 px); CSS phóng to bằng image-rendering: pixelated.
export function hudIconUrl(name) {
  if (urls.has(name)) return urls.get(name);
  const icon = HUD_ICONS[name];
  const size = ICON_SIZE + 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const filled = (x, y) => x >= 0 && y >= 0 && x < ICON_SIZE && y < ICON_SIZE && icon.rows[y][x] !== '.';
  ctx.fillStyle = OUTLINE;
  for (let y = -1; y <= ICON_SIZE; y++) {
    for (let x = -1; x <= ICON_SIZE; x++) {
      if (filled(x, y)) continue;
      if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) ctx.fillRect(x + 1, y + 1, 1, 1);
    }
  }
  for (let y = 0; y < ICON_SIZE; y++) {
    for (let x = 0; x < ICON_SIZE; x++) {
      const ch = icon.rows[y][x];
      if (ch === '.') continue;
      ctx.fillStyle = icon.palette[ch];
      ctx.fillRect(x + 1, y + 1, 1, 1);
    }
  }
  const url = canvas.toDataURL();
  urls.set(name, url);
  return url;
}
