// Địa hình: vành đá tự nhiên quanh Vùng 0 + 4 cửa ngõ (M4).
// Va chạm bám lưới BUILD.gridSize và chỉ đường đi vòng qua cửa cho mọi đơn vị. Chỉ import config.js, không giữ mesh.
import { RING, BUILD } from './config.js';

const G = BUILD.gridSize;
const NEAR = RING.bandInner - 2; // ngoài dải [NEAR, FAR] chắc chắn không chạm đá (ô 2 m + bán kính đơn vị)
const FAR = RING.bandOuter + 2;

function cellCenter(v) {
  return (Math.floor(v / G) + 0.5) * G;
}

// Ô cửa: 3 ô quanh trục Bắc–Nam (trục ngang là x) hoặc Đông–Tây (trục ngang là z)
function isGateCellCenter(cx, cz) {
  const ax = Math.abs(cx);
  const az = Math.abs(cz);
  if (az > ax) return RING.gateCellCenters.includes(cx);
  if (ax > az) return RING.gateCellCenters.includes(cz);
  return false;
}

function inBand(cx, cz) {
  const r = Math.hypot(cx, cz);
  return r >= RING.bandInner && r < RING.bandOuter;
}

// Chỉ số cửa (theo RING.gates) của một ô cửa (tâm ô trong dải vành đá)
function gateIndexOfCell(cx, cz) {
  const vertical = Math.abs(cz) > Math.abs(cx); // cửa Bắc/Nam
  return RING.gates.findIndex((g) => (vertical ? g.dz === Math.sign(cz) : g.dx === Math.sign(cx)));
}

// Ô chứa điểm (x, z) là đá. closed: mặt nạ bit các cửa đang bị Hàng Rào bịt (chỉ quái Fog Raid truyền vào) —
// ô của cửa bịt cũng tính là đá.
export function isRockAt(x, z, closed = 0) {
  const cx = cellCenter(x);
  const cz = cellCenter(z);
  if (!inBand(cx, cz)) return false;
  if (!isGateCellCenter(cx, cz)) return true;
  return closed !== 0 && ((closed >> gateIndexOfCell(cx, cz)) & 1) === 1;
}

// Ô chứa điểm (x, z) thuộc vành đá (đá hoặc ô cửa) — không xây công trình lên đây
export function isRingCellAt(x, z) {
  return inBand(cellCenter(x), cellCenter(z));
}

// Tâm mọi ô đá (để world.js vẽ)
export function rockCells() {
  const out = [];
  const n = Math.ceil(FAR / G);
  for (let i = -n; i < n; i++) {
    for (let j = -n; j < n; j++) {
      const x = (i + 0.5) * G;
      const z = (j + 0.5) * G;
      if (inBand(x, z) && !isGateCellCenter(x, z)) out.push({ x, z });
    }
  }
  return out;
}

// Đơn vị (bán kính RING.unitRadius) đứng ở (x, z) có chạm đá không
export function isBlocked(x, z, closed = 0) {
  const r = Math.hypot(x, z);
  if (r < NEAR || r > FAR) return false;
  const u = RING.unitRadius;
  return (
    isRockAt(x, z, closed) || isRockAt(x + u, z, closed) || isRockAt(x - u, z, closed) ||
    isRockAt(x, z + u, closed) || isRockAt(x, z - u, closed)
  );
}

// Di chuyển có trượt dọc vách đá: thử cả bước, rồi chỉ trục x, rồi chỉ trục z. Trả về true nếu đã nhích được.
// Đơn vị đang kẹt trong đá (bị đẩy vào) thì cho đi tự do — pushOutOfRock sẽ đẩy ra.
export function slideMove(e, nx, nz, closed = 0) {
  if (!isBlocked(nx, nz, closed) || isBlocked(e.x, e.z, closed)) {
    e.x = nx;
    e.z = nz;
    return true;
  }
  if (!isBlocked(nx, e.z, closed)) {
    e.x = nx;
    return true;
  }
  if (!isBlocked(e.x, nz, closed)) {
    e.z = nz;
    return true;
  }
  return false;
}

const DIRS = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)]);

