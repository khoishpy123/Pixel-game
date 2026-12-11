# Lịch sử phiên bản

Phiên bản phát hành ghi ở `GAME_VERSION` (`src/config.js`, hiện ở màn hình chính). Phiên bản dữ liệu lưu (`SAVE_VERSION`) tách riêng — lịch sử ở `docs/save-system.md`.

## Chưa phát hành

Quái mới và AI chống thả diều, suối & cầu gỗ, phế tích tái thiết, Đền Tinh Thạch, tên riêng cho dân / lính và danh sách nhân lực. Save lên bản 12; save cũ mở bình thường (trại chưa đụng tới được đổi sang đội hình quái mới, phế tích được thêm vào Vùng 1 và Vùng 2, dân / lính cũ được đặt tên).

### Quái mới (thay một phần Bọ Rêu, số con mỗi trại và mỗi đợt không đổi)
- **Nhện Phun Tơ** (Vùng 1): đứng xa 4–5 m bắn tơ, trúng thì chậm 35% trong 2,5 giây (cả Trưởng làng và lính). Lúc lướt `Q` không bị chậm.
- **Dơi Sóng Âm** (Vùng 2): yếu nhưng nhanh, vồ xa 4,5 m về phía mục tiêu.
- **Bọ Nổ Lam Thạch** (Vùng 2): còn ít máu thì lao vào, gồng 1 giây (tinh thể trên lưng phình to, sáng trắng, tỏa quầng khi bật Bloom) với vòng đỏ dưới đất rồi nổ (18 sát thương, bán kính 1,8 m, phá cả Hàng Rào). Hạ hoặc làm choáng lúc đang gồng thì không nổ; tự nổ không rơi đồ.
- **Sát Thủ Sương Tím** (Vùng 3): lách qua hàng trước, nhắm Trưởng làng hoặc lính hàng sau; khiêu khích của Vệ Binh không kéo được (trừ khi đang đánh chính Vệ Binh).
- **Pháp Sư Sương Mù** (Vùng 3): bắn cầu sương tím từ xa, 5 giây một lần hồi 12% máu và cộng 1 giáp (không cộng dồn) cho quái quanh 4 m, không hồi cho Boss hay chính mình.
- Fog Raid trộn quái mới theo cấp raid (cấp 1 chỉ có Nhện, cấp 3 đủ cả năm), từ đợt 2 (Pháp Sư từ đợt 3); Thách Thức Sương Đêm dùng trộn của cấp 3.

### AI chống thả diều
- Quái trại bị kéo quá xa phải quay về thì hồi 20% máu mỗi giây trên đường về.
- Quái cận chiến đánh vòng sang hai bên (±28°) thay vì xếp hàng một đường.
- Quái cận chiến lao nhanh +45% trong 0,35 giây khi còn cách mục tiêu 3 m (hồi 4 giây).

### Điều khiển
- **Đi bằng chuột trái**, song song `WASD`: bấm lên đất trống thì Trưởng làng đi tới đó (vòng điểm đến màu ngọc), **giữ chuột** thì đi theo con trỏ. Tự đi vòng qua cửa ngõ khi đích ở bên kia vành đá; bấm trúng vách đá thì đi tới sát vách phía mình đứng. `WASD`, lướt `Q`, ngất hoặc bắt đầu kênh (khai thác, thắp trụ…) đều dừng lại ngay. Bấm thực thể vẫn chỉ chọn; đang ở bảng xây dựng (`B`) thì vẫn đặt công trình.
- Bấm mỏ / điểm khai thác ở xa: Trưởng làng tự đi tới rồi khai thác (thay cho thông báo "lại gần hơn"). Nút **Thắp Trụ / Phá lồng / Mở rương** trên thẻ bấm được từ xa: đi tới rồi kênh.

### Cân bằng
- **Điểm Gỗ Sồi hồi nhanh hơn:** chứa tối đa 30 (trước 20), hồi 1 mỗi 10 giây (trước 15). Gỗ trước đây khan hơn Đá nhiều vì xây dựng tốn Gỗ hơn mà quái chỉ rơi Đá.

