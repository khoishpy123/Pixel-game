// Làm đẹp theo vùng (sau 1.1): đường mòn 4 cửa, tiểu cảnh, cây theo vùng, đèn tiểu cảnh, âm nền theo vùng — hàm thuần.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PATHS, DECOR, RING, MAP, ZONES, ZONE_FLORA, AUDIO, ENTITIES, GOLEM, ANCIENT_TREE, NIGHT_LIGHTS, BUILD, STREAM } from '../src/config.js';
import {
  pathDistance, pathMeander, decorPlacements, wallPlacements, gatePillarPlacements, nearGate, streamPath, streamInfo,
  streamBankDistance, bridgePlacements, streamCells, STREAM_KIND, scatterPlacements, rectHitsStream,
} from '../src/decor.js';
import { footprintOf } from '../src/economy.js';
import { GATES, gatePoint, isRockAt, isRingCellAt, rockCells } from '../src/terrain.js';
import { initialSpawns, createNewGame, sectorOf } from '../src/state.js';
import { staticLightSources } from '../src/lighting.js';
import { ambienceTarget } from '../src/audio.js';

test('đường mòn: sân quanh Đài và cả 4 cửa nằm trên đường, khe cửa không uốn', () => {
  assert.ok(pathDistance(0, 0) < 0);
  for (const g of GATES) {
    for (const radial of [6, 12, RING.radius, RING.gateInner, PATHS.fadeFrom]) {
      const p = gatePoint(g, radial, pathMeander(radial, g.index));
      assert.ok(pathDistance(p.x, p.z) < 0, `cửa ${g.id} ở ${radial} m`);
    }
    assert.ok(Math.abs(pathMeander(RING.radius, g.index)) < 1e-9); // thẳng vào khe cửa
    const beyond = gatePoint(g, PATHS.end + 2);
    assert.ok(pathDistance(beyond.x, beyond.z) > 0, `đường ${g.id} dừng ở end`);
  }
  // giữa 2 cửa (góc chéo) không có đường
  assert.ok(pathDistance(12, 12) > 2);
  assert.ok(pathDistance(-15, 10) > 2);
});

test('tiểu cảnh: không đè đá / ô cửa / thực thể cố định, trong bản đồ, ngoài vùng đánh của Boss', () => {
  const items = decorPlacements();
  const fixed = initialSpawns().filter((e) => ENTITIES[e.type].kind !== 'monster'); // quái đi lang thang, không cố định
  const ids = new Set();
  for (const d of items) {
    assert.ok(!ids.has(d.id), `id trùng ${d.id}`);
    ids.add(d.id);
    assert.ok(Math.abs(d.x) < MAP.halfSize - 1 && Math.abs(d.z) < MAP.halfSize - 1, d.id);
    assert.ok(!isRockAt(d.x, d.z) && !isRingCellAt(d.x, d.z), `${d.id} nằm trên vành đá`);
    for (const e of fixed) assert.ok(Math.hypot(d.x - e.x, d.z - e.z) >= 2.5, `${d.id} sát ${e.id}`);
    assert.ok(pathDistance(d.x, d.z) > 0.5, `${d.id} đè lên đường mòn`);
  }
  for (const it of DECOR.lairs[0].items) assert.ok(Math.hypot(it.dx, it.dz) > GOLEM.slam.radius + 1);
  for (const it of DECOR.lairs[1].items) assert.ok(Math.hypot(it.dx, it.dz) > ANCIENT_TREE.beam.length);
  assert.equal(items.filter((d) => d.sprite === DECOR.gateLanterns.sprite).length, GATES.length * 2);
  // đèn lồng cửa nằm trong Vùng 0 (phía trong vành đá), biển chỉ đường ở Vùng 1
  for (const d of items) {
    const r = Math.hypot(d.x, d.z);
    if (d.sprite === DECOR.gateLanterns.sprite) assert.ok(r < RING.bandInner);
    if (d.sprite === DECOR.signposts.sprite) assert.ok(r >= ZONES[1].inner && r < ZONES[1].outer);
  }
});

