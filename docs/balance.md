# Số đo & Cân bằng để sau

Kết quả đo / mô phỏng và các ghi chú "giữ số hiện tại, cân bằng sau" (tách từ `CLAUDE.md` mục 5). Luật gốc ở `docs/gameplay.md`; điểm còn mở (nếu có) ở `docs/decisions.md`. Test `tests/sim.test.mjs` (đợt 1 thắng, N3) dựa trên các số này: chốt cân bằng mà test đỏ thì sửa kỳ vọng của test.

## Hàng Rào Gỗ Đá

- **Trước D6:** 4 bọ đợt 1 đập vỡ rào trong khoảng `29 s`, còn đợt 8 chỉ mất khoảng `11–12 s` (đo với quái cấp Vùng 3, rào `400 HP` cố định).
- **Đã chốt ở D6 (audit vòng 3): máu rào theo cấp quái raid** (`400 × hpMul` → `400 / 680 / 1040`). Đo lại (không ai giữ, 4 rào, giây tới khi rào đầu tiên vỡ): quái V1 đợt 1 / 4 / 8 → `31 / 26 / 18 s`; V2 → `35 / 30 / 21 s`; V3 → `38 / 32 / 22 s`. Có rào thì Đài trụ thêm `14–36 s` (đợt 8 ít nhất, khoảng `14–18 s`).

## Tiểu Boss Golem Đá

- **Đã chốt ở D6 (audit vòng 3): giữ nguyên chỉ số Golem.** Đo lại (Trưởng làng đứng ngoài): 4 lính 1★ thua (Golem còn khoảng `510–524` máu); 4 lính 2★ bậc 2 thua sát nút (còn `72–88` máu); 6 lính 2★ thắng trong `23 s`, mất 1 lính; từ 3★ trở lên thắng trong `12–18 s` (choáng 3★ của Vệ Binh hủy cú đập).
- **Số đo cũ:** 4 lính 5★ vũ khí bậc 3 (Trưởng làng đứng ngoài tầm phát hiện, đặt mục tiêu ưu tiên) hạ Golem trong khoảng `13.5 s`, chỉ dính 1 cú đập; 4 lính 1★ vũ khí bậc 1 thì cả đội chết khi Golem còn khoảng `549` máu.

## Thách Thức Sương Đêm

- **Mô phỏng lần đầu (2026-12-08, `CHALLENGE` mặc định, Trưởng làng đứng yên ở Đài, không rào, 12 trụ sáng):** 10 lính 5★ bậc 4 + 4 chòi bậc 4 qua `7 / 6` đợt (seed 1 / 2), lính bắt đầu chết từ đợt 5–6; cùng đội có hồi sinh giữa đợt (4 Tinh Thạch) qua `9 / 7 / 8` đợt. 8 lính 4★ bậc 3 + 4 chòi bậc 3 qua `4` đợt. Mỗi đợt khoảng `45–55 s` kể cả `20 s` nghỉ.

## Áp Lực Sương & Fog Raid

