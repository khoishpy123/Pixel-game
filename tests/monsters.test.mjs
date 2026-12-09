// 5 loại quái mới & AI chống thả diều (sau 1.3): hồi máu khi về trại, bọc sườn, lao vồ, Nhện / Dơi / Bọ Nổ / Sát Thủ / Pháp Sư.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { S, newGame, addSoldiers, step, run } from './helpers.mjs';
import { ENTITIES, MONSTER, ZONE_MONSTERS, SAVE_VERSION } from '../src/config.js';
import { hydrate } from '../src/storage.js';

const NEW_TYPES = ['webSpitter', 'caveShrieker', 'crystalExploder', 'mistStalker', 'mistShaman'];
const SPOT = { x: 40, z: 0 }; // Vùng 1 phía Đông, ngoài vành đá, xa trại (trại ngủ đông)

// Ván yên tĩnh: bỏ bọ lang thang Vùng 0, Trưởng làng đứng ở SPOT, không tự đánh
function quietGame() {
  const s = newGame();
  for (const e of s.entities.filter((x) => x.campId === null && ENTITIES[x.type].kind === 'monster' && !ENTITIES[x.type].boss)) S.removeEntity(s, e.id);
  Object.assign(s.chief, { x: SPOT.x, z: SPOT.z, cooldown: 1e9 });
  return s;
}

