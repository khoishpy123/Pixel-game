# Kiến trúc chi tiết theo module

Tách từ `CLAUDE.md` mục 2 (mục đó giữ cây thư mục và các luật phụ thuộc chung). **Đọc phần của module trước khi sửa module đó.**

## Va chạm & chỉ đường (`terrain.js`)

- Các hàm va chạm / chỉ đường nhận thêm tham số **mặt nạ cửa bịt** (bit theo `RING.gates`): ô của cửa bịt tính là đá, cửa bịt bị loại khỏi chỉ đường. Mặt nạ tính lại mỗi frame từ các Hàng Rào trong `state` (`combat.js`), **chỉ quái Fog Raid đang tấn công** truyền vào; phe ta, quái thường, quái đang rút truyền `0`.

## Phòng thủ: Hàng Rào & Chòi Canh (Đợt 4B)

- **Phòng thủ (Đợt 4B):** Chòi Canh bắn và quái raid đập / đi vòng Hàng Rào nằm ở `combat.js`; Hàng Rào tự hồi ngoài raid nằm ở `raid.js` (cùng chỗ Đài tự hồi); đặt rào ở cửa và nâng lõi chòi ở `economy.js`. Rào vỡ được đánh dấu `DEAD` rồi gỡ khỏi `state` ở đầu frame sau (không xóa giữa vòng lặp thực thể).

## Boss (Đợt 4C)

- **Boss (Đợt 4C: Golem Đá, Cổ Thụ Hắc Ám):** AI nằm ở `combat.js`. Boss là thực thể quái thường trong `state.entities` nhưng **không có `campId`** và không nằm trong `state.camps`, nên không đụng tới luật dọn trại / Lồng Giam / Rương / thắp trụ. Hang khai báo ở `GOLEM` / `ANCIENT_TREE` (`config.js`), gom trong `BOSS_LAIRS` (`state.js`); thực thể Boss sinh qua `bossSpawns()`.
  - **Luật chung đọc từ cờ `boss`** trong `ENTITIES`: kháng choáng, Chòi Canh không bắn, ngủ đông riêng, đổi mục tiêu trong dây xích, về hang hồi máu. **Mỗi chiêu đọc từ trường riêng** của `ENTITIES[type]`: `slam` (Golem đập đất), `beam` (tia quét hình quạt) và `summon` (gọi bọ) của Cổ Thụ. Thêm Boss mới thì khai báo chiêu bằng trường, không rẽ nhánh theo tên loại. Hiệu ứng lúc bị hạ cũng khai báo bằng trường `deathFx` (màu hạt, độ rung); `fx.js` tra khai báo qua id trong sự kiện, có `tests/config.test.mjs` canh luật này.
  - Trạng thái chiêu (`slamWindup`, `slamX/Z`, `slamTimer`; `beamWindup`, `beamX/Z`, `beamDirX/Z`, `beamTimer`; `summonStage`) lưu trên thực thể, đặt lại bằng `freshBossFields(def)` khi chết / về hang / hồi sinh. `world.js` vẽ vòng đỏ và quạt tím cảnh báo từ các trường đó (không từ sự kiện), nên lưu / tải giữa lúc gồng vẫn đúng.
  - **Bọ triệu hồi:** sinh trong vòng lặp thực thể thì gom vào hàng chờ `pendingSummons` (biến module của `combat.js`), thêm bằng `addEntity()` **sau** vòng lặp; mỗi con mang `summonerId`. Bọ chết được gỡ khỏi `state` ở đầu frame sau (như Hàng Rào vỡ). Boss chết hoặc về hang thì `despawnSummons` đánh dấu `DEAD` mọi bọ của nó.

## Fog Raid (`raid.js`)

