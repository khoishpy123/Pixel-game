// Luật khai báo trong config.js (CLAUDE.md mục 2: Boss khai báo chiêu bằng trường, không rẽ nhánh theo tên loại).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ENTITIES, FOG, GRAPHICS } from '../src/config.js';

const bosses = Object.entries(ENTITIES).filter(([, d]) => d.boss);
const isShake = (s) => s && Number.isFinite(s.strength) && Number.isFinite(s.seconds);

test('mỗi Boss khai báo hiệu ứng khi bị hạ (deathFx) và độ rung của từng chiêu', () => {
  assert.ok(bosses.length >= 2);
  for (const [type, d] of bosses) {
    assert.ok(Array.isArray(d.deathFx?.colors) && d.deathFx.colors.length > 0, `${type}.deathFx.colors`);
    assert.ok(isShake(d.deathFx.shake), `${type}.deathFx.shake`);
    if (d.slam) assert.ok(isShake(d.slam.shake), `${type}.slam.shake`);
    if (d.beam) assert.ok(isShake(d.beam.shake), `${type}.beam.shake`);
  }
});

test('fx.js không rẽ nhánh theo tên loại Boss', () => {
  const src = readFileSync(new URL('../src/fx.js', import.meta.url), 'utf8');
  for (const [type] of bosses) assert.ok(!src.includes(`'${type}'`), `fx.js nhắc tới '${type}'`);
  assert.ok(!/\bGOLEM\b|\bANCIENT_TREE\b/.test(src), 'fx.js đọc thẳng hằng số của một Boss cụ thể');
});

test('viền sóng trụ vượt ngưỡng Bloom, vân sương đêm không tô kín sương', () => {
  assert.ok(FOG.waveRim.hdr > GRAPHICS.postProcessing.bloom.threshold);
  assert.ok(FOG.waveRim.width > 0 && FOG.waveRim.width <= 1);
  assert.ok(FOG.night.mix >= 0 && FOG.night.mix < 1);
  assert.ok(FOG.night.veinWidth > 0 && FOG.night.veinWidth < 0.5); // quanh đường đồng mức 0.5 của nhiễu 0–1
});