// Đơn vị bị lực tách đơn vị đẩy vào đá: tìm chỗ trống gần nhất (ưu tiên phía của nó so với vành đá).
export function pushOutOfRock(e, closed = 0) {
  if (!isBlocked(e.x, e.z, closed)) return;
  const r = Math.hypot(e.x, e.z) || 1;
  const sign = r < RING.radius ? -1 : 1;
  const rx = (e.x / r) * sign;
  const rz = (e.z / r) * sign;
  for (let d = RING.pushOutStep; d <= RING.pushOutMax; d += RING.pushOutStep) {
    if (!isBlocked(e.x + rx * d, e.z + rz * d, closed)) {
      e.x += rx * d;
      e.z += rz * d;
      return;
    }
    for (const [dx, dz] of DIRS) {
      if (!isBlocked(e.x + dx * d, e.z + dz * d, closed)) {
        e.x += dx * d;
        e.z += dz * d;
        return;
      }
    }
  }
}

// Điểm bấm chuột rơi vào vách đá: kéo theo bán kính về phía của Trưởng làng (inside = trong làng) tới chỗ trống
// gần nhất, để Trưởng làng đi tới sát vách thay vì đi vòng qua cửa sang phía bên kia. Không phải đá thì giữ nguyên.
export function freeSpotOnSide(x, z, inside, closed = 0) {
  if (!isBlocked(x, z, closed)) return { x, z };
  const r = Math.hypot(x, z) || 1;
  const sign = inside ? -1 : 1;
  for (let d = RING.pushOutStep; d <= RING.pushOutMax; d += RING.pushOutStep) {
    const nx = x + (x / r) * sign * d;
    const nz = z + (z / r) * sign * d;
    if (!isBlocked(nx, nz, closed)) return { x: nx, z: nz };
  }
  return { x, z };
}

// ---------- Chỉ đường qua cửa ----------

// 4 cửa: (dx, dz) hướng ra ngoài, (lx, lz) trục ngang (luôn là +x hoặc +z, khớp ô cửa ở isGateCellCenter);
// inner/outer: điểm dẫn đường 2 phía cửa
export const GATES = RING.gates.map((g, index) => {
  const lx = Math.abs(g.dz);
  const lz = Math.abs(g.dx);
  const c = RING.gateCenter;
  const at = (radial) => ({ x: g.dx * radial + lx * c, z: g.dz * radial + lz * c });
  return { ...g, index, lx, lz, center: at(RING.radius), inner: at(RING.gateInner), outer: at(RING.gateOuter) };
});

// Điểm (x, z) theo hướng cửa ở bán kính radial, lệch ngang lateral (tính từ tâm cửa)
export function gatePoint(gate, radial, lateral = 0) {
  const c = RING.gateCenter + lateral;
  return { x: gate.dx * radial + gate.lx * c, z: gate.dz * radial + gate.lz * c };
}

// Hành lang của cửa đang mở chứa (x, z); cửa bịt không còn hành lang (đi vòng như vách đá)
function corridorGate(x, z, closed) {
  for (const g of GATES) {
    if ((closed >> g.index) & 1) continue;
    const radial = x * g.dx + z * g.dz;
    const lat = x * g.lx + z * g.lz;
    if (radial >= RING.corridorRadial[0] && radial <= RING.corridorRadial[1] && Math.abs(lat - RING.gateCenter) <= RING.corridorHalfWidth) {
      return g;
    }
  }
  return null;
}

// Đoạn thẳng a→b không chạm đá (lấy mẫu mỗi RING.lineSampleStep) — chỉ dùng quanh cửa nên đoạn ngắn
function lineClear(ax, az, bx, bz, closed) {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / RING.lineSampleStep);
  for (let i = 1; i <= n; i++) if (isBlocked(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n, closed)) return false;
  return true;
}

function isInside(x, z) {
  return Math.hypot(x, z) < RING.radius;
}

// Khoảng cách nhỏ nhất từ Đài (gốc tọa độ) tới đoạn thẳng a→b
function clearance(ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const l2 = vx * vx + vz * vz;
  const t = l2 > 0 ? Math.min(1, Math.max(0, -(ax * vx + az * vz) / l2)) : 0;
  return Math.hypot(ax + vx * t, az + vz * t);
}

