// Radar (minimap.js): đổi tọa độ thế giới ↔ radar khớp hướng màn hình, khóa dựng lại nền; xem xa đánh thức khu đang xem.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step } from './helpers.mjs';
import { MINIMAP, GOLEM, CULLING } from '../src/config.js';
import { worldToRadar, radarToWorld, insideRadar, litKey } from '../src/minimap.js';

const HALF = MINIMAP.sizePx / 2;

test('Radar: đổi qua lại giữ nguyên điểm, ở mọi góc camera', () => {
  for (const yaw of [0, 0.7, Math.PI / 2, 2.5, -1.2]) {
    for (const [x, z] of [[0, 0], [10, -30], [-55, 12], [70, 70]]) {
      const p = worldToRadar(x, z, yaw);
      const w = radarToWorld(p.px, p.py, yaw);
      assert.ok(Math.abs(w.x - x) < 1e-9 && Math.abs(w.z - z) < 1e-9);
    }
  }
});

test('Radar xoay theo camera: hướng W (lên màn hình) luôn là lên radar', () => {
  for (const yaw of [0, 1, 2, 3, -2]) {
    // W đi theo vector (-sin yaw, -cos yaw) (combat.js › updateChief)
    const p = worldToRadar(-Math.sin(yaw) * 50, -Math.cos(yaw) * 50, yaw);
    assert.ok(Math.abs(p.px - HALF) < 1e-9);
    assert.ok(p.py < HALF - 30);
  }
  // yaw 0: Bắc (-z) ở trên, Đông (+x) bên phải
  assert.ok(worldToRadar(0, -50, 0).py < HALF);
  assert.ok(worldToRadar(50, 0, 0).px > HALF);
});

test('Radar phủ hết bán kính bản đồ; bấm ngoài khung tròn bị bỏ qua', () => {
  const edge = worldToRadar(0, -MINIMAP.rangeMeters, 0);
  assert.ok(insideRadar(edge.px, edge.py));
  assert.ok(!insideRadar(2, 2));
  assert.ok(insideRadar(HALF, HALF));
});

test('Radar: khóa nền đổi khi thắp trụ', () => {
  const state = newGame();
  assert.equal(litKey(state), '');
  state.entities.find((e) => e.type === 'pedestal' && e.sectorId === 'z1-s0').tower = 'LIT';
  assert.equal(litKey(state), 'z1-s0');
});

test('Xem xa bằng radar đánh thức Boss ở chỗ đang xem, thôi xem thì ngủ lại', () => {
  const state = newGame();
  const golem = state.entities.find((e) => e.id === GOLEM.id);
  step(state);
  assert.equal(golem.asleep, true, 'Trưởng làng ở làng → Golem ngủ');
  state.cameraFocus = { x: GOLEM.lair.x, z: GOLEM.lair.z + CULLING.wakeDistance - 2 };
  step(state);
  assert.equal(golem.asleep, false);
  state.cameraFocus = null;
  step(state);
  assert.equal(golem.asleep, true);
});