- `raid.js` (import `config`, `state`, `terrain`) điều phối pha Fog Raid trong `state.raid` (áp lực, báo động, hàng chờ xuất quái, thắng / Soft-Fail), không chạm DOM và không giữ mesh. AI của quái raid nằm ở `combat.js` (cờ `raid` trên thực thể).
  - **Cấp quái & máu rào (D6):** `raidLevel()` và `fenceMaxHp()` nằm ở `state.js` (hàm thuần, dùng chung cho `raid.js` lúc xuất quái và `economy.js` lúc dựng rào). Mỗi frame `raid.js` đồng bộ `maxHp` của mọi Hàng Rào theo `fenceMaxHp()` và cắt `hp` nếu vượt, nên save cũ thiếu `maxHp` trên rào cũng tự đúng ở frame đầu.
  - **Chống thả diều (D6):** quái raid mang `reaggroTimer` (mặc định `0` trong `createEntity`; save cũ được `fillMissing` điền, không cần tăng `SAVE_VERSION`). `updateRaidMonster` (`combat.js`) đặt `RAID.reaggroDelay` khi bỏ đuổi quá `RAID.chaseRadius`; còn giờ thì không tìm phe ta gần nhất, nhưng khiêu khích (`tauntTimer`) vẫn được xét trước. `ui.js` chỉ gọi hàm đọc của `raid.js`; `storage.js` import `createRaidState()` từ `state.js` cho migrate.

- **Thách Thức Sương Đêm** (`state.challenge`) chạy trên cùng máy pha của `state.raid`: pha `ALARM` là giờ nghỉ / báo động trước đợt, `RAID` là đang đánh, không bao giờ về `CALM` khi đang chơi (nên Áp Lực Sương đứng yên). `startRaid` / `spawnMonster` / `win` / `softFail` rẽ theo `inChallenge()`: đội hình quái từ `CHALLENGE.waveMonsters`, máu / sát thương nhân `challengeScale(đợt)` ngay lúc xuất quái, thắng thì thưởng + báo động đợt kế, thua thì gọi `softFailPenalty()` (dùng chung với Soft-Fail thường) rồi kết thúc, sự kiện `challengeEnded` mang `lost` / `towerId`. `raidAlarm` / `raidStart` mang thêm `challenge: true`.
  - Lệnh `START_CHALLENGE` / `QUIT_CHALLENGE` do `economy.js` chuyển cho `handleRaidCommand()` ở `raid.js` (vòng xử lý lệnh của `main.js` / `step()` không đổi). Mở khóa đọc bằng `challengeUnlocked()` (`state.js`): có Boss cờ `unlocks` đang `DEAD`.
  - Trời đêm suốt thử thách: `clockTime(state)` (`daynight.js`) trả về nửa đêm khi `state.challenge.active`, còn lại là `state.time`. `world.js` (ánh sáng) và `combat.js` (sát thương quái ban đêm) đọc qua hàm này; `raid.js` không báo đổi buổi khi đang thử thách.

## Chu kỳ Ngày – Đêm (`daynight.js`)

- `daynight.js` chỉ import `config.js`, gồm hàm thuần tính từ `state.time`: `dayTime`, `dayNumber`, `phaseAt`, `dayLight` (nội suy các mốc `DAY_NIGHT.keys`), `nightFactor` và hệ số gameplay ban đêm. Không có trạng thái riêng → không cần lưu, không đổi `SAVE_VERSION`.
  - `world.js` gọi `dayLight()` mỗi frame để đổi màu / intensity của nắng, HemisphereLight, nền, `scene.fog`, uniform `uTint` của shader sương, hệ số phát sáng Trụ / lõi Chòi Canh, và đèn điểm cố định ở Đài (tạo một lần trong `createWorld`, không thêm / xóa lúc chơi).
  - `raid.js` nhân `nightPressureMul()` trong `pressureRate()` và đẩy sự kiện `nightfall` / `daybreak` (so buổi ở `time − dt` với `time`, nên không cần nhớ gì giữa các frame). `combat.js` nhân `nightMonsterDamageMul()` trong `monsterDmgMul()` (mọi đòn của quái).
  - Phím debug `F4` (`KEYBINDS.skipTime`, xử lý ở `main.js`) cộng thẳng `state.time` tới buổi kế tiếp.

## Ánh sáng ban đêm (`lighting.js`, M6 đợt 6A)

