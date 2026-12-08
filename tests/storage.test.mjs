import { test } from 'node:test';
import assert from 'node:assert/strict';
import { S, newGame, entitiesOf, findNonFinite, addSoldiers, run, seedRandom } from './helpers.mjs';
import {
  serialize, hydrate, slotSummary, isSlot, setActiveSlot, getActiveSlot, resumeSlot, forgetActiveSlot,
} from '../src/storage.js';
import { SAVE_VERSION, SAVE, ENTITIES, WORLD, DAY_NIGHT } from '../src/config.js';
import { dayNumber } from '../src/daynight.js';

const clone = (o) => JSON.parse(JSON.stringify(o));
const saveOf = (s) => clone(serialize(s));

test('lưu rồi tải lại giữ nguyên thực thể và tiến trình', () => {
  const s = newGame();
  s.storage.wood = 123;
  s.items.blueprint = 2;
  const back = hydrate(saveOf(s));
  assert.equal(back.saveVersion, SAVE_VERSION);
  assert.equal(back.storage.wood, 123);
  assert.equal(back.items.blueprint, 2);
  assert.deepEqual(back.entities, s.entities);
  assert.deepEqual(back.events, []);
  assert.deepEqual(back.commands, []);
});

test('migrate save v1 → bản hiện tại: thêm raid, 2 Boss, cloakCore', () => {
  const d = saveOf(newGame());
  d.saveVersion = 1;
  delete d.raid;
  delete d.cloakCore;
  d.entities = d.entities.filter((e) => e.type !== 'stoneGolem' && e.type !== 'ancientTree');
  const back = hydrate(d);
  assert.equal(back.raid.phase, 'CALM');
  assert.equal(back.cloakCore, false);
  assert.equal(entitiesOf(back, 'stoneGolem').length, 1);
  assert.equal(entitiesOf(back, 'ancientTree').length, 1);
});

test('migrate không thêm Boss trùng nếu save đã có', () => {
  const d = saveOf(newGame());
  d.saveVersion = 2;
  const back = hydrate(d);
  assert.equal(entitiesOf(back, 'stoneGolem').length, 1);
  assert.equal(entitiesOf(back, 'ancientTree').length, 1);
});

test('migrate v4 → v5: tính lại máu quái theo bảng mới, dời nhà Bọ lang thang', () => {
  const d = saveOf(newGame());
  d.saveVersion = 4;
  const lord = d.entities.find((e) => e.type === 'beetleLord' && e.level === 1);
  lord.maxHp = 180;
  lord.hp = 90; // còn 50%
  const beetle = d.entities.find((e) => e.id === 'beetle-2');
  Object.assign(beetle, { homeX: -13, homeZ: -6 });
  const back = hydrate(d);
  const lord2 = back.entities.find((e) => e.id === lord.id);
  assert.equal(lord2.maxHp, ENTITIES.beetleLord.maxHp);
  assert.equal(lord2.hp, Math.round(ENTITIES.beetleLord.maxHp / 2));
  const home = WORLD.spawns.find((s) => s.id === 'beetle-2');
  const beetle2 = back.entities.find((e) => e.id === 'beetle-2');
  assert.deepEqual([beetle2.homeX, beetle2.homeZ], [home.x, home.z]);
});

test('từ chối save của bản game mới hơn', () => {
  const d = saveOf(newGame());
  d.saveVersion = SAVE_VERSION + 1;
  assert.throws(() => hydrate(d), /mới hơn/);
});

test('từ chối save có id trùng, loại thực thể lạ, HP hỏng', () => {
  const dup = saveOf(newGame());
  dup.entities.push(clone(dup.entities[0]));
  assert.throws(() => hydrate(dup), /id trùng/);

  const odd = saveOf(newGame());
  odd.entities[0].type = 'dragon';
  assert.throws(() => hydrate(odd), /loại thực thể lạ/);

  const hp = saveOf(newGame());
  hp.chief.hp = null;
  assert.throws(() => hydrate(hp), /Trưởng làng/);
});

test('không lưu khi state có NaN', () => {
  const s = newGame();
  s.storage.food = NaN;
  assert.throws(() => serialize(s), /NaN/);
});

test('vật phẩm / tài nguyên mới thêm vào game được điền 0 cho save cũ', () => {
  const d = saveOf(newGame());
  delete d.items.ancientCore;
  delete d.storage.amber;
  const back = hydrate(d);
  assert.equal(back.items.ancientCore, 0);
  assert.equal(back.storage.amber, 0);
});

test('trường không chứa tiến trình (camps, camera) thiếu thì điền mặc định', () => {
  const d = saveOf(newGame());
  delete d.camps;
  delete d.camera;
  const back = hydrate(d);
  assert.equal(back.camps.length, 12);
  assert.ok(back.camera);
});