function angleDelta(a0, a1) {
  let d = a1 - a0;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Hai điểm đều ở ngoài vành đá: đường thẳng nếu không cắt vành, không thì đi vòng theo cung bán kính arcRadius
function outsideRoute(x, z, tx, tz) {
  if (clearance(x, z, tx, tz) >= RING.clearRadius) return null;
  const a0 = Math.atan2(z, x);
  const d = angleDelta(a0, Math.atan2(tz, tx));
  if (Math.abs(d) <= 0.15) return null; // gần cùng hướng: đi thẳng tới (chạm vách thì trượt)
  const r = Math.hypot(x, z);
  const R = Math.max(RING.arcRadius, Math.min(r, Math.hypot(tx, tz)));
  // Còn sát vành đá (vd. vừa ra khỏi cửa): đi thẳng ra xa trước, đi vòng theo cung sau — tránh cắt chéo vào vách
  const step = r < R - 0.5 ? 0 : Math.sign(d) * Math.min(Math.abs(d), RING.arcStep);
  return { x: Math.cos(a0 + step) * R, z: Math.sin(a0 + step) * R };
}

// Ước lượng quãng đường giữa 2 điểm ở ngoài vành đá (đi vòng nếu cần)
function outsideDistance(ax, az, bx, bz) {
  if (clearance(ax, az, bx, bz) >= RING.clearRadius) return Math.hypot(bx - ax, bz - az);
  const R = RING.arcRadius;
  const ra = Math.hypot(ax, az);
  const rb = Math.hypot(bx, bz);
  return R * Math.abs(angleDelta(Math.atan2(az, ax), Math.atan2(bz, bx))) + Math.abs(ra - R) + Math.abs(rb - R);
}

// Quãng đường ước lượng từ (x, z) ở ngoài vành đá tới điểm ngoài của cửa (đi vòng nếu cần)
export function outsideGateDistance(x, z, gate) {
  return outsideDistance(x, z, gate.outer.x, gate.outer.z);
}

// Cửa đang mở cho quãng đường ngắn nhất từ (x, z) ở phía uIn sang (tx, tz) ở phía bên kia; null nếu bịt hết
function bestGate(x, z, tx, tz, uIn, closed) {
  let best = null;
  let bestCost = Infinity;
  for (const g of GATES) {
    if ((closed >> g.index) & 1) continue;
    const cost = uIn
      ? Math.hypot(g.inner.x - x, g.inner.z - z) + outsideDistance(g.outer.x, g.outer.z, tx, tz)
      : outsideDistance(x, z, g.outer.x, g.outer.z) + Math.hypot(tx - g.inner.x, tz - g.inner.z);
    if (cost < bestCost) {
      best = g;
      bestCost = cost;
    }
  }
  return best;
}

// Điểm dẫn đường kế tiếp từ (x, z) tới (tx, tz); null = đi thẳng tới đích.
// closed: mặt nạ cửa bịt (0 = mọi cửa mở, như phe ta / quái thường).
export function routeTarget(x, z, tx, tz, closed = 0) {
  const tIn = isInside(tx, tz);
  const g = corridorGate(x, z, closed);
  if (g) {
    if (lineClear(x, z, tx, tz, closed)) return null; // thấy đường thẳng tới đích
    if (corridorGate(tx, tz, closed) === g) return gatePoint(g, tx * g.dx + tz * g.dz); // cùng cửa nhưng bị mép vách che: về trục cửa trước
    // Đang trong hành lang cửa: chưa sang phía của đích, hoặc còn trong khe giữa 2 vách → đi dọc trục cửa
    const radial = x * g.dx + z * g.dz;
    const inThroat = radial > RING.throat[0] && radial < RING.throat[1];
    if (radial < RING.radius !== tIn || inThroat) return tIn ? g.inner : g.outer;
  }
  const uIn = isInside(x, z);
  if (uIn && tIn) return null; // trong làng: đường thẳng không cắt vành đá
  if (!uIn && !tIn) return outsideRoute(x, z, tx, tz);
  const best = bestGate(x, z, tx, tz, uIn, closed);
  if (!best) return uIn ? null : outsideRoute(x, z, tx, tz); // bịt cả 4 cửa: combat.js cho quái đập rào thay vì đi tiếp
  return uIn ? best.inner : outsideRoute(x, z, best.outer.x, best.outer.z) ?? best.outer;
}

// Một bước đi về (tx, tz), tránh đá. null = đã tới (trong stopAt); không thì { dx, dz, moved } (hướng đi để quay mặt).
export function stepToward(e, tx, tz, maxStep, stopAt = 0, closed = 0) {
  if (Math.hypot(tx - e.x, tz - e.z) <= stopAt + 1e-3) return null;
  const wp = routeTarget(e.x, e.z, tx, tz, closed);
  const dx = (wp ? wp.x : tx) - e.x;
  const dz = (wp ? wp.z : tz) - e.z;
  const d = Math.hypot(dx, dz);
  const step = Math.min(maxStep, wp ? d : d - stopAt);
  if (d < 1e-4 || step <= 0) return { dx, dz, moved: false };
  return { dx, dz, moved: slideMove(e, e.x + (dx / d) * step, e.z + (dz / d) * step, closed) };
}