- `lighting.js` chỉ import `config.js`, gồm hàm thuần: `lightSources(state, lamp, time)` đọc trường `light` của `ENTITIES` (`color`, `radius`, `intensity`, `flicker`, `requires: { trường: giá trị }`, `tierColor: 'trường bậc'`, `ownLight`) → `[{ id, x, z, color, radius, strength, ownLight }]`; `nearestSources()` chọn nguồn gần nhất; `updateSharedSlots()` chuyển đèn dùng chung; `flicker()` (lửa nhảy bậc `NIGHT_LIGHTS.flickerHz`) và `breathe()` (tinh thể thở 3 bậc) lệch pha theo `idHash(id)`. Không giữ trạng thái, không mesh — thêm nguồn sáng mới chỉ cần khai báo `light` (và `glows` nếu có đèn lồng), không sửa code.
- `lamp` = `nightFactor` (từ `dayLight()` mà `world.js` đã tính): `0` ban ngày → không có nguồn nào, mọi đèn tắt.
- `world.js` mỗi frame (`updateNightLights`, `updateGlows`):
  - **Vũng sáng mặt đất:** `poolMax` nguồn gần Trưởng làng (trong `poolRange`) → ma trận + `instanceColor` của 1 `InstancedMesh` phẳng ở `poolHeight`. Shader tự tính bậc + lốm đốm theo ô điểm ảnh thế giới, hòa "screen" (`CustomBlending`: `OneMinusDstColor`, `One`), `transparent` + không ghi chiều sâu → nằm dưới sương mù (sương đặc vẽ trước, che vũng).
  - **Mặt cỏ không nhận đèn điểm:** `createGroundMaterial` thay chunk `lights_fragment_begin` bỏ khối `NUM_POINT_LIGHTS` (three.js thay chữ đó bằng số trước khi biên dịch nên không `#undef` được). Nâng phiên bản three.js mà chunk đổi thì `console.warn` và mặt cỏ trở lại nhận đèn điểm (không vỡ game).
  - **Đèn dùng chung:** `NIGHT_LIGHTS.shared.count` `PointLight` tạo trong `createWorld`, gán qua `updateSharedSlots` cho nguồn gần nhất không có `ownLight` (Đài giữ `altarLight` riêng).
  - **Đèn lồng / lửa lò:** mỗi tên sprite trong `glows` có 1 `InstancedMesh` tạo trong `createWorld` (khung: vật liệu sprite chung như cây; lớp phát sáng: `MeshBasicMaterial` + `instanceColor`), đặt theo billboard của công trình (`cameraYaw`) + lệch `SPRITE.weaponLayerOffset` về phía camera.
  - Mọi `InstancedMesh` mới luôn vẽ ≥ 1 thể hiện (thể hiện cỡ 0 khi chưa có gì) để shader biên dịch lúc dựng thế giới.
- `combat.js` chỉ đọc `breathe()` và `dayLight().glow` cho vũ khí (`applyEmissive`), chớp trắng vẫn ưu tiên.
- Không có gì của phần này vào `state` → không đổi `SAVE_VERSION`.

## Không khí theo vùng (`atmosphere.js`, `ambient.js`, M6 đợt 6B)