- **Cân bằng độ khó để cuối M4:** không ai giữ Đài thì đợt 1 hạ Đài `1000 HP` trong khoảng `70 s`, còn đợt 8 chỉ mất `6–10 s` (đo với quái cấp Vùng 3). Giữ nguyên công thức tới khi kiểm thử 10 lính + 40 quái (cuối M4), cân bằng chung với Hàng Rào + Chòi Canh.
- **Audit vòng 2 (mô phỏng, Trưởng làng đứng yên, mỗi cấu hình 2 lần):** luật cũ (cấp theo đợt) — 2 lính 1★ thua đợt 3 cả 6/6; 6 lính 3★ bậc 2 + 4 Chòi Canh thua đợt 5–6 cả 4/4; 8 lính 5★ bậc 3 + 4 chòi bậc 3 thắng đợt 5–8 cả 6/6. Luật mới — đợt 3 chỉ thắp Vùng 1 với 2 lính 1★: 1 thắng 1 thua (sát nút); đợt 5 thắp tới Vùng 2 với 6 lính 3★ + 4 chòi: thắng 2/2. Chưa thử: đợt raid ngay sau khi thắp trụ Vùng 2 / Vùng 3 đầu tiên (độ khó nhảy bậc ở đó).
- **Audit vòng 3 (D6, mô phỏng, Trưởng làng đứng ở Đài, 3 seed mỗi ô):** đo theo tiến trình trước khi đổi luật — 2 lính 1★ đợt 3: thắng nhưng Đài còn tới `23%`; vừa thắp trụ V3 đầu tiên (8 lính 4★ bậc 3 + 4 chòi bậc 3, quái V3): chết `2–8/8` lính, có lần Đài còn `9%`; các mốc khác dễ (Đài ≥ `97%`).
- **Đã chốt ở D6: cần ≥ `2` trụ sáng mới tính vùng** (`RAID.levelMinLitTowers`). Đo lại: vừa thắp trụ V3 đầu tiên → quái V2, thắng dễ, chết `0`; đủ 2 trụ V2 (6 lính 3★ bậc 2 + 4 chòi bậc 2, quái V2) → thắng, chết `0–2`, Đài ≥ `99%`; đủ 2 trụ V3 (8 lính 4★ bậc 3 + 4 chòi bậc 3, quái V3, đợt 7–8) → **vẫn rất khó**: chết `3–8/8`, Đài còn `1–11%`, **thua 1/6**; 10 lính 5★ bậc 4 → thắng, Đài ≥ `93%`. Đợt 3 đầu game (Đài còn `23%`) không đổi.
  - Luật ≥ 2 trụ chỉ dời bước nhảy độ khó V3 muộn đi một trụ, chưa làm nó dịu hơn. Chạy lại với thời gian phớt lờ `0 s` cho số gần như y hệt → độ khó ở đây do chỉ số quái V3, không do luật chống thả diều.
- **Đã chốt 2026-12-08: hạ quái V3 `×2.6 / ×2.1 → ×2.3 / ×1.8`.** Đo (8 lính 4★ bậc 3 + 4 chòi bậc 3 ở 4 hướng quanh Đài, đủ 2 trụ V3, đợt 7–8, 5 seed mỗi đợt): số cũ thua `3/10`, chết trung bình khoảng `6.6/8` lính; số mới thắng `10/10`, chết trung bình khoảng `4.6/8`, đợt 8 vẫn có lần Đài còn `15%` → vẫn là thử thách cuối, nhưng không còn thua sạch.
- **Cân bằng lại raid Vùng 3 (2026-12):** quái V3 `x2.3` máu / `x1.8` sát thương (`ZONE_MONSTERS[3]`, chốt cùng «Chỉ số chiến đấu tạm») + raid cấp V3 tối đa `3` Bọ Chúa (`RAID.lordCapByLevel`, số tạm — chỉ đợt 8+ bớt 1 con). Mô phỏng (Trưởng làng đứng cạnh Đài, 4 chòi ở `(±6, ±6)`, không rào, đợt 7–8, 8 seed):
  | Đội (quái V3) | Trước | Chỉ hạ chỉ số | Hạ chỉ số + trần Bọ Chúa |
  |---|---|---|---|
  | 8 lính 4★ bậc 3 + 4 chòi bậc 3 | thắng `10/16`, chết TB `7.4/8`, Đài ≥ `20%` | thắng `16/16`, chết TB `3.7`, Đài ≥ `33%` | thắng `16/16`, chết TB `2.1` (`0–5`), Đài `100%` |
  | 8 lính 3★ bậc 3 + 4 chòi bậc 3 | thắng `5/16`, chết `8/8` | thắng `14/16`, chết TB `5.9` | thắng `16/16`, chết TB `4.6`, Đài ≥ `80%` |
  | 6 lính 3★ bậc 2 + 4 chòi bậc 2 (đồ V2) | thua `16/16` | thua `16/16` | thua `16/16` |
  | 10 lính 5★ bậc 4 + 4 chòi bậc 4 | thắng, chết `0` | thắng, chết `0` | thắng, chết `0` |
  - Kết quả dao động mạnh theo seed; mô phỏng không đo thả diều / Hàng Rào — cần thử tay.

## Mục tiêu của quái Fog Raid (thả diều)

