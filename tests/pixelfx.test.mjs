// Hiệu ứng pixelfx: khai báo trong config khớp bảng module, mỗi hiệu ứng vẽ ra điểm ảnh đặc (qua được alphaTest 0.5)
// và đủ nhanh để vẽ lại nhiều ô mỗi frame.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PIXEL_FX } from '../src/config.js';
import { MODULES } from '../src/effects/index.js';
import { compositeDithered } from '../src/effects/dither.js';
import { createFrame, clearFrame, createFx } from '../src/vendor/pixelfx/core/index.js';

function render(def, t) {
  const mod = MODULES[def.module];
  const [w, h] = mod.meta.size;
  const [ox, oy] = mod.meta.origin;
  const frame = createFrame(w, h);
  const out = new Uint8Array(w * h * 4);
  const fx = createFx(mod, { ...def.options, x: ox, y: oy });
  fx.update(t);
  clearFrame(frame);
  fx.draw(frame);
  compositeDithered(frame, out, def.glow ?? 1);
  let solid = 0;
  for (let i = 3; i < out.length; i += 4) if (out[i] >= 128) solid++;
  return { solid, fx, frame, out };
}

test('mỗi loại hiệu ứng trỏ tới module có meta size/origin/duration', () => {
  for (const [kind, def] of Object.entries(PIXEL_FX.kinds)) {
    const mod = MODULES[def.module];
    assert.ok(mod, `${kind}: thiếu module ${def.module}`);
    assert.equal(mod.meta.size.length, 2, kind);
    assert.equal(mod.meta.origin.length, 2, kind);
    assert.ok(mod.meta.duration > 0, kind);
    assert.ok(def.pool > 0 && def.pixelsPerMeter > 0, kind);
  }
});

test('giữa đời hiệu ứng có điểm ảnh đặc (không bị alphaTest cắt sạch)', () => {
  for (const [kind, def] of Object.entries(PIXEL_FX.kinds)) {
    const { solid } = render(def, MODULES[def.module].meta.duration * 0.3);
    assert.ok(solid > 10, `${kind}: chỉ ${solid} điểm ảnh đặc`);
  }
});

test('hiệu ứng một lần tự kết thúc, đom đóm lặp mãi tới khi stop()', () => {
  for (const [kind, def] of Object.entries(PIXEL_FX.kinds)) {
    const mod = MODULES[def.module];
    const fx = createFx(mod, def.options);
    fx.update(mod.meta.duration + 0.1);
    if (mod.meta.loop) {
      assert.equal(fx.done(), false, kind);
      fx.stop();
      fx.update(0.5);
    }
    assert.equal(fx.done(), true, kind);
  }
});

test('ghép lốm đốm: chỉ có alpha 0 hoặc 255, điểm ảnh đặc giữ nguyên màu', () => {
  const frame = createFrame(8, 4);
  frame.color[0] = 0xff0000ff; // đỏ đặc (ABGR)
  frame.light[1] = 0x00808080; // quầng xám nửa sáng → lốm đốm
  for (let i = 8; i < 16; i++) frame.light[i] = 0x00808080;
  const out = compositeDithered(frame, new Uint8Array(8 * 4 * 4));
  assert.deepEqual([...out.slice(0, 4)], [255, 0, 0, 255]);
  for (let i = 3; i < out.length; i += 4) assert.ok(out[i] === 0 || out[i] === 255);
  const lit = [8, 9, 10, 11, 12, 13, 14, 15].filter((i) => out[i * 4 + 3] === 255).length;
  assert.ok(lit > 0 && lit < 8, `hàng nửa sáng phải lốm đốm, được ${lit}/8`);
});

test('vẽ lại toàn bộ pool đầy trong ngân sách thời gian', () => {
  // Mọi ô của mọi loại cùng chạy (trường hợp xấu nhất), vẽ lại 30 lần — trung bình mỗi lượt phải dưới 16 ms (1 frame —
  // ngưỡng rộng vì test chạy song song; đo riêng thì khoảng 5–7 ms).
  // Mỗi ô vẽ lại 30 lần/giây theo nhịp riêng nên ở 60 FPS mỗi frame chỉ gánh khoảng một nửa số này.
  const slots = [];
  for (const def of Object.values(PIXEL_FX.kinds)) {
    for (let i = 0; i < def.pool; i++) {
      const mod = MODULES[def.module];
      const [w, h] = mod.meta.size;
      const [ox, oy] = mod.meta.origin;
      slots.push({ fx: createFx(mod, { ...def.options, x: ox, y: oy, seed: i + 1 }), frame: createFrame(w, h), out: new Uint8Array(w * h * 4), mod });
    }
  }
  for (const s of slots) { // làm nóng JIT trước khi đo
    clearFrame(s.frame);
    s.fx.draw(s.frame);
    compositeDithered(s.frame, s.out);
  }
  const t0 = performance.now();
  const rounds = 30;
  for (let r = 0; r < rounds; r++) {
    for (const s of slots) {
      s.fx.update(1 / 30);
      clearFrame(s.frame);
      s.fx.draw(s.frame);
      compositeDithered(s.frame, s.out);
    }
  }
  const ms = (performance.now() - t0) / rounds;
  console.log(`pixelfx: ${slots.length} ô, ${ms.toFixed(2)} ms / lượt vẽ lại`);
  assert.ok(ms < 16, `${ms.toFixed(2)} ms`);
});
