// Radar góc trên phải: canvas 2D (DOM), không thêm draw call WebGL. Chỉ đọc state và đẩy lệnh RADAR_FOCUS vào
// state.commands (main.js xử lý: camera lướt tới điểm bấm). ui.js gọi initMinimap / updateMinimap.
// Radar xoay theo camera (lên radar = lên màn hình, khớp WASD); tâm radar luôn là Đài (0, 0).
// Lớp nền (vùng, vành đá, sương) dựng sẵn hướng Bắc-lên và chỉ dựng lại khi tập khu đã thắp trụ đổi.
import { MINIMAP, ENTITIES, ZONES, RING, FOG } from './config.js';
import { isFogged, isSectorLit, sectorOf, sectorId } from './state.js';
import { isRockAt, GATES } from './terrain.js';

const SIZE = MINIMAP.sizePx;
const HALF = SIZE / 2;
const SCALE = (HALF - 2) / MINIMAP.rangeMeters; // px / m — chừa 2 px cho viền

// ---------- Hàm thuần: đổi tọa độ thế giới ↔ radar ----------

// Hướng "phải" và "lên" của màn hình trong thế giới (khớp cách combat.js đổi WASD theo cameraYaw)
function screenAxes(yaw) {
  return { rx: Math.cos(yaw), rz: -Math.sin(yaw), ux: -Math.sin(yaw), uz: -Math.cos(yaw) };
}

// (x, z) thế giới → (px, py) trên canvas radar SIZE×SIZE
export function worldToRadar(x, z, yaw) {
  const a = screenAxes(yaw);
  return { px: HALF + (x * a.rx + z * a.rz) * SCALE, py: HALF - (x * a.ux + z * a.uz) * SCALE };
}

// (px, py) trên radar → (x, z) thế giới
export function radarToWorld(px, py, yaw) {
  const a = screenAxes(yaw);
  const u = (px - HALF) / SCALE;
  const v = -(py - HALF) / SCALE;
  return { x: a.rx * u + a.ux * v, z: a.rz * u + a.uz * v };
}

// Điểm bấm có nằm trong khung tròn không (ngoài khung = bỏ qua)
export function insideRadar(px, py) {
  return Math.hypot(px - HALF, py - HALF) <= HALF - 1;
}

// Danh sách khu đã thắp trụ → khóa để biết khi nào dựng lại lớp nền
export function litKey(state) {
  const lit = [];
  for (let zone = 1; zone < ZONES.length; zone++) {
    for (let q = 0; q < 4; q++) if (isSectorLit(state, sectorId(zone, q))) lit.push(sectorId(zone, q));
  }
  return lit.join(',');
}

// Màu nền của ô (x, z) khi không bị sương che (hướng Bắc-lên, không xét Trưởng làng)
function groundColor(x, z) {
  const r = Math.hypot(x, z);
  if (r > MINIMAP.rangeMeters) return null;
  if (r > RING.bandInner - 0.5 && r < RING.bandOuter + 0.5 && isRockAt(x, z)) return MINIMAP.colors.rock;
  const zone = ZONES.findIndex((zn) => r < zn.outer);
  return MINIMAP.colors.ground[zone < 0 ? ZONES.length - 1 : zone];
}

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

// ---------- DOM ----------

let canvas = null;
let ctx = null;
let clearBase = null; // nền khi mọi khu đã quang sương (dùng cho vùng nhìn quanh Trưởng làng)
let fogBase = null; // nền thật: khu chưa thắp trụ phủ sương tím
let baseKey = null;
let timer = 0;
let clock = 0;
let dragging = false;

function makeCanvas() {
  const c = document.createElement('canvas');
  c.width = SIZE;
  c.height = SIZE;
  return c;
}

// Dữ liệu tĩnh của lớp nền, tính 1 lần: màu đất từng pixel + khu sương chứa pixel (-1 = Vùng 0 / vành đá / ngoài)
let pixelRgb = null; // Uint8Array SIZE*SIZE*3
let pixelSector = null; // Int16Array SIZE*SIZE — chỉ số vào SECTOR_IDS
let pixelInside = null; // Uint8Array — pixel nằm trong bán kính radar
const SECTOR_IDS = [];
for (let zone = 1; zone < ZONES.length; zone++) for (let q = 0; q < 4; q++) SECTOR_IDS.push(sectorId(zone, q));