- **Trước D6:** quái đuổi `10 m` rồi phát hiện lại ở `7–8 m`, nên Trưởng làng có thể kéo cả đợt chạy vòng.
- **Đã chốt ở D6 (audit vòng 3):** bỏ đuổi thì phớt lờ phe ta `6 s` (`RAID.reaggroDelay`), khiêu khích Vệ Binh vẫn có tác dụng. Test `tests/raid.test.mjs` canh luật này (đặt thời gian phớt lờ `0` thì test đỏ). Mô phỏng raid ở trên để Trưởng làng đứng yên nên không đo được tác động lên lối chơi thả diều; cần thử tay.

## Quái mới & AI chống thả diều (sau 1.3)

- **Mô phỏng raid** (`sim/raid3.mjs`, seed 1–16, cùng kịch bản với main 71d1820): Vùng 3 đội 8 lính 4★ số lính ngã trung bình `1.9 → 3.5`, 8 lính 3★ `3.9 → 4.8`, thắng `16/16`. Vùng 1, Vùng 2 và Thách Thức (`sim/challenge.mjs`) gần như không đổi.
- **Sát Thủ Sương Tím** bản đầu (`55` máu, `8` sát thương) làm 8 lính 3★ Vùng 3 ngã `7.4` và thua `2/16` → hạ còn `45` máu, `6` sát thương.
- Quái đánh xa bắn Đài từ ngoài tầm `8 m` của đội làm raid bế tắc → mọi quái đánh Đài ở `RAID.altarReach` (kể cả Nhện / Pháp Sư).
- **Thả diều:** Trưởng làng chạy `6 m/s`, Dơi `4.8`, Sát Thủ `4.2`, Bọ Rêu vẫn chậm hơn → chạy vòng trong `14 m` vẫn được với bọ thường; thứ thật sự chặn là tơ Nhện (chậm `35%`) và Dơi vồ. Cần thử tay.
- **Hiệu năng:** mô phỏng `+0.1–0.15 ms` / bước; cảnh thử tải `stress=raid` (trộn quái mới theo `STRESS.mix`) `+~10–15` draw call, frame JS `+~0.5–1 ms` (nhiễu đo SwiftShader lớn); chương trình shader không đổi; console sạch.

## Phế tích tái thiết (sau 1.3)

- **TẠM:** giá tái thiết `RUINS.costMul = 0.6` giá xây mới (làm tròn). Chưa đo: Lò Rèn Cổ cho Lò Rèn rẻ hơn `32 Gỗ + 32 Đá` nhưng phải thắp trụ Tây Bắc trước; Kho Thợ Mỏ đặt điểm tập kết sát mỏ Đồng Đỏ Tây Nam nên dân khuân vác đi ngắn hơn hẳn — xem lại nếu Đồng Đỏ thừa quá sớm.
- **TẠM — Đền Tinh Thạch:** tái thiết `60 Gỗ, 60 Đá, 10 Lam Thạch`; kết tinh `1` Tinh Thạch Hồi Sinh / `8 phút`, giữ tối đa `3`. Tham chiếu: rèn 1 viên ở Lò Rèn tốn `10 Đá, 5 Lương thực, 3 Đồng Đỏ`; rương chỉ có `25%` cơ hội rơi. Đền cho ~`7` viên / giờ chơi nếu nhận đều — xem lại nếu hồi sinh lính trở nên quá rẻ.

## Rùa Đá Thồ Hàng (sau 1.3)

- **Đã chốt 2026-12-11:** giá nuôi `30 Lương thực + 20 Gỗ`, tối đa `2`, tốc độ `2.6 m/s` (dân `3.5`), mang `×3` (`9` mỗi chuyến), khai thác `3 s` như dân. Một con ≈ `2.2` dân trên cùng tuyến nhưng không tốn chỗ ở và không giới hạn bởi `HAUL.maxWorkersPerNode` → mỗi điểm thực tế có thể ra `3` dân + `1` rùa; điểm cạn nhanh hơn (tái sinh không đổi). Đo trình duyệt 2026-12-10 (2 dân + 2 rùa, gỗ / đá Vùng 0, 40 s): rùa nộp `9` rồi `6` (điểm gần cạn). Xem lại giá nếu Lương thực thừa, hoặc tốc độ nếu tuyến Vùng 2–3 quá xa.

