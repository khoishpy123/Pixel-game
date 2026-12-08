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

## Đạn bay, đầu vào & lệnh

- **Đạn bay là dữ liệu gameplay:** đòn đánh xa (Trưởng làng, Cung thủ, Pháp sư) tạo phần tử trong `state.projectiles`; sát thương tính khi đạn chạm mục tiêu, mục tiêu chết giữa đường thì đạn tan. `fx.js` chỉ vẽ đạn theo `state.projectiles`.
- `input.js` giữ trạng thái phím/chuột đang giữ trong chính module (tạm thời, không vào `state`, không được lưu); module khác đọc qua hàm (`getMoveAxis()`, `isHeld()`…). Chỉ lệnh gameplay rời rạc mới được ghi vào `state.commands`: `SELECT` (chuột trái), `TARGET` (chuột phải), `HORN` (phím Space), sau này tương tác công trình.
- `ui.js` chỉ đọc `state` và đẩy lệnh của người chơi (rèn, chiêu mộ, xây) vào `state.commands`; logic xử lý lệnh nằm ở `economy.js` / `combat.js`. Riêng lệnh cần raycast (`SELECT` chuột trái, `TARGET` chuột phải) xử lý trong `main.js` vì cần camera (hàm `pick()` dùng chung); `HORN`, `REVIVE` do `combat.js` xử lý; `HARVEST`, `BUILD_TOWER`, `OPEN_CAGE`, `OPEN_CHEST`, `FORGE_WEAPON`, `FORGE_CLOAK`, `CRAFT`, `RECRUIT`, `UPGRADE_STAR`, `SET_SQUAD`, `UPGRADE_CORE`, `SOCKET_CORE` do `economy.js` xử lý (`BUILD_TOWER` là Trụ Ánh Sáng; Chòi Canh trong code tên là `watchtower`); phím `M` (âm thanh) không qua `state.commands` vì không phải gameplay: `main.js` gọi `cycleAudioMode()` rồi đẩy sự kiện `audioMode` cho `ui.js` báo; `EXPORT_SAVE`, `IMPORT_SAVE`, `NEW_GAME`, `RESTORE_BACKUP`, `BACKUP_INFO`, `QUIT_TO_MENU` do `main.js` chuyển cho `storage.js` (bất đồng bộ, kết quả báo lại qua `state.events`).
- **Màn hình chính & menu tạm dừng (`menu.js`, M5):** chỉ DOM. Màn hình chính chạy **trước** khi có ván: `main.js` chờ `runMainMenu()` trả về ô lưu (và cờ ván mới) rồi mới nạp save / dựng thế giới; thao tác ô (xóa, ván mới, khôi phục bản dự phòng) gọi thẳng `storage.js` vì chưa có vòng lặp. Trong ván, `Esc` theo thứ tự: đóng bảng lưu đang mở → hủy xây → mở / lùi menu tạm dừng. `main.js` hỏi `isPaused()` mỗi frame: đang dừng thì không mô phỏng, bỏ lệnh gameplay (chỉ xử lý lệnh lưu), không dồn lăn chuột / kéo xoay; vẫn render, UI, nhạc, lưu khi có sự kiện cột mốc. Nút lưu trong menu đẩy lệnh vào `state.commands` hoặc mở bảng lưu của `ui.js` (`openSaveAction`); thanh trượt âm lượng gọi `setVolume()` của `audio.js`.

## Kênh năng lượng

- **Kênh năng lượng** (`state.channel`: khai thác, thắp trụ) do `economy.js` quản lý; chỉ một kênh chạy tại một thời điểm.