- **Màu theo vùng:** `zoneWeights(r)` cho trọng số 4 vùng theo bán kính (trộn mượt trong `ZONE_ATMOSPHERE.blendMeters` quanh mỗi ranh giới). `zoneGrade(light, x, z)` nhân màu trời / nắng / đèn bán cầu của `dayLight()` với hệ số vùng và trả `fogDistance` (nhân tầm `scene.fog`). `world.js` gọi với vị trí Trưởng làng mỗi frame. Vùng 0 có hệ số trắng `0xffffff` → cảnh làng không đổi so với trước M6 (test canh).
- **Mặt đất:** 1 atlas 4 ô vùng + 1 ô đất nện của đường mòn (`createGroundAtlas` ở `sprites.js`), ô Vùng 0 vẽ bằng đúng bảng màu và chuỗi `rand` cũ của `world.js` (đổi thứ tự gọi `rand` là cây đổi chỗ). Shader mặt cỏ chọn ô theo bán kính, ranh giới ghép lốm đốm Bayer trong `groundBlendMeters`; điểm ở sâu trong Vùng 0 bỏ qua nhánh trộn.
- **Gió:** `wind(time)` → hướng + cơn gió (`ZONE_ATMOSPHERE.wind`). `world.js` **cộng dồn** quãng trôi (`windDrift`) mỗi frame rồi đưa vào shader sương / sương sát đất / hạt, để gió đổi tốc độ không làm cả lớp nhảy chỗ.
- **Sương chiến tranh:** thêm `uDrift`, lớp dải sương tím ở `FOG.wispHeight` (tính điểm trên mặt phẳng cao hơn theo tia nhìn → thị sai) và mép "thở" `FOG.breatheMeters`. Chỉ đổi phần hình ảnh; vùng nào bị sương che vẫn theo `isFogged()`.
  - **Sóng trụ, chạng vạng, đốm Bệ Đá Cổ (sau 1.1.0):** đều tính trong shader sương, không thêm mesh / draw call / chương trình shader.
    - *Sóng:* `uPed[12]` = tâm khu (Bệ Đá Cổ) + tầm `sectorReach()` (`state.js`, hàm thuần, có test). Độ tan `fogClear[i]` (0–1) thành bán kính mặt sóng; thắp trụ tăng trong `FOG.waveSeconds` (dải sáng `waveColor`), Soft-Fail giảm trong `FOG.refogSeconds` (dải tối), `uRising[12]` cho biết chiều. `isFogged()` vẫn đổi ngay lúc trụ sáng / tắt.
    - *Mép + chạng vạng:* mép lỗ nhìn và mép Vùng 0 (`FOG.rimSoftness`) lốm đốm trên ô mịn `FOG.ditherCellsPerMeter` (màu mây vẫn theo `cellsPerMeter`), tối dần 2 bậc về `shadeColor`; dải `penumbraMeters` phía trong có lốm đốm thưa màu `shadeColor` (mật độ tối đa `penumbraDensity`, `0` = tắt). Không alpha mờ.
    - *Đốm Bệ Đá Cổ:* mỗi điểm sương chỉ thuộc 1 khu nên chỉ đo khoảng cách tới 1 bệ; khu chưa tan có đốm xanh lốm đốm `FOG.pedestalGlow` (không nhân màu đêm), mờ dần theo độ tan.
- **Sương sát đất (`ambient.js`):** mặt phẳng `ShaderMaterial` bám Trưởng làng ở `groundMist.height`, vệt dài theo hướng gió, `discard` theo Bayer, `#include <colorspace_fragment>` (thiếu dòng này sương tối sẫm). Mức sương `groundMistLevel(time)` (rạng sáng + ban đêm). Hết sương thì thu nhỏ mesh, **không** `visible = false` (để shader biên dịch lúc dựng thế giới).
- **Hạt:** 1 `InstancedBufferGeometry` (atlas `motes` 8 ô), mỗi hạt có `aSeed`; chuyển động (rơi, trôi theo gió, bay lên, vòng đời) tính trong vertex shader từ `uTime` nên JS chỉ đặt vài uniform. Phần đầu là hạt môi trường quanh Trưởng làng (loại / mật độ theo vùng, bào tử Vùng 3 sáng ban đêm); phần sau là hạt của nguồn phát (`aEmitter`): khói từ trường `smoke {x, y, always}` (toạ độ pixel trên sprite, xoay theo `cameraYaw`), tàn lửa từ `embers`. Thuộc tính nguồn phát chỉ đẩy lên GPU khi danh sách nguồn / góc camera đổi.

## Làm đẹp theo vùng (`decor.js`, sau 1.1)

