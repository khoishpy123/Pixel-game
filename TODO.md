# TODO.md — Lộ trình Phát triển Làng Rêu Tinh Thạch

> Mỗi milestone có dòng **Xong khi** — chỉ chuyển sang milestone tiếp theo khi kiểm tra được điều đó trong trình duyệt. `config.js` lớn dần theo từng milestone (chỉ thêm chỉ số khi tính năng cần), không viết toàn bộ một lần.

## Milestone 1: Khung Kỹ thuật 2.5D HD-Pixel & Bản Chơi Thử Zero-Asset
- [x] Khởi tạo cấu trúc thư mục dự án (`index.html`, `src/*.js`) chạy ES Modules mượt mà trên trình duyệt PC: importmap Three.js ghim phiên bản cụ thể, chạy qua static server cục bộ.
- [x] Game loop trong `main.js`: `dt` kẹp tối đa, `timeScale` (để làm hit-stop sau này), bộ đếm FPS/draw calls bật bằng `F3`.
- [x] Dựng cảnh Three.js trong `main.js` & `world.js`: mặt đất thung lũng cỏ rêu, camera rig (yaw + nghiêng 42°), hỗ trợ zoom con lăn chuột và xoay góc nhìn `Q/E` hoặc chuột giữa.
- [x] Viết bộ sinh **Procedural Pixel Canvas** trong `src/sprites.js` (vẽ tạm sprite 32x32 sắc nét bằng code với `NearestFilter` và `alphaTest: 0.5`) — giai đoạn này chỉ cần: Trưởng làng, 1 binh chủng, 1 loại quái, cây và Đài Tinh Thạch Gốc. Các sprite còn lại vẽ thêm ở milestone cần đến chúng.
- [x] Lập trình di chuyển Trưởng làng bằng `WASD` (hướng theo `cameraYaw`) có va chạm ranh giới bản đồ, camera bám mượt (smooth lerp) và hiệu ứng nhún nhảy khi bước đi.
- [x] Khung `src/config.js` (`PIXELS_PER_METER`, `KEYBINDS`, thông số camera, chỉ số Trưởng làng) và `src/state.js` dạng dữ liệu thuần có trường `saveVersion: 1` — kiểm tra `JSON.stringify(state)` chạy được.
- [x] Raycast **chuột trái** (`input.js` → lệnh `SELECT` trong `state.commands` → `main.js`): chọn thực thể (bỏ qua pixel trong suốt, bỏ qua cây) hiện vòng chọn dưới chân + thẻ thông tin (tên, vai trò, HP); bấm mặt đất thì bỏ chọn và hiện vòng phản hồi 0.5s. Hàm raycast dùng lại cho chuột phải ở M2.
- **Xong khi:** mở trình duyệt thấy Trưởng làng đi lại trên bãi cỏ bằng `WASD`, xoay/zoom camera được, sprite sắc nét không viền mờ, FPS ổn định 60.

## Milestone 2: Hệ thống Chiến đấu, AI Đội hình & Cảm giác Đánh (Game Feel)
- [x] Lập trình **Vòng Hào Quang Chỉ Huy** dưới chân Trưởng làng (hiển thị vòng sáng mảnh trên mặt đất, tự động buff tốc đánh và sát thương cho lính đứng trong vùng).
- [x] Vẽ thêm sprite procedural cho đủ 4 binh chủng và các loại quái dùng ở milestone này (vũ khí là sprite con riêng).
- [x] Xây dựng AI đội hình bám đuôi (Squad-Follower): tự xếp đội hình bán nguyệt (Vệ binh & Kiếm sĩ tuyến trước; Cung thủ & Pháp sư tuyến sau), có lực đẩy tách nhau (separation) để lính không chồng lên cùng một chỗ.
- [x] Lập trình cơ chế giao chiến tự động khi áp sát tầm đánh + lệnh **Chuột phải** chỉ định mục tiêu ưu tiên.
- [x] AI quái: quái yếu lang thang ở Vùng 0, trại thử (tạm ở rìa bản đồ), phát hiện–đuổi–bỏ đuổi khi bị kéo xa nhà, hồi lại sau 30 s; Trưởng làng tự đánh thường; Trưởng làng ngất & mất đồ mang theo; đồ rơi vào túi và tự cất kho khi về Đài.
- [x] Lập trình kỹ năng chủ động **Tù Và Triệu Tập (`Space`)**: kéo toàn đội lùi gấp về sát Trưởng làng, tạo khiên tạm thời và hiển thị thanh hồi chiêu trên HUD.
- [x] Thêm hiệu ứng phản hồi va chạm (Game Feel): lao người khi chém, bắn tia năng lượng cho Cung thủ/Pháp sư, chớp trắng 80ms khi trúng đòn, hit-stop 50ms, số sát thương nảy lên (Object Pool) và rơi vật phẩm tự hút về Trưởng làng.
- [x] Xử lý lính ngã: về `0 HP` thì chuyển `DEAD`, rời đội hình, giữ nguyên Sao và trang bị; hồi sinh bằng vật phẩm hồi sinh **tại Đài Tinh Thạch Gốc** (giai đoạn này cấp sẵn vài cái trong `config.js` để test; rèn/rơi làm ở M3).
- [x] `src/audio.js` bản cơ bản: tiếng chém, tiếng trúng đòn, tiếng tù và — âm thanh là một nửa cảm giác đánh, nên có sớm.
- **Xong khi:** Trưởng làng dẫn 4 lính đánh một trại quái; thấy rõ chớp trắng, hit-stop, số sát thương; lính ngã thì chết và hồi sinh lại được bằng vật phẩm, đúng Sao và trang bị cũ.