function spawn(s, type, dx, dz, extra = {}) {
  const m = S.addEntity(s, { id: S.newId(s, type), type, x: SPOT.x + dx, z: SPOT.z + dz, level: 1, wander: 0, respawn: false });
  return Object.assign(m, extra);
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('đội hình trại mới: Vùng 1 có Nhện, Vùng 2 có Dơi + Bọ Nổ, Vùng 3 có Sát Thủ + Pháp Sư; cỡ trại giữ 4 / 5 / 6', () => {
  const s = newGame();
  for (const zone of [1, 2, 3]) {
    const camp = s.entities.filter((e) => e.campId === `camp-z${zone}-s0` && ENTITIES[e.type].kind === 'monster');
    assert.equal(camp.length, ZONE_MONSTERS[zone].camp.length + 1);
    assert.deepEqual(camp.filter((e) => e.type !== 'beetleLord').map((e) => e.type), ZONE_MONSTERS[zone].camp);
  }
  const types = new Set(s.entities.map((e) => e.type));
  for (const t of NEW_TYPES) assert.ok(types.has(t), t);
});

test('combat.js / world.js / fx.js không rẽ nhánh theo tên 5 loại quái mới', () => {
  for (const f of ['combat.js', 'world.js', 'fx.js', 'raid.js']) {
    const src = readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
    for (const t of NEW_TYPES) assert.ok(!src.includes(`'${t}'`), `${f} nhắc tới '${t}'`);
  }
});

test('về trại sau khi bị kéo quá dây xích: hồi 20% MaxHP/giây, Boss không đổi luật', () => {
  const s = quietGame();
  const b = spawn(s, 'mossBeetle', 0, 0);
  b.homeX = SPOT.x - 20; // nhà cách 20 m > dây xích 14 m
  b.hp = 10;
  b.targetId = 'chief';
  step(s);
  assert.equal(b.returning, true);
  run(s, 1);
  const expected = 10 + b.maxHp * MONSTER.leashRegen * 1;
  assert.ok(Math.abs(b.hp - expected) < b.maxHp * 0.03, `hp ${b.hp} ~ ${expected}`);
  run(s, 6);
  assert.equal(b.hp, b.maxHp);
});

test('bọc sườn: 2 bọ cùng nhắm Trưởng làng tách sang 2 bên thay vì xếp hàng dọc', () => {
  const s = quietGame();
  const a = spawn(s, 'mossBeetle', -9, 0.05, { targetId: 'chief' });
  const b = spawn(s, 'mossBeetle', -9.6, -0.05, { targetId: 'chief' });
  run(s, 0.8);
  // lệch theo trục z (vuông góc hướng tới mục tiêu) về hai phía
  assert.ok(Math.sign(a.z - SPOT.z) !== Math.sign(b.z - SPOT.z), `z ${a.z.toFixed(2)} / ${b.z.toFixed(2)}`);
  assert.ok(Math.abs(a.z - b.z) > 1, `tách ${Math.abs(a.z - b.z).toFixed(2)} m`);
});

test('lao vồ: bọ vào trong 3 m thì nhanh hơn 45% trong 0.35 s, hồi chiêu 4 s', () => {
  const s = quietGame();
  const b = spawn(s, 'mossBeetle', -2.9, 0, { targetId: 'chief' });
  const x0 = b.x;
  run(s, 0.2);
  const speed = (b.x - x0) / 0.2;
  assert.ok(speed > ENTITIES.mossBeetle.moveSpeed * 1.3, `tốc độ ${speed.toFixed(2)}`);
  assert.ok(b.lungeCooldown > MONSTER.lunge.cooldown - 0.3);
});

test('Nhện Phun Tơ: bắn từ xa, lùi giữ khoảng cách, tơ làm chậm Trưởng làng; Giày Lướt né được', () => {
  const s = quietGame();
  const sp = spawn(s, 'webSpitter', -6, 0, { targetId: 'chief' });
  const ev = run(s, 3).events;
  assert.ok(ev.some((e) => e.type === 'slowed' && e.id === 'chief'));
  assert.ok(s.chief.slowTimer > 0 && s.chief.slowMul === ENTITIES.webSpitter.onHitSlow.mul);
  assert.ok(s.chief.hp < 100);
  // bị làm chậm: đi 1 s chỉ được ~65% quãng đường
  const z0 = s.chief.z;
  s.chief.slowTimer = 10;
  step(s, 1 / 60, { x: 0, y: 1 }); // đi lên màn hình (−z)
  const moved = Math.abs(s.chief.z - z0) * 60;
  assert.ok(Math.abs(moved - 6 * (1 - ENTITIES.webSpitter.onHitSlow.mul)) < 0.3, `tốc độ ${moved.toFixed(2)}`);
  // áp sát → nhện lùi ra
  s.chief.x = sp.x + 2;
  s.chief.z = sp.z;
  const d0 = dist(sp, s.chief);
  run(s, 0.5);
  assert.ok(dist(sp, s.chief) > d0 + 0.5, 'nhện phải lùi');
  // Giày Lướt: miễn nhiễm thì không dính tơ
  const t = quietGame();
  spawn(t, 'webSpitter', -6, 0, { targetId: 'chief' });
  t.chief.immuneTimer = 100;
  const ev2 = run(t, 3).events;
  assert.ok(!ev2.some((e) => e.type === 'slowed'));
  assert.equal(t.chief.slowTimer, 0);
});

test('Dơi Sóng Âm: lướt áp sát khi còn cách ≤ 6 m, hồi chiêu 5 s', () => {
  const s = quietGame();
  const bat = spawn(s, 'caveShrieker', -5.5, 0, { targetId: 'chief' });
  const ev = run(s, 0.3).events;
  assert.ok(ev.some((e) => e.type === 'monsterLeap' && e.id === bat.id));
  assert.ok(dist(bat, s.chief) < 2, `còn ${dist(bat, s.chief).toFixed(2)} m`);
  assert.ok(bat.leapCooldown > 4);
});

test('Bọ Nổ: dưới 25% máu thì gồng rồi nổ, trúng phe ta trong vòng, chết không rơi đồ', () => {
  const s = quietGame();
  const bug = spawn(s, 'crystalExploder', -1.3, 0, { targetId: 'chief' });
  const [guard] = addSoldiers(s, ['guard'], { x: SPOT.x, z: SPOT.z });
  Object.assign(guard, { x: SPOT.x + 5, z: SPOT.z + 5, cooldown: 1e9, squad: false }); // đứng ngoài vòng
  const stone = s.chief.carried.stone;
  const ev = run(s, 0.1).events;
  assert.ok(ev.some((e) => e.type === 'blastWindup' && e.id === bug.id), 'áp sát ≤ 1.5 m thì gồng');
  assert.ok(bug.blastWindup > 0);
  const hp = s.chief.hp;
  const guardHp = guard.hp;
  const ev2 = run(s, 1.1).events;
  const blast = ev2.find((e) => e.type === 'selfDestruct');
  assert.ok(blast);
  assert.equal(bug.status, 'DEAD');
  assert.ok(s.chief.hp <= hp - ENTITIES.crystalExploder.selfDestruct.damage + 0.5);
  assert.equal(guard.hp, guardHp);
  assert.equal(s.chief.carried.stone, stone, 'tự nổ không rơi đồ');
  assert.ok(ev2.some((e) => e.type === 'died' && e.id === bug.id && e.selfDestruct));

  // thấp máu ở xa cũng gồng; bị choáng thì hủy; bị hạ lúc gồng thì không nổ
  const t = quietGame();
  const b2 = spawn(t, 'crystalExploder', -5, 0, { targetId: 'chief' });
  b2.hp = 3; // < 25% máu, 1 tia gậy là hạ
  step(t);
  assert.ok(b2.blastWindup > 0);
  t.chief.cooldown = 0; // Trưởng làng bắn hạ (tầm 5 m, máu còn ít)
  const hp2 = t.chief.hp;
  const ev3 = run(t, 1.5).events;
  assert.equal(b2.status, 'DEAD');
  assert.ok(!ev3.some((e) => e.type === 'selfDestruct'));
  assert.equal(t.chief.hp, hp2);
});

test('Bọ Nổ: Giày Lướt né được, khiên Tù Và đỡ được', () => {
  const s = quietGame();
  spawn(s, 'crystalExploder', -1, 0, { targetId: 'chief' });
  s.chief.immuneTimer = 100;
  const hp = s.chief.hp;
  const ev = run(s, 1.3).events;
  assert.ok(ev.some((e) => e.type === 'selfDestruct'));
  assert.ok(ev.some((e) => e.type === 'dodged' && e.id === 'chief'));
  assert.equal(s.chief.hp, hp);

  const t = quietGame();
  spawn(t, 'crystalExploder', -1, 0, { targetId: 'chief' });
  t.chief.shield = 100;
  t.chief.shieldTimer = 100;
  const hp2 = t.chief.hp;
  const ev2 = run(t, 1.3).events;
  assert.ok(ev2.some((e) => e.type === 'selfDestruct'));
  assert.equal(t.chief.hp, hp2);
});

test('Sát Thủ Sương Tím: nhắm Cung Thủ thay vì Vệ Binh đứng gần hơn; khiêu khích lan không kéo được', () => {
  const s = quietGame();
  s.chief.x = SPOT.x + 30; // Trưởng làng ra xa
  const [guard, archer] = addSoldiers(s, ['guard', 'archer'], { x: SPOT.x + 2, z: SPOT.z });
  Object.assign(guard, { x: SPOT.x, z: SPOT.z, squad: false });
  Object.assign(archer, { x: SPOT.x + 4, z: SPOT.z, squad: false, cooldown: 1e9 });
  const st = spawn(s, 'mistStalker', -2, 0);
  const beetle = spawn(s, 'mossBeetle', -2, 1.5);
  step(s);
  assert.equal(st.targetId, archer.id);
  assert.equal(beetle.targetId, guard.id);
  // Vệ Binh đánh con bọ (khiêu khích lan 2.5 m): bọ bị kéo, Sát Thủ thì không
  st.x = guard.x - 1;
  st.z = guard.z;
  guard.targetId = beetle.id;
  guard.cooldown = 0;
  S.findEntity(s, archer.id).hp = 1000;
  run(s, 0.6);
  assert.equal(st.targetId, archer.id);
});

test('Pháp Sư Sương Mù: mỗi 5 s hồi 12% + 1 Giáp cho đồng bọn trong 4 m, không hồi Boss, không tự hồi', () => {
  const s = quietGame();
  const sh = spawn(s, 'mistShaman', -6, 0, { targetId: 'chief' });
  const b = spawn(s, 'mossBeetle', -7, 1, { targetId: 'chief' });
  const golem = s.entities.find((e) => e.type === 'stoneGolem');
  Object.assign(golem, { x: SPOT.x - 6.5, z: SPOT.z - 1, hp: 100, asleep: false });
  sh.hp = 10;
  b.hp = 10;
  b.cooldown = 1e9;
  sh.supportTimer = 0.05;
  const armor = S.armorOf(b);
  const ev = run(s, 0.1).events;
  const ward = ev.find((e) => e.type === 'mistWard');
  assert.ok(ward);
  assert.ok(Math.abs(b.hp - (10 + b.maxHp * ENTITIES.mistShaman.support.healRatio)) < 1);
  assert.equal(S.armorOf(b), armor + 1);
  assert.equal(sh.hp, 10);
  assert.ok(golem.hp <= 100);
  // Giáp tạm hết sau 4 s, không cộng dồn
  run(s, 4.2);
  assert.ok(S.armorOf(b) <= armor + 1);
});

test('migrate v8 → v9: trại chưa đánh đổi sang đội hình mới, trại đánh dở giữ nguyên', () => {
  const s = newGame();
  // giả save v8: mọi quái vòng trại là bọ thường
  const old = JSON.parse(JSON.stringify({ ...s, events: undefined, commands: undefined }));
  for (const e of old.entities) {
    if (e.campId && ENTITIES[e.type].kind === 'monster' && e.type !== 'beetleLord') {
      e.type = 'mossBeetle';
      e.maxHp = Math.round(ENTITIES.mossBeetle.maxHp * ZONE_MONSTERS[e.level].hpMul);
      e.hp = e.maxHp;
    }
  }
  const hurt = old.entities.find((e) => e.campId === 'camp-z1-s1' && e.type === 'mossBeetle');
  hurt.hp -= 5;
  old.saveVersion = 8;
  const d = hydrate(old);
  assert.equal(d.saveVersion, SAVE_VERSION);
  const camp = (id) => d.entities.filter((e) => e.campId === id && e.type !== 'beetleLord' && ENTITIES[e.type].kind === 'monster');
  assert.deepEqual(camp('camp-z1-s0').map((e) => e.type), ZONE_MONSTERS[1].camp);
  assert.deepEqual(camp('camp-z3-s2').map((e) => e.type), ZONE_MONSTERS[3].camp);
  assert.ok(camp('camp-z1-s1').every((e) => e.type === 'mossBeetle'), 'trại đánh dở giữ nguyên');
  const sp = camp('camp-z1-s0').find((e) => e.type === 'webSpitter');
  assert.equal(sp.maxHp, ENTITIES.webSpitter.maxHp);
  assert.equal(sp.hp, sp.maxHp);
  assert.equal(sp.blastWindup, 0); // trường mới được bù mặc định
});
