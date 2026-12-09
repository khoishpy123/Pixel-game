// Cổ Vật Tinh Thạch: rèn ở Lò Rèn, Giày Lướt (Q) lướt + miễn nhiễm, Cọc Tiêu Hồi Phục (E) hồi theo xung, migrate save 7 → 8.
import test from 'node:test';
import assert from 'node:assert/strict';
import { S, newGame, addSoldiers, step, run } from './helpers.mjs';
import { RELICS, SAVE_VERSION } from '../src/config.js';
import { serialize, hydrate } from '../src/storage.js';
import { isBlocked } from '../src/terrain.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Ván sạch quái lang thang, Trưởng làng ở chỗ trống gần Đài
function calmGame() {
  const s = newGame();
  for (const e of s.entities.filter((x) => x.campId === null && x.level === 0 && x.type === 'mossBeetle')) S.removeEntity(s, e.id);
  s.chief.x = 0;
  s.chief.z = 8;
  return s;
}

function withRelics(s) {
  for (const k of RELICS.order) s.relics[k] = true;
  return s;
}

test('Rèn Cổ Vật: cần Lò Rèn, trừ kho + Mảnh Bản Vẽ, rèn 1 lần là xong', () => {
  const s = calmGame();
  s.storage.bluestone = 30;
  s.storage.amber = 30;
  s.storage.wood = 500;
  s.storage.stone = 500;
  s.items.blueprint = 10;
  s.commands.push({ type: 'FORGE_RELIC', relic: 'dash' });
  assert.ok(step(s).some((e) => e.type === 'forgeFailed' && e.reason === 'noForge'));
  s.commands.push({ type: 'BUILD', building: 'forge', x: 8, z: 12 });
  step(s);
  for (const relic of RELICS.order) {
    const before = { bluestone: s.storage.bluestone, amber: s.storage.amber, blueprint: s.items.blueprint };
    s.commands.push({ type: 'FORGE_RELIC', relic });
    assert.ok(step(s).some((e) => e.type === 'relicForged' && e.relic === relic));
    assert.equal(s.relics[relic], true);
    for (const [k, n] of Object.entries(RELICS[relic].cost)) {
      const bag = k === 'blueprint' ? s.items : s.storage;
      assert.equal(bag[k], before[k] - n, `${relic} trừ ${k}`);
    }
    s.commands.push({ type: 'FORGE_RELIC', relic });
    assert.ok(step(s).some((e) => e.type === 'forgeFailed' && e.reason === 'relicOwned'));
  }
  // Thiếu Mảnh Bản Vẽ → lý do 'blueprint'
  const t = calmGame();
  t.storage.wood = 500;
  t.storage.stone = 500;
  t.storage.bluestone = 30;
  t.commands.push({ type: 'BUILD', building: 'forge', x: 8, z: 12 });
  step(t);
  t.commands.push({ type: 'FORGE_RELIC', relic: 'dash' });
  assert.ok(step(t).some((e) => e.type === 'forgeFailed' && e.reason === 'blueprint'));
  assert.equal(t.relics.dash, false);
});

test('Lướt: chưa rèn thì báo, rèn rồi lướt 5.5 m theo WASD trong 0.18 s, hồi chiêu 6 s', () => {
  const s = calmGame();
  s.commands.push({ type: 'DASH' });
  assert.ok(step(s).some((e) => e.type === 'skillFailed' && e.skill === 'dash' && e.reason === 'locked'));
  withRelics(s);
  s.camera.yaw = 0;
  const start = { x: s.chief.x, z: s.chief.z };
  s.commands.push({ type: 'DASH' });
  const axis = { x: 1, y: 0 }; // phải màn hình = +x khi yaw 0
  const ev = [];
  for (let t = 0; t < RELICS.dash.seconds + 0.05; t += 1 / 60) ev.push(...step(s, 1 / 60, axis));
  assert.ok(ev.some((e) => e.type === 'dash'));
  // Lướt + vài frame đi bộ sau đó (6 m/s × ~0.05 s)
  const moved = s.chief.x - start.x;
  assert.ok(moved >= RELICS.dash.distance - 0.05 && moved <= RELICS.dash.distance + 0.5, `lướt ${moved} m`);
  assert.ok(Math.abs(s.chief.z - start.z) < 0.05);
  assert.ok(s.chief.dashCooldown > RELICS.dash.cooldown - 0.3);
  s.commands.push({ type: 'DASH' });
  assert.ok(step(s).some((e) => e.type === 'skillFailed' && e.reason === 'cooldown'));
  run(s, RELICS.dash.cooldown);
  assert.equal(s.chief.dashCooldown, 0);
});