test('đèn tiểu cảnh: tắt ban ngày, ban đêm cùng dạng nguồn sáng thực thể và không vượt số vũng sáng', () => {
  const lanterns = decorPlacements()
    .filter((d) => DECOR.sprites[d.sprite]?.light)
    .map((d) => ({ ...d, light: DECOR.sprites[d.sprite].light }));
  assert.deepEqual(staticLightSources(lanterns, 0, 0), []);
  const night = staticLightSources(lanterns, 1, 3.3);
  assert.equal(night.length, lanterns.length);
  for (const s of night) {
    assert.ok(s.strength > 0 && s.strength <= 1 && s.radius > 0 && !s.ownLight);
    assert.ok(Number.isFinite(s.x) && Number.isFinite(s.z));
  }
  assert.ok(lanterns.length <= NIGHT_LIGHTS.poolMax);
});

test('cây theo vùng: đủ thông số mỗi vùng, sprite đổi chỉ là sprite cảnh (không phải thực thể)', () => {
  assert.equal(ZONE_FLORA.zones.length, ZONES.length);
  for (const f of ZONE_FLORA.zones) {
    assert.ok(f.swap >= 0 && f.swap <= 1 && Number.isInteger(f.tint));
    if (f.sprite) assert.ok(!(f.sprite in ENTITIES));
  }
});

test('âm nền: đổi theo vùng, nhỏ lại khi chiến đấu và về đêm, không âm / NaN', () => {
  const s = createNewGame();
  const at = (r) => {
    s.chief.x = r;
    s.chief.z = 0;
    return ambienceTarget(s, 'day');
  };
  const zone = (i) => (ZONES[i].inner + ZONES[i].outer) / 2;
  const A = AUDIO.ambience.zones;
  for (let i = 0; i < ZONES.length; i++) {
    const a = at(zone(i));
    assert.ok(Math.abs(a.freq - A[i].freq) < 1, `vùng ${i} tần số`);
    for (const v of Object.values(a)) assert.ok(Number.isFinite(v) && v >= 0);
  }
  s.chief.x = zone(2);
  const calm = ambienceTarget(s, 'day');
  const fight = ambienceTarget(s, 'battle');
  assert.ok(fight.gain < calm.gain && fight.drone < calm.drone);
  assert.ok(ambienceTarget(s, 'alarm').gain < calm.gain);
  // ranh giới: trộn dần, không nhảy bậc
  const edge = at(ZONES[1].inner);
  assert.ok(edge.freq > Math.min(A[0].freq, A[1].freq) && edge.freq < Math.max(A[0].freq, A[1].freq));
});

test('tường vành đai: mỗi ô đá 1 mảnh (trừ ô Trụ Cổng), chỉ trên ô đá, cọc gỗ xa cửa, cố định theo seed', () => {
  const walls = wallPlacements();
  const pillars = gatePillarPlacements();
  const cellKey = (x, z) => `${Math.floor(x / BUILD.gridSize)},${Math.floor(z / BUILD.gridSize)}`;
  const pillarCells = new Set(pillars.map((p) => cellKey(p.x, p.z)));
  const rocks = rockCells();
  assert.equal(walls.length, rocks.length - pillarCells.size);
  const sprites = new Set(RING.wall.variants.map((v) => v.sprite));
  const seen = new Set();
  for (const w of walls) {
    assert.ok(sprites.has(w.sprite), w.sprite);
    const k = cellKey(w.x, w.z);
    assert.ok(!seen.has(k) && !pillarCells.has(k), `ô ${k}`);
    seen.add(k);
    assert.ok(isRockAt(w.x, w.z), `mảnh tường (${w.x}, ${w.z}) lệch ra ngoài ô đá`);
    assert.ok(w.scale >= RING.wall.scale[0] && w.scale <= RING.wall.scale[1]);
    if (w.sprite === RING.wall.stakeSprite) assert.ok(!nearGate(w.x, w.z, RING.wall.stakeGateClear - 1), 'cọc gỗ sát cửa');
  }
  for (const s of sprites) assert.ok(walls.some((w) => w.sprite === s), `thiếu biến thể ${s}`);
  assert.deepEqual(wallPlacements(), walls);
});

