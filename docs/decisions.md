# Điểm thiết kế cần chốt (Open Questions)

Tách từ `CLAUDE.md` mục 6 (mục đó giữ luật và danh sách tên các điểm). Mỗi điểm giữ kèm số đo thử làm bằng chứng cho quyết định.

Claude **không tự quyết** các điểm dưới đây; hỏi người dùng khi bắt đầu làm tính năng liên quan, chốt xong thì cập nhật luật vào `docs/gameplay.md` và xóa điểm đó khỏi **cả** `docs/decisions.md` lẫn danh sách tên ở `CLAUDE.md` mục 6.

- [ ] **Chỉ số chiến đấu tạm** (các dòng ghi `TẠM` trong `config.js`) — chốt số thật?

  | | HP | Sát thương | Nhịp đánh | Tầm |
  |---|---|---|---|---|
  | Trưởng Làng (tia gậy) | 100 | 5 | 1.0 s | 5 m |
  | Vệ Binh Khiên Sồi | 120 | 6 | 1.2 s | 1.2 m |
  | Kiếm Sĩ | 90 | 10 | 0.9 s | 1.2 m |
  | Cung Thủ | 60 | 8 | 1.1 s | 7 m |
  | Pháp Sư | 55 | 14 | 1.6 s | 6 m |
  | Bọ Cánh Cứng Rêu | 60 | 5 | 1.4 s | 1.2 m |
  | Bọ Chúa Rêu (đầu trại) | 180 | 10 | 1.6 s | 1.5 m |

  Ngoài ra: Đài `1000 HP`; quái phát hiện địch `7–8 m`, đuổi tối đa `14–16 m`; Bọ rơi `1–2 Đá Rêu` (+30% `1 Lương thực`), Bọ Chúa rơi `5 Đá Rêu + 3 Lương thực`; cấp sẵn `3 Tinh Thạch Hồi Sinh` để thử.

  Đội hình & kỹ năng: lính tự lao vào đánh quái trong `8 m` quanh Trưởng làng, bỏ mục tiêu xa hơn `14 m`; đạn bay `22 m/s`; **Vòng Hào Quang** bán kính `5 m`, `+25%` sát thương, `+20%` tốc đánh; **Tù Và** hồi `20 s`, khiên `40` trong `6 s`, kéo đội về trong `1.5 s` với tốc độ `×2.5`.
  Thế giới (M3): quái trại theo vùng — Vùng 1 ×1 máu/sát thương, 3 bọ + 1 Bọ Chúa; Vùng 2 ×1.7 máu, ×1.5 sát thương, 4 bọ + 1; Vùng 3 ×2.6 máu, ×2.1 sát thương, 5 bọ + 1 (đang dùng lại hình bọ, đổi màu theo vùng). 3 điểm Gỗ Sồi + 3 điểm Đá Rêu ở Vùng 0.