### Đồ họa
- **Suối & cầu gỗ:** dòng suối xanh ngọc nhỏ chảy từ mạch nước góc Đông Bắc làng, vòng qua góc Đông Nam rồi luồn dưới tường ra ngoài; vân nước trôi theo dòng, sát bờ nước nông sáng hơn, bờ đất ướt lốm đốm sỏi. Hai **cầu ván gỗ** bắc qua chỗ suối cắt đường Đông và đường Nam. Chỉ là cảnh: đi qua suối bình thường, nhưng không xây công trình đè lên nước / bờ.
- **Cột Đèn Lồng Gỗ** ngọn cong dọc 4 đường mòn và ở 2 đầu mỗi cầu, chiều tối tự sáng vàng ấm (vũng sáng + Bloom).
- **Viền cỏ & hoa dại:** bụi cỏ mọc lấn mép đường mòn, sân Đài và bờ suối; thêm cụm hoa dại tím / trắng / cam / đỏ.
- **Nấm Khổng Lồ** (hồng, xanh ngọc có đốm phát quang, đỏ đốm trắng) và **Tượng Đá Cổ Phủ Rêu** (mắt tinh thạch) rải ở Vùng 1–3; khu còn sương thì không vẽ để giữ nhẹ.
- Vành đá quanh làng thành **Tường Đá Xếp Phủ Rêu**: phiến đá xám xanh xếp lớp, rêu dày trên đỉnh, xen đoạn tường mẻ có mẩu tinh thạch lam và đoạn rào cọc gỗ xám buộc dây (chỉ ở xa cửa, không lẫn với Hàng Rào Gỗ Đá). Hai mép mỗi cửa ngõ có **Trụ Đá Cổng** gắn tinh thạch lam, ban đêm tỏa sáng. Va chạm, đường đi và save không đổi.

### Phế tích tái thiết
- Vùng 1 có 4 phế tích, mỗi khu 1 cái: **Tháp Canh Hoang**, **Lò Rèn Cổ**, **Kho Thợ Mỏ Bỏ Hoang**, **Nhà Dân Đổ Nát**, có dấu `!` vàng nhấp nháy khi không bị sương che (cả trên radar).
- Thắp Trụ Ánh Sáng của khu rồi bấm phế tích → **Tái thiết** với 60% giá xây mới (tạm): dựng ngay Chòi Canh / Lò Rèn / Kho / Nhà Gỗ tại chỗ, tính vào giới hạn số lượng như xây mới. Ở xa thì Trưởng làng tự đi tới.
- **Đền Tinh Thạch Vỡ** ở Vùng 2 (Hang Đá · Đông Nam): thắp trụ khu đó rồi tái thiết với 60 Gỗ, 60 Đá, 10 Lam Thạch (tạm). Đền đã dựng lại tự kết tinh 1 Tinh Thạch Hồi Sinh mỗi 8 phút, giữ tối đa 3 viên; bấm Đền → **Nhận** (từ xa được).

### Dễ nhìn hơn
- Điểm thu hoạch (Gỗ, Đá, Vườn Nấm, mỏ đã thắp trụ) còn hàng hiện viền pixel vàng nhạt khi Trưởng làng đến gần (`5 m`); đứng trong tầm khai thác thì viền đậm hơn và lấp lánh. Ban đêm viền sáng rõ hơn. Điểm đã cạn vẫn xám, không có viền.
- Radar hiện ô nhỏ cho điểm khai thác, màu theo tài nguyên (gỗ nâu cam, đá trắng, nấm hồng, quặng theo màu quặng); cạn thì xám.
- **Ban đêm ngoài làng dễ nhìn hơn:** gậy Tinh Thạch của Trưởng làng tỏa một vòng sáng xanh nhạt `6 m` quanh đội (vũng sáng mặt đất + đèn soi mặt trước lính / quái); ánh trăng sáng hơn một chút; lớp chấm sương trắng sát đất ban đêm thưa hơn. Ngoài vòng sáng vẫn tối rõ, hiệu ứng gameplay ban đêm không đổi.

### Dân làng có tên
- Mỗi dân làng và binh lính có **tên riêng** (Rêu, Đá Cuội, Sỏi, Mầm, Hổ Phách…); dân được chiêu mộ thành lính giữ nguyên tên. Tên hiện trên thẻ thông tin và trong thông báo (vd. *Rêu (Kiếm Sĩ) lên 3★*).
- **Rê chuột** vào dân / lính hiện nhãn tên pixel trên đầu. Phím `N` (hoặc Cài đặt › *Tên dân / lính*) để **luôn hiện** tên của mọi người.
- **Danh sách Nhân lực** ở mép phải (nút `<`, mặc định thu gọn, hiện tổng số người): mở ra thấy từng dân làng và lính kèm trạng thái — *Rảnh rỗi*, *Khuân vác · Gỗ Sồi*, *Vườn Nấm*, *Chờ chỗ ở*, *Nghỉ ở Đài*, *Đội hình*, *Trấn giữ*, *Tuần tra*, *Đã ngã*. Bấm tên: camera bám theo người đó và mở thẻ của họ; đi `WASD` thì camera về Trưởng Làng. Đang mở danh sách thì thẻ thông tin lùi sang trái.

