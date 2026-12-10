// Đường mòn & tiểu cảnh trang trí (sau 1.1) — hàm thuần, chỉ import config.js và terrain.js; không mesh, không state.
// world.js đọc để chừa đường cho cỏ / cây và đặt vật trang trí; shader mặt đất (world.js › createGroundMaterial) tô đường
// mòn bằng đúng công thức của pathDistance() — sửa một bên thì sửa cả bên kia.
import { PATHS, DECOR, RING, BUILD, STREAM, ZONES } from './config.js';
import { GATES, gatePoint, rockCells } from './terrain.js';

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

// ---------- Suối & cầu gỗ (sau 1.3): chỉ hình vẽ — shader mặt đất (world.js) tô bằng đúng các công thức dưới ----------

// Đường giữa dòng suối: STREAM.points nối mượt Catmull-Rom thành STREAM.samples điểm; cum[i] = quãng dọc dòng tới điểm i (m).
let streamCache = null;
export function streamPath() {
  if (streamCache) return streamCache;
  const P = STREAM.points;
  const pts = [];
  const n = STREAM.samples;
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * (P.length - 1);
    const k = Math.min(P.length - 2, Math.floor(t));
    const u = t - k;
    const p0 = P[Math.max(0, k - 1)];
    const p1 = P[k];
    const p2 = P[k + 1];
    const p3 = P[Math.min(P.length - 1, k + 2)];
    const cr = (a, b, c, d) => 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
    pts.push([cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])]);
  }
  const cum = [0];
  for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  streamCache = { pts, cum, length: cum[n - 1] };
  return streamCache;
}

// Nửa bề rộng mặt nước tại quãng s dọc dòng: vũng mạch nước ở đầu, dao động nhẹ, hẹp dần ở đoạn cuối.
export function streamHalfWidth(s) {
  const S = STREAM;
  const L = streamPath().length;
  let hw = S.halfWidth * (1 + S.widthWave * Math.sin((s * Math.PI * 2) / S.widthWaveLength));
  hw += (S.spring - hw) * (1 - smoothstep(0, S.springLength, s));
  return hw * (1 - smoothstep(L - S.endTaper, L, s));
}

// { d, s, lat }: d = khoảng cách (m) tới mép nước (< 0 là trong nước), s = quãng dọc dòng của điểm gần nhất trên đường
// giữa dòng, lat = lệch ngang có dấu so với đường giữa dòng.
export function streamInfo(x, z, segments = null) {
  const { pts, cum } = streamPath();
  let best = Infinity;
  let bs = 0;
  let blat = 0;
  const n = segments ? segments.length : pts.length - 1;
  for (let k = 0; k < n; k++) {
    const i = segments ? segments[k] : k;
    const [ax, az] = pts[i];
    const ex = pts[i + 1][0] - ax;
    const ez = pts[i + 1][1] - az;
    const len2 = ex * ex + ez * ez;
    const t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / len2));
    const dx = x - (ax + ex * t);
    const dz = z - (az + ez * t);
    const d2 = dx * dx + dz * dz;
    if (d2 < best) {
      best = d2;
      bs = cum[i] + t * (cum[i + 1] - cum[i]);
      blat = ex * dz - ez * dx < 0 ? -1 : 1;
    }
  }
  const dist = Math.sqrt(best);
  return { d: dist - streamHalfWidth(bs), s: bs, lat: blat * dist };
}

// Bề rộng dải bờ tại quãng s: hẹp dần ở đoạn cuối cùng nhịp với mặt nước.
export function streamBankWidth(s) {
  const L = streamPath().length;
  return STREAM.bank * (1 - smoothstep(L - STREAM.endTaper, L, s));
}

// Khoảng cách (m) tới mép bờ suối (mép ngoài dải bờ): < 0 là trên nước hoặc bờ.
export function streamBankDistance(x, z) {
  const info = streamInfo(x, z);
  return info.d - streamBankWidth(info.s);
}

// Cầu gỗ ở chỗ suối cắt đường mòn của mỗi cửa trong STREAM.bridges.gates: [{ id, gate, radial, x, z, ax, az, bx, bz }]
// (a = hướng đường từ Đài ra cửa, b = trục ngang của cửa). Tâm cầu nằm trên đường giữa đường mòn, ngay chỗ giữa dòng.
let bridgeCache = null;
export function bridgePlacements() {
  if (bridgeCache) return bridgeCache;
  bridgeCache = STREAM.bridges.gates.map((id) => {
    const g = GATES.find((gg) => gg.id === id);
    let best = null;
    for (let radial = PATHS.start; radial <= RING.bandInner; radial += 0.02) {
      const p = gatePoint(g, radial, pathMeander(radial, g.index));
      const off = Math.abs(streamInfo(p.x, p.z).lat);
      if (!best || off < best.off) best = { off, radial, ...p };
    }
    return { id: `bridge-${id}`, gate: id, radial: best.radial, x: best.x, z: best.z, ax: g.dx, az: g.dz, bx: g.lx, bz: g.lz };
  });
  return bridgeCache;
}