- **Đường mòn (`PATHS`):** tô trong shader mặt đất (`world.js` › `createGroundMaterial`), chọn ô atlas cuối khi điểm ảnh nằm trên đường; mép đường lốm đốm Bayer trong `edge` m, đoạn ngoài cửa (`fadeFrom` → `end`) hẹp và thưa dần (ngưỡng Bayer). Chỉ tính khi điểm gần 2 trục cửa hoặc gần sân Đài. Bản JS `pathDistance()` cùng công thức (uốn `pathMeander`, bề rộng `pathHalfWidth`) để bụi cỏ (`ENV_MOTION.grass.clearPath`) và cây (`WORLD.treeClearPath`) chừa đường. Cây trên đường bị lọc **sau** vòng rải (như hang Boss) để không lệch chuỗi `rand`. Chỉ là hình ảnh, không đổi chỉ đường.
- **Cây theo vùng (`ZONE_FLORA`):** cây vẫn rải như cũ; seed riêng chọn sprite (`swap`: `caveSpire` ở Hang Đá, `twistedTree` ở Lõi Rừng) và màu từng cây (`tint` × `jitter`, qua `instanceColor`). Mỗi sprite 1 `InstancedMesh` (`treeGroups`); dọn cây dưới công trình thì đặt lại `instanceColor` theo danh sách mới. `instanceColor` làm cây dùng 1 chương trình shader riêng (biên dịch lúc dựng thế giới).
- **Tiểu cảnh (`DECOR`):** `decorPlacements()` → đèn lồng 2 bên mỗi cửa (phía trong vành đá), biển chỉ đường dọc đường ra Vùng 1, vật quanh 2 hang Boss (ngoài tầm đập đất / tia quét). Mỗi sprite 1 `InstancedMesh` (`decorGroups`), không đổ bóng, không chọn được; `frustumCulled = true` và đặt `boundingSphere = null` mỗi lần đổi ma trận → nhóm quanh hang Boss không tốn draw call khi ngoài khung nhìn. Đèn: `DECOR.sprites[tên].light` → `staticLightSources()` gộp với nguồn của thực thể (vũng sáng, đèn dùng chung); `glows` dùng chung `InstancedMesh` lớp phát sáng của `ENTITIES`.
- **Âm nền (`audio.js`, `AUDIO.ambience`):** 1 đồ thị tạo lúc mở `AudioContext`: tiếng ồn hồng lặp 4 s → lọc dải → gain (+ LFO cơn gió cộng vào gain) → bus hiệu ứng; 1 nốt trầm sine → gain → bus hiệu ứng. `ambienceTarget(state, mood)` (thuần, có test) trộn thông số theo `zoneWeights()` của vị trí Trưởng làng (tần số theo thang log), nhân `duck` khi nhạc là báo động / chiến đấu / Boss, `nightMul` về đêm. `updateMusic()` gọi mỗi frame, chỉ `setTargetAtTime` (trượt `glideSeconds`), không tạo node mới.

## Chuyển động môi trường (M6 đợt 6C)

- **Shader sprite chung (`sprites.js` › `makeMaterial`):** `onBeforeCompile` thay `#include <map_fragment>` bằng đoạn lấy mẫu theo ô pixel `(tx, ty)` (ty đếm từ hàng trên của ảnh như lúc vẽ), dời ô rồi lấy mẫu ở tâm ô → luôn sắc nét. Ba kiểu dời: `sway { fromRow, px }` dời ngang theo hàng (hàng trên cùng lệch `px`, từ `fromRow` trở xuống đứng yên); `motion.wave` dời dọc theo cột trong `motion.rect` (cờ); `motion.bob` dời cả `motion.rect` xuống 1 px nửa chu kỳ. Ô lấy mẫu rơi ra ngoài `rect` / ngoài ảnh thì trong suốt. Pha lệch theo vị trí thế giới của mesh / thể hiện (`vPhase`).
- **Uniform dùng chung:** thời gian (`state.time`) và độ lệch gió là cùng một object uniform cho mọi material; `world.js` › `updateMotion()` gọi `setSpriteMotion()` 1 lần mỗi frame. Đang tạm dừng thì `state.time` đứng → mọi thứ đứng.
- **Bụi cỏ (`world.js` › `placeGrass` / `updateGrass` / `pressGrass`):** 2 `InstancedMesh` (cỏ, hoa) tạo bằng `createSpriteInstances(name, n, { press: true })` → geometry riêng có `aPressTime`, material có define `PIXEL_PRESS`, màu vùng qua `instanceColor`. Chỉ số bụi cố định (bụi dưới công trình thu nhỏ về 0) để mảng `aPressTime` không phải xếp lại. Tìm bụi bị giẫm qua lưới ô `cellMeters`, chỉ xét đơn vị trong `pressRange` quanh Trưởng làng; mảng chỉ đẩy lên GPU khi có bụi bị giẫm.
- **Không xét shadow:** bóng đổ dùng depth material mặc định nên không lắc theo — cây, cỏ vốn không đổ bóng; bóng cờ / tinh thể lệch 1 px không thấy được.