### Rùa Đá Thồ Hàng
- Bấm **Trại Khai Thác & Kho** → **Nuôi** Rùa Đá Thồ Hàng (30 Lương thực + 20 Gỗ, tối đa 2). Rùa tự đi tuyến khai thác đang có dân làm và xa Kho / Đài nhất, mỗi chuyến thồ gấp 3 dân (9), đi chậm hơn. Không tốn chỗ ở, không chiếm chỗ dân ở điểm khai thác; bị đánh thì chạy về Đài như dân. Mai đá phủ rêu chở thùng gỗ, bao tải và một mẩu Lam Thạch (tỏa sáng khi bật Bloom).

### Khám phá
- Lần đầu Trưởng Làng bước vào **Vùng 1, 2, 3** hoặc tới gần **hang Golem Đá / gốc Cổ Thụ Hắc Ám**, một dải chữ dẫn chuyện hiện ở phía trên màn hình rồi mờ dần sau 4,5 giây. Save cũ: những vùng đã thắp trụ, vùng đang đứng và hang Boss đã hạ coi như đã khám phá.

### Giao diện
- Bảng xây dựng (`B`): rê chuột vào một công trình hiện chú thích bên phải — công dụng, hiệu ứng / chỉ số (vd. sức chứa nhà, tầm bắn Chòi Canh, máu Hàng Rào theo cấp raid) và điều kiện (giá kèm phần còn thiếu, số đã xây / tối đa, chỗ được đặt). Dòng xám cũng hiện chú thích để biết vì sao chưa xây được.

### Sửa lỗi
- Bảng xây dựng (`B`) không còn che chỗ đặt: chọn công trình thì bảng ẩn, chỉ còn dòng gợi ý ở đáy màn hình (tên công trình, đặt được hay vì sao không — chữ đỏ khi không đặt được). Đặt xong, chuột phải hoặc `Esc` thì đóng hẳn bảng.
- Bảng xây dựng gọn hơn: mỗi công trình 1 dòng (tên, số đã xây, giá bằng icon Gỗ / Đá).

## 1.3.0 — 2026-12-09

Hậu kỳ bloom, radar và chỉ huy đội hình Bám sát / Trấn giữ, Cổ Vật Tinh Thạch (`Q` / `E`), HUD tối giản. Save lên bản 8; save cũ mở bình thường. **Xoay camera đổi sang `Z` / `C`.**

### Hậu kỳ (Cài đặt › Hậu kỳ)
- Bloom: tinh thể trên Đài, Trụ Ánh Sáng đang sáng, mỏ Lam Thạch / Hổ Phách, gậy Trưởng làng, ngọc Pháp Sư, đạn phép, đom đóm và đèn lồng ban đêm tỏa quầng sáng. Chọn Bloom mượt (mặc định) hoặc Bloom pixel (quầng bậc màu lốm đốm), hoặc Tắt; mức Nhẹ luôn tắt.
- Tilt-shift (làm mờ mép trên / dưới kiểu sa bàn): bật riêng trong Cài đặt, mặc định tắt.

### Sương mù
- Thắp Trụ Ánh Sáng: mép trong sóng sáng có viền đốm lam ngọc phát sáng (tỏa quầng khi bật Bloom).
- Ban đêm: sương ngả sắc chàm, hiện vân năng lượng tím hồng mảnh trôi theo gió, sáng lên rồi tắt dần.

### Cảm giác đánh & làng sống
- Thổi Tù Và hoặc Golem đập đất: cỏ quanh đó rạp xuống thành vòng lan ra.
- Vệ Binh / Kiếm Sĩ đánh trúng hiện vệt đâm / vệt chém pixel, màu theo bậc vũ khí (Gỗ Sồi trắng ngà, Đồng Đỏ cam, Lam Thạch ngọc, Hổ Phách vàng). Bị đẩy lùi thì bẹt người rồi nảy lại.
- Cú đập của Golem để lại vết nứt đá, tia quét của Cổ Thụ để lại vết cháy tím; vết tan lốm đốm sau 15 giây.
- Hàng Rào vỡ văng ra mảnh ván nảy trên mặt đất.
- Bong bóng trên đầu: chấm than khi báo động raid hoặc dân bị đánh, tim khi thắng raid, Zzz trên dân đứng nghỉ ban đêm.
- Đe Lò Rèn chớp sáng, tóe lửa theo nhịp búa; Vườn Nấm có 3 hình theo lượng nấm còn lại (mầm → nấm vừa → cụm chín phát sáng).

