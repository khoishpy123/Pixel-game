# Điểm thiết kế cần chốt (Open Questions)

Tách từ `CLAUDE.md` mục 6 (mục đó giữ luật và danh sách tên các điểm). Mỗi điểm giữ kèm số đo thử làm bằng chứng cho quyết định.

Claude **không tự quyết** các điểm dưới đây; hỏi người dùng khi bắt đầu làm tính năng liên quan, chốt xong thì cập nhật luật vào `docs/gameplay.md` và xóa điểm đó khỏi **cả** `docs/decisions.md` lẫn danh sách tên ở `CLAUDE.md` mục 6.

- [ ] **Số tạm chu kỳ Ngày – Đêm** (`DAY_NIGHT` trong `config.js`) — chốt số thật? 1 ngày `600 s`, ván mới bắt đầu lúc `0.3` (sáng); đêm hẳn từ `0.86` tới `0.14` của ngày (~`2,8` phút), ngày hẳn `0.28–0.72` (~`4,4` phút). Ban đêm: Áp Lực Sương `×1.5`, quái `+20%` sát thương, phát sáng `×2.5`, đèn Đài `40` (tầm `18 m`). Màu các mốc ánh sáng chỉnh bằng mắt.
  - Luật nhỏ Claude tự đặt: hiệu ứng đêm tăng dần theo độ tối (hoàng hôn / bình minh được nửa vời), áp cho cả quái raid lẫn quái trại và Boss; ngày đếm tăng lúc bình minh.
  - Chưa thử cân bằng: đêm có thể trùng đúng lúc raid → raid khó hơn đáng kể. Cần chơi thử xem có nên giảm `+20%` hay chỉ áp cho quái raid.

- [ ] **Số tạm âm thanh & nhạc nền** (`AUDIO` trong `config.js`) — chốt bằng tai? Âm lượng chung `0.35`, nhạc `×0.8`; 5 bài: ngày `84 bpm` (Rê trưởng ngũ cung), đêm `64 bpm` (La thứ, thưa), báo động `96 bpm` (trống trầm), chiến đấu `132 bpm`, Boss `144 bpm`. Mẫu thu thử mỗi bài 9 giây ở `audio/nhac-*.mp3` trong thư mục chung của dự án.
  - Luật nhỏ Claude tự đặt: nhạc chiến đấu khi đang raid hoặc có quái đang nhắm phe ta trong `14 m` quanh Trưởng làng; nhạc Boss khi Boss giao chiến trong `24 m`; hết giao tranh giữ nhạc chiến đấu thêm `8 s`; nhạc đêm khi độ tối ≥ `0.5`. Chuyển bài chồng mờ `1.5 s`.

Các số TẠM cũ khác đã chốt ngày 2026-12-08, xem `docs/gameplay.md` › «Chỉ số & luật đã chốt (2026-12-08)»; số đo thử cũ còn trong lịch sử git của file này.