// Loại ô trong bản đồ suối (streamCells): cùng mã với shader mặt đất (world.js)
export const STREAM_KIND = { none: 0, bank: 1, water: 2, shallow: 3, deck: 4, shade: 5 };
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const mod4 = (n) => ((n % 4) + 4) % 4;

// Bản đồ suối & mặt cầu theo ô điểm ảnh mặt đất (cellsPerMeter ô / m), tính 1 lần lúc dựng thế giới: world.js đưa lên
// DataTexture, shader mặt đất chỉ đọc ô (không tính lại khoảng cách mỗi điểm ảnh). Mỗi ô 4 số: [loại (STREAM_KIND),
// quãng dọc dòng s, lệch ngang lat, tông gỗ mặt cầu 0–3]. Mép nước / bờ ghép lốm đốm Bayer 4×4 theo ô (cùng ma trận với
// shader mặt đất). Trả { x0, z0 (ô góc), w, h (số ô), data }.
export function streamCells(cellsPerMeter) {
  const S = STREAM;
  const c = cellsPerMeter;
  const { pts } = streamPath();
  const reach = S.spring * 1.2 + S.bank + S.edge + 0.2; // m — ô xa đường giữa dòng hơn mức này chắc chắn là cỏ
  const B = S.bridges;
  const bridges = bridgePlacements();
  const xs = [...pts.map((p) => p[0]), ...bridges.map((b) => b.x)];
  const zs = [...pts.map((p) => p[1]), ...bridges.map((b) => b.z)];
  const pad = Math.max(reach, B.halfLength + 0.5, B.halfWidth + 0.5);
  const x0 = Math.floor((Math.min(...xs) - pad) * c);
  const z0 = Math.floor((Math.min(...zs) - pad) * c);
  const w = Math.ceil((Math.max(...xs) + pad) * c) - x0;
  const h = Math.ceil((Math.max(...zs) + pad) * c) - z0;
  const data = new Float32Array(w * h * 4);
  // lưới thô 1 m: mỗi ô thô giữ danh sách đoạn dòng ở gần (ô tinh chỉ xét các đoạn đó; không đoạn nào gần → cỏ)
  const near = (x, z) => {
    const list = [];
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i];
      const ex = pts[i + 1][0] - ax;
      const ez = pts[i + 1][1] - az;
      const t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)));
      const dx = x - ax - ex * t;
      const dz = z - az - ez * t;
      if (dx * dx + dz * dz < (reach + 1.5) * (reach + 1.5)) list.push(i);
    }
    return list.length ? list : null;
  };
  const mx0 = Math.floor(x0 / c);
  const mz0 = Math.floor(z0 / c);
  const mw = Math.ceil((x0 + w) / c) - mx0 + 1;
  const coarse = new Array(mw * (Math.ceil((z0 + h) / c) - mz0 + 1)).fill(undefined); // undefined: chưa xét, null: xa
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const cx = x0 + i;
      const cz = z0 + j;
      const x = (cx + 0.5) / c;
      const z = (cz + 0.5) / c;
      const k = (Math.floor(z) - mz0) * mw + Math.floor(x) - mx0;
      if (coarse[k] === undefined) coarse[k] = near(Math.floor(x) + 0.5, Math.floor(z) + 0.5);
      if (!coarse[k]) continue;
      const info = streamInfo(x, z, coarse[k]);
      const b = (BAYER4[mod4(cx) + mod4(cz) * 4] + 0.5) / 16 - 0.5;
      let kind = STREAM_KIND.none;
      if (info.d < b * S.edge) kind = info.d > -S.shallow ? STREAM_KIND.shallow : STREAM_KIND.water;
      else if (info.d < streamBankWidth(info.s) + b * S.edge) kind = STREAM_KIND.bank;
      if (kind === STREAM_KIND.none) continue;
      const o = (j * w + i) * 4;
      data[o] = kind;
      data[o + 1] = info.s;
      data[o + 2] = info.lat;
    }
  }
  // Mặt cầu: ván ngang (plankPx điểm ảnh + 1 khe), dầm 2 bên (beamPx), đinh ở mép dầm; nước sát 2 mép cầu tối đi (bóng dầm)
  const lenPx = Math.round(B.halfLength * 2 * c);
  const widPx = Math.round(B.halfWidth * 2 * c);
  for (const br of bridges) {
    const span = Math.ceil(Math.hypot(B.halfLength, B.halfWidth + 0.2) * c) + 1;
    const bi = Math.floor(br.x * c) - x0;
    const bj = Math.floor(br.z * c) - z0;
    for (let j = Math.max(0, bj - span); j < Math.min(h, bj + span); j++) {
      for (let i = Math.max(0, bi - span); i < Math.min(w, bi + span); i++) {
        const x = (x0 + i + 0.5) / c - br.x;
        const z = (z0 + j + 0.5) / c - br.z;
        const pu = Math.floor((x * br.ax + z * br.az + B.halfLength) * c);
        const pv = Math.floor((x * br.bx + z * br.bz + B.halfWidth) * c);
        if (pu < 0 || pu >= lenPx) continue;
        const o = (j * w + i) * 4;
        if (pv < 0 || pv >= widPx) {
          if ((pv >= -2 && pv < 0) || (pv >= widPx && pv < widPx + 2)) {
            if (data[o] === STREAM_KIND.water || data[o] === STREAM_KIND.shallow) data[o] = STREAM_KIND.shade;
          }
          continue;
        }
        const inPlank = pu % (B.plankPx + 1);
        const plank = Math.floor(pu / (B.plankPx + 1));
        let tone;
        if (pv === 0 || pv === widPx - 1 || pu === 0 || pu === lenPx - 1) tone = 0; // viền ngoài
        else if (pv < B.beamPx || pv >= widPx - B.beamPx) tone = pv < widPx / 2 ? 1 : 3; // dầm: trái khuất, phải sáng
        else if (inPlank === B.plankPx) tone = 0; // khe ván
        else if ((pv === B.beamPx || pv === widPx - B.beamPx - 1) && inPlank === 1) tone = 0; // đinh
        else tone = (plank * 7) % 5 === 0 ? 1 : inPlank === 0 ? 3 : 2; // vài tấm ván sẫm, mép trên tấm ván sáng
        data[o] = STREAM_KIND.deck;
        data[o + 3] = tone;
      }
    }
  }
  return { x0, z0, w, h, data };
}