### Chỉ huy đội hình & radar
- Radar tròn góc trên phải: vành đá và 4 cửa, sương tím ở khu chưa thắp trụ, Trưởng làng, khung vùng camera đang nhìn, dân và lính, Đài và Bệ Đá Cổ, quái Fog Raid nhấp nháy + mũi tên ở cửa báo động, đầu lâu Golem / Cổ Thụ khi chỗ đó đã tan sương. Radar xoay theo camera.
- Bấm hoặc kéo trên radar để xem xa chỗ đó; đi `WASD` thì camera về lại Trưởng làng.
- Phím `H` (hoặc ô *Đội hình* trên Action Bar): **Trấn giữ** — đội đứng chốt tại chỗ, đánh quái trong 5 m quanh điểm neo rồi về chốt, không theo Trưởng làng. Chuột phải lên đất để dời chốt; `H` lần nữa, Tù Và hoặc Trưởng làng ngất thì về **Bám sát**.
- Save lên bản 7 (lưu chế độ đội hình); save cũ mở bình thường, vào ở Bám sát. Ô lưu và bảng F3 dời xuống dưới radar.

### Cổ Vật Tinh Thạch & Thách Thức Sương Đêm
- Lò Rèn có thêm mục **Cổ Vật Tinh Thạch**, rèn 1 lần dùng mãi:
  - **Giày Lướt Tinh Thạch** (`Q`, 10 Lam Thạch + 2 Mảnh Bản Vẽ): lướt 5.5 m theo hướng đang đi hoặc hướng chuột, né mọi đòn và không bị đẩy lùi trong 0.3 s, để lại vệt bóng lam ngọc. Hồi 6 giây.
  - **Cọc Tiêu Hồi Phục** (`E`, 10 Hổ Phách + 3 Mảnh Bản Vẽ): cắm cọc tinh thể tại chân Trưởng làng trong 6 giây, mỗi giây phát xung hồi 6% máu cho Trưởng làng và lính trong 4.5 m, kể cả lúc raid. Hồi 18 giây.
  - Ô kỹ năng có lớp phủ hồi chiêu hiện trên Action Bar sau khi rèn.
- **Xoay camera đổi sang `Z` / `C`** (vẫn giữ chuột giữa), nhường `Q` / `E` cho kỹ năng.
- Thách Thức Sương Đêm: cứ mỗi 4 đợt có **Golem Đá dẫn đầu** ở cửa đông quái nhất, biết đập đất; hạ thì rơi Hổ Phách, Lam Thạch, Đá Rêu.
- Save lên bản 8 (lưu Cổ Vật đã rèn); save cũ mở bình thường.

### Giao diện
- HUD: khung nền tối, viền sáng mảnh sau chữ nổi trên bản đồ (tài nguyên, Áp Lực Sương, thanh kênh, trạng thái lưu), chữ rõ cả ban đêm, khi có bloom và ở mép tilt-shift.
- **HUD tối giản:**
  - Bỏ dòng phím tắt dưới đáy: nút **`[?]`** góc dưới phải (hoặc giữ **`Tab`**) mở bảng phím tắt gọn. Tên game chuyển vào menu Tạm dừng.
  - Góc trên trái còn 3 dòng: ngày + dân số (số rảnh) + đội lính, kho bằng icon pixel + số (quặng hiếm và vật phẩm chỉ hiện khi có), đồ mang theo (ẩn khi không mang gì). Ban đêm chữ đỏ; rê chuột xem chi tiết (khuân vác, chờ chỗ ở, lính tuần tra).
  - Áp Lực Sương: chưa thắp trụ thì 1 dòng *Sương mù: Yên tĩnh*; sau đó thanh mảnh có chữ ngắn (%, cửa + đếm ngược khi báo động, quái còn lại + máu Đài khi raid); báo động thì viền đỏ nhấp nháy.
  - Góc dưới trái thành **Action Bar** ô vuông: Tù Và, Đội hình, Cổ Vật Q / E (khi đã rèn), Xây dựng — có nhãn phím, lớp phủ hồi chiêu và chú thích khi rê chuột; bấm ô như nhấn phím.
  - Phím **`U`** ẩn / hiện toàn bộ HUD để ngắm cảnh; Sương dâng báo động thì HUD tự hiện lại.