test('Lướt: không giữ WASD thì theo hướng chuột trên mặt đất; không có chuột thì theo hướng đang quay', () => {
  const s = withRelics(calmGame());
  s.commands.push({ type: 'DASH', aimX: 0, aimZ: 0 }); // chuột ở Đài: lướt về phía -z
  run(s, 0.3);
  assert.ok(Math.abs(s.chief.x) < 0.05);
  assert.ok(s.chief.z < 8 - RELICS.dash.distance + 0.2 && s.chief.z > 8 - RELICS.dash.distance - 0.2, `z = ${s.chief.z}`);

  const t = withRelics(calmGame());
  t.chief.heading = Math.PI / 2; // quay về +x
  t.commands.push({ type: 'DASH' });
  run(t, 0.3);
  assert.ok(Math.abs(t.chief.x - RELICS.dash.distance) < 0.2, `x = ${t.chief.x}`);
});

test('Lướt: vành đá chặn, không xuyên qua; lướt ngắt kênh khai thác', () => {
  const s = withRelics(calmGame());
  const a = Math.PI / 4; // góc chéo: chỉ có đá, không có cửa
  s.chief.x = Math.sin(a) * 21;
  s.chief.z = Math.cos(a) * 21;
  s.commands.push({ type: 'DASH', aimX: Math.sin(a) * 40, aimZ: Math.cos(a) * 40 });
  run(s, 0.4);
  assert.ok(!isBlocked(s.chief.x, s.chief.z));
  assert.ok(Math.hypot(s.chief.x, s.chief.z) < 24, `r = ${Math.hypot(s.chief.x, s.chief.z)}`);

  const t = withRelics(calmGame());
  t.channel = { kind: 'harvest', targetId: 'x', t: 0.5, duration: 2, hp: t.chief.hp };
  t.commands.push({ type: 'DASH' });
  const ev = run(t, 0.1).events;
  assert.equal(t.channel, null);
  assert.ok(ev.some((e) => e.type === 'channelCancelled' && e.reason === 'moved'));
});

test('Lướt: miễn sát thương lúc lướt, không dùng được khi ngất', () => {
  const s = withRelics(calmGame());
  const beetle = S.addEntity(s, { id: S.newId(s, 'mossBeetle'), type: 'mossBeetle', x: s.chief.x + 1, z: s.chief.z, level: 1, respawn: false });
  beetle.targetId = 'chief';
  s.chief.immuneTimer = 100; // giữ miễn nhiễm suốt phép thử
  s.chief.cooldown = 1000; // Trưởng làng không đánh lại
  const hp = s.chief.hp;
  const ev = run(s, 5).events;
  assert.equal(s.chief.hp, hp);
  assert.ok(ev.some((e) => e.type === 'dodged' && e.id === 'chief'));

  const t = withRelics(calmGame());
  t.chief.status = 'FAINTED';
  t.chief.faintTimer = 3;
  t.commands.push({ type: 'DASH' });
  assert.ok(step(t).some((e) => e.type === 'skillFailed' && e.reason === 'fainted'));
  run(t, 4); // tỉnh lại: không tự lướt vì lệnh cũ
  assert.equal(t.chief.dashCooldown, 0);
});