test('Trụ Cổng: 2 trụ mỗi cửa, đứng trên ô đá sát 2 mép khe cửa, không bị Hàng Rào bịt cửa che mất', () => {
  const pillars = gatePillarPlacements();
  assert.equal(pillars.length, GATES.length * 2);
  for (const p of pillars) {
    assert.ok(isRockAt(p.x, p.z), `${p.id} không nằm trên đá`);
    assert.ok(DECOR.sprites[p.sprite]?.light && DECOR.sprites[p.sprite]?.glows, p.id);
  }
  for (const g of GATES) {
    const f = footprintOf('fence', g.center.x, g.center.z);
    for (const p of pillars.filter((q) => q.id.startsWith(`pillar-${g.id}`))) {
      // updateFlora (world.js) giấu vật trong khung công trình + 0,5 m: trụ phải ở ngoài
      assert.ok(Math.abs(p.x - g.center.x) >= f.w / 2 + 0.5 || Math.abs(p.z - g.center.z) >= f.h / 2 + 0.5, p.id);
      // ô đá ngay bên trong khe cửa (sát trụ) vẫn đi được
      const lateral = p.x * g.lx + p.z * g.lz - RING.gateCenter;
      const inside = gatePoint(g, RING.radius, lateral - Math.sign(lateral) * 2);
      assert.ok(!isRockAt(inside.x, inside.z), `khe cửa ${g.id} bị bịt`);
    }
  }
});

// ---------- Suối, cầu gỗ, cột đèn đường, Nấm Khổng Lồ / Tượng Đá (sau 1.3) ----------

test('suối: chảy trong làng rồi luồn dưới tường ra ngoài, tránh điểm khai thác / đèn cửa, không chạm khe cửa', () => {
  const { pts, length } = streamPath();
  assert.equal(pts.length, STREAM.samples);
  assert.ok(length > 30);
  assert.ok(Math.hypot(...pts[0]) < RING.bandInner - 5, 'mạch nước nằm trong làng');
  assert.ok(Math.hypot(...pts.at(-1)) > RING.bandOuter + 2, 'chảy ra ngoài tường');
  const fixed = initialSpawns().filter((e) => ENTITIES[e.type].kind !== 'monster');
  for (const e of fixed) assert.ok(streamBankDistance(e.x, e.z) > 1, `suối sát ${e.id}`);
  for (const d of decorPlacements()) assert.ok(streamBankDistance(d.x, d.z) > 0.3, `suối đè ${d.id}`);
  for (const g of GATES) {
    for (const lateral of [-3, -1, 1, 3]) {
      for (const radial of [RING.bandInner, RING.radius, RING.bandOuter]) {
        const p = gatePoint(g, radial, lateral);
        assert.ok(streamBankDistance(p.x, p.z) > 1, `suối chạm khe cửa ${g.id}`);
      }
    }
  }
});

test('cầu gỗ: 2 cầu nằm trên đường mòn, ngay chỗ giữa dòng, cầu đủ dài phủ nước + bờ', () => {
  const bridges = bridgePlacements();
  assert.equal(bridges.length, STREAM.bridges.gates.length);
  for (const b of bridges) {
    assert.ok(pathDistance(b.x, b.z) < -0.5, `${b.id} lệch khỏi đường`);
    const info = streamInfo(b.x, b.z);
    assert.ok(Math.abs(info.lat) < 0.1 && info.d < 0, `${b.id} không ở giữa dòng`);
    // hai đầu cầu đã ra khỏi nước + bờ
    for (const side of [-1, 1]) {
      const u = STREAM.bridges.halfLength * side;
      assert.ok(streamBankDistance(b.x + b.ax * u, b.z + b.az * u) > -0.2, `${b.id} ngắn hơn suối`);
    }
  }
});