## Milestone 3: Sương Mù (Fog of War), Kinh Tế Làng & Tiến Trình Cày Đồ — ✅ Hoàn thành
- [x] Chia bản đồ thành 4 vùng đồng tâm (**Vùng 0 Thung Lũng**, **Vùng 1 Rừng Bóng Râm**, **Vùng 2 Hang Đá**, **Vùng 3 Lõi Rừng Sương Tím**) phủ bởi các cụm mây tím low-poly/sprite.
- [x] Đặt **Trại Quái Canh Gác** và **Bệ Đá Cổ** ở 12 khu sương (mỗi vùng 1–3 chia 4 khu, quái mạnh dần theo vùng).
- [x] Đặt **Lồng Giam Dân Làng** và **Rương Chiến Lợi Phẩm** tại các vùng sương (mỗi khu 1 lồng + 1 rương).
- [x] Xây công trình làng **đặt tự do bám lưới `2m × 2m`** trên đất quang đãng (không đè cây, điểm khai thác, công trình khác); có bóng mờ xem trước vị trí và báo ô bị chặn.
- [x] Xây **Nhà Gỗ Dân Làng** (`+4 dân`/nhà, tối đa 7 nhà + 2 dân ở Đài = trần 30 dân).
- [x] Xây **Trại Khai Thác & Kho**: điểm tập kết thứ hai (ngoài Đài) để dân làng khuân vác nộp tài nguyên.
- [x] Phá **Lồng Giam** để giải cứu dân làng; nếu dân số đã đầy thì dân đứng chờ ở Đài cho đến khi có chỗ.
- [x] Biên chế dân thành lính (`20 Lương thực`) và 3 khoản tiêu Lương thực theo `docs/gameplay.md` › Lương thực & Mảnh Bản Vẽ (không trừ theo giây).
- [x] Zone Culling cho trại quái (ngủ đông > 25m, có ngưỡng trễ).
- [x] Điểm khai thác Gỗ Sồi và Đá Rêu ở Vùng 0 tái sinh định kỳ (thời gian tái sinh trong `config.js`).
- [x] Lập trình cơ chế xây **Trụ Ánh Sáng** lên Bệ Đá Cổ sau khi dọn sạch trại quái để làm tan biến sương mù vĩnh viễn và mở khóa khu vực mới.
- [x] Xây dựng hệ thống Hậu phương tại làng (`src/economy.js`): phân công dân làng khai thác Gỗ Sồi, Đá Rêu, Vườn Nấm (Lương thực) và đào mỏ Đồng Đỏ, Lam Thạch, Hổ Phách ở vùng đã mở sương.
- [x] Tạo giao diện UI (`src/ui.js`) cho **Lò Rèn Tinh Thạch** (chế tạo & nâng cấp 4 bậc trang bị cho Trưởng làng và đồng bộ cho từng binh chủng, đổi màu phát sáng vũ khí) và **Trại Huấn Luyện** (chiêu mộ & nâng cấp 1★ → 5★ mở khóa kỹ năng đột phá mốc 3★, 5★). Logic rèn/chiêu mộ nằm ở `economy.js`, UI chỉ gửi lệnh. *(Lò Rèn: đợt 3A; Trại Huấn Luyện, nâng Sao: đợt 3B. Kỹ năng đột phá tách ra mục dưới.)*
- [x] Kỹ năng đột phá Sao `3★` / `5★` của 4 binh chủng (`STAR_BREAKTHROUGHS`) cùng Giáp, Chí mạng, Khiêu khích, Choáng (`COMBAT`, `MONSTER_ARMOR` trong `config.js`). *(Đợt 3C.)*
- [x] **Áo Choàng Chỉ Huy** quyết định quân số đội hình (bậc 1–4: `2/4/6/8` lính, khảm *Lõi Cổ Thụ* → `10`); lính dư **tuần tra quanh Đài Tinh Thạch Gốc**. *(Lõi Cổ Thụ → 10 lính: xong ở M4, cùng Boss Cổ Thụ Hắc Ám.)*
- [x] Rèn bậc 3–4 và đột phá Sao `3★→4★`, `4★→5★` cần **Mảnh Bản Vẽ**; Lò Rèn rèn được **vật phẩm hồi sinh**; Rương Chiến Lợi Phẩm có thể rơi vật phẩm hồi sinh. *(Đợt 3A: khóa rèn bậc 3–4, rèn Tinh Thạch Hồi Sinh, rương rơi đồ. Đợt 3B: khóa nâng Sao `3★→4★`, `4★→5★` bằng Mảnh Bản Vẽ.)*
- [x] Lưu/tải cơ bản: 1 slot IndexedDB, auto-save khi xây công trình, rèn đồ, thắp Trụ Ánh Sáng — có tiến trình đáng giữ thì phải lưu được từ đây. *(Đợt 3C: kèm tự lưu mỗi 60 giây, Xuất/Nhập Save Code và nút Ván mới.)*
- **Xong khi:** dọn một trại quái → thắp Trụ Ánh Sáng → sương tan → dân làng khai thác mỏ mới → rèn vũ khí lên bậc Đồng Đỏ thấy đổi màu; tải lại trang vẫn giữ tiến trình.