test('Lướt: miễn đẩy lùi cú đập đất của Golem', () => {
  const s = withRelics(calmGame());
  const golem = s.entities.find((e) => e.type === 'stoneGolem');
  s.chief.x = golem.x + 1;
  s.chief.z = golem.z;
  s.chief.immuneTimer = 100;
  s.chief.cooldown = 1000;
  const hp = s.chief.hp;
  const ev = run(s, 20, (e) => e.some((x) => x.type === 'groundSlam')).events;
  const slam = ev.find((e) => e.type === 'groundSlam');
  assert.ok(slam, 'Golem đã đập đất');
  assert.equal(s.chief.hp, hp);
  assert.ok(Math.hypot(s.chief.x - slam.x, s.chief.z - slam.z) < 2, 'không bị đẩy ra 3 m');
});

test('Cọc Tiêu: 6 xung, mỗi xung hồi 6% MaxHP cho Trưởng làng + lính trong 4.5 m, cả lúc raid', () => {
  const s = withRelics(calmGame());
  const [near, far] = addSoldiers(s, ['guard', 'archer'], { x: 0, z: 9 });
  far.x = 20;
  far.z = 0;
  far.squad = false;
  s.raidActive = true; // không có hồi máu ngoài giao tranh → chỉ Cọc Tiêu hồi
  for (const e of [s.chief, near, far]) e.hp = 10;
  s.commands.push({ type: 'TOTEM' });
  const ev = run(s, RELICS.totem.seconds + 0.5).events;
  assert.ok(ev.some((e) => e.type === 'totemPlanted'));
  assert.equal(ev.filter((e) => e.type === 'totemPulse').length, RELICS.totem.seconds / RELICS.totem.pulseSeconds);
  assert.ok(ev.some((e) => e.type === 'totemEnded'));
  assert.equal(s.totem, null);
  const per = RELICS.totem.healPercentPerSecond * RELICS.totem.pulseSeconds;
  const pulses = RELICS.totem.seconds / RELICS.totem.pulseSeconds;
  assert.ok(Math.abs(s.chief.hp - (10 + S.maxHpOf(s.chief) * per * pulses)) < 1e-6, `Trưởng làng ${s.chief.hp}`);
  assert.ok(Math.abs(near.hp - Math.min(S.maxHpOf(near), 10 + S.maxHpOf(near) * per * pulses)) < 1e-6);
  assert.equal(far.hp, 10);
  assert.ok(s.chief.totemCooldown > 0);
  s.commands.push({ type: 'TOTEM' });
  assert.ok(step(s).some((e) => e.type === 'skillFailed' && e.skill === 'totem' && e.reason === 'cooldown'));
});

test('Save: Cổ Vật và hồi chiêu được lưu, Cọc Tiêu không lưu; save bản 7 vào chưa có Cổ Vật', () => {
  const s = withRelics(calmGame());
  s.commands.push({ type: 'TOTEM' });
  step(s);
  const back = hydrate(serialize(s));
  assert.deepEqual(back.relics, { dash: true, totem: true });
  assert.ok(back.chief.totemCooldown > 0);
  assert.equal(back.totem, null);
  assert.equal(SAVE_VERSION, 8);

  const old = serialize(newGame());
  old.saveVersion = 7;
  delete old.relics;
  for (const k of ['dashCooldown', 'totemCooldown', 'dashTimer', 'dashDirX', 'dashDirZ', 'immuneTimer']) delete old.chief[k];
  const up = hydrate(old);
  assert.deepEqual(up.relics, { dash: false, totem: false });
  assert.equal(up.chief.dashCooldown, 0);

  const bad = serialize(s);
  bad.relics = { dash: 'yes', totem: 1 };
  assert.deepEqual(hydrate(bad).relics, { dash: false, totem: false });
});