## Gỗ so với Đá (sau 1.3)

- **TẠM (2026-12-11):** điểm Gỗ Sồi `maxStock 20 → 30`, hồi `1` mỗi `15 s → 10 s` (`ENTITIES.woodNode`); điểm Đá giữ `20` / `15 s`. Lý do: thu nhập khuân vác của 2 loại vốn bằng nhau (mỗi điểm `4` / phút, `1` dân đã vét hết phần hồi), nhưng mọi quái đều rơi Đá (`1–2`, Bọ Chúa `5`, Golem `8`; bọ Vùng 0 hồi sau `30 s`) — dọn hết bản đồ ≈ `140` Đá, mỗi đợt raid ≈ `25–45` — còn không gì rơi Gỗ; xây đủ mọi thứ tốn ≈ `1200` Gỗ so với ≈ `800` Đá.
- **Mô phỏng** 10 phút, 1 dân mỗi điểm, 3 Gỗ + 3 Đá: trước `177` Gỗ / `177` Đá (mỗi điểm `59`, 3 dân mỗi điểm cũng vậy); sau `264` Gỗ / `177` Đá (≈ `1.5 : 1`, khớp tỉ lệ chi). 1 dân vẫn theo kịp nhịp hồi mới (một chuyến `3` món ≈ `15 s`).
- Xem lại nếu Gỗ thừa sớm, hoặc nếu sau này thêm nguồn Gỗ khác (rơi đồ, rương).

## Bọ lang thang Vùng 0 & dân khuân vác

- **Đã chốt 2026-12-08:** nhà 3 bọ dời ra các khoảng trống cách mọi điểm khai thác và đường thẳng Đài → điểm ≥ `9 m`, `wander 5 → 3`. Đo 3 phút, 2 dân ở mỗi điểm, Trưởng làng ở xa: vị trí cũ thì `wood-2`, `wood-3`, `stone-2` nộp `0` chuyến (dân bỏ chạy `43–92` lần); vị trí mới mọi điểm nộp `16–17` chuyến, tổng cộng dân bỏ chạy `2` lần. Chỉ dời nhà mà giữ `wander 5` thì `wood-3` vẫn chỉ nộp `9` chuyến.


- **Golem dẫn đầu đợt mốc (2026-12-09, `sim/challenge.mjs`, cùng kịch bản, seed 1–3, Trưởng làng không lướt / không cắm cọc):** 10 lính 5★ bậc 4 + 4 chòi bậc 4 qua `6 / 7 / 6` đợt (trước `7 / 6 / 7`); 8 lính 4★ bậc 3 + 4 chòi bậc 3 qua `3 / 3 / 3` (trước `4 / 4 / 4` — Golem đợt 4 chặn đội tầm trung). Cổ Vật (lướt né đập đất, Cọc Tiêu hồi đội) chưa tính trong mô phỏng.

## Hiệu năng