## Khung hình nhân vật (`anim.js`, M6 đợt 6D)

- **Nướng khung (`sprites.js` › `getFrames(name, swing)`):** sprite có trường `frames` (`kind: 'humanoid'` hoặc `'beast'`). Người: `humanoid()` đọc biến `POSE` (chân, tay trái, nắm tay, ôm đồ, dụng cụ) — tư thế `null` ra đúng sprite gốc; khung đánh lấy nắm tay từ `ANIM.swings[swing]`, khung làm việc / khuân chỉ sinh khi `frames.work`. Quái: dời vùng (`shiftRegion` có kéo dài pixel mép để không thủng), nhấc chân theo `legRow` / `lift`, khung chết theo `death` (`flip`, `crumble`, `fall`). Khung chết của người: khuỵu (dời thân xuống), ngã (xoay −45° quanh tâm rồi kéo chạm đất), nằm (xoay −90°). Kết quả là `{ idle, walk, attack, death, carry?, work_axe?, ... }` gồm `CanvasTexture` dùng chung, `idle[0]` là texture gốc.
- **Chọn khung (`anim.js` › `pickFrame`):** hàm thuần, ưu tiên chết > ngất > gồng chiêu Boss > đánh > làm việc (dân `HAUL`/`GATHER` đứng tại chỗ) > đi / khuân > đứng. Trả về `{ set, index, grip, dissolve, hideWeapon, done }`.
- **Đồng hồ (`combat.js` › `advanceAnim`):** `mesh.userData.anim` giữ `walked` (cộng quãng đường thật mỗi frame), `attackT` (đặt 0 khi có sự kiện đánh), `deathT` / `faintT` (bắt đầu khi `status` đổi), `winding` (Boss đang gồng: `bossWindingUp`; hết gồng thì `attackT` nhảy tới khung ra đòn). Chạy theo `gameDt` nên đứng yên khi hit-stop / tạm dừng.
- **Áp lên mesh (`applyFrame`):** đổi `material.map` khi khác, đặt `material.userData.dissolve.value`, tắt `castShadow` khi đang tan; vũ khí con xoay `rot` quanh điểm cầm (`GRIP_PX`, pixel trong sprite vũ khí) và dời theo `grip.dx/dy` pixel.
- **Xác chết:** `syncUnitLifecycle` thấy thực thể đã bị gỡ khỏi `state` mà mesh đang ở khung chết thì chuyển mesh sang `corpses`; `updateCorpses` diễn nốt rồi `releaseSpriteMesh`. Đơn vị gỡ vì lý do khác (tải save, giải tán) gỡ mesh ngay.
- **Tan Bayer:** shader sprite chung có `uniform float uDissolve` (0 → 1) và bảng Bayer 4×4 theo ô pixel; mỗi material có uniform riêng (`material.userData.dissolve`) nên không thêm chương trình shader.

## Mức đồ họa & biên dịch sẵn shader (M6 đợt 6E)

- **Giữ lựa chọn (`quality.js`):** `getQuality()` / `cycleQuality()` / `pixelRatioFor()`; `GRAPHICS.levels` `['full', 'light']`, khóa `GRAPHICS.storageKey`. Nút "Đồ họa" ở Cài đặt (`menu.js`, cả màn hình chính lẫn tạm dừng).
- **Áp (`main.js` › `syncQuality`, mỗi frame so 1 chuỗi, cả lúc tạm dừng):** đổi `renderer.setPixelRatio` (Nhẹ tối đa `GRAPHICS.lightPixelRatio`) rồi gọi `world.js` › `applyGraphicsQuality(light)`: ẩn đèn dùng chung (`visible`), 2 `InstancedMesh` bụi cỏ (và bỏ cập nhật giẫm cỏ), `ambient.js` › `setAmbientEnabled` (sương sát đất + hạt, bỏ cập nhật), uniform `uWisps` của sương (bỏ lớp mây trên). Lúc dựng thế giới cũng gọi 1 lần trước khi biên dịch sẵn.
- **Đèn ẩn đổi số đèn trong shader:** mọi material có đèn biên dịch lại 1 lần ở frame sau khi bấm nút (đo: `13 → 16` chương trình khi sang Nhẹ, quay lại Đầy đủ dùng lại chương trình cũ). Chấp nhận vì chỉ xảy ra trong menu.
- **Biên dịch sẵn:** sau `createWorld` / `createUnits` / `initFx`, `main.js` gọi `renderer.compile(scene, camera)` — three.js duyệt mọi mesh kể cả đang ẩn → đom đóm, hiệu ứng pixelfx, lớp bị ẩn ở mức Nhẹ đều có chương trình từ đầu. Vì vậy ẩn bằng `visible = false` giờ an toàn (luật "thu nhỏ thay vì ẩn" của sương sát đất không còn bắt buộc, vẫn giữ).

