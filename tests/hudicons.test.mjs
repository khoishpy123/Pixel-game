import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HUD_ICONS, ICON_SIZE } from '../src/hudicons.js';
import { RESOURCES, ITEMS, KEYBINDS, KEY_HELP } from '../src/config.js';

test('icon HUD: lưới 9×9, mọi ký tự có màu trong bảng màu', () => {
  for (const [name, icon] of Object.entries(HUD_ICONS)) {
    assert.equal(icon.rows.length, ICON_SIZE, name);
    for (const row of icon.rows) {
      assert.equal(row.length, ICON_SIZE, `${name}: ${row}`);
      for (const ch of row) if (ch !== '.') assert.ok(icon.palette[ch], `${name}: thiếu màu '${ch}'`);
    }
  }
});

test('icon HUD: đủ icon cho mọi tài nguyên và vật phẩm hiện trong kho', () => {
  for (const key of [...Object.keys(RESOURCES), ...Object.keys(ITEMS)]) assert.ok(HUD_ICONS[key], key);
});

test('bảng phím tắt có phím U và Tab', () => {
  assert.deepEqual(KEYBINDS.hud, ['KeyU']);
  assert.deepEqual(KEYBINDS.help, ['Tab']);
  assert.ok(KEY_HELP.some(([k]) => k === 'U'));
  assert.ok(KEY_HELP.some(([k]) => k.includes('Tab')));
});

test('KEYBINDS: không phím nào gán cho 2 hành động', () => {
  const seen = new Map();
  for (const [action, codes] of Object.entries(KEYBINDS)) {
    for (const code of codes) {
      assert.ok(!seen.has(code), `${code}: ${seen.get(code)} và ${action}`);
      seen.set(code, action);
    }
  }
});