## Milestone 4: Cơ chế Thủ Thành (Fog Raid), Boss Vùng & Không Khí Thế Giới
- [x] **Vành đá tự nhiên + 4 cửa ngõ** quanh Vùng 0: va chạm lưới cho mọi đơn vị, tự đi vòng qua cửa, không xây lên vành đá. *(Đợt 4A)*
- [x] Lập trình **Thanh Áp Lực Sương Mù** và giai đoạn **Báo động 60 giây** (hiển thị mũi tên đỏ tại 1–3 cửa ngõ làng nơi quái sắp tràn vào). *(Đợt 4A)*
- [x] Cho phép xây dựng công trình phòng thủ tại cửa ngõ: **Hàng Rào Gỗ Đá** (chặn đường) và **Chòi Canh Tinh Thể** (tự động bắn tia năng lượng, nâng cấp được lõi Đồng/Lam Thạch/Hổ Phách). *(Đợt 4B: rào bịt trọn 1 cửa; chòi đặt tự do trong làng, lõi khởi đầu Gỗ Sồi)*
- [x] Tìm đường cho quái Fog Raid khi có **Hàng Rào**: phe ta đi xuyên rào; cửa bị bịt thì quái đi vòng mép ngoài vành đá tới cửa mở gần nhất; bịt kín cả 4 cửa (hoặc đường vòng quá ngưỡng) thì đập rào. *(Đợt 4B — đường đi qua cửa đã có từ 4A)*
- [x] Lập trình đợt tấn công **Fog Raid** với độ khó tăng dần, rơi **Rương Sương Mù** & **Mảnh Bản Vẽ** (và có thể rơi vật phẩm hồi sinh) khi thủ thắng; khóa hồi sinh lính trong lúc raid đang diễn ra; dân làng trú ẩn quanh Đài. *(Đợt 4A)*
- [x] Cơ chế *Soft-Fail* khi Đài về 0 HP: quái rút lui, Đài hồi 50% HP, mất 20% kho, trụ đang sáng gần cửa đông quái nhất chuyển `Tắt`; Trưởng làng thắp lại bằng `20 Gỗ + 15 Đá` + kênh 3 giây (chỉ trừ khi kênh xong; ngắt khi di chuyển hoặc mất HP thật; khiên Tù Và giữ được kênh). *(Đợt 4A)*
- [x] Nâng lõi Chòi Canh (Đồng Đỏ bắn đơn → Lam Thạch bắn lan → Hổ Phách làm chậm) cần Mảnh Bản Vẽ. *(Đợt 4B: 4 bậc từ lõi Gỗ, nâng riêng từng chòi; Hổ Phách giữ bắn lan)*
- [x] **Tiểu Boss Golem Đá** (cảnh báo vòng đỏ trước khi đập diện rộng). *(Đợt 4C: 1 hang riêng ở Vùng 2 phía Bắc, hồi lại sau 10 phút, Chòi Canh không bắn Boss, `saveVersion 3`)*
- [x] **Boss Vùng Cổ Thụ Hắc Ám** (triệu hồi bọ + quét tia năng lượng hình quạt). *(1 hang riêng ở Vùng 3 phía Nam, hạ 1 lần là xong, rơi Lõi Cổ Thụ → khảm ở Lò Rèn lên đội 10 lính, `saveVersion 4`)*
- [x] Chế độ vô tận **Thách Thức Sương Đêm**, mở khóa sau khi hạ Boss Cổ Thụ Hắc Ám. *(Bắt đầu / rút lui trên thẻ Đài; đêm suốt thử thách; đợt nối đợt nghỉ 20 s, quái Vùng 3 mạnh dần không trần; thưởng Hổ Phách + Lam Thạch mỗi đợt, 4 đợt thêm Mảnh + Tinh Thạch; thua bị phạt Soft-Fail, rút lui lúc nghỉ thì không; lưu kỷ lục; `saveVersion 6`. Số TẠM.)*
- [x] Thêm chu kỳ **Ngày – Đêm** chuyển màu ánh sáng mượt mà (ban đêm tăng độ phát sáng của tinh thể, đèn lồng và Trụ Ánh Sáng). *(1 ngày 10 phút, giờ tính từ `state.time` nên không đổi save; đêm: Áp Lực Sương ×1.5, quái +20% sát thương, Trụ / lõi Chòi Canh sáng ×2.5, đèn điểm ở Đài. Số TẠM. Chưa có đèn lồng → để sau)*
- [x] Hoàn thiện bộ âm thanh tổng hợp trong `src/audio.js` (Web Audio API): tiếng cung/phép, tiếng đào quặng, tù và báo động Fog Raid *(đã có từ 4A)* và nhạc nền biến đổi theo trạng thái chiến đấu. *(Tiếng cung / phép / gậy riêng, chặt gỗ / đào đá-quặng theo nhịp kênh và dân khai thác gần; nhạc nền 5 bài ngày / đêm / báo động / chiến đấu / Boss, chuyển chồng mờ, giữ nhạc chiến đấu 8 giây; phím `M` xoay bật hết → tắt nhạc → tắt hết. Số TẠM, chỉnh bằng tai. Thanh trượt âm lượng để M5.)*
- [x] Kiểm thử hiệu năng sớm: 10 lính + 20 quái raid (trần mỗi đợt: 16 bọ + 4 Bọ Chúa), cộng bài thử dựng sẵn 40 quái, xác nhận vẫn 60 FPS trước khi sang Milestone 5. *(Audit vòng 2: CPU ổn — mô phỏng `3.6 ms`/bước, cả frame `~7–11 ms` ở cảnh 40 quái. Đo F3 trên máy người chơi, màn ~1080p, toàn màn hình: **60 FPS** ở cả 3 cảnh — làng yên tĩnh zoom xa nhất (`35` draw call), đánh đợt 8 với 10 lính 5★ (`93`), dựng sẵn ~60 quái raid cùng lúc, không lính (`170`). Bài 10 lính + 40 quái đầy đủ chưa đo, ước `~190–200` draw call sau khi tắt bóng vũ khí / vật thể nhỏ.)*
- [x] Sửa N1 (`hydrate` ở `storage.js` chưa bù trường thiếu của từng thực thể, vd. lính thiếu `idle` → NaN chặn lưu), rồi bỏ cờ `todo` ở test tương ứng trong `tests/storage.test.mjs`. *(Audit vòng 3, D3 — xong cùng N2–N7)*
- **Xong khi:** thủ thắng một đợt Fog Raid có Hàng Rào + Chòi Canh; để thua thì Soft-Fail chạy đúng luật; hạ được Golem Đá.