- **Audit vòng 2 (cuối M4):** xem `TODO.md` M4 › Kiểm thử hiệu năng sớm — F3 trên máy người chơi (~1080p): `60 FPS` ở làng yên tĩnh (`35` draw call), đợt 8 với 10 lính 5★ (`93`), dựng sẵn ~60 quái raid không lính (`170`).
- **Kiểm thử cuối M5 (2026-12-08), cảnh thử tải `?saveDb=tên&stress=raid|challenge` (`STRESS` trong `config.js`, `src/stress.js`):** 10 lính 5★ vũ khí bậc 4, 4 Chòi Canh lõi bậc 4, Hàng Rào 4 cửa, ban đêm (đom đóm bật), quái raid cấp Vùng 3 luôn được nạp lại đủ `40` con (cộng quái của đợt → `40–50` con sống cùng lúc). Đo trong Chromium headless (WebGL phần mềm SwiftShader, chỉ tin được phần CPU / JS, không đo được GPU):
  - Mô phỏng thuần (Node, không render): `0.36 ms` / bước (p95 `0.86 ms`).
  - Cả frame JS (mô phỏng + hiệu ứng + UI + gửi lệnh vẽ): trung bình `~4.5–5 ms`; draw call `185–245`, `~80` mesh đổ bóng. Làng yên tĩnh: `~1.1 ms`, `37` draw call.
  - Điểm nóng: **vẽ lại texture pixelfx** chiếm `~1/3` thời gian JS (`compositeDithered` + `glow` của pixelfx). Đã sửa: bỏ qua điểm trống khi ghép lốm đốm (ghép nhanh gấp `~2` lần) + ngân sách vẽ mỗi frame `PIXEL_FX.paintBudgetMs = 2` (ô tới lượt chờ frame sau, xoay vòng). So với `main` cùng cảnh: frame JS p95 `~9.0 → ~7.6 ms`, p99 `~11.5 → ~9.7 ms`; trung bình gần như không đổi.
  - Phần còn lại chia đều: chiến đấu `~17%` (`separate` O(n²) vẫn nhỏ ở 60 đơn vị), Three.js dựng lệnh vẽ `~20%`, âm thanh `~3%` (đã giới hạn mỗi tiếng theo `AUDIO.minIntervalMs`).
  - Zone Culling và Object Pool giữ nguyên: trại ngủ đông đúng ngưỡng trễ `25 / 22 m`, pool đạn / hạt / số / pixelfx cố định, `programs` không tăng khi quái mới xuất hiện (`9`).
  - **Chưa đo trên GPU thật** ở cảnh `40–50` quái (`185–245` draw call, cao hơn mốc `170` đã đo `60 FPS`). Kiểm tra trên máy người chơi: mở `…/?saveDb=thu&stress=raid`, chọn một ô, bấm `F3`. Nếu tụt dưới 60 FPS thì bước kế là gộp quái cùng loại vào `InstancedMesh` (giảm draw call), không phải tối ưu JS.
