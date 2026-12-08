# pixelfx (chép nguyên bản, không sửa)

- Nguồn: https://github.com/patch-gg/pixelfx — commit `5294518ce7c72e48b6100a744596e0acf57f2826` (v0.3.1, 2026-11-12).
- Giấy phép: MIT (`LICENSE`), ghi công phần chuyển thể ở `NOTICE.md`. Font Patch Pixel trong `gallery/` **không** chép vào đây.
- Đã chép: toàn bộ `src/core/` → `core/`, và 4 hiệu ứng (kèm `_lib.js` của nhóm):
  `fx/impacts/hit-spark.js`, `fx/impacts/crit-hit.js`, `fx/spawn/poof.js`, `fx/holy/holy-pillar.js`.
- Không sửa file nào trong thư mục này. Muốn thêm hiệu ứng: chép thêm `src/fx/<nhóm>/<tên>.js` (và `_lib.js` của nhóm)
  từ đúng commit trên, rồi khai báo trong `PIXEL_FX` ở `src/config.js` và bảng `MODULES` ở `src/effects/index.js`.
- Hiệu ứng tự viết theo cùng chuẩn (meta + draw/create) để ở `src/effects/`.