## Milestone 5: Lưu Trữ Dữ Liệu, Tối Ưu Hiệu Năng & Trau Chuốt Pixel Art
- [x] Hoàn thiện `src/storage.js`: nâng lên **3 Save Slots** (chọn slot ở màn hình chính). *(Save cũ tự thành Ô 1; mỗi ô có bản dự phòng riêng; xóa ô còn hoàn tác được — `docs/save-system.md`.)*
- [x] Màn hình chính & luồng chơi: menu chọn slot, tạm dừng (`Esc`), cài đặt âm lượng, hướng dẫn điều khiển cho người chơi mới. *(`src/menu.js`: thẻ 3 ô + Chơi tiếp; menu tạm dừng gom các nút lưu từ HUD; 3 thanh trượt Tổng / Nhạc / Hiệu ứng; hướng dẫn tự mở khi bắt đầu ván mới.)*
- [x] Trau chuốt sprite vẽ bằng code trong `src/sprites.js` (không thuê họa sĩ, bỏ hướng PNG — người dùng chốt 2026-12-08). *(Vẽ lại Trưởng làng, 4 binh chủng, dân làng, 5 vũ khí, Bọ Rêu, Golem, Cổ Thụ, nhà, kho, lò rèn, trại, chòi canh, rào, Đài, Bệ / Trụ, cây, đá, mỏ, lồng, rương; viền chọn màu cho mọi sprite. Đống gỗ, Vườn Nấm, đồ rơi, mũi tên đỏ giữ hình cũ. Không cần xuất PNG: vẽ cả 43 texture chỉ tốn ~60 ms một lần lúc mở game.)*
- [x] Kiểm thử hiệu năng cuối (Stress test 10 lính + 40 quái trong đợt Fog Raid cao cấp), tinh chỉnh Zone Culling và Object Pool để khóa ổn định 60 FPS. *(Cảnh thử tải `?saveDb=tên&stress=raid|challenge` — `src/stress.js`, `STRESS` trong config. Frame JS `~4.5–5 ms` ở `40–50` quái; điểm nóng là vẽ lại texture pixelfx → thêm ngân sách vẽ mỗi frame + ghép lốm đốm bỏ qua điểm trống, p95 `~9.0 → ~7.6 ms`. Zone Culling / Object Pool không cần đổi. GPU thật ở cảnh này chưa đo: `185–245` draw call — `docs/balance.md` › Hiệu năng.)*
- [x] Đóng gói và triển khai bản chơi chính thức lên GitHub Pages. *(https://khoishpy123.github.io/Pixel-game/ — tự triển khai mỗi lần đẩy lên `main`. Phiên bản `1.0.0` (`GAME_VERSION`, hiện ở màn hình chính), `README.md`, `CHANGELOG.md`, favicon + mô tả trang; sửa bản web màn hình đen bằng `.nojekyll` (PR #10).)*
- **Xong khi:** người chơi mới mở link GitHub Pages, tạo save, chơi hết vòng lặp khám phá → xây → thủ thành, export save rồi import lại trên máy khác được.

## Milestone 6: Ánh Sáng, Không Khí & Chuyển Động (bản 1.1) — ✅ Hoàn thành
> Chỉ đổi phần nhìn: không đổi luật chơi, không đổi cấu trúc `state` → **không tăng `SAVE_VERSION`**. Mọi thứ đọc từ `state` có sẵn (thời gian khung hình, đèn dùng chung chỉ nằm ở mesh / module hiển thị), số liệu nằm trong `config.js`, vẫn giữ luật CLAUDE.md mục 3 (sắc nét, `alphaTest`, không mờ alpha — mọi vùng chuyển tiếp dùng lốm đốm Bayer 4×4).
>
> **Ngân sách hiệu năng (kiểm ở cuối mỗi đợt, không đợi cuối milestone):**
> - Draw call: làng yên tĩnh `37 → ≤ 50`; cảnh thử tải `?stress=raid` tăng **≤ 15** so với hiện tại (`185–245`).
> - Frame JS ở cảnh thử tải: trung bình tăng **≤ 0.5 ms** (`~4.5–5 → ≤ 5.5 ms`); làng yên tĩnh `≤ 1.5 ms`.
> - **Không biên dịch shader lúc đang chơi:** `renderer.info.programs` sau 1 phút chơi bằng lúc vừa dựng thế giới.
> - **Đèn thật tối đa 4 `PointLight`** (Đài + 3 đèn dùng chung), không đổ bóng, tạo một lần, chỉ đổi vị trí / `intensity`.
> - Texture thêm vẽ một lần lúc mở game (khoảng 90 khung mới, khung 32×32 rất nhẹ), tổng thời gian vẽ sprite `~60 → ≤ 200 ms`; đổi khung chỉ đổi `material.map` (cùng chương trình shader, không biên dịch lại).

### Đợt 6A — Ánh sáng ban đêm
- [x] **Nguồn sáng khai báo bằng trường `light` trong `ENTITIES`** (màu, bán kính, độ nhấp nháy, điều kiện `requires`, màu theo bậc `tierColor`): Đài, Trụ Ánh Sáng đang sáng, Lò Rèn, Chòi Canh (màu theo lõi), Nhà, Kho, Trại Huấn Luyện. Hàm thuần `lightSources(state, lamp)` trong module mới `src/lighting.js` (chỉ import `config.js`) gom danh sách — không rẽ nhánh theo tên loại (`tests/lighting.test.mjs` canh). *(Chỉ sáng ban đêm, theo `nightFactor`.)*
- [x] **Vũng sáng hắt lên mặt đất:** mỗi nguồn 1 thể hiện của một `InstancedMesh` nằm phẳng sát mặt cỏ (tối đa `NIGHT_LIGHTS.poolMax`, gần Trưởng làng nhất), shader tô **3 bậc màu cứng**, mép mỗi bậc ghép lốm đốm Bayer theo ô điểm ảnh mặt cỏ, hòa màu kiểu "screen" (chỉ sáng lên, chồng nhiều vũng không cháy trắng). 1 draw call cho mọi vũng. *(Bản đầu viết vòng lặp trong shader mặt cỏ: frame JS cảnh thử tải `+1.5 ms` vì cả màn hình chạy vòng lặp → đổi sang thể hiện, chỉ tô điểm ảnh trong vũng.)* Đèn điểm không chiếu lên mặt cỏ nữa (bỏ khối đèn điểm khỏi shader mặt cỏ) để mặt đất không có vùng sáng gradient mượt.
- [x] **Đèn dùng chung cho sprite:** 3 `PointLight` cố định gán cho 3 nguồn sáng gần Trưởng làng nhất (trừ Đài đã có đèn riêng), nguồn bị thay thì tắt dần rồi mới nhường chỗ, nguồn mới sáng dần (`updateSharedSlots`, `NIGHT_LIGHTS.shared.fadeSeconds`) — không chớp.
- [x] **Đèn lồng tự treo trên công trình:** Nhà, Kho, Trại Huấn Luyện, Chòi Canh có đèn lồng (khung sắt + lớp kính phát sáng có quầng lốm đốm), Lò Rèn có lớp lửa phát sáng chồng khít miệng lò; khai báo bằng trường `glows` (vị trí pixel trên sprite cha). Mỗi sprite đèn gộp mọi công trình vào 1 `InstancedMesh` (lớp phát sáng `MeshBasicMaterial` + `instanceColor`), nên cả làng chỉ thêm 3 draw call. Tối thì sáng + nhấp nháy theo bậc (cùng nhịp với vũng sáng của nguồn đó), ngày thì kính tối lại (lửa lò vẫn cháy). Không phải xây, không tốn tài nguyên.
- [x] **Tinh thể "thở" ban đêm:** Trụ Ánh Sáng, lõi Chòi Canh, vũ khí bậc 2–4 sáng lên tối xuống chậm theo 3 bậc, lệch pha theo id; ban ngày đứng yên. Vũ khí ban đêm sáng hơn (`NIGHT_LIGHTS.weaponGlowShare`).
- [x] Test (`tests/lighting.test.mjs`): ban ngày không có nguồn, trụ `OFF` không sáng, độ sáng tỉ lệ theo đêm, nhấp nháy / thở nằm trong biên độ, màu chòi theo lõi, chọn nguồn gần nhất, đèn dùng chung chuyển mượt, khai báo `light` / `glows` hợp lệ.
- *Số đo (Chromium headless, `docs/balance.md` › Hiệu năng):* cảnh thử tải `?stress=raid` frame JS `5.14 ms` (main `4.87–5.15`), draw call trung bình `197` (main `195`); làng yên tĩnh `41` draw call (main `37`). Shader biên dịch lúc dựng thế giới `7 → 9`, không thêm khi chơi.

### Đợt 6B — Không khí & màu từng vùng
- [x] **Màu theo vùng (color grading nhẹ):** bảng `ZONE_ATMOSPHERE.zones` (nhân màu trời / nắng / đèn bán cầu, hệ số tầm `scene.fog`): Vùng 0 giữ nguyên màu cũ, Vùng 1 lục ấm, Vùng 2 nâu cam, Vùng 3 tím lạnh. Hàm thuần `zoneWeights()` / `zoneGrade()` trong module mới `src/atmosphere.js`, trộn mượt trong `blendMeters` quanh ranh giới, chồng lên màu ngày – đêm.
- [x] **Mặt đất đổi chất theo vùng:** 1 atlas 4 ô (`createGroundAtlas`, Vùng 0 dùng đúng bảng màu và chuỗi ngẫu nhiên cũ nên cây không đổi chỗ), shader mặt cỏ chọn ô theo bán kính, ranh giới ghép lốm đốm Bayer trong `groundBlendMeters`; trong Vùng 0 bỏ qua nhánh trộn. Vẫn 1 mesh mặt đất.
- [x] **Sương chuyển động:** lớp sương chính trôi theo gió (`wind()` cộng dồn quãng trôi ở `world.js`, không giật khi gió đổi), thêm lớp dải sương tím ở độ cao `FOG.wispHeight` (thị sai, nhanh hơn) và mép sương "thở" ra vào `FOG.breatheMeters`. Vẫn 1 mặt phẳng, vẫn `discard` theo Bayer, `isFogged()` không đổi.
- [x] **Sương sát đất lúc rạng sáng / ban đêm:** mặt phẳng thấp (`groundMist.height`) vệt dài theo hướng gió, lốm đốm Bayer, mức sương từ `groundMistLevel(time)`. Hết sương thì **thu nhỏ mesh** thay vì `visible = false`, để shader đã biên dịch từ lúc dựng thế giới. +1 draw call.
- [x] **Hạt không khí theo vùng + khói, tàn lửa** (module hiển thị mới `src/ambient.js`, 1 `InstancedBufferGeometry`, chuyển động tính trong vertex shader nên JS gần như không tốn): lá rơi Vùng 1, bụi đá Vùng 2, bào tử tím Vùng 3 (sáng lên ban đêm); khói ống khói nhà lúc chiều tối (trường `smoke` trong `ENTITIES`), khói Lò Rèn luôn có (`smoke.always`), tàn lửa Lò Rèn (`embers`). +1 draw call.
- [x] Test (`tests/atmosphere.test.mjs`): Vùng 0 ra đúng màu gốc, trộn màu liền mạch qua ranh giới, mức sương sát đất, gió.
- [x] Đo: JS phía CPU +~0.2 ms (đo ở khung nhỏ 320×180), +6 draw call cảnh yên, +13 cảnh thử tải so với `main` (gồm cả 6A). Ở 1280×720 swiftshader chậm thêm ~1 ms vì tô điểm ảnh bằng CPU (sương sát đất, dải sương, mặt đất 4 vùng) — trên GPU thật phần này rẻ hơn nhiều; nút chất lượng "Nhẹ" ở 6E sẽ tắt sương sát đất / dải sương / hạt (`docs/balance.md` › Hiệu năng).

### Đợt 6C — Chuyển động môi trường
- [x] **Gió chung:** `wind(t)` của `atmosphere.js` (đợt 6B) dùng chung cho cây, cỏ, sương, hạt bay — mọi thứ lắc cùng nhịp. `world.js` đổi gió thành độ lệch theo chiều ngang màn hình (đổi dấu khi xoay camera) qua `setSpriteMotion()`.
- [x] **Chuyển động pixel trong shader sprite** (`sprites.js`): mọi material sprite dùng chung 1 đoạn shader lấy mẫu theo ô pixel rồi dời nguyên ô (bước 1 pixel, không kéo méo), khai báo bằng trường của sprite: `sway { fromRow, px }`, `motion { rect, wave | bob }`. Sprite không khai báo gì ra đúng như cũ; cùng 1 chương trình shader cho mọi sprite thường nên công trình xây lúc chơi không biên dịch shader mới.
- [x] **Cây đung đưa:** tán lệch tối đa 2 px theo hàng (ngọn lệch nhiều nhất, từ đầu thân trở xuống đứng yên), lệch pha theo vị trí, mạnh lên theo cơn gió. Vẫn 1 draw call, không cập nhật ma trận mỗi frame.
- [x] **Bụi cỏ / hoa:** `grassTuft` / `flowerTuft` (12×10, vẽ bằng code, không viền), `ENV_MOTION.grass.count` bụi rải 1 lần từ seed riêng quanh Đài (tránh Đài, Bệ Đá Cổ, điểm khai thác, vành đá; dưới công trình thì thu nhỏ về 0), nhân màu theo vùng. Lắc 1 px theo gió; Trưởng làng / lính / dân / quái gần đó giẫm lên thì rạp xuống 3 bậc rồi dựng lại sau `recoverSeconds` (thời điểm bị giẫm ở thuộc tính `aPressTime`, shader tự tính). +2 draw call, +1 chương trình shader (tạo lúc dựng thế giới).
- [x] **Công trình sống động:** cờ Trại Huấn Luyện bay (sóng 1 px chạy dọc cờ), tinh thể Trụ Ánh Sáng và lõi Chòi Canh lơ lửng nhích 1 px (tinh thể Trụ vẽ lại thấp hơn 3 px để có khe hở trên đầu cột). Ống khói đã có khói từ đợt 6B. Bánh xe nước / búa lò rèn: bỏ — khung sprite cũ không còn chỗ, Lò Rèn đã có lửa + tàn lửa.
- [x] Đo: làng yên tĩnh `45` draw call (main sau 6B `43`), cảnh thử tải frame JS không đổi rõ so với main (nằm trong nhiễu đo) — `docs/balance.md` › Hiệu năng.

### Đợt 6D — Chuyển động nhân vật
- [x] **Module thuần mới `src/anim.js`** (chỉ import `config.js`): `pickFrame(e, anim, time, ctx)` trả về bộ khung + số khung đang dùng, vị trí / góc nắm tay (`gripOf`), mức tan Bayer và cờ ẩn vũ khí. Ưu tiên: chết > ngất > gồng chiêu Boss > đánh > làm việc > đi / khuân > đứng. Đồng hồ (`walked`, `attackT`, `deathT`, `faintT`) nằm ở `mesh.userData.anim`, không vào `state`. `combat.js` chỉ áp lên mesh (đổi `material.map`, đặt vũ khí con, đặt `uDissolve`).
- [x] **Bộ khung hình vẽ bằng code (người dùng chốt 2026-12-08: đủ khung đi, đánh, chết):** `humanoid()` đọc tư thế (`POSE`: chân trái / phải, tay trái, nắm tay, ôm đồ, dụng cụ) để sinh khung cho cả 6 người từ cùng một hàm; tư thế gốc ra đúng sprite cũ từng pixel. Khung chết sinh bằng phép biến đổi pixel (dời vùng, xoay quanh tâm rồi kéo chạm đất, lật dọc, vỡ vụn). `getFrames(name, swing)` nướng 1 lần (~50 ms cho cả 9 bộ, headless swiftshader), texture dùng chung.
  - **Đi:** 4 khung (bước trái, nhô, bước phải, nhô), đổi khung mỗi `ANIM.strideMeters` quãng đường đi → chân không trượt.
  - **Đánh:** 3 khung (gồng, ra đòn, thu) theo `ANIM.attack` giây, kiểu ra đòn khai báo bằng trường `swing` trong `ENTITIES`: Kiếm sĩ `slash`, Vệ Binh `thrust`, Cung thủ `draw` (cung đứng yên, tay kéo dây), Pháp sư / Trưởng làng `raise`. Lao người + kéo giãn sẵn có vẫn chồng lên.
  - **Chết:** 3 khung (khuỵu, ngã, nằm) rồi tan lốm đốm Bayer `ANIM.death.dissolveSeconds` (uniform `uDissolve` trong shader sprite chung, không thêm chương trình shader); lúc tan tắt bóng. Trưởng làng ngất dùng khung khuỵu → nằm, không tan, bỏ xoay nghiêng cũ (`SPRITE.faintTilt` đã xóa).
  - **Vũ khí con bám tay:** mỗi kiểu ra đòn khai báo nắm tay + góc xoay từng khung trong `ANIM.swings`; vũ khí xoay quanh điểm cầm, vẫn là sprite con riêng giữ màu phát sáng theo bậc; ẩn khi chết / ngất / dân làng làm việc.
  - Thực thể bị gỡ khỏi `state` (quái chết, bọ triệu hồi) chuyển mesh sang danh sách xác (`corpses` trong `combat.js`), diễn nốt khung chết rồi mới `releaseSpriteMesh`.
- [x] **Quái có khung riêng** (khai báo `frames: { kind: 'beast', legRow, lift, attack, death }` trong `sprites.js`): Bọ Rêu / Bọ Chúa / bọ triệu hồi 4 khung bò + 3 khung cắn (đầu lùi rồi lao) + chết lật ngửa; Golem 4 khung bước nặng + 3 khung đập (thân nhấc lên rồi giáng) + chết vỡ vụn; Cổ Thụ 4 khung (tán lắc) + 3 khung quất tán + chết đổ nghiêng. Gồng chiêu Boss (đập đất, quét tia, triệu hồi) giữ khung gồng suốt lúc vòng đỏ / quạt tím cảnh báo, hết gồng vào thẳng khung ra đòn. Không vẽ khung riêng cho tia quét / triệu hồi (dùng chung khung đánh).
- [x] **Dân làng làm việc:** 3 khung vung rìu / cuốc / hái theo loại điểm khai thác (`ANIM.workTool`), nhịp `AUDIO.gatherTapSeconds` và ra đòn ở đầu nhịp — tiếng chặt / đào ở `fx.js` giờ cũng tính theo cùng nhịp `state.time` nên khớp hình; khuân đồ dùng 4 khung ôm đồ, bước ngắn hơn (`ANIM.carryStrideMeters`).
- [x] **Đứng thở:** 2 khung (đầu + vai hạ 1 pixel), chu kỳ `ANIM.breatheSeconds`, lệch pha theo id.
- [x] Bảng xem trước tất cả khung để duyệt.
- [x] Test `tests/anim.test.mjs` (8 test): khung đi theo quãng đường, đánh xong về khung đứng, chết đủ khung rồi tan đúng thời gian, ngất không tan, thở lệch pha theo id, dân làng đúng dụng cụ + nhịp, nắm tay từng kiểu ra đòn, mọi đơn vị cầm vũ khí có `swing` hợp lệ.
- [x] Đo: draw call và số chương trình shader không đổi so với main; frame JS làng yên `+~0.1 ms`, cảnh thử tải raid `+~0.4–0.5 ms` (xác chết còn hiện thêm ~1.2 s) — sát ngân sách `+0.5 ms` (`docs/balance.md` › Hiệu năng).

### Đợt 6E — Hiệu năng, cài đặt & phát hành 1.1.0
- [x] **Cài đặt Đồ họa: Đầy đủ / Nhẹ** trong Cài đặt (màn hình chính + menu tạm dừng), ghi nhớ bằng `localStorage` chỉ khi bấm (`src/quality.js`, `GRAPHICS` trong config). Nhẹ: ẩn 3 đèn dùng chung (sprite chỉ còn Đài hắt sáng), bụi cỏ, sương sát đất, hạt không khí / khói / tàn lửa, lớp mây trên của sương; độ phân giải điểm ảnh tối đa `1`. Đổi mức thì shader có đèn biên dịch lại 1 lần (chỉ lúc bấm nút).
- [x] **Biên dịch sẵn mọi shader** lúc vào ván (`renderer.compile` duyệt cả mesh đang ẩn): đêm xuống không còn biên dịch thêm chương trình đom đóm (`13` chương trình lúc ngày và lúc đêm).
- [x] Đo lại 2 mức + so với ngân sách đầu milestone (`docs/balance.md` › Hiệu năng): draw call, đèn, thời gian vẽ sprite, không biên dịch lúc chơi đều đạt; frame JS cảnh thử tải **vượt** ngân sách (`+~1 ms` so với 1.0.0, ngân sách `+0.5`) — vẫn `~4 ms` / frame, đòn bẩy tiếp theo ghi ở balance.md.
- [x] Ảnh trước / sau (ngày, hoàng hôn, đêm, 3 vùng ngoài) đính kèm PR.
- [x] `GAME_VERSION` `1.1.0`, `CHANGELOG.md`, `README.md` (ảnh làng ban đêm `docs/anh/lang-dem-1.1.jpg`, nút Đồ họa).
- **Xong khi:** đêm xuống thấy làng sáng đèn lồng, vũng sáng quanh Đài / trụ / lò rèn hắt lên đất và lên lính; đi từ Thung Lũng ra Lõi Rừng thấy màu trời, mặt đất, sương đổi dần; cây cỏ đung đưa cùng gió; lính bước có khung chân, vung đúng kiểu vũ khí, chết thì ngã rồi tan; dân làng vung rìu / cuốc khi làm việc — và cảnh thử tải vẫn nằm trong ngân sách ở trên.

## Sau 1.3: Dân làng có tên & khám phá — ✅ Hoàn thành (PR #38, #39)
- [x] **Tên riêng** cho dân làng và binh lính (`UNIT_NAMES`), dân thành lính giữ tên; nhãn tên pixel khi rê chuột, phím `N` / Cài đặt để luôn hiện. Save lên bản `12` (`migrate[11]` đặt tên cho save cũ).
- [x] **Ngăn kéo Danh sách Nhân lực** ở mép phải, mặc định thu gọn: trạng thái từng người, bấm tên → camera bám theo + mở thẻ.
- [x] **Dải chữ khám phá** lần đầu vào Vùng 1–3, hang Golem Đá, gốc Cổ Thụ Hắc Ám (`state.discovered`; save cũ suy từ tiến trình).
- [x] **Rùa Đá Thồ Hàng**: nuôi ở Trại Khai Thác & Kho (tối đa 2), tự đi tuyến khai thác xa nhất, mỗi chuyến gấp 3 dân. Số chốt 2026-12-11.
- **Xong khi:** rê chuột thấy tên, mở ngăn kéo bấm tên thì camera tới đúng người, qua ranh Vùng 1–2 thấy dải chữ, rùa tự thồ gỗ / đá về Kho, save cũ mở không lỗi.