## Đạn bay, đầu vào & lệnh

- **Đạn bay là dữ liệu gameplay:** đòn đánh xa (Trưởng làng, Cung thủ, Pháp sư) tạo phần tử trong `state.projectiles`; sát thương tính khi đạn chạm mục tiêu, mục tiêu chết giữa đường thì đạn tan. `fx.js` chỉ vẽ đạn theo `state.projectiles`.
- `input.js` giữ trạng thái phím/chuột đang giữ trong chính module (tạm thời, không vào `state`, không được lưu); module khác đọc qua hàm (`getMoveAxis()`, `isHeld()`…). Chỉ lệnh gameplay rời rạc mới được ghi vào `state.commands`: `SELECT` (chuột trái), `TARGET` (chuột phải), `HORN` (phím Space), sau này tương tác công trình.
- `ui.js` chỉ đọc `state` và đẩy lệnh của người chơi (rèn, chiêu mộ, xây) vào `state.commands`; logic xử lý lệnh nằm ở `economy.js` / `combat.js`. Riêng lệnh cần raycast (`SELECT` chuột trái, `TARGET` chuột phải) xử lý trong `main.js` vì cần camera (hàm `pick()` dùng chung); `HORN`, `REVIVE` do `combat.js` xử lý; `HARVEST`, `BUILD_TOWER`, `OPEN_CAGE`, `OPEN_CHEST`, `FORGE_WEAPON`, `FORGE_CLOAK`, `CRAFT`, `RECRUIT`, `UPGRADE_STAR`, `SET_SQUAD`, `UPGRADE_CORE`, `SOCKET_CORE` do `economy.js` xử lý (`BUILD_TOWER` là Trụ Ánh Sáng; Chòi Canh trong code tên là `watchtower`); phím `M` (âm thanh) không qua `state.commands` vì không phải gameplay: `main.js` gọi `cycleAudioMode()` rồi đẩy sự kiện `audioMode` cho `ui.js` báo; `EXPORT_SAVE`, `IMPORT_SAVE`, `NEW_GAME`, `RESTORE_BACKUP`, `BACKUP_INFO`, `QUIT_TO_MENU` do `main.js` chuyển cho `storage.js` (bất đồng bộ, kết quả báo lại qua `state.events`).
- **Màn hình chính & menu tạm dừng (`menu.js`, M5):** chỉ DOM. Màn hình chính chạy **trước** khi có ván: `main.js` chờ `runMainMenu()` trả về ô lưu (và cờ ván mới) rồi mới nạp save / dựng thế giới; thao tác ô (xóa, ván mới, khôi phục bản dự phòng) gọi thẳng `storage.js` vì chưa có vòng lặp. Trong ván, `Esc` theo thứ tự: đóng bảng lưu đang mở → hủy xây → mở / lùi menu tạm dừng. `main.js` hỏi `isPaused()` mỗi frame: đang dừng thì không mô phỏng, bỏ lệnh gameplay (chỉ xử lý lệnh lưu), không dồn lăn chuột / kéo xoay; vẫn render, UI, nhạc, lưu khi có sự kiện cột mốc. Nút lưu trong menu đẩy lệnh vào `state.commands` hoặc mở bảng lưu của `ui.js` (`openSaveAction`); thanh trượt âm lượng gọi `setVolume()` của `audio.js`.

## Kênh năng lượng

- **Kênh năng lượng** (`state.channel`: khai thác, thắp trụ) do `economy.js` quản lý; chỉ một kênh chạy tại một thời điểm.