// N1 (audit vòng 3): hydrate bù trường thiếu của từng thực thể, Trưởng làng và Fog Raid; không đè giá trị đã lưu.
test('save cũ thiếu trường thực thể / Trưởng làng / raid được bù mặc định, giá trị đã lưu giữ nguyên', () => {
  const s = newGame();
  const g = S.addEntity(s, { id: 'guard-x', type: 'guard', x: 0, z: 6 });
  g.stars = 4;
  g.targetId = null;
  const d = saveOf(s);
  const saved = d.entities.find((e) => e.id === g.id);
  delete saved.idle;
  delete saved.hitCount;
  delete d.chief.hornCooldown;
  delete d.chief.carried.amber;
  const pedestal = d.entities.find((e) => e.type === 'pedestal');
  pedestal.tower = 'LIT';
  const back = hydrate(d);
  const bg = back.entities.find((e) => e.id === g.id);
  assert.equal(bg.idle, 0);
  assert.equal(bg.hitCount, 0);
  assert.equal(bg.stars, 4, 'không đè Sao đã lưu');
  assert.ok('targetId' in bg && bg.targetId === null);
  assert.equal(back.chief.hornCooldown, 0);
  assert.equal(back.chief.carried.amber, 0);
  const bp = back.entities.find((e) => e.id === pedestal.id);
  assert.equal(bp.tower, 'LIT', 'không đè trạng thái trụ');
  assert.deepEqual(findNonFinite(back), []);
});

// Lỗi gốc của N1: trường thiếu → NaN xuất hiện lúc chơi → lần lưu sau bị từ chối. Chạy tiếp rồi lưu phải được.
test('save cũ thiếu trường thực thể vẫn chơi tiếp và lưu lại được', () => {
  const restore = seedRandom(8);
  try {
    const s = newGame();
    addSoldiers(s, ['guard', 'mage']);
    const d = saveOf(s);
    for (const e of d.entities) {
      if (e.type === 'guard' || e.type === 'mage') delete e.idle;
      if (e.type === 'mossBeetle') {
        delete e.stunTimer;
        delete e.shredTimer;
        delete e.cooldown;
      }
      if (e.type === 'villager') delete e.timer;
    }
    const back = hydrate(d);
    back.commands.push({ type: 'ASSIGN_WORKER', id: 'wood-1' });
    run(back, 5);
    assert.deepEqual(findNonFinite(back), []);
    assert.doesNotThrow(() => serialize(back));
  } finally {
    restore();
  }
});

// ---------- 3 ô lưu (M5) ----------

test('ô lưu: 3 ô, ô 1 trùng khóa của bản 1 ô cũ (save cũ tự thành Ô 1)', () => {
  assert.deepEqual(SAVE.slots, [1, 2, 3]);
  assert.ok(isSlot(1) && isSlot(3));
  assert.ok(!isSlot(0) && !isSlot(4) && !isSlot('1'));
});

test('ô đang chơi được nhớ trong phiên (tải lại trang vào thẳng ô đó), về màn hình chính thì quên', () => {
  forgetActiveSlot();
  assert.equal(resumeSlot(), null);
  setActiveSlot(2);
  assert.equal(getActiveSlot(), 2);
  assert.equal(resumeSlot(), 2);
  forgetActiveSlot();
  assert.equal(resumeSlot(), null);
  assert.throws(() => setActiveSlot(7), /ô lưu không tồn tại/);
  setActiveSlot(1);
  forgetActiveSlot();
});

test('tóm tắt ô lưu: ngày, lính, trụ đã thắp, Boss đã hạ, kỷ lục', () => {
  const s = newGame();
  addSoldiers(s, ['guard', 'archer', 'mage']);
  s.time = DAY_NIGHT.cycleSeconds * 2; // sang ngày 3
  const pedestals = entitiesOf(s, 'pedestal');
  pedestals[0].tower = 'LIT';
  pedestals[1].tower = 'LIT';
  entitiesOf(s, 'stoneGolem')[0].kills = 1; // Golem hồi lại nhưng đã bị hạ 1 lần
  s.challenge.best = 4;
  const data = saveOf(s);
  const m = slotSummary(data);
  assert.equal(m.day, dayNumber(s.time));
  assert.equal(m.day, 3);
  assert.equal(m.soldiers, 3);
  assert.equal(m.towersLit, 2);
  assert.equal(m.bossesKilled, 1);
  assert.equal(m.challengeBest, 4);
  assert.equal(m.savedAt, data.savedAt);
  assert.equal(data.entities.length, s.entities.length, 'tóm tắt không sửa bản lưu gốc');
});

test('tóm tắt ô lưu: save cũ (v1) vẫn đọc được, save hỏng thì ném lỗi', () => {
  const old = saveOf(newGame());
  old.saveVersion = 1;
  delete old.raid;
  assert.equal(slotSummary(old).day, 1);
  const bad = saveOf(newGame());
  bad.chief.hp = null;
  assert.throws(() => slotSummary(bad), /Trưởng làng/);
});