function hexRgb(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

// Pixel (i, j) hướng Bắc-lên ↔ thế giới x = (i + 0.5 − HALF) / SCALE, z = (j + 0.5 − HALF) / SCALE
function buildStatic() {
  pixelRgb = new Uint8Array(SIZE * SIZE * 3);
  pixelSector = new Int16Array(SIZE * SIZE).fill(-1);
  pixelInside = new Uint8Array(SIZE * SIZE);
  for (let j = 0; j < SIZE; j++) {
    for (let i = 0; i < SIZE; i++) {
      const x = (i + 0.5 - HALF) / SCALE;
      const z = (j + 0.5 - HALF) / SCALE;
      const col = groundColor(x, z);
      if (!col) continue;
      const k = j * SIZE + i;
      pixelInside[k] = 1;
      pixelRgb.set(hexRgb(col), k * 3);
      const s = col === MINIMAP.colors.rock ? null : sectorOf(x, z);
      if (s) pixelSector[k] = SECTOR_IDS.indexOf(s.id);
    }
  }
}

// Dựng lại 2 lớp nền (chỉ khi tập khu đã thắp trụ đổi): vòng lặp mảng phẳng, không gọi hàm hình học
function buildBases() {
  if (!pixelRgb) buildStatic();
  clearBase ??= makeCanvas();
  fogBase ??= makeCanvas();
  const cctx = clearBase.getContext('2d');
  const fctx = fogBase.getContext('2d');
  const clearImg = cctx.createImageData(SIZE, SIZE);
  const fogImg = fctx.createImageData(SIZE, SIZE);
  const litIds = new Set(baseKey ? baseKey.split(',') : []);
  const lit = SECTOR_IDS.map((id) => litIds.has(id));
  const fog = hexRgb(MINIMAP.colors.fog);
  const fogLight = hexRgb(MINIMAP.colors.fogLight);
  for (let j = 0; j < SIZE; j++) {
    for (let i = 0; i < SIZE; i++) {
      const k = j * SIZE + i;
      if (!pixelInside[k]) continue;
      const o = k * 4;
      const r = pixelRgb[k * 3];
      const g = pixelRgb[k * 3 + 1];
      const b = pixelRgb[k * 3 + 2];
      clearImg.data[o] = r;
      clearImg.data[o + 1] = g;
      clearImg.data[o + 2] = b;
      clearImg.data[o + 3] = 255;
      const sec = pixelSector[k];
      if (sec >= 0 && !lit[sec]) {
        const f = BAYER4[(j % 4) * 4 + (i % 4)] / 16 < MINIMAP.fogDither ? fogLight : fog;
        fogImg.data[o] = f[0];
        fogImg.data[o + 1] = f[1];
        fogImg.data[o + 2] = f[2];
      } else {
        fogImg.data[o] = r;
        fogImg.data[o + 1] = g;
        fogImg.data[o + 2] = b;
      }
      fogImg.data[o + 3] = 255;
    }
  }
  cctx.putImageData(clearImg, 0, 0);
  fctx.putImageData(fogImg, 0, 0);
}

function eventToRadar(e) {
  const rect = canvas.getBoundingClientRect();
  return { px: ((e.clientX - rect.left) / rect.width) * SIZE, py: ((e.clientY - rect.top) / rect.height) * SIZE };
}

export function initMinimap(state) {
  const host = document.getElementById('radar');
  if (!host) return;
  canvas = makeCanvas();
  host.append(canvas);
  buildStatic(); // lúc vào ván (cùng lúc dựng thế giới), không phải giữa lúc chơi
  ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  // Bấm / kéo chuột trái trên radar → camera lướt tới điểm đó (về lại khi Trưởng làng đi WASD)
  const focus = (e) => {
    const { px, py } = eventToRadar(e);
    if (!insideRadar(px, py)) return;
    const p = radarToWorld(px, py, state.camera.yaw);
    state.commands.push({ type: 'RADAR_FOCUS', x: p.x, z: p.z });
  };
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    dragging = true;
    focus(e);
  });
  canvas.addEventListener('mousemove', (e) => {
    if (dragging) focus(e);
  });
  window.addEventListener('mouseup', () => {
    dragging = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

function dot(px, py, size, color) {
  ctx.fillStyle = color;
  const h = Math.floor(size / 2);
  ctx.fillRect(Math.round(px) - h, Math.round(py) - h, size, size);
}

// Đầu lâu pixel 7×6 (Boss)
const SKULL = ['.#####.', '#######', '#..#..#', '#######', '.##.##.', '.#.#.#.'];
function skull(px, py, color) {
  const x0 = Math.round(px) - 3;
  const y0 = Math.round(py) - 3;
  ctx.fillStyle = MINIMAP.colors.rim;
  ctx.fillRect(x0 - 1, y0 - 1, 9, 8);
  ctx.fillStyle = color;
  SKULL.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) if (row[i] === '#') ctx.fillRect(x0 + i, y0 + j, 1, 1);
  });
}