- [ ] **Chi phí & số làng tạm** (`BUILD`, `ENTITIES` trong `config.js`) — chốt số thật? Nhà Gỗ `20 Gỗ + 10 Đá` (1 ô 2 m); Trại Khai Thác & Kho `30 Gỗ + 20 Đá` (2×2 ô); Vườn Nấm `15 Gỗ` (1 ô), giữ tối đa `15` Lương thực, mọc `1` mỗi `20 s`; 2 vườn tự nhiên ở Vùng 0.
- [ ] **Số tạm đợt 2B (dân làng, mỏ, lồng)** (`VILLAGE`, `HAUL`, `ORE_MINES`, `CAGE`, `ENTITIES` trong `config.js`) — chốt số thật? Dân làng `40 HP`; mỗi chuyến `3` nguyên liệu, khai thác `3 s`; tối đa `3` dân/điểm; mỏ giữ tối đa `15` quặng, hồi `1` mỗi `30 / 40 / 50 s` (Vùng 1 / 2 / 3); dân nghỉ ở Đài hồi `10% MaxHP/giây`, chạy nhanh `×1.3`.
- [ ] **Luật nhỏ Claude tự đặt ở đợt 2B** — giữ hay đổi? (1) Bấm `− Rút` khi dân đang mang hàng thì **mất mẻ đó** (ưu tiên rút người chưa mang gì). (2) Dân đang chạy về/nghỉ ở Đài thì **quái thôi nhắm** và quay về nhà.
- [ ] **Vị trí nhà Bọ lang thang Vùng 0** gần điểm khai thác (đang giữ nguyên, có thể chỉnh khi cân bằng): `beetle-2` cách `wood-2` `5.4 m` (trong tầm phát hiện `7 m`, hồi sinh `30 s`) — thử 3 phút: dân ở `wood-2` bỏ chạy 65 lần, chỉ nộp 1 chuyến. `beetle-3` cách `wood-3` `7.1 m`, `beetle-1` cách `stone-2` `8.6 m`.
- [ ] **Số tạm đợt 3C** (`COMBAT`, `MONSTER_ARMOR`, `STAR_BREAKTHROUGHS` trong `config.js`) — chốt số thật? Giáp quái `0/1/2/3` theo vùng, Bọ Chúa `+1`; khiêu khích khóa `3 s`; Boss kháng choáng `50%`; Sóng Hồi Phục mỗi đòn thứ 3, `8%` trong `6 m`; Chém Quạt góc `120°`; Tiễn Xuyên tìm quái kế tiếp trong `3 m`.
  - Thử với 4 lính 5★ ở trại Vùng 1: Vệ Binh nhận `2` (bọ) / `7` (Bọ Chúa) mỗi đòn, phản `0.5` / `1.75`.
  - Thử Song Tiễn `3★` (trong Hào Quang) với bọ Vùng 3 (Giáp 3): mỗi mũi `5.8` (chí mạng `9.7`), 2 mũi `11.6`/đòn. Huyết Kiếm `5★`: chí mạng `25%` × hút `25%` ≈ `9%` sát thương thành máu.
  - Thử trại Vùng 1 đầu tiên với 2 lính 1★ (Trưởng làng đứng yên cách bệ 7 m): Vệ Binh + Kiếm Sĩ dọn sạch trong `26 s`; Vệ Binh + Cung Thủ, Kiếm Sĩ + Pháp Sư hạ hết bọ thường nhưng Bọ Chúa (Giáp 2) còn lại — cặp Kiếm Sĩ + Pháp Sư chết cả hai.
- [ ] **Số tạm đợt 3B (Trại Huấn Luyện, Sao, Áo Choàng, tuần tra)** (`TRAINING`, `FORGE.cloakCost`, `PATROL`, `BUILD` trong `config.js`) — chốt số thật? Trại Huấn Luyện `50 Gỗ + 30 Đá` (2×2 ô). Mỗi Sao `+10%` HP và sát thương (5★ = `+40%`). Nâng Sao: `2★` 30, `3★` 60, `4★` 90 + 1 Mảnh, `5★` 120 + 2 Mảnh (Lương thực). Áo Choàng: bậc 2 `15 Đồng Đỏ + 20 Gỗ`; bậc 3 `15 Lam Thạch + 10 Đồng Đỏ + 1 Mảnh`; bậc 4 `15 Hổ Phách + 10 Lam Thạch + 2 Mảnh`. Tuần tra: đi loanh quanh trong `16 m` quanh Đài, đánh quái trong `22 m`, bỏ khi quái ra quá `25 m` (gần phủ cả Thung Lũng, không ra ngoài vành đá; trước đây `8 / 10 / 13 m`).
  - Thử 3 phút với 2 lính tuần tra (Trưởng làng ở xa), phạm vi cũ `8 / 10 / 13 m`: hạ 8 bọ lang thang, kho `+11 Đá Rêu`, Lương thực hụt `8` (hồi máu tốn 12) — lính tuần tra tự giao tranh nên tốn Lương thực đều đặn.
  - Thử lại với phạm vi mới `16 / 22 / 25 m` (Vệ Binh + Cung Thủ): cả 3 bọ lang thang (nhà cách Đài `13–18.5 m`) bị hạ mỗi lần hồi lại, 15 lượt đồ rơi vào kho; hồi đầy máu 11 lần ≈ `22` Lương thực mỗi 3 phút; lính đi xa Đài nhất `14.8 m`.
  - Áo Choàng bậc 2 cần Đồng Đỏ, chỉ có sau khi dọn trại Vùng 1 và thắp trụ → **trại đầu tiên luôn đánh với đội 2 lính**.