## 1.2.0 — 2026-12-08

Sương mù đẹp hơn và làm đẹp theo vùng. Chỉ đổi phần nhìn và âm nền, không đổi luật chơi; save cũ mở bình thường (không tăng `SAVE_VERSION`).

### Sương mù
- Thắp Trụ Ánh Sáng: sóng sáng tròn lan từ chân trụ đẩy sương ra hết khu trong 1,2 giây; Soft-Fail tắt trụ thì sương tràn ngược vào trong 1 giây.
- Bệ Đá Cổ chưa thắp hiện đốm sáng xanh lam lốm đốm xuyên qua sương, gợi hướng khám phá.
- Mép sương lốm đốm mịn hơn, tối dần về phía trong (viền chạng vạng); mép sương ở ranh Vùng 0 hết cắt thẳng.

### Làm đẹp theo vùng
- Đường mòn đất nện từ sân Đài ra 4 cửa ngõ, ra ngoài cửa thì hẹp và thưa dần vào Rừng Bóng Râm; cỏ và cây chừa đường.
- Cây theo vùng: Rừng Bóng Râm tán tối hơn, Hang Đá thành cột đá nhọn có cụm Lam Thạch, Lõi Rừng Sương Tím thành cây khô thân xoắn lá tím với gai Hổ Phách; mỗi cây lệch màu một chút.
- Tiểu cảnh: Đèn Lồng Đá Rêu hai bên mỗi cửa (sáng ban đêm, có vũng sáng), Biển Chỉ Đường và rào gỗ mục dọc đường ra Vùng 1, xe goòng hỏng và cột chống mỏ quanh hang Golem, rễ hắc ám và Bia Đá Cổ quanh bãi Cổ Thụ.
- Âm nền theo vùng: gió nhẹ ở Thung Lũng, lá xào xạc trong Rừng Bóng Râm, gió rít ở Hang Đá, tiếng trầm rung ở Lõi Rừng; nhỏ lại khi đánh nhau, báo động, gặp Boss và về đêm. Theo thanh âm lượng Hiệu ứng, phím M "tắt hết" thì tắt.

## 1.1.0 — 2026-12-08

Milestone 6: ánh sáng, không khí và chuyển động. Chỉ đổi phần nhìn, không đổi luật chơi; save cũ mở bình thường (không tăng `SAVE_VERSION`).

### Ánh sáng ban đêm
- Đài, Trụ Ánh Sáng, Lò Rèn, nhà và Chòi Canh tỏa vũng sáng pixel trên mặt đất (bậc màu cứng, mép lốm đốm) và hắt sáng lên lính / quái đứng gần; đèn lồng, lửa lò sáng lên khi trời tối.

### Không khí theo vùng
- Màu trời, ánh sáng và chất đất đổi dần từ Thung Lũng ra Lõi Rừng Sương Tím; sương sát đất buổi sớm, hạt bay theo vùng (lá, bụi, bào tử), khói ống khói và tàn lửa lò rèn; lớp mây tím trên sương trôi theo gió.

### Gió, cây, cỏ
- Gió chung cho cả thế giới: cây đung đưa, bụi cỏ / hoa lắc và rạp xuống khi bị giẫm, cờ Trại Huấn Luyện bay, tinh thể Trụ và lõi Chòi Canh lơ lửng — dời theo từng pixel, không kéo méo hình.

### Khung hình nhân vật
- Mọi người và quái có khung đứng thở, đi (đổi theo quãng đường), đánh theo từng kiểu vũ khí (chém, đâm, kéo cung, giơ gậy) và chết (khuỵu, ngã, nằm rồi tan lốm đốm); vũ khí bám theo tay. Dân làng vung rìu / cuốc / hái đúng nhịp tiếng, ôm đồ khi khuân. Boss giữ khung gồng trong lúc cảnh báo.

### Cài đặt & hiệu năng
- Cài đặt **Đồ họa: Đầy đủ / Nhẹ**. Nhẹ tắt bụi cỏ, sương sát đất, hạt bay, bớt đèn đêm và giảm độ phân giải — cho máy yếu (giảm ~25% thời gian vẽ trong đo bằng CPU).
- Biên dịch sẵn mọi shader lúc vào ván: hết giật khung hình lần đầu đêm xuống.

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