// Công trình có nền móng chữ nhật [x0, x1] × [z0, z1] chạm nước / bờ suối (cộng STREAM.buildClear) không — lấy mẫu mỗi
// 0,5 m (dải nước + bờ rộng ≥ 1 m nên không lọt).
export function rectHitsStream(x0, x1, z0, z1) {
  const step = 0.5;
  for (let x = x0; x <= x1 + 1e-6; x += step) {
    for (let z = z0; z <= z1 + 1e-6; z += step) if (streamBankDistance(x, z) < STREAM.buildClear) return true;
  }
  return false;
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
  // Cột đèn lồng gỗ dọc đường mòn (so le hai bên) + 2 cột chéo nhau ở 2 đầu mỗi cầu gỗ; bỏ cột đường quá gần cầu
  const LP = DECOR.lanternPosts;
  const bridges = bridgePlacements();
  for (const g of GATES) {
    LP.radial.forEach((radial, k) => {
      if (bridges.some((b) => b.gate === g.id && Math.abs(b.radial - radial) < LP.bridgeGap)) return;
      const side = (k + g.index + 1) % 2 ? 1 : -1;
      const p = gatePoint(g, radial, pathMeander(radial, g.index) + side * LP.lateral);
      out.push({ id: `post-${g.id}${k}`, sprite: LP.sprite, x: p.x, z: p.z });
    });
  }
  for (const b of bridges) {
    const g = GATES.find((gg) => gg.id === b.gate);
    for (const side of [-1, 1]) {
      const radial = b.radial + side * (STREAM.bridges.halfLength + LP.bridgeEnd);
      const p = gatePoint(g, radial, pathMeander(radial, g.index) + side * LP.lateral);
      out.push({ id: `post-${b.id}${side < 0 ? 'a' : 'b'}`, sprite: LP.sprite, x: p.x, z: p.z });
    }
  }
  DECOR.lairs.forEach((lair, li) => {
    lair.items.forEach((it, k) => {
      out.push({ id: `lair${li}-${k}`, sprite: it.sprite, x: lair.at.x + it.dx, z: lair.at.z + it.dz });
    });
  });
  return out;
}

// ---------- Nấm Khổng Lồ & Tượng Đá Rêu rải ở Vùng 1–3 (sau 1.3) ----------