// Mũi tên tam giác ở (px, py) chĩa theo hướng (dx, dy) trên radar
function arrow(px, py, dx, dy, color) {
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(px + ux * 5, py + uy * 5);
  ctx.lineTo(px - ux * 3 - uy * 4, py - uy * 3 + ux * 4);
  ctx.lineTo(px - ux * 3 + uy * 4, py - uy * 3 - ux * 4);
  ctx.closePath();
  ctx.fill();
}

const CARDINALS = [
  { label: 'B', x: 0, z: -1 },
  { label: 'Đ', x: 1, z: 0 },
  { label: 'N', x: 0, z: 1 },
  { label: 'T', x: -1, z: 0 },
];

function draw(state) {
  const C = MINIMAP.colors;
  const yaw = state.camera.yaw;
  const key = litKey(state);
  if (key !== baseKey || !fogBase) {
    baseKey = key;
    buildBases();
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, SIZE, SIZE);
  // Nền xoay theo camera: radar = xoay(+yaw) × nền Bắc-lên
  ctx.save();
  ctx.beginPath();
  ctx.arc(HALF, HALF, HALF - 1, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = C.fog;
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.translate(HALF, HALF);
  ctx.rotate(yaw);
  ctx.translate(-HALF, -HALF);
  ctx.drawImage(fogBase, 0, 0);
  // Vùng nhìn quanh Trưởng làng trong sương (FOG.visionRadius — cùng luật với isFogged)
  const c = state.chief;
  ctx.beginPath();
  ctx.arc(HALF + c.x * SCALE, HALF + c.z * SCALE, FOG.visionRadius * SCALE, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(clearBase, 0, 0);
  ctx.restore();

  const at = (e) => worldToRadar(e.x, e.z, yaw);
  const blinkOn = Math.floor(clock / MINIMAP.blinkSeconds) % 2 === 0;

  // Khung vùng nhìn của camera (4 góc màn hình chiếu xuống mặt đất — main.js ghi vào state.cameraView)
  const view = state.cameraView;
  if (view?.corners) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(HALF, HALF, HALF - 1, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = C.view;
    ctx.lineWidth = 1;
    ctx.beginPath();
    view.corners.forEach((p, i) => {
      const q = at(p);
      if (i === 0) ctx.moveTo(Math.round(q.px) + 0.5, Math.round(q.py) + 0.5);
      else ctx.lineTo(Math.round(q.px) + 0.5, Math.round(q.py) + 0.5);
    });
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  // Cửa đang báo động / bị tràn vào: mũi tên đỏ nhấp nháy ngoài vành đá, chĩa vào Đài
  const r = state.raid;
  if (r.phase === 'ALARM' || r.phase === 'RAID') {
    for (const gi of r.gates) {
      const g = GATES[gi];
      const p = worldToRadar(g.dx * MINIMAP.arrowRadius + g.lx * RING.gateCenter, g.dz * MINIMAP.arrowRadius + g.lz * RING.gateCenter, yaw);
      arrow(p.px, p.py, HALF - p.px, HALF - p.py, blinkOn ? C.alarm[0] : C.alarm[1]);
    }
  }

  // Đài + Bệ Đá Cổ (vị trí cố định, luôn hiện để định hướng)
  for (const e of state.entities) {
    if (e.type === 'altar') {
      const p = at(e);
      dot(p.px, p.py, 5, C.rim);
      dot(p.px, p.py, 3, C.altar);
    } else if (e.type === 'pedestal') {
      const p = at(e);
      dot(p.px, p.py, 3, e.tower === 'LIT' ? C.pedestalLit : C.pedestal);
    }
  }

  // Điểm khai thác (Gỗ, Đá, Vườn Nấm, mỏ): ô vuông nhỏ màu tài nguyên, cạn hàng thì xám; mỏ trong khu còn sương thì ẩn
  for (const e of state.entities) {
    const def = ENTITIES[e.type];
    if (def.kind !== 'node' || isFogged(state, e.x, e.z)) continue;
    const p = at(e);
    dot(p.px, p.py, 4, C.rim);
    dot(p.px, p.py, 2, e.stock > 0 ? C.nodes[def.resource] ?? C.nodeEmpty : C.nodeEmpty);
  }

  // Phế tích chờ tái thiết (sau 1.3): chấm vàng nhấp nháy như dấu "!" trên đầu, khu còn sương thì ẩn
  if (blinkOn) {
    for (const e of state.entities) {
      if (ENTITIES[e.type].kind !== 'ruin' || isFogged(state, e.x, e.z)) continue;
      const p = at(e);
      dot(p.px, p.py, 5, C.rim);
      dot(p.px, p.py, 3, C.ruin);
    }
  }

  // Điểm trấn giữ
  if (state.squadStance === 'HOLD' && state.holdAnchor) {
    const p = at(state.holdAnchor);
    ctx.strokeStyle = C.hold;
    ctx.strokeRect(Math.round(p.px) - 3.5, Math.round(p.py) - 3.5, 7, 7);
  }

  // Phe ta, quái, Boss
  const bosses = [];
  for (const e of state.entities) {
    if (e.status !== 'ALIVE') continue;
    const def = ENTITIES[e.type];
    if (def.kind === 'villager' || def.kind === 'soldier') {
      const p = at(e);
      dot(p.px, p.py, 3, C.ally);
    } else if (def.kind === 'monster') {
      if (def.boss) {
        if (!isFogged(state, e.x, e.z)) bosses.push(e);
        continue;
      }
      if (e.asleep || e.raidRetreat || isFogged(state, e.x, e.z)) continue;
      const p = at(e);
      if (e.raid) dot(p.px, p.py, 3, blinkOn ? C.raid[0] : C.raid[1]);
      else dot(p.px, p.py, 2, C.monster);
    }
  }
  for (const b of bosses) {
    const p = at(b);
    skull(p.px, p.py, ENTITIES[b.type].radarColor ?? C.monster);
  }

  // Trưởng làng: chấm trắng viền xanh, vẽ sau cùng
  if (c.status === 'ALIVE' || c.status === 'FAINTED') {
    const p = at(c);
    dot(p.px, p.py, 7, C.rim);
    dot(p.px, p.py, 5, C.chiefEdge);
    dot(p.px, p.py, 3, C.chief);
  }

  // Chữ hướng sát mép (xoay theo camera)
  ctx.font = '14px VT323, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const d of CARDINALS) {
    const p = worldToRadar(d.x, d.z, yaw);
    const len = Math.hypot(p.px - HALF, p.py - HALF) || 1;
    const lx = HALF + ((p.px - HALF) / len) * MINIMAP.labelRadiusPx;
    const ly = HALF + ((p.py - HALF) / len) * MINIMAP.labelRadiusPx;
    ctx.fillStyle = C.rim;
    ctx.fillRect(Math.round(lx) - 5, Math.round(ly) - 6, 10, 12);
    ctx.fillStyle = d.label === 'B' ? C.north : C.label;
    ctx.fillText(d.label, Math.round(lx), Math.round(ly) + 1);
  }
}

// rawDt: thời gian thật (radar vẫn nháy khi hit-stop). Vẽ lại MINIMAP.refreshHz lần mỗi giây.
export function updateMinimap(state, rawDt) {
  if (!ctx) return;
  clock += rawDt;
  timer -= rawDt;
  if (timer > 0) return;
  timer = 1 / MINIMAP.refreshHz;
  draw(state);
}

