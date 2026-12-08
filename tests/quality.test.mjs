import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GRAPHICS } from '../src/config.js';
import { getQuality, cycleQuality, isLightQuality, pixelRatioFor } from '../src/quality.js';

test('mức đồ họa: mặc định Đầy đủ, nút xoay vòng Đầy đủ → Nhẹ → Đầy đủ', () => {
  assert.equal(getQuality(), GRAPHICS.levels[0]);
  assert.equal(cycleQuality(), 'light');
  assert.ok(isLightQuality());
  assert.equal(cycleQuality(), 'full');
  assert.ok(!isLightQuality());
});

test('độ phân giải điểm ảnh: Nhẹ kẹp ở lightPixelRatio, Đầy đủ kẹp ở fullPixelRatio', () => {
  assert.equal(pixelRatioFor('light', 2), GRAPHICS.lightPixelRatio);
  assert.equal(pixelRatioFor('full', 3), GRAPHICS.fullPixelRatio);
  assert.equal(pixelRatioFor('full', 1), 1);
});

test('hậu kỳ: nút xoay vòng các kiểu, mức Nhẹ luôn tắt, tilt-shift mặc định tắt', async () => {
  const { getPostFxChoice, cyclePostFx, activePostFx, isBloomActive, getTiltShiftChoice, toggleTiltShift } = await import('../src/quality.js');
  const post = GRAPHICS.postProcessing;
  assert.equal(getPostFxChoice(), post.defaultMode);
  assert.ok(post.modes.includes(post.defaultMode));
  const seen = new Set();
  for (let i = 0; i < post.modes.length; i++) seen.add(cyclePostFx());
  assert.deepEqual([...seen].sort(), [...post.modes].sort());
  assert.equal(getPostFxChoice(), post.defaultMode); // xoay đủ vòng về chỗ cũ
  assert.equal(activePostFx('light'), 'off');
  assert.ok(!isBloomActive('light'));
  assert.equal(activePostFx('full'), post.defaultMode);
  assert.equal(getTiltShiftChoice(), false);
  assert.equal(toggleTiltShift(), true);
  assert.equal(toggleTiltShift(), false);
});

test('hậu kỳ: bloom chỉ bắt màu vượt trắng, tilt-shift chừa vùng giữa', () => {
  const post = GRAPHICS.postProcessing;
  assert.ok(post.bloom.threshold >= 1, 'ngưỡng < 1 thì cỏ / áo trắng ban ngày cũng lóa');
  assert.ok(post.tiltShift.top + post.tiltShift.bottom < 0.5);
  assert.ok(post.pixelBloom.bands >= 2 && Number.isInteger(post.pixelBloom.bands));
});
