// Đường mòn & tiểu cảnh trang trí (sau 1.1) — hàm thuần, chỉ import config.js và terrain.js; không mesh, không state.
// world.js đọc để chừa đường cho cỏ / cây và đặt vật trang trí; shader mặt đất (world.js › createGroundMaterial) tô đường
// mòn bằng đúng công thức của pathDistance() — sửa một bên thì sửa cả bên kia.
import { PATHS, DECOR, RING } from './config.js';
import { GATES, gatePoint } from './terrain.js';

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Pha uốn của đường thứ i (mỗi cửa uốn một kiểu)
export const PATH_PHASE = 1.7;

// Độ lệch ngang của tâm đường so với trục cửa tại bán kính radial (m): 0 ở sân Đài và từ straightFrom ra tới cửa.
export function pathMeander(radial, index) {
  const P = PATHS;
  const taper = smoothstep(P.start, P.start + 3, radial) * (1 - smoothstep(P.straightFrom - 4, P.straightFrom, radial));
  return P.meander * taper * Math.sin((radial * Math.PI * 2) / P.meanderWave + index * PATH_PHASE);
}

// Nửa bề rộng đường tại bán kính radial (m): ra ngoài cửa (fadeFrom → end) hẹp dần về endHalfWidth.
export function pathHalfWidth(radial) {
  const P = PATHS;
  const t = Math.min(1, Math.max(0, (radial - P.fadeFrom) / (P.end - P.fadeFrom)));
  return P.halfWidth + (P.endHalfWidth - P.halfWidth) * t;
}

// Khoảng cách (m) từ (x, z) tới mép đường mòn gần nhất: < 0 là trên đường (kể cả sân quanh Đài), > 0 là ngoài.
export function pathDistance(x, z) {
  const P = PATHS;
  let d = Math.hypot(x, z) - P.plazaRadius;
  for (const g of GATES) {
    const radial = x * g.dx + z * g.dz;
    if (radial < P.start || radial > P.end) continue;
    const lateral = x * g.lx + z * g.lz - RING.gateCenter - pathMeander(radial, g.index);
    d = Math.min(d, Math.abs(lateral) - pathHalfWidth(radial));
  }
  return d;
}

// Mọi vật trang trí cố định: [{ id, sprite, x, z }]. Thứ tự cố định (id ổn định cho nhấp nháy đèn).
export function decorPlacements() {
  const out = [];
  const L = DECOR.gateLanterns;
  for (const g of GATES) {
    for (const side of [-1, 1]) {
      const p = gatePoint(g, L.radial, side * L.lateral);
      out.push({ id: `lantern-${g.id}${side < 0 ? 'a' : 'b'}`, sprite: L.sprite, x: p.x, z: p.z });
    }
  }
  const S = DECOR.signposts;
  for (const g of GATES) {
    S.radial.forEach((radial, k) => {
      const side = (k + g.index) % 2 ? 1 : -1; // so le hai bên đường
      const p = gatePoint(g, radial, side * S.lateral);
      out.push({ id: `sign-${g.id}${k}`, sprite: S.sprite, x: p.x, z: p.z });
    });
  }
  DECOR.lairs.forEach((lair, li) => {
    lair.items.forEach((it, k) => {
      out.push({ id: `lair${li}-${k}`, sprite: it.sprite, x: lair.at.x + it.dx, z: lair.at.z + it.dz });
    });
  });
  return out;
}