- [ ] **Luật nhỏ Claude tự đặt ở đợt 3B** — giữ hay đổi? (1) Lính tuần tra chỉ đánh quái trong Thung Lũng (trong `22 m` quanh Đài), không ra ngoài vành đá. (2) Đồ rơi do lính tuần tra hạ vào thẳng kho. (3) Nâng Áo Choàng thì lính tuần tra tuyển sớm nhất tự vào đội. (4) Chỉ nâng Sao cho lính còn sống. (5) Lính tuần tra vẫn hồi máu và trừ Lương thực. (6) `DEBUG_TEST_SQUAD`: 4 lính có sẵn vào đội theo trần Áo Choàng bậc 2.
- [ ] **Số tạm đợt 3A (Lò Rèn, Rương)** (`FORGE`, `WEAPON_TIERS`, `LOOT`, `CHEST`, `BUILD` trong `config.js`) — chốt số thật? Lò Rèn `40 Gỗ + 40 Đá` (2×2 ô). Rèn vũ khí lên bậc 2 `12 Đồng Đỏ + 10 Gỗ`; bậc 3 `12 Lam Thạch + 6 Đồng Đỏ + 1 Mảnh`; bậc 4 `12 Hổ Phách + 6 Lam Thạch + 2 Mảnh`. Sát thương theo bậc `×1 / ×1.25 / ×1.55 / ×1.9`. Tinh Thạch Hồi Sinh `10 Đá + 5 Lương thực + 3 Đồng Đỏ`. Rương: `3–5` quặng của vùng, `25%` thêm 1 Tinh Thạch Hồi Sinh.
  - Ngân sách Mảnh Bản Vẽ trước M4: 12 rương = `16` mảnh; đưa cả 5 loại vũ khí lên bậc 4 cần `15`, chưa tính Áo Choàng và đột phá Sao → người chơi phải chọn ưu tiên đến khi có Golem / Boss / Fog Raid.
- [ ] **Luật nhỏ Claude tự đặt ở đợt 3A** — giữ hay đổi? (1) Mở rương cần dọn trại + đứng `3.5 m` + kênh `1.5 s`. (2) Vật phẩm trong rương vào túi (không mất khi ngất), quặng vào đồ mang theo. (3) Rèn từ xa được. (4) Công thức Tinh Thạch Hồi Sinh cần Đồng Đỏ (phải thắp ít nhất 1 trụ Vùng 1; đầu game có sẵn 3 viên). (5) Rương mở xong thì biến mất.
- [ ] **Số tạm Boss Cổ Thụ Hắc Ám** (`ENTITIES.ancientTree`, `ANCIENT_TREE`, `LOOT.ancientTree` trong `config.js`) — chốt số thật? `2600 HP`, Giáp `5`, quất rễ `22` mỗi `2.2 s` (tầm `2.4 m`), tốc độ `1.8 m/s`, phát hiện `9 m`, dây xích `16 m`. Tia quét: quạt `70°` × `9 m`, gồng `1.5 s`, `30` sát thương, cú đầu sau `6 s` rồi mỗi `10 s`. Gọi bọ: mốc `75 / 50 / 25%`, mỗi mốc `3` bọ Vùng 3. Rơi `3` Mảnh + `1` Lõi + `2` Tinh Thạch + `10–15` Hổ Phách.
  - Thử 4 lính 5★ vũ khí bậc 3: đưa Boss xuống dưới `25%` (đủ 3 lượt gọi bọ) rồi cả đội chết, Trưởng làng ngất; Boss về hang hồi đầy máu, bọ biến mất. Tia quét thực tế khoảng mỗi `11.5 s`.
  - Thử 8 lính 5★ vũ khí bậc 4 (Áo Choàng bậc 4): hạ Boss trong `38 s`, không lính nào chết.
  - Còn để sau: `ANCIENT_TREE.deathFx` đang chép y của Golem (màu đá, cùng độ rung).
- [ ] **Số tạm chu kỳ Ngày – Đêm** (`DAY_NIGHT` trong `config.js`) — chốt số thật? 1 ngày `600 s`, ván mới bắt đầu lúc `0.3` (sáng); đêm hẳn từ `0.86` tới `0.14` của ngày (~`2,8` phút), ngày hẳn `0.28–0.72` (~`4,4` phút). Ban đêm: Áp Lực Sương `×1.5`, quái `+20%` sát thương, phát sáng `×2.5`, đèn Đài `40` (tầm `18 m`). Màu các mốc ánh sáng chỉnh bằng mắt.
  - Luật nhỏ Claude tự đặt: hiệu ứng đêm tăng dần theo độ tối (hoàng hôn / bình minh được nửa vời), áp cho cả quái raid lẫn quái trại và Boss; ngày đếm tăng lúc bình minh.
  - Chưa thử cân bằng: đêm có thể trùng đúng lúc raid → raid khó hơn đáng kể. Cần chơi thử xem có nên giảm `+20%` hay chỉ áp cho quái raid.
- [ ] **Tên & nhãn tạm:** tên "Kiếm Sĩ", "Cung Thủ", "Pháp Sư", "Bọ Chúa Rêu" và nhãn vai trò trên thẻ thông tin ("Công trình lõi", "Binh lính · Tuyến trước/sau", "Quái vật", "Chỉ huy") — giữ hay đổi?
