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
