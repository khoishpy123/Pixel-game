// Khai báo hiệu ứng hiển thị sau 1.2 (vệt chém, vết chiến trường, bong bóng, Vườn Nấm, chớp đe): chỉ kiểm tra cấu hình,
// phần vẽ chạy trong trình duyệt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ENTITIES, FX, WEAPON_TIERS, ANIM } from '../src/config.js';

test('mỗi bậc vũ khí có màu vệt chém, mỗi kiểu vệt ứng với một kiểu ra đòn có thật', () => {
  for (const t of WEAPON_TIERS) assert.ok(Number.isInteger(t.trail), `bậc ${t.level}`);
  for (const swing of Object.keys(FX.slashTrail.swings)) {
    assert.ok(ANIM.swings[swing], `ANIM.swings.${swing}`);
    assert.ok(Object.values(ENTITIES).some((d) => d.swing === swing && d.attackStyle === 'melee'), `lính cận chiến ${swing}`);
  }
});

test('vết chiến trường tan trong đời vết, đủ ô cho hồi chiêu của Boss', () => {
  const { seconds, dissolveSeconds, pool } = FX.scars;
  assert.ok(dissolveSeconds > 0 && dissolveSeconds <= seconds);
  for (const d of Object.values(ENTITIES).filter((e) => e.boss)) {
    for (const skill of [d.slam, d.beam].filter(Boolean)) assert.ok(pool * skill.cooldown >= seconds, 'vết mới đè vết chưa tan');
    if (d.beam) assert.equal(d.beam.angleDeg, FX.scars.scorch.angleDeg, 'quạt vết cháy khớp góc tia quét');
  }
});

test('hình theo lượng còn lại: mốc tăng dần, bắt đầu từ 0, mốc cuối là sprite gốc', () => {
  for (const [type, d] of Object.entries(ENTITIES)) {
    if (!d.stockSprites) continue;
    assert.ok(d.maxStock > 0, type);
    assert.equal(d.stockSprites[0].from, 0, type);
    for (let i = 1; i < d.stockSprites.length; i++) assert.ok(d.stockSprites[i].from > d.stockSprites[i - 1].from, type);
    assert.equal(d.stockSprites.at(-1).sprite, d.sprite, `${type}: sprite gốc (bảng xây, bóng xem trước) là hình đầy`);
  }
});

test('lớp phát sáng chớp theo nhịp: mốc nằm trong chu kỳ', () => {
  for (const d of Object.values(ENTITIES)) {
    for (const g of d.glows ?? []) {
      if (!g.pulse) continue;
      assert.ok(g.pulse.on > 0 && g.pulse.hits.every((h) => h >= 0 && h + g.pulse.on <= g.pulse.period));
    }
  }
});

test('world.js đọc chiêu đập đất theo trường slam, không theo tên Boss', () => {
  const src = readFileSync(new URL('../src/world.js', import.meta.url), 'utf8');
  assert.ok(!/\bGOLEM\b|'stoneGolem'/.test(src));
});