// [{ id, sprite, x, z, scale, color?, chunk }]: rải theo seed riêng trong từng vùng (DECOR.scatter.zones), tránh các
// vòng avoid [{ x, z, r }] (thực thể cố định, hang Boss, cây — world.js đưa vào), đường mòn, suối, vành đá và nhau.
// chunk = vùng × 4 + góc phần tư: world.js gộp mỗi (sprite, chunk) 1 InstancedMesh để bỏ vẽ cả nhóm khi ngoài khung nhìn.
export function scatterPlacements(avoid = []) {
  const C = DECOR.scatter;
  const rand = mulberry32(C.seed);
  const out = [];
  const limit = C.mapLimit;
  for (const [zoneKey, kinds] of Object.entries(C.zones)) {
    const zone = Number(zoneKey);
    const inner = Math.max(ZONES[zone].inner, C.minRadius);
    const outer = ZONES[zone].outer;
    for (const kind of kinds) {
      let placed = 0;
      for (let tries = 0; placed < kind.count && tries < kind.count * 60; tries++) {
        const a = rand() * Math.PI * 2;
        const r = Math.sqrt(inner * inner + rand() * (outer * outer - inner * inner));
        const pick = rand();
        const size = rand();
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        if (Math.abs(x) > limit || Math.abs(z) > limit) continue;
        if (pathDistance(x, z) < C.clearPath || streamBankDistance(x, z) < C.clearPath) continue;
        if (avoid.some((o) => Math.hypot(x - o.x, z - o.z) < o.r)) continue;
        if (out.some((o) => Math.hypot(x - o.x, z - o.z) < C.spacing)) continue;
        const quadrant = (Math.floor(((Math.atan2(-z, x) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 2))) % 4;
        const item = {
          id: `scatter-${zone}-${kind.sprite}-${placed}`, sprite: kind.sprite, x, z,
          scale: kind.scale[0] + size * (kind.scale[1] - kind.scale[0]), chunk: zone * 4 + quadrant,
        };
        if (kind.colors) item.color = kind.colors[Math.floor(pick * kind.colors.length)];
        out.push(item);
        placed++;
      }
    }
  }
  return out;
}

// ---------- Tường vành đai & Trụ Cổng (chỉ hình vẽ: va chạm, radar vẫn đọc ô đá của terrain.js) ----------

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 2 Trụ Đá Cổng Làng ở 2 mép khe mỗi cửa: [{ id, sprite, x, z }] (world.js vẽ chung với tiểu cảnh để có đèn / lớp phát sáng)
export function gatePillarPlacements() {
  const P = DECOR.gatePillars;
  const out = [];
  for (const g of GATES) {
    for (const side of [-1, 1]) {
      const p = gatePoint(g, P.radial, side * P.lateral);
      out.push({ id: `pillar-${g.id}${side < 0 ? 'a' : 'b'}`, sprite: P.sprite, x: p.x, z: p.z });
    }
  }
  return out;
}

// Ô (x, z) gần cửa: phía ngoài Đài theo trục cửa và cách trục cửa (theo trục ngang) dưới `clear` m
export function nearGate(x, z, clear) {
  return GATES.some((g) => x * g.dx + z * g.dz > 0 && Math.abs(x * g.lx + z * g.lz - RING.gateCenter) < clear);
}

// Mỗi ô đá 1 mảnh tường: [{ sprite, x, z, scale, scaleX }]. Bỏ ô có Trụ Cổng; cọc gỗ gần cửa đổi thành tường chính.
// Luôn rút đủ 4 số mỗi ô → đổi luật một ô không làm lệch các ô sau.
export function wallPlacements() {
  const W = RING.wall;
  const rand = mulberry32(W.seed);
  const pillars = gatePillarPlacements();
  const total = W.variants.reduce((a, v) => a + v.weight, 0);
  const out = [];
  for (const c of rockCells()) {
    const pick = rand() * total;
    const dx = rand() - 0.5;
    const dz = rand() - 0.5;
    const size = rand();
    if (pillars.some((p) => Math.abs(p.x - c.x) < BUILD.gridSize / 2 && Math.abs(p.z - c.z) < BUILD.gridSize / 2)) continue;
    let acc = 0;
    let sprite = W.variants[W.variants.length - 1].sprite;
    for (const v of W.variants) {
      acc += v.weight;
      if (pick < acc) {
        sprite = v.sprite;
        break;
      }
    }
    if (sprite === W.stakeSprite && nearGate(c.x, c.z, W.stakeGateClear)) sprite = W.variants[0].sprite;
    out.push({
      sprite, x: c.x + dx * W.jitter, z: c.z + dz * W.jitter, scale: W.scale[0] + size * (W.scale[1] - W.scale[0]), scaleX: W.widthScale,
    });
  }
  return out;
}