test('bản đồ suối: ô khớp khoảng cách thật, có đủ nước / bờ / mặt cầu, cố định', () => {
  const c = NIGHT_LIGHTS.poolCellsPerMeter;
  const m = streamCells(c);
  assert.equal(m.data.length, m.w * m.h * 4);
  const count = new Map();
  for (let j = 0; j < m.h; j += 3) {
    for (let i = 0; i < m.w; i += 3) {
      const o = (j * m.w + i) * 4;
      const kind = m.data[o];
      count.set(kind, (count.get(kind) ?? 0) + 1);
      const x = (m.x0 + i + 0.5) / c;
      const z = (m.z0 + j + 0.5) / c;
      const d = streamInfo(x, z).d;
      if (kind === STREAM_KIND.water || kind === STREAM_KIND.shallow) assert.ok(d < STREAM.edge / 2 + 1e-6, `nước ở (${x}, ${z})`);
      if (kind === STREAM_KIND.none) assert.ok(d > -STREAM.edge / 2 - 1e-6, `bỏ sót nước ở (${x}, ${z})`);
      for (const v of m.data.subarray(o, o + 4)) assert.ok(Number.isFinite(v));
    }
  }
  for (const k of [STREAM_KIND.bank, STREAM_KIND.water, STREAM_KIND.shallow, STREAM_KIND.deck]) assert.ok(count.get(k) > 0, `thiếu loại ô ${k}`);
  assert.deepEqual(streamCells(c).data, m.data);
});

test('suối: không xây đè lên nước / bờ, chỗ xa suối vẫn xây được', () => {
  const s = createNewGame();
  Object.assign(s.storage, { wood: 999, stone: 999 });
  for (const b of bridgePlacements()) assert.ok(rectHitsStream(b.x - 1, b.x + 1, b.z - 1, b.z + 1));
  const [x, z] = STREAM.points[3];
  assert.ok(rectHitsStream(x - 1, x + 1, z - 1, z + 1));
  assert.ok(!rectHitsStream(-9, -7, -9, -7));
});

test('cột đèn đường: dọc 4 đường + 2 cột mỗi cầu, có đèn, đủ vũng sáng cho mọi đèn tiểu cảnh', () => {
  const posts = decorPlacements().filter((d) => d.sprite === DECOR.lanternPosts.sprite);
  assert.ok(posts.length >= GATES.length + 2 * bridgePlacements().length);
  for (const b of bridgePlacements()) assert.equal(posts.filter((p) => p.id.startsWith(`post-${b.id}`)).length, 2);
  for (const p of posts) {
    assert.ok(Math.hypot(p.x, p.z) < RING.bandInner, `${p.id} ngoài làng`);
    assert.ok(pathDistance(p.x, p.z) > 0.5 && pathDistance(p.x, p.z) < 1.5, `${p.id} không đứng sát đường`);
  }
  const def = DECOR.sprites[DECOR.lanternPosts.sprite];
  assert.ok(def.light && def.glows?.length);
  const lights = [...decorPlacements(), ...gatePillarPlacements()].filter((d) => DECOR.sprites[d.sprite]?.light);
  assert.ok(lights.length <= NIGHT_LIGHTS.poolMax);
});

test('Nấm Khổng Lồ / Tượng Đá: đủ số mỗi vùng, ngoài làng, tránh vật cần tránh, mỗi nhóm gọn trong 1 khu sương', () => {
  const avoid = [{ x: 40, z: 0, r: 6 }];
  const items = scatterPlacements(avoid);
  const ids = new Set();
  for (const [zone, kinds] of Object.entries(DECOR.scatter.zones)) {
    for (const k of kinds) {
      const n = items.filter((it) => it.sprite === k.sprite && it.chunk >= Number(zone) * 4 && it.chunk < Number(zone) * 4 + 4).length;
      assert.equal(n, k.count, `vùng ${zone} ${k.sprite}`);
    }
  }
  for (const it of items) {
    assert.ok(!ids.has(it.id));
    ids.add(it.id);
    assert.ok(!(it.sprite in ENTITIES));
    assert.ok(Math.hypot(it.x, it.z) >= DECOR.scatter.minRadius);
    assert.ok(Math.abs(it.x) <= DECOR.scatter.mapLimit && Math.abs(it.z) <= DECOR.scatter.mapLimit);
    assert.ok(Math.hypot(it.x - 40, it.z) >= 6);
    assert.ok(pathDistance(it.x, it.z) >= DECOR.scatter.clearPath);
    const s = sectorOf(it.x, it.z);
    assert.equal(s.zone * 4 + s.quadrant, it.chunk, `${it.id} lệch khu`);
  }
  assert.deepEqual(scatterPlacements(avoid), items);
});