- **M6 — ngân sách hiệu năng** (đặt khi lập Milestone 6, kiểm ở cuối mỗi đợt): làng yên tĩnh `≤ 50` draw call; cảnh thử tải thêm `≤ 15` draw call và frame JS trung bình thêm `≤ 0.5 ms`; không biên dịch shader khi đang chơi; tối đa 4 `PointLight`; vẽ sprite lúc mở game `≤ 200 ms`.
  - **Đợt 6A (ánh sáng đêm), cùng cảnh và máy đo với main:** `?stress=raid` frame JS trung bình `5.14 ms` (main `4.87` / `5.15` hai lần đo), draw call trung bình `197` (main `195`); làng yên tĩnh `41` draw call (main `37`), frame JS `1.50 ms`. Chương trình shader lúc dựng thế giới `7 → 9` (lớp phát sáng + vũng sáng). Riêng ban đêm vẫn có `+1` chương trình khi đêm xuống — có từ trước M6 (đom đóm pixelfx), để đợt 6E.
  - Bản đầu của vũng sáng (vòng lặp 12 nguồn trong shader mặt cỏ) làm frame JS cảnh thử tải `+1.5 ms` (SwiftShader tô cả màn hình bằng CPU); đổi sang `InstancedMesh` chỉ tô điểm ảnh trong vũng thì hết.
  - **Đợt 6B (không khí), đo xen kẽ với main cùng máy:** `?stress=raid` frame JS trung bình `6.46` / `6.26 ms` (main `4.99` / `5.33`), draw call `210` (main `194–197`); làng yên tĩnh `43` draw call (main `37`), frame JS `1.7 ms` (main `1.4`). Ở khung nhỏ `320×180` chênh lệch chỉ còn `+0.1–0.3 ms` (`3.41` / `3.60` so với `3.30` / `3.27`) → phần JS nằm trong ngân sách, phần còn lại là SwiftShader tô điểm ảnh bằng CPU (sương sát đất, dải sương, mặt đất 4 vùng), trên GPU thật rẻ hơn nhiều nhưng chưa đo. Máy yếu: nút "Nhẹ" ở 6E tắt các lớp này. Chương trình shader lúc dựng thế giới `9 → 11` (sương sát đất + hạt); đổi giờ trong ngày không biên dịch thêm (ngoài đom đóm có từ trước).
  - **Đợt 6C (gió, cỏ, cờ), so với main sau 6B, đo xen kẽ:** làng yên tĩnh `45` draw call (main `43`), frame JS `1.73` / `1.89 ms` (main `1.96` / `1.91`); `?stress=raid` `5.98` / `6.69 ms` (main `8.95` / `6.52` — lần `8.95` là nhiễu), draw call `206–213` (main `204–208`). Chương trình shader lúc dựng thế giới `11 → 12` (bụi cỏ có `PIXEL_PRESS`); cây / công trình vẫn dùng chung chương trình cũ.
  - **Đợt 6D (khung hình nhân vật), so với main sau 6C, đo xen kẽ ở khung `320×180` để tách phần JS:** làng yên tĩnh `45` draw call (bằng main), frame JS `1.23–1.55 ms` (main `1.12–1.40`, `+~0.1`); `?stress=raid` `4.11–4.67 ms` (main `3.61–4.29`, `+~0.4–0.5`, 1 lần `5.85` là nhiễu), draw call bằng main (xác chết hiện thêm ~1.2 s mỗi con). Chương trình shader vẫn `12`. Nướng 9 bộ khung `~50 ms` lúc tải.
  - **Đợt 6E / tổng M6 so với bản 1.0.0 (`9e3b5bc`), đo xen kẽ ở `320×180`:** làng yên tĩnh `45` draw call (1.0.0 `37`, Nhẹ `41`), frame JS `1.28–1.40 ms` (1.0.0 `0.83–1.19`); `?stress=raid` `198–199` draw call (1.0.0 `192–193`, Nhẹ `192–197`), frame JS `3.98–4.28 ms` (1.0.0 `2.83–3.33`, Nhẹ `3.62–4.46`). So với ngân sách đầu M6: draw call, ≤ 4 `PointLight`, vẽ sprite `~110 ms`, không biên dịch lúc chơi đều đạt; **frame JS cảnh thử tải vượt** (`+~1 ms`, ngân sách `+0.5`). Không có hàm M6 nào nổi trong profile — phần tăng rải ở three.js (đẩy uniform mỗi draw call do shader sprite chung có thêm uniform, đổi texture khung). Đòn bẩy tiếp theo nếu máy người chơi tụt FPS: `InstancedMesh` theo loại quái (khung hình qua thuộc tính thể hiện).
- **Làm đẹp theo vùng (sau 1.1.0), so với main `e958e9f`, đo xen kẽ 2 lần ở `320×180`:** làng yên tĩnh `45 → 49` draw call (đèn lồng cửa, biển chỉ đường, 2 nhóm cây theo vùng; vật quanh hang Boss tự bỏ vẽ khi ngoài khung nhìn) — vẫn trong ngân sách `≤ 50`. Frame JS làng `1.83–2.28 ms` (main `1.84–2.00`), `?stress=raid` `5.62–6.05 ms` (main `5.86–7.07`) → không tăng ngoài nhiễu. Chương trình shader `13 → 14` (cây có `instanceColor`), biên dịch lúc dựng thế giới. Âm nền theo vùng chạy trên luồng âm thanh, không tốn khung hình.
  - **Mức Nhẹ, thời gian vẽ thật (render + đọc 1 pixel để chờ xong, SwiftShader tô bằng CPU ≈ giá điểm ảnh) ở `1280×720`, Trưởng làng ra mép Vùng 1:** sáng sớm có sương `85–87 → 63 ms`, đêm `88–89 → 65–68 ms` (giảm ~25%). Trên GPU thật số tuyệt đối nhỏ hơn nhiều nhưng tỉ lệ phần điểm ảnh bớt đi tương tự; máy màn hình độ phân giải cao còn được thêm phần giảm `pixelRatio` `2 → 1` (bớt 3/4 điểm ảnh).
  - **Biên dịch shader:** `13` chương trình lúc vào ván, sau khi đêm xuống vẫn `13` (trước 6E: `12 → 13` do đom đóm).
