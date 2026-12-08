import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rockCells, isBlocked, GATES, gatePoint, stepToward } from '../src/terrain.js';
import { RING } from '../src/config.js';

// Đi từ (x, z) về Đài bằng stepToward; trả về số bước, hoặc Infinity nếu không tới.
function walkToAltar(x, z, closed = 0, maxSteps = 4000) {
  const e = { x, z };
  for (let i = 0; i < maxSteps; i++) {
    const r = stepToward(e, 0, 0, 0.1, 1.5, closed);
    if (r === null) return i;
    assert.ok(!isBlocked(e.x, e.z, closed), `đơn vị lọt vào đá ở (${e.x.toFixed(2)}, ${e.z.toFixed(2)})`);
  }
  return Infinity;
}

test('vành đá có 104 ô, không ô nào nằm ở cửa', () => {
  const cells = rockCells();
  assert.equal(cells.length, 104);
  for (const g of GATES) assert.equal(isBlocked(g.center.x, g.center.z), false, `cửa ${g.name} bị chặn`);
});

test('giữa hai cửa là đá', () => {
  const a = Math.PI / 4; // hướng Đông Bắc, giữa 2 cửa
  assert.equal(isBlocked(Math.cos(a) * RING.radius, Math.sin(a) * RING.radius), true);
});

test('từ ngoài mỗi cửa đi về được tới Đài, không xuyên đá', () => {
  for (const g of GATES) {
    const p = gatePoint(g, 34);
    assert.ok(Number.isFinite(walkToAltar(p.x, p.z)), `không về được từ cửa ${g.name}`);
  }
});

test('từ góc chéo ngoài vành đá đi vòng qua cửa về Đài', () => {
  for (const a of [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4]) {
    const steps = walkToAltar(Math.cos(a) * 35, Math.sin(a) * 35);
    assert.ok(Number.isFinite(steps), `kẹt khi đi từ góc ${((a * 180) / Math.PI).toFixed(0)}°`);
  }
});

test('mặt nạ cửa bịt: ô cửa tính là đá chỉ khi truyền mặt nạ', () => {
  const g = GATES[0];
  assert.equal(isBlocked(g.center.x, g.center.z, 0), false);
  assert.equal(isBlocked(g.center.x, g.center.z, 1 << g.index), true);
});

test('bịt 1 cửa: quái ngoài cửa đó vẫn đi vòng sang cửa khác vào được', () => {
  const g = GATES[0];
  const p = gatePoint(g, 34);
  assert.ok(Number.isFinite(walkToAltar(p.x, p.z, 1 << g.index, 8000)));
});
