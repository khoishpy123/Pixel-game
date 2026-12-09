# Làng Rêu Tinh Thạch

Game 2.5D HD-Pixel chạy thẳng trên trình duyệt PC: dẫn một đội lính đi dọn sương mù, giải cứu dân làng, dựng làng và giữ **Đài Tinh Thạch** trước những đợt quái tràn ra từ sương (Fog Raid).

**▶ Chơi ngay:** https://khoishpy123.github.io/Pixel-game/

![Làng ban đêm, bản 1.1](docs/anh/lang-dem-1.1.jpg)

- Thể loại: Squad-Command Action RPG + xây dựng & quản lý làng + khám phá sương mù + thủ thành.
- Mặt đất, ánh sáng động, chu kỳ ngày – đêm và sương mù dựng bằng Three.js; nhân vật, quái, cây và công trình là sprite pixel **vẽ hoàn toàn bằng code**, âm thanh và nhạc nền **tổng hợp bằng Web Audio** — không có file ảnh hay file âm thanh nào.
- Lưu tự động vào trình duyệt (IndexedDB), 3 ô lưu, xuất / nhập **Save Code** để chuyển save sang máy khác.

## Cách chơi

| Phím | Tác dụng |
|---|---|
| `WASD` / mũi tên | Di chuyển Trưởng làng (đội hình tự chạy theo) |
| Chuột trái | Chọn, khai thác, mở bảng công trình |
| Chuột phải lên quái | Mục tiêu ưu tiên cho cả đội |
| Chuột phải lên đất khi trấn giữ | Dời điểm trấn giữ |
| `Space` | Tù Và Triệu Tập: gọi đội lùi về và tạo khiên |
| `H` | Đội hình: Bám sát ↔ Trấn giữ tại chỗ |
| Bấm / kéo radar | Xem xa chỗ đó (đi `WASD` để quay về) |
| `B` | Bảng xây dựng |
| `Q` / `E` | Cổ Vật (rèn ở Lò Rèn): `Q` lướt né đòn, `E` cắm Cọc Tiêu hồi máu cả đội |
| `Z` / `C`, giữ chuột giữa | Xoay camera · Con lăn: zoom |
| `U` | Ẩn / hiện HUD để ngắm cảnh |
| Giữ `Tab` / nút `[?]` | Bảng phím tắt |
| `M` | Bật / tắt nhạc và hiệu ứng âm thanh |
| `Esc` | Menu tạm dừng (âm lượng, đồ họa Đầy đủ / Nhẹ, hậu kỳ bloom / tilt-shift, hướng dẫn, Save Code) |
| `F3` | Bảng thông số (FPS, draw call) |

Vòng lặp chính: dọn trại quái → thắp Trụ Ánh Sáng để sương tan → giải cứu dân, khai thác mỏ mới → rèn trang bị, huấn luyện lính → giữ làng qua các đợt Fog Raid → hạ Boss vùng → mở chế độ vô tận **Thách Thức Sương Đêm**. Luật chi tiết: [`docs/gameplay.md`](docs/gameplay.md).

Yêu cầu: trình duyệt PC có WebGL2 (Chrome, Edge, Firefox bản mới), chuột + bàn phím. Máy yếu (card tích hợp): chọn **Đồ họa: Nhẹ** trong Cài đặt.

## Chạy trên máy

Không cần cài gói hay bước build — chỉ cần Node.js:

```bash
node tools/serve.mjs          # mở http://localhost:5173
```

(ES Modules không chạy khi mở thẳng `index.html` từ ổ đĩa, nên cần static server.)

Thêm `?saveDb=tên` vào URL để dùng một bộ lưu riêng khi thử, không đụng save thật. Cảnh thử tải hiệu năng: `?saveDb=thu&stress=raid` (hoặc `stress=challenge`), rồi bấm `F3`.

## Test

```bash
node --import ./tests/hooks.mjs --test "tests/*.test.mjs"   # Node ≥ 22.15
```

Test chạy logic thuần (trạng thái, địa hình, raid, lưu game, mô phỏng chiến đấu có seed), không cần trình duyệt.

## Mã nguồn

Vanilla JavaScript ES Modules + Three.js `0.187.0` qua CDN (importmap). Quy chuẩn kiến trúc và đồ họa ở [`CLAUDE.md`](CLAUDE.md); chi tiết module ở [`docs/architecture.md`](docs/architecture.md); lưu game ở [`docs/save-system.md`](docs/save-system.md); lộ trình ở [`TODO.md`](TODO.md); lịch sử phiên bản ở [`CHANGELOG.md`](CHANGELOG.md).

Triển khai: GitHub Pages lấy thẳng từ gốc nhánh `main` (file `.nojekyll` giữ nguyên các file có tên bắt đầu bằng `_`).

Thư viện bên thứ ba: [Three.js](https://threejs.org) (MIT, nạp qua CDN) và pixelfx (MIT, chép trong `src/vendor/pixelfx/`, nguồn ở `VENDOR.md`).
