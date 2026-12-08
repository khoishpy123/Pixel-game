# Lịch sử phiên bản

Phiên bản phát hành ghi ở `GAME_VERSION` (`src/config.js`, hiện ở màn hình chính). Phiên bản dữ liệu lưu (`SAVE_VERSION`) tách riêng — lịch sử ở `docs/save-system.md`.

## 1.0.0 — 2026-12-08

Bản phát hành đầu tiên: hết Milestone 1–5 trong `TODO.md`.

### Lối chơi
- Trưởng làng dẫn đội tối đa 10 lính thuộc 4 binh chủng (Vệ Binh, Kiếm Sĩ, Cung Thủ, Pháp Sư), đội hình bán nguyệt bám theo, mục tiêu ưu tiên bằng chuột phải, Tù Và Triệu Tập.
- Bản đồ 4 vùng sương đồng tâm, 12 khu có trại quái, Bệ Đá Cổ, lồng dân và rương; thắp Trụ Ánh Sáng để sương tan vĩnh viễn.
- Làng: phân công dân khai thác Gỗ, Đá, Nấm và 3 loại mỏ; xây nhà, kho, Lò Rèn, Trại Huấn Luyện, Hàng Rào, Chòi Canh; rèn 4 bậc trang bị, nâng Sao lính tới 5★ với kỹ năng đột phá.
- Fog Raid: Áp Lực Sương, báo động 60 giây, quái tràn qua các cửa ngõ, thắng nhận Rương Sương Mù, thua bị Soft-Fail.
- Tiểu Boss Golem Đá và Boss vùng Cổ Thụ Hắc Ám; hạ Cổ Thụ mở chế độ vô tận Thách Thức Sương Đêm.
- Chu kỳ ngày – đêm 10 phút có ảnh hưởng gameplay ban đêm.

### Hình ảnh & âm thanh
- 2.5D HD-Pixel: sprite vẽ bằng code (viền chọn màu, nắng từ bên phải), đổ bóng thật, sương tan kiểu lốm đốm pixel.
- Hiệu ứng pixelfx: tia lửa đòn đánh, chí mạng, khói quái chết, cột sáng thắp Trụ, đom đóm ban đêm.
- Âm thanh và 5 bài nhạc nền tổng hợp bằng Web Audio, đổi theo ngày / đêm / báo động / giao tranh / Boss.

### Lưu game & giao diện
- 3 ô lưu IndexedDB, mỗi ô có bản dự phòng; tự lưu theo cột mốc và mỗi 60 giây; xuất / nhập Save Code.
- Màn hình chính, menu tạm dừng (`Esc`), cài đặt âm lượng, hướng dẫn cho người chơi mới.

### Hiệu năng (kiểm thử cuối M5)
- Cảnh thử tải dựng sẵn bằng URL (`?saveDb=tên&stress=raid|challenge`): 10 lính 5★ + 4 Chòi Canh + Hàng Rào giữ Đài ban đêm trước ~40–50 quái raid.
- Vẽ lại texture hiệu ứng pixelfx có ngân sách mỗi frame (`PIXEL_FX.paintBudgetMs`) và bỏ qua điểm trống khi ghép lốm đốm: frame JS chậm nhất (p95 / p99) ở cảnh thử tải giảm khoảng 15%.

### Sửa lỗi phát hành
- Thêm `.nojekyll`: GitHub Pages (Jekyll) bỏ qua các file `_lib.js` của pixelfx làm bản trên web màn hình đen.
