// Cảnh thử tải (src/stress.js): chỉ bật kèm ?saveDb, dựng đúng đội hình và giữ đủ quái mà không sinh NaN.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, seedRandom, findNonFinite, entitiesOf } from './helpers.mjs';
import { stressSceneFromUrl, setupStress, updateStress } from '../src/stress.js';
import { STRESS } from '../src/config.js';

test('?stress chỉ bật khi có ?saveDb (không đụng save thật)', () => {
  assert.equal(stressSceneFromUrl('?stress=raid'), null);
  assert.equal(stressSceneFromUrl('?saveDb=thu&stress=raid'), 'raid');
  assert.equal(stressSceneFromUrl('?saveDb=thu&stress=challenge'), 'challenge');
  assert.equal(stressSceneFromUrl('?saveDb=thu&stress=khac'), null);
});

for (const scene of ['raid', 'challenge']) {
  test(`cảnh thử tải ${scene}: đủ lính, chòi, ~${STRESS.monsters} quái sống, không NaN`, () => {
    const restore = seedRandom(3);
    try {
      const s = newGame();
      setupStress(s, scene);
      let maxAlive = 0;
      for (let f = 0; f < 60 * 5; f++) {
        updateStress(s);
        step(s);
        maxAlive = Math.max(maxAlive, s.entities.filter((e) => e.raid && e.status === 'ALIVE').length);
      }
      assert.equal(s.entities.filter((e) => e.squad).length, STRESS.soldiers);
      assert.equal(entitiesOf(s, 'watchtower').length, STRESS.watchtowers.length);
      assert.equal(s.raid.phase, 'RAID');
      assert.equal(!!s.challenge?.active, scene === 'challenge');
      assert.ok(maxAlive >= STRESS.monsters, `quái sống tối đa ${maxAlive}`);
      assert.deepEqual(findNonFinite(s), []);
    } finally {
      restore();
    }
  });
}
