// Làm đẹp theo vùng (sau 1.1): đường mòn 4 cửa, tiểu cảnh, cây theo vùng, đèn tiểu cảnh, âm nền theo vùng — hàm thuần.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PATHS, DECOR, RING, MAP, ZONES, ZONE_FLORA, AUDIO, ENTITIES, GOLEM, ANCIENT_TREE, NIGHT_LIGHTS, BUILD } from '../src/config.js';
import { pathDistance, pathMeander, decorPlacements, wallPlacements, gatePillarPlacements, nearGate } from '../src/decor.js';
import { footprintOf } from '../src/economy.js';
import { GATES, gatePoint, isRockAt, isRingCellAt, rockCells } from '../src/terrain.js';
import { initialSpawns, createNewGame } from '../src/state.js';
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
