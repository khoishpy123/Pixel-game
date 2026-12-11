# Luật Gameplay — Làng Rêu Tinh Thạch

Tách từ `CLAUDE.md` mục 5. **Đọc phần liên quan trước khi sửa / thêm tính năng gameplay.** Mọi con số dưới đây chỉ là giá trị mặc định của `src/config.js`. Số đo thử và ghi chú "cân bằng để sau" ở `docs/balance.md`; điểm thiết kế còn mở (nếu có) ở `docs/decisions.md`. Toàn bộ số TẠM cũ đã chốt ngày 2026-12-08 (bảng ở cuối file).

## Lính, Trưởng làng & đồ mang theo

- **Cơ chế Lính Ngã & Hồi Sinh:** Khi lính về `0 HP`, lính **chết** (trạng thái `DEAD`), rời khỏi đội hình và **không tự hồi lại**.
  - Chỉ hồi sinh được bằng **vật phẩm hồi sinh** (rèn tại Lò Rèn Tinh Thạch, hoặc rơi từ Rương Chiến Lợi Phẩm / Rương Sương Mù / Boss).
  - Lính chết **giữ nguyên Sao và trang bị**; hồi sinh xong trở lại đúng như trước khi ngã.
  - Lính chết vẫn là thành viên của làng, nên vẫn chiếm 1 chỗ dân số.
  - Hồi sinh **chỉ thực hiện tại Đài Tinh Thạch Gốc** (dùng vật phẩm ở Đài, lính xuất hiện cạnh Đài). **Không hồi sinh được trong khi Fog Raid đang diễn ra** — nút hồi sinh bị khóa đến khi đợt tấn công kết thúc.
- **Trưởng Làng tự đánh thường** (tia ngắn từ gậy tinh thể) vào mục tiêu ưu tiên, không thì quái gần nhất trong tầm. Chiêu chủ động để milestone sau.
- **Trưởng Làng ngất (không chết):** khi về `0 HP`, ông ngất tại chỗ; quái thôi nhắm ông; cả đội rút về quanh Đài; mất `50%` **đồ đang mang theo**; sau `5 giây` tỉnh lại cạnh Đài với `50% HP`.
- **Đồ mang theo & Kho:** đồ quái rơi vào túi Trưởng làng (*mang theo*), tự cất vào *kho* của làng khi ông đứng trong `4 m` quanh Đài. Ngất chỉ làm mất đồ mang theo; kho chỉ bị mất khi Soft-Fail trong Fog Raid.
- **Chế độ đội hình Bám sát / Trấn giữ** (phím `H` hoặc nút *Đội hình* cạnh khung Tù Và, số ở `SQUAD.hold`):
  - **Bám sát** (mặc định): đội xếp bán nguyệt sau lưng Trưởng làng, đánh quái trong `8 m` quanh ông, bỏ đuổi khi mục tiêu cách ông quá `14 m`.
  - **Trấn giữ:** neo tại tâm đội hình lúc bấm (`holdAnchor`). Đội đứng quanh điểm neo: hàng trước (cận chiến) cách `1.6 m` về phía ngoài, quay mặt ra xa Đài (phía quái tràn tới), hàng sau (đánh xa) lùi vào trong `1.4 m`; điểm neo sát Đài (`< 3 m`) thì quay theo hướng Trưởng làng đang nhìn. Lính lao ra đánh quái vào trong `5 m` quanh điểm neo, bỏ khi mục tiêu ra quá `8 m` rồi quay về chốt; **không theo Trưởng làng** khi ông đi chỗ khác (đứng xa ông thì mất Vòng Hào Quang).
  - Đang Trấn giữ, **chuột phải lên mặt đất** (cách Trưởng làng `≤ 14 m`, như mục tiêu ưu tiên) dời điểm neo tới đó; điểm rơi vào vành đá thì đẩy ra chỗ trống gần nhất. Chuột phải lên quái vẫn là mục tiêu ưu tiên: lính đánh xong thì về chốt.
  - Về **Bám sát** khi bấm `H` / nút lần nữa, thổi **Tù Và**, hoặc Trưởng làng **ngất** (đội rút về Đài như cũ). Không có lính nào trong đội hình (còn sống) thì không Trấn giữ được. Lính tuần tra không bị ảnh hưởng.
  - Chế độ và điểm neo được lưu trong save (`saveVersion 7`).

## Bản đồ, vành đá & phòng thủ

- **Bản đồ & vùng sương:** bản đồ `200×200 m`, 4 vùng đồng tâm quanh Đài: Vùng 0 Thung Lũng (bán kính `0–25 m`, luôn sáng), Vùng 1 Rừng Bóng Râm (`25–50`), Vùng 2 Hang Đá (`50–75`), Vùng 3 Lõi Rừng Sương Tím (`75–100`, gồm cả 4 góc bản đồ).
  - Vùng 1–3 mỗi vùng chia **4 khu** theo góc phần tư (Đông Bắc, Tây Bắc, Tây Nam, Đông Nam) → **12 khu**, mỗi khu có **1 trại quái + 1 Bệ Đá Cổ** ở giữa khu. Quái trại mạnh dần theo vùng.
  - **Vào sương tự do**, nhưng sương che mọi thứ ngoài bán kính `10 m` quanh Trưởng làng (quái ngoài tầm bị ẩn). Không mất máu.
- **Vành đá & 4 cửa ngõ (M4):** vành đá tự nhiên bao Vùng 0 ở bán kính `25 m`, bám lưới `2 m` (số ở `RING`), có **4 cửa rộng `6 m` (3 ô)** ở Bắc / Đông / Nam / Tây.
  - Ô đá là ô có tâm cách Đài `23.5–26.5 m` (104 ô, mỗi ô `1–2` tảng). Cửa gồm 3 ô lệch `-1 m` theo trục ngang, vì lưới `2 m` không có ô nào nằm giữa trục.
  - **Mọi đơn vị** (Trưởng làng, lính, dân làng, quái) bị đá chặn và chỉ qua được 4 cửa. Đơn vị tự tìm đường: trong làng đi thẳng tới cửa, ngoài làng đi vòng theo mép ngoài vành đá tới cửa cho quãng đường ngắn nhất.
  - Không xây công trình lên ô vành đá hay ô cửa. Vành đá vẽ thành **Tường Đá Xếp Phủ Rêu** (3 biến thể: tường chính, tường mẻ có tinh thạch, đoạn cọc gỗ xám — cọc gỗ chỉ đặt xa cửa để không lẫn với Hàng Rào), mỗi ô đá 1 mảnh, mỗi biến thể 1 `InstancedMesh`, không đổ bóng thật (vệt bóng tiếp đất vẽ sẵn); 2 mép mỗi cửa có **Trụ Đá Cổng** gắn tinh thạch lam phát sáng (đêm tỏa vũng sáng + Bloom). Chỉ là hình vẽ: va chạm vẫn theo ô đá; không mọc cây trên vành đá và lối vào cửa.
  - **Suối & cầu gỗ (sau 1.3):** một dòng suối nhỏ từ mạch nước góc Đông Bắc làng chảy vòng qua góc Đông Nam, luồn dưới tường ra ngoài phía Tây Nam; cắt đường Đông và đường Nam ở 2 **cầu gỗ**. Chỉ là hình vẽ trên mặt đất: mọi đơn vị lội qua được, không đổi va chạm / đường đi. **Không xây công trình đè lên nước hay bờ suối** (thêm lề `STREAM.buildClear`). Công trình đã xây ở đó từ save cũ vẫn giữ nguyên (nằm đè lên nước).
  - **Cột Đèn Lồng Gỗ (sau 1.3):** dọc 4 đường mòn trong làng và 2 đầu mỗi cầu, tự sáng dần từ chiều sang đêm (vũng sáng vàng ấm + Bloom như đèn lồng cửa). Chỉ trang trí, không chọn được.
  - **Hàng Rào Gỗ Đá** (Đợt 4B): mỗi cửa dựng được **1 rào bịt trọn cửa** (3 ô), tối đa 4 rào, giá `25 Gỗ Sồi + 25 Đá Rêu`; bấm `B`, bóng xây tự bám vào cửa gần con trỏ. Cọc rào không đổ bóng.
    - Chỉ chặn **quái Fog Raid đang tấn công**. Phe ta (Trưởng làng, lính, dân làng), quái thường và quái đang rút lui sau Soft-Fail đi xuyên qua rào.
    - Cửa của quái bị bịt mà còn cửa mở trong `75 m` đường vòng → đi vòng theo mép ngoài vành đá tới cửa mở gần nhất (cửa kề bên cách khoảng `51 m` → đi vòng; chỉ còn cửa đối diện, khoảng `98 m` → đập rào). Bịt cả 4 cửa hoặc đường vòng quá ngưỡng → đứng ở mặt ngoài rào mà đập, dàn ngang `±2.6 m` trước mặt rào.
    - Quái bị kéo ra đánh phe ta ở ngoài vành đá thì khi quay về đánh Đài sẽ quyết định lại "đi vòng hay đập rào" từ chỗ đứng mới.
    - Máu rào theo **cấp quái raid** (D6): `400 HP` × `hpMul` của vùng đó → V1 `400`, V2 `680`, V3 `1040` (`fenceMaxHp()`). Rào dựng mới thì đầy máu; khi lên cấp (thắp đủ trụ vùng mới) máu tối đa tăng ngay, phần thiếu tự hồi dần; khi xuống cấp (Soft-Fail tắt trụ) máu bị cắt về mức mới. Giáp `0`. Ngoài lúc raid (kể cả 60 giây báo động) tự hồi `2% MaxHP/giây`. Về `0 HP` thì **vỡ hẳn**, cửa mở lại; muốn bịt lại phải xây lại đủ giá.
    - **Không dựng rào trong lúc Fog Raid** (kể cả xây lại); trong 60 giây báo động vẫn dựng được. Các công trình khác, kể cả Chòi Canh, vẫn xây được lúc raid.
    - *Số đo & cân bằng để sau: `docs/balance.md` › Hàng Rào Gỗ Đá.*
- **Chòi Canh Tinh Thể (Đợt 4B):** xây tự do theo lưới 1 ô (Vùng 0 hoặc khu đã thắp trụ), tối đa 4 chòi, giá `30 Gỗ Sồi + 25 Đá Rêu`. Tự bắn tia vào **mọi quái trừ Boss** gần nhất trong tầm `9 m`, nhịp `1.5 s`, sát thương gốc `8` (kể cả bọ lang thang Vùng 0); đồ rơi từ quái do chòi hạ vào **thẳng kho**. Chòi không có HP, quái raid bỏ qua chòi.
  - Không bắn quái đang bị sương che (cùng luật ẩn quái), đang ngủ đông hoặc đang rút lui. **Không bắn Boss** (kể cả bắn lan), để không xây chòi cạnh hang mà "nuôi" Golem lấy Mảnh. Không chí mạng. Chòi hạ quái gần Trưởng làng vẫn gây hit-stop / rung như mọi đòn kết liễu trong `FX.feelRange`.
  - **Lõi 4 bậc như vũ khí:** mới xây là lõi **Gỗ Sồi** (bắn đơn) → **Đồng Đỏ** (mạnh hơn) → **Lam Thạch** (bắn lan `2 m`, quái quanh mục tiêu nhận `60%`) → **Hổ Phách** (giữ bắn lan, thêm làm chậm `35%` trong `2 s`). Sát thương nhân `damageMul` của `WEAPON_TIERS` (`×1 / ×1.25 / ×1.55 / ×1.9`), lõi phát sáng theo màu bậc.
  - **Nâng riêng từng chòi** bằng nút trên thẻ chòi, bấm từ xa được, không cần Lò Rèn. Chi phí như rèn vũ khí: bậc 2 `12 Đồng Đỏ + 10 Gỗ`; bậc 3 `12 Lam Thạch + 6 Đồng Đỏ + 1 Mảnh`; bậc 4 `12 Hổ Phách + 6 Lam Thạch + 2 Mảnh` (4 chòi bậc 4 = `12` Mảnh).

## Quái vật trại & AI chống thả diều (sau 1.3)

*Người dùng chốt 2026-12-09 ("Làm bản đã chỉnh"). Số TẠM, ở `ENTITIES` (5 loại mới) và `MONSTER` trong `config.js`.*

- **Đội hình trại theo vùng** (`ZONE_MONSTERS[vùng].camp`, Bọ Chúa giữ nguyên): Vùng 1 `Bọ Rêu, Nhện Phun Tơ, Bọ Rêu`; Vùng 2 `Bọ Rêu, Dơi Sóng Âm, Bọ Rêu, Bọ Nổ Lam Thạch`; Vùng 3 `Bọ Rêu, Sát Thủ Sương Tím, Pháp Sư Sương Mù, Sát Thủ Sương Tím, Bọ Rêu`. Quái mới thay Bọ Rêu 1:1 nên cỡ trại không đổi. Máu / sát thương nhân `hpMul` / `dmgMul` của vùng như quái khác; Bọ Nổ, Sát Thủ, Pháp Sư giữ màu riêng (`zoneTint: false`). Đồ rơi như Bọ Rêu; tự nổ thì không rơi gì.
- **Nhện Phun Tơ** (đánh xa): `45` máu, `4` sát thương mỗi `1.8 s`, tầm `6.5 m`. Đứng cách mục tiêu `4.5–4.9 m` mà bắn; bị áp sát dưới `4.5 m` thì lùi (quái trại chỉ lùi khi chỗ lùi còn cách mép dây xích `≥ 2 m`). Tơ trúng thì **làm chậm phe ta** `35%` trong `2.5 s` (Trưởng làng lẫn lính; trúng lại thì làm mới thời gian, không cộng dồn).
- **Dơi Sóng Âm** (áp sát): `40` máu, `4` sát thương mỗi `1.0 s`, `4.8 m/s`. Mục tiêu trong `6 m` thì **vồ** `4.5 m` trong `0.2 s` (hồi `5 s`).
- **Bọ Nổ Lam Thạch** (tự nổ): `50` máu, `3 m/s`. Còn dưới `25%` máu hoặc cách mục tiêu `≤ 1.5 m` thì đứng **gồng `1 s`** (vòng đỏ bán kính `1.8 m` dưới đất, tinh thể sáng trắng) rồi nổ: `18` sát thương cho mọi phe ta trong vòng (qua Giáp và khiên Tù Và, Giày Lướt né được), quái raid đang đánh Đài / Hàng Rào thì nổ trúng luôn công trình đó. Nổ xong thì chết, không rơi đồ, không hit-stop. **Bị hạ hoặc bị choáng lúc gồng thì không nổ.**
- **Sát Thủ Sương Tím** (sát thủ): `45` máu, `6` sát thương mỗi `1.2 s`, `4.2 m/s`. Chọn Trưởng làng hoặc lính hàng sau gần nhất trong tầm phát hiện (không có mới đánh người gần nhất). Khiêu khích lan của Vệ Binh không kéo được, trừ khi chính nó là mục tiêu của đòn Vệ Binh.
- **Pháp Sư Sương Mù** (hỗ trợ): `50` máu, `6` sát thương mỗi `2 s`, tầm `7 m`, giữ khoảng cách `5 m` như Nhện. Đang giao chiến thì mỗi `5 s` hồi `12%` máu và cộng `1` Giáp trong `4 s` (**không cộng dồn**) cho quái khác trong `4 m`; **không hồi Boss, không tự hồi**.
- **Làm chậm phe ta:** tơ Nhện là hiệu ứng khống chế duy nhất lên phe ta ngoài cú đập đất của Golem. Lúc Giày Lướt miễn nhiễm thì không bị chậm; khiên Tù Và **không** chặn chậm.
- **AI chống thả diều** (mọi quái thường, không áp cho Boss):
  - **Hồi máu khi về trại:** quái trại bị kéo quá dây xích `14 m`, trên đường quay về hồi `20% MaxHP/giây` (Boss vốn hồi đầy khi về hang).
  - **Bọc sườn:** từ `2` quái cận chiến cùng nhắm 1 mục tiêu thì đi lệch `±28°` luân phiên, cách mục tiêu dưới `2 m` mới đi thẳng. Không bọc sườn khi đánh Đài hoặc khi quái và mục tiêu ở hai phía vành đá.
  - **Lao nhanh:** quái cận chiến vào trong `3 m` tới mục tiêu thì tốc độ `×1.45` trong `0.35 s` (hồi `4 s`).

## Boss

- **Tiểu Boss Golem Đá (Đợt 4C):** **1 hang riêng** ở Vùng 2 phía Bắc, cách Đài `62 m`, lệch `3 m` về Tây Bắc (trục Bắc là ranh giới 2 khu) → sương che Golem theo khu **Hang Đá · Tây Bắc**. Là thử thách tùy chọn: không thuộc trại nào, không chặn thắp trụ.
  - Chỉ số (ở `ENTITIES.stoneGolem` + `GOLEM`): `1200 HP`, Giáp `4`, đấm `16` mỗi `2 s` (tầm `1.9 m`), tốc độ `2.6 m/s`, phát hiện `8 m`, kháng choáng `50%` như mọi Boss.
  - **Đập đất:** cú đầu sau `4 s` giao chiến, sau đó mỗi `8 s`, chỉ khi có đồng minh trong vòng (không thì chờ). Gồng `1.5 s`: **vòng đỏ bán kính `4 m`** hiện tại chỗ Golem đứng, Golem đứng yên và không đấm. Hết giờ thì mọi đồng minh còn trong vòng nhận `35` sát thương (qua Giáp và khiên Tù Và) rồi bị đẩy lùi `3 m`. Né bằng cách chạy ra khỏi vòng hoặc dùng Tù Và. **Bị choáng thì hủy cú đập đang gồng**, hồi chiêu đếm lại từ đầu.
  - **Dây xích `14 m` quanh hang:** đuổi quá thì quay về, tới hang thì **hồi đầy máu**, cú đập đếm lại. Trong lúc quay về không phản đòn (như quái thường). Mục tiêu chết / ngất mà Golem còn trong dây xích → **chuyển sang đồng minh gần nhất trong `14 m`**, không về hang giữa trận; chỉ về khi không còn ai.
  - **Ngủ đông riêng** theo khoảng cách từ Trưởng làng tới hang (ngưỡng `CULLING`), không bao giờ ngủ khi đang có mục tiêu, đang về hang hoặc đang gồng. Đồng hồ hồi sinh vẫn chạy khi ngủ đông.
  - **Hồi lại sau `10 phút`** tại hang. Lần hạ đầu rơi `2` Mảnh Bản Vẽ + `8–12` Lam Thạch + `1` Tinh Thạch Hồi Sinh; các lần sau `1` Mảnh + `8–12` Lam Thạch, Tinh Thạch `25%`. Mảnh và Tinh Thạch vào túi vật phẩm, Lam Thạch vào đồ mang theo.
  - Không liên quan tới Fog Raid: không tính vào điều kiện thắng; quái raid không nhắm Golem, Golem chỉ đánh phe ta.
  - *Số đo & cân bằng để sau: `docs/balance.md` › Tiểu Boss Golem Đá.*
- **Boss Vùng Cổ Thụ Hắc Ám (M4):** **1 hang riêng** ở Vùng 3 phía Nam, tại `(3, 86)` — lệch `3 m` về Đông vì trục Nam là ranh giới 2 khu → sương che Boss theo khu **Lõi Rừng Sương Tím · Đông Nam**. Không thuộc trại nào, không chặn thắp trụ, không liên quan Fog Raid (như Golem). Chung luật Boss với Golem: kháng choáng `50%`, Chòi Canh không bắn, ngủ đông riêng, dây xích `16 m` (đổi sang đồng minh gần nhất trong dây xích khi mục tiêu chết / ngất, về hang thì hồi đầy máu).
  - Chỉ số (ở `ENTITIES.ancientTree` + `ANCIENT_TREE`): `2600 HP`, Giáp `5`, quất rễ `22` mỗi `2.2 s` (tầm `2.4 m`), tốc độ `1.8 m/s`, phát hiện `9 m`.
  - **Tia quét hình quạt:** cú đầu sau `6 s` giao chiến, sau đó mỗi `10 s`. Chỉ bắt đầu gồng khi mục tiêu ở trong tầm quạt `9 m`; **hướng quạt khóa ngay lúc bắt đầu gồng** (về phía mục tiêu). Gồng `1.5 s`: **quạt tím** rộng `70°`, dài `9 m` hiện trên đất, Boss đứng yên. Hết giờ thì mọi đồng minh trong quạt nhận `30` sát thương (qua Giáp và khiên Tù Và), không đẩy lùi. Né bằng cách ra khỏi quạt hoặc dùng Tù Và. **Bị choáng thì hủy tia đang gồng**, hồi chiêu đếm lại.
  - **Gọi bọ theo mốc máu:** máu tụt qua `75%`, `50%`, `25%` thì gọi `3` bọ (chỉ số trại Vùng 3) quanh Boss trong `2.5 m`, nhắm luôn mục tiêu của Boss. Mỗi mốc gọi đúng 1 lần; một đòn tụt qua nhiều mốc thì gọi đủ các lượt (vd. 2 mốc → `6` bọ).
  - **Bọ triệu hồi không rơi đồ và không hồi lại.** Boss chết hoặc về hang thì mọi bọ của nó biến mất; về hang thì các mốc máu đếm lại từ đầu.
  - **Hạ 1 lần là xong**, không hồi lại. Rơi `3` Mảnh Bản Vẽ + `1` **Lõi Cổ Thụ** + `2` Tinh Thạch Hồi Sinh (vào túi vật phẩm) + `10–15` Hổ Phách (vào đồ mang theo). Hạ Boss mở khóa chế độ *Thách Thức Sương Đêm* (xem mục dưới).
- **Khảm Lõi Cổ Thụ:** hàng **"Khảm Lõi Cổ Thụ"** trên bảng Lò Rèn (hiện khi đang có Lõi hoặc đã khảm), cần làng có Lò Rèn + Áo Choàng Chỉ Huy **bậc 4**, tốn `1` Lõi, không tốn gì thêm. Khảm 1 lần là vĩnh viễn (`state.cloakCore`): đội hình tối đa `10` lính, lính tuần tra tuyển sớm nhất tự vào chỗ mới.

## Fog Raid & Soft-Fail

- **Áp Lực Sương (M4):** giữ `0%` cho tới khi thắp Trụ Ánh Sáng đầu tiên. Từ đó tăng đều, đầy `100%` sau `480 giây` ở mức gốc; mỗi trụ đang sáng tăng tốc độ đầy thêm `12%`, kể cả trụ đầu tiên (1 trụ → đầy sau khoảng `429 s`; Soft-Fail tắt trụ thì chậm lại). Áp lực đứng yên trong lúc báo động / raid.
  - **Đầy 100% → báo động `60 giây`:** tiếng tù và trầm + **Mũi Tên Đỏ** nhấp nhô ở `1–3` cửa quái sắp tràn vào (đợt 1: 1 cửa, đợt 2–3: 2, đợt 4+: 3). Hết giờ thì quái xuất hiện ngoài các cửa đó và tràn vào. Mũi Tên Đỏ vẫn hiện suốt lúc raid.
  - **Quái mỗi đợt:** `4 + 2×(đợt−1)` bọ (tối đa `16`) + `⌊đợt/2⌋` Bọ Chúa (tối đa `4`; raid cấp Vùng 3 tối đa `3`, `RAID.lordCapByLevel`, số tạm). **Cấp quái theo tiến trình:** quái raid dùng chỉ số trại của **vùng cao nhất có ít nhất `2` Trụ Ánh Sáng đang sáng** (`RAID.levelMinLitTowers`, chốt ở D6: thắp trụ đầu tiên của vùng mới chưa làm raid lên cấp; trụ Tắt sau Soft-Fail không tính; không vùng nào đủ thì Vùng 1, `RAID.minLevel`). Số quái vẫn tăng theo đợt. **Quái mới thay một phần bọ** theo cấp raid (`RAID.mixByLevel`, tổng số không đổi): cấp 1 chỉ có Nhện Phun Tơ; cấp 2 thêm Dơi Sóng Âm, Bọ Nổ Lam Thạch; cấp 3 đủ 5 loại; quái mới từ đợt `2` (Pháp Sư từ đợt `3`). Mỗi loại chiếm một tỉ lệ số bọ có trần riêng; ví dụ đợt 8 cấp 3: `9` Bọ Rêu, `1` Nhện, `1` Dơi, `1` Bọ Nổ, `3` Sát Thủ, `1` Pháp Sư + Bọ Chúa. Quái xuất hiện cách Đài `34 m` ngoài cửa, mỗi cửa ra 1 con mỗi `1.2 s`; Bọ Chúa ra sau cùng. Quái chia đều các cửa, cửa đầu nhận phần dư.
  - *Số đo & cân bằng để sau: `docs/balance.md` › Áp Lực Sương & Fog Raid.*
  - Kết thúc raid (thắng hoặc Soft-Fail): áp lực về `0%`, sang đợt kế tiếp với nhiều quái hơn (cấp quái theo vùng đã thắp, không theo số đợt). **Thua Soft-Fail vẫn tăng số đợt** (đã chốt ở audit vòng 2).
- **Mục tiêu của quái Fog Raid:** tiến về Đài Tinh Thạch Gốc; gặp Trưởng làng hoặc lính (trong đội lẫn tuần tra) trong tầm phát hiện thì quay sang đánh, Vệ Binh vẫn khiêu khích được; đuổi quá `10 m` thì quay lại đánh Đài, đứng cách tâm Đài `2.4 m` để đánh.
  - **Chống thả diều (D6):** vừa bỏ đuổi thì quái **phớt lờ phe ta `6 s`** (`RAID.reaggroDelay`), đi thẳng về Đài; hết giờ mới phát hiện lại. Khiêu khích của Vệ Binh vẫn kéo được quái trong lúc phớt lờ.
  - *Số đo: `docs/balance.md` › Mục tiêu của quái Fog Raid (thả diều).*
  - Quái raid vẫn bị sương che như quái thường, tới khi vào khu đã sáng hoặc vào tầm nhìn `10 m`. Đồ rơi từ quái raid vào **thẳng kho**, ai hạ cũng vậy.
  - **Bỏ qua mọi công trình làng** (Nhà Gỗ, Vườn Nấm, Trại Khai Thác, Trại Huấn Luyện, Lò Rèn, Chòi Canh), trừ Hàng Rào khi bị bịt kín cả 4 cửa (4B).
  - **Dân làng trú ẩn:** raid bắt đầu thì mọi dân bỏ việc dở về trú quanh Đài, quái không nhắm, và dân được hồi máu như khi nghỉ. Raid xong thì dân quay lại điểm khai thác cũ; dân ở mỏ thuộc khu vừa bị sương phủ lại thì về nhàn rỗi.
  - Quái raid không ngủ đông, không hồi lại. Thủ thắng (hạ hết quái của đợt) → **Rương Sương Mù** xuất hiện cạnh Đài, mở ngay được (kênh như rương thường, không cần dọn trại).
    - Rương chứa `1` Mảnh Bản Vẽ + `2–4` Đồng Đỏ, `50%` thêm `1–3` Lam Thạch, `25%` thêm 1 Tinh Thạch Hồi Sinh.
    - Rương chưa mở thì vẫn giữ lại. Thắng nhiều lần thì các rương xếp vòng quanh Đài.
  - Raid bắt đầu thì ngắt kênh thắp trụ đang chạy. Kênh khai thác, mở rương và phá lồng vẫn chạy tiếp.
  - Ngoài lúc raid, Đài tự hồi `2% MaxHP/giây`.
- **Cơ chế Thua mềm (Soft-Fail) trong Fog Raid:** Đài Tinh Thạch Gốc **không bao giờ bị phá hủy**. Khi quái đánh Đài về `0 HP`:
  - Đợt Fog Raid kết thúc ngay, toàn bộ quái rút lui; Đài tự hồi về `50% HP`. Quái đang rút không đánh và không bị nhắm, đi ra ngoài cửa, sau `12 s` thì biến mất.
  - Làng mất `20%` tài nguyên đang trữ trong kho.
  - **Trụ Ánh Sáng đang sáng gần cửa có nhiều quái nhất của đợt đó chuyển sang `Tắt` (Deactivated)**, sương phủ lại khu đó. "Cửa có nhiều quái nhất" tính theo cửa xuất phát, kể cả khi quái đã đi vòng sang cửa khác vì Hàng Rào. Chưa có trụ nào sáng thì chỉ mất `20%` kho. Trụ **không tự bật lại theo thời gian**.
  - Công trình trong khu bị phủ lại vẫn giữ nguyên, nhưng không xây mới ở đó tới khi thắp lại; dân ở mỏ của khu đó về nhàn rỗi ở Đài.
  - **Thắp lại:** bệ trụ và cột đá vẫn còn. Sau khi raid kết thúc, Trưởng làng đến trụ, bấm tương tác và đứng kênh năng lượng `3 giây` để thắp lại, đẩy lùi sương. **Không phải đánh lại trại.** Đang có raid thì không thắp / thắp lại được.
    - **Chi phí cố định `20 Gỗ Sồi + 15 Đá Rêu`** — không bao giờ dùng Đồng Đỏ / Lam Thạch / Hổ Phách. Gỗ Sồi và Đá Rêu luôn tái sinh định kỳ ở Vùng 0, nên người chơi không thể bị kẹt tiến trình.
    - Tài nguyên chỉ bị trừ khi thanh kênh **hoàn tất 100%**; bị ngắt giữa chừng thì không mất gì.
    - Thanh kênh **reset về 0** khi Trưởng làng di chuyển hoặc **mất HP thật**. Nếu khiên của Tù Và hấp thụ hết sát thương (HP không giảm) thì vẫn kênh tiếp.

## Thách Thức Sương Đêm (chế độ vô tận)

*Luật chính chốt 2026-12-08 (tự bật ở Đài, thua bị Soft-Fail). Số TẠM, ở `CHALLENGE` trong `config.js`; điểm cần chốt ở `docs/decisions.md`.*

- **Mở khóa** khi đã hạ Boss Cổ Thụ Hắc Ám (Boss có cờ `unlocks`). Bấm vào **Đài Tinh Thạch Gốc** → nút **Bắt đầu** trên thẻ Đài. Chỉ bắt đầu được khi Fog Raid thường không báo động / không diễn ra.
- **Trời đêm suốt thử thách:** ánh sáng và hiệu ứng ban đêm (quái `+20%` sát thương) luôn ở mức nửa đêm; đồng hồ ngày thật vẫn chạy, không báo đổi buổi. Kết thúc thì trở lại đúng giờ thật.
- **Đợt nối đợt:** báo động `30 s` trước đợt 1, sau mỗi đợt thắng nghỉ `20 s` rồi đợt kế tràn vào (Mũi Tên Đỏ, đếm ngược như raid thường). Số cửa: đợt 1 `2`, đợt 2–3 `3`, đợt 4+ cả `4` cửa.
  - Quái luôn dùng chỉ số trại **Vùng 3**. Mỗi đợt `6 + 2×(đợt−1)` bọ (tối đa `16`) + `1 + ⌊(đợt−1)/2⌋` Bọ Chúa (tối đa `4`). Quái mới trộn vào theo bảng của raid cấp 3. Thêm máu `+10%` và sát thương `+5%` mỗi đợt sau đợt 1, **không có trần** → mạnh dần mãi.
  - **Đợt mốc có Golem Đá dẫn đầu** (chốt 2026-12-09, `CHALLENGE.leader`): cứ đợt `4, 8, 12…` (cùng nhịp thưởng mốc), 1 **Golem Đá** ra trước tiên ở cửa đông quái nhất (cửa đầu trong thông báo). Chỉ số Golem ở hang (`1200` máu, không nhân theo vùng) nhân máu / sát thương theo đợt như quái thử thách khác; tiến về Đài như quái raid, **đập đất** khi có phe ta trong `4 m` (kể cả lúc đang đánh Đài). Golem chiếm `2` chỗ trong trần `20` quái: quá trần thì bớt bọ. Hạ thì rơi `3–5` Hổ Phách + `3–5` Lam Thạch + `8` Đá Rêu vào thẳng kho (không Mảnh Bản Vẽ), không hồi lại.
  - Mọi luật Fog Raid khác giữ nguyên: Hàng Rào, Chòi Canh, dân trú ẩn, khóa hồi sinh và không dựng rào **trong lúc đánh**. Giờ nghỉ tính như ngoài raid: hồi sinh, dựng rào, hồi máu ngoài giao tranh, Đài / rào tự hồi.
  - Áp Lực Sương của Fog Raid thường **đứng yên** suốt thử thách và trả về đúng mức cũ khi kết thúc; số đợt raid thường không đổi.
- **Thưởng mỗi đợt thắng** (vào thẳng kho / túi, không có Rương Sương Mù; cao hơn raid thường vì thua bị phạt): `3 + ⌊đợt/2⌋` Hổ Phách + `2 + ⌊đợt/3⌋` Lam Thạch; cứ `4` đợt thêm `1` Mảnh Bản Vẽ + `1` Tinh Thạch Hồi Sinh. Đồ quái rơi vẫn vào thẳng kho như raid thường.
- **Kết thúc:** Đài về `0 HP` → **phạt đúng như Soft-Fail**: quái rút lui, Đài hồi `50%`, mất `20%` kho, tắt Trụ Ánh Sáng đang sáng gần cửa đông quái nhất của đợt đó (thắp lại như thường). Số đợt Fog Raid thường không tăng. Hoặc bấm **Rút lui** trên thẻ Đài, chỉ được lúc nghỉ giữa 2 đợt, **không bị phạt**. Số đợt đã thắng so với **kỷ lục** (lưu trong save, hiện trên thẻ Đài và thông báo).

## Trụ Ánh Sáng, khai thác & hồi máu

- **Trụ Ánh Sáng:** dọn sạch trại của khu → bấm vào Bệ Đá Cổ (đứng trong `3.5 m`) → trả **`40 Gỗ Sồi + 30 Đá Rêu` từ kho** → kênh `3 giây` (cùng luật ngắt như thắp lại) → trụ sáng, sương cả khu tan (chỉ phủ lại khi Soft-Fail tắt trụ). Tài nguyên chỉ trừ khi kênh xong 100%.
- **Khai thác điểm tài nguyên Vùng 0:** Trưởng làng bấm chuột trái vào điểm Gỗ Sồi / Đá Rêu khi đứng trong `3 m` → kênh `2 giây` → `+5` vào **đồ mang theo** (cất kho khi về Đài). Điểm Đá giữ tối đa `20`, hồi `1` mỗi `15 giây`; điểm Gỗ giữ tối đa `30`, hồi `1` mỗi `10 giây` (TẠM — xây dựng tốn Gỗ nhiều hơn Đá, còn quái chỉ rơi Đá). Kênh bị ngắt khi di chuyển hoặc mất HP thật.
  - **Làm nổi bật (chỉ hình ảnh):** điểm khai thác còn hàng mà Trưởng làng khai thác được (mỏ phải đã thắp trụ) hiện viền pixel vàng nhạt khi Trưởng làng đứng trong `5 m`; trong tầm khai thác `3 m` viền đậm hơn và lóe đốm lấp lánh. Viền thở nhẹ, đêm sáng hơn. Điểm cạn xám đi, không có viền. Radar có ô nhỏ màu theo tài nguyên cho mọi điểm khai thác không bị sương che (cạn thì xám).
- **Vùng 0 có quái yếu lang thang** (Bọ Cánh Cứng Rêu) để tập đánh, hồi lại sau `30 s`; nhà của 3 con đặt ở các khoảng trống cách mọi điểm khai thác và đường dân đi ≥ `9 m`, đi loanh quanh `3 m`, để không quấy dân khuân vác; trại quái thật nằm trong vùng sương (Vùng 1–3) và **quái trại không hồi lại** — dọn xong là sạch.
- **Hồi máu ngoài giao tranh** (không áp dụng trong Fog Raid): sau `4 giây` không đánh và không bị đánh (khiên đỡ hết vẫn tính là bị đánh):
  - Trưởng Làng hồi miễn phí `5% MaxHP/giây`.
  - Lính hồi `8% MaxHP/giây` và trừ `2 Lương thực` trong **kho** mỗi khi một lính hồi đầy `100% HP`. Kho còn dưới `2` Lương thực thì lính hồi `4% MaxHP/giây` và không bị trừ.

## Làng: dân, mỏ, lồng, rương, xây dựng

- **Khởi đầu ván mới:** **2 dân làng nhàn rỗi** đứng ở Đài Tinh Thạch Gốc (dân số `2/2`), **0 lính**. Cờ `DEBUG_TEST_SQUAD` trong `config.js` (mặc định `false`) bật nhanh 4 lính + Áo Choàng bậc 2 để kiểm thử.
- **Dân số:** sức chứa sẵn có ở Đài `2`; mỗi **Nhà Gỗ Dân Làng** `+4`, xây tối đa `7 nhà` → **trần `30` dân** cho cả lính lẫn dân hậu phương.
- **Khai thác bằng khuân vác thật:** dân làng được phân công đi lại thật giữa điểm tài nguyên và **điểm tập kết gần nhất** (Đài Tinh Thạch Gốc hoặc **Trại Khai Thác & Kho**); khi quay về hiện icon nguyên liệu trên đầu, mỗi chuyến nộp **một mẻ cố định** vào kho.
  - **Giao việc:** chọn điểm khai thác → nút **`+ Giao`** / **`− Rút`** trên thẻ thông tin; `+` lấy dân nhàn rỗi gần nhất. Mỗi điểm có giới hạn số dân (`HAUL.maxWorkersPerNode`). Điểm cạn thì dân đứng chờ tái sinh, không nộp mẻ rỗng.
  - **Rùa Đá Thồ Hàng (sau 1.3):** bấm **Trại Khai Thác & Kho** → **Nuôi** (`30 Lương thực + 20 Gỗ`, tối đa `2` cả làng — `PACK_BEAST`, chốt 2026-12-11). Rùa **tự chọn tuyến**: điểm khai thác đang có dân khuân vác và xa điểm tập kết nhất (2 rùa ưu tiên 2 tuyến khác nhau), xét lại sau mỗi chuyến; không có tuyến thì loanh quanh Kho. Mỗi chuyến mang **gấp 3 dân** (`9`), đi chậm hơn dân (`2.6` so với `3.5 m/s`). Không tính dân số, không chiếm chỗ dân ở điểm (`+` / `−` không giao / rút rùa), không chiêu mộ thành lính. Như dân: bị đánh thì chạy về Đài nghỉ (không chết), Fog Raid thì trú quanh Đài. Có tên riêng, hiện ở nhóm *Thú thồ* trong Danh sách Nhân lực.
  - **Rút dân:** `−` ưu tiên rút người tay không. Rút người đang mang hàng thì người đó **nộp nốt mẻ đang mang** vào kho rồi mới nhàn rỗi (không mất mẻ; chốt 2026-12-08).
  - Dân đang chạy về / nghỉ ở Đài thì quái thôi nhắm và quay về nhà.
- **Mỏ quặng:** mỗi khu sương có **1 mỏ** đặt sẵn cạnh Bệ Đá Cổ — Vùng 1 **Đồng Đỏ**, Vùng 2 **Lam Thạch**, Vùng 3 **Hổ Phách**. Chỉ khai thác được (cả dân làng lẫn Trưởng làng) khi **khu đã thắp Trụ Ánh Sáng**; khu bị sương phủ lại thì dân ở mỏ đó tự thôi việc. Trưởng làng đào mỏ giống điểm Gỗ/Đá (kênh, vào đồ mang theo).
- **Lồng Giam Dân Làng:** mỗi khu sương có **1 lồng** cạnh Bệ Đá Cổ. **Dọn sạch trại quái của khu** → Trưởng làng đứng trong `3.5 m` bấm **Phá lồng** → kênh `2 giây` (cùng luật ngắt như thắp trụ) → cứu **`2` dân**, tự đi về Đài.
- **Rương Chiến Lợi Phẩm:** mỗi khu sương có **1 rương** lệch vào phía trong (hướng về làng) so với Bệ Đá Cổ. **Dọn sạch trại quái của khu** → Trưởng làng đứng trong `3.5 m` bấm **Mở rương** → kênh `1.5 giây` (cùng luật ngắt như thắp trụ) → nhận Mảnh Bản Vẽ (xem *Nguồn Mảnh Bản Vẽ*) + quặng của vùng, có cơ hội rơi Tinh Thạch Hồi Sinh. Rương mở xong thì biến mất.
  - **Vật phẩm** (Mảnh Bản Vẽ, Tinh Thạch Hồi Sinh) vào thẳng **túi vật phẩm** (`state.items`), không mất khi ngất; **quặng** vào **đồ mang theo** như đồ quái rơi.
- **Phế tích tái thiết (sau 1.3):** Vùng 1 có sẵn **4 phế tích**, mỗi khu 1 cái: **Tháp Canh Hoang** (Đông Bắc → Chòi Canh Tinh Thể), **Lò Rèn Cổ** (Tây Bắc → Lò Rèn Tinh Thạch), **Kho Thợ Mỏ Bỏ Hoang** (Tây Nam → Trại Khai Thác & Kho), **Nhà Dân Đổ Nát** (Đông Nam → Nhà Gỗ Dân Làng). Chỗ không bị sương che thì phế tích có **dấu `!` vàng nhấp nháy** trên đầu và chấm vàng nhấp nháy trên radar.
  - **Thắp Trụ Ánh Sáng của khu** → bấm phế tích → nút **Tái thiết**: trả **`60%` giá xây mới** (`RUINS.costMul`, **TẠM**, làm tròn từng loại: Lò Rèn `24 Gỗ / 24 Đá`, Chòi Canh `18 / 15`, Kho `18 / 12`, Nhà `12 / 6`) → công trình dựng xong **ngay** tại chỗ phế tích (không kênh). Ở xa (`> 4 m`) thì Trưởng làng tự đi tới rồi dựng.
  - Tính vào giới hạn số lượng như xây mới: đã có Lò Rèn thì Lò Rèn Cổ báo "Làng đã có Lò Rèn Tinh Thạch"; đủ 4 Chòi Canh / 7 Nhà cũng vậy. Phế tích chiếm đúng nền móng công trình sẽ dựng: không xây gì khác đè lên được.
  - **Đền Tinh Thạch Vỡ** (Vùng 2 · Hang Đá · Đông Nam): phế tích thứ 5, dựng lại thành **Đền Tinh Thạch** — công trình **chỉ có được bằng tái thiết** (không có trong bảng xây, tối đa 1). Giá cố định `60 Gỗ, 60 Đá, 10 Lam Thạch` (**TẠM**, `ENTITIES.ruinShrine.restoreCost`). Đền **kết tinh 1 Tinh Thạch Hồi Sinh mỗi `8 phút`**, giữ tối đa **`3` viên** (**TẠM**, trường `produces`); đầy thì ngừng tới khi nhận. Bấm Đền → **Nhận** (từ xa được) → vào túi vật phẩm.
  - Công trình dựng lại giống hệt công trình xây mới (Chòi Canh lõi bậc 1, Kho là điểm tập kết cho dân khuân vác ở mỏ gần đó). Fog Raid làm tắt trụ thì công trình vẫn đứng (như công trình xây mới trong khu đó).
- **Dân làng bị quái tấn công:** dân có HP và quái nhắm được, nhưng **không chết** (HP không xuống dưới `1`). Trúng đòn là bỏ việc chạy về Đài, nghỉ trong bán kính quanh Đài hồi đầy máu rồi tự quay lại việc cũ. Trong lúc chạy/nghỉ quái không nhắm dân đó.
- **Xây dựng bám lưới `2 m × 2 m`:** mọi công trình làng đặt tự do theo bước lưới `2 m` trên đất quang đãng (không đè điểm khai thác, Đài, Bệ Đá Cổ, công trình khác, phế tích, vành đá và cửa ngõ, suối và bờ suối) và **chỉ ở Vùng 0 hoặc khu đã thắp trụ**. Cây nằm trong chỗ đặt sẽ bị dọn. Ngoại lệ: **Trụ Ánh Sáng** chỉ dựng trên các **Bệ Đá Cổ** có sẵn trong vùng sương.
  - Mở bảng xây bằng phím `B`; chọn công trình thì bảng ẩn đi (chỉ còn dòng gợi ý ở đáy màn hình), bóng mờ xanh/đỏ bám lưới theo con trỏ; chuột trái đặt, chuột phải hoặc `Esc` hủy — đặt xong hoặc hủy đều đóng bảng. Chi phí trừ từ kho. Rê chuột vào một dòng của bảng hiện chú thích: công dụng, hiệu ứng / chỉ số (đọc từ `config.js`) và điều kiện xây (giá, phần còn thiếu, số đã xây / tối đa, chỗ đặt).
  - Công trình hiện có: **Nhà Gỗ Dân Làng** (tối đa 7), **Trại Khai Thác & Kho**, **Vườn Nấm**, **Lò Rèn Tinh Thạch** (tối đa 1), **Trại Huấn Luyện** (tối đa 1), **Hàng Rào Gỗ Đá** (tối đa 4, chỉ ở cửa ngõ), **Chòi Canh Tinh Thể** (tối đa 4). Giới hạn số lượng khai báo bằng trường `max` trong `BUILD.buildings`.
- **Lò Rèn Tinh Thạch:** người chơi tự xây bằng `B`; bấm vào Lò Rèn mở bảng rèn trên thẻ thông tin. **Rèn từ xa được** (không cần đứng gần), nhưng làng phải có Lò Rèn. Rèn được: vũ khí từng binh chủng (gồm cả gậy Trưởng làng) lên bậc kế tiếp, **Tinh Thạch Hồi Sinh**, và **Áo Choàng Chỉ Huy** (lên bậc nào tăng quân số đội hình bậc đó). Chi phí trừ từ kho (tài nguyên) và túi vật phẩm (Mảnh Bản Vẽ); công thức ở `FORGE` trong `config.js`.
- **Vườn Nấm (nguồn Lương thực):** vừa có **vườn tự nhiên** đặt sẵn ở Vùng 0, vừa **tự xây được**; hoạt động như điểm khai thác (khai thác được, nấm mọc lại theo thời gian). Vườn mới xây bắt đầu trống rồi mọc dần.

## Trang bị, huấn luyện & chiến đấu

- **Bậc vũ khí theo binh chủng:** lưu chung theo loại (`state.classWeaponTier[loại]`, bậc `1–4`, mặc định `1` = Gỗ Sồi; loại `chief` là gậy Trưởng làng). Rèn bậc mới ở Lò Rèn → **mọi lính hiện có và lính tuyển mới** của loại đó nhận ngay chỉ số và màu phát sáng mới. Sát thương đánh thường = gốc × `damageMul` của bậc, tính tập trung ở `damageOf()` (`state.js`).
- **Trại Huấn Luyện:** người chơi tự xây bằng `B`; bấm vào Trại mở bảng chiêu mộ 4 binh chủng. **Biên chế** lấy **dân nhàn rỗi** gần Trại nhất thành lính tại chỗ (dân số không đổi), tốn Lương thực; không còn dân nhàn rỗi thì báo, người chơi tự rút dân khỏi việc khuân vác. Lính mới nhận ngay bậc vũ khí của binh chủng.
- **Nâng Sao:** nút **Nâng Sao** trên thẻ lính (cần làng có Trại Huấn Luyện, bấm từ xa được, chỉ lính còn sống). Mỗi Sao trên `1★` cộng `TRAINING.statBonusPerStar` HP và sát thương, **nhân** với hệ số bậc vũ khí; phần HP tăng thêm được cộng ngay. Chi phí ở `TRAINING.starCost` (Lương thực; `3★→4★`, `4★→5★` cần thêm Mảnh Bản Vẽ). HP tối đa của lính luôn đọc qua `maxHpOf()` (đã tính Sao).
- **Giáp:** sát thương nhận vào = `max(1, sát thương − Giáp)`, trừ trước khiên Tù Và. Lính: Vệ Binh `3`, Kiếm Sĩ `1`, Cung Thủ `0`, Pháp Sư `0` (`armor` trong `ENTITIES`); Trưởng làng và dân làng `0`. Quái theo vùng (`MONSTER_ARMOR`): lang thang Vùng 0 `0`, trại Vùng 1/2/3 `1/2/3`, Bọ Chúa `+1`. Giáp bị giảm không xuống dưới `0`.
- **Chí mạng:** Trưởng làng và binh lính `5%` gây `×1.5` sát thương, số sát thương màu vàng; quái không chí mạng. Riêng **Kiếm Sĩ** `15%` (`5★`: `25%`) — khai báo `critChance` trong `ENTITIES` / `STAR_BREAKTHROUGHS`, đọc qua `critChanceOf()`.
- **Khiêu khích:** mỗi đòn đánh của Vệ Binh kéo mọi quái trong `2.5 m` (`5★`: `4 m`) sang đánh Vệ Binh, khóa mục tiêu `3 s`. Quái bị kéo quá xa nhà vẫn bỏ về.
- **Choáng:** quái đứng yên, không đánh, không di chuyển. Boss (M4) kháng `50%` thời gian choáng.
- **Đột phá Sao `3★` / `5★`** (số trong `STAR_BREAKTHROUGHS`, `config.js`) — đạt Sao là có, kỹ năng `3★` vẫn giữ ở `5★`; thẻ lính hiện mô tả kỹ năng đã mở:
  - *Vệ Binh:* `3★` đòn thứ 4 húc khiên gây choáng `1.2 s`; `5★` phản `25%` sát thương cận chiến (bỏ qua Giáp quái), bán kính khiêu khích `4 m`.
  - *Kiếm Sĩ:* `3★` đòn thứ 3 chém lan hình quạt `2.2 m` (góc `120°`), tối đa 3 quái kể cả mục tiêu chính; `5★` Huyết Kiếm: chí mạng `25%`, hồi máu bằng `25%` sát thương chí mạng gây ra.
  - *Cung Thủ:* `3★` bắn `2` mũi tên cùng lúc, mỗi mũi `65%` sát thương và bỏ qua `Math.floor(Giáp × 0.5)` của mục tiêu (mũi 2 nhắm quái khác trong tầm nếu có); `5★` tên xuyên tối đa `2` mục tiêu (quái kế tiếp trong `3 m` quanh chỗ trúng), `+25%` tầm bắn.
  - *Pháp Sư:* `3★` đòn trúng giảm `2` Giáp của quái trong `4 s`; `5★` cứ đòn thứ 3 phát sóng hồi `8%` MaxHP cho `3` đồng minh (kể cả Trưởng làng) thấp máu nhất trong `6 m`.
- **Luật phụ chiến đấu (đợt 3C):** Vệ Binh `1★` đã có khiêu khích `2.5 m`; mỗi quái trúng Chém Quạt nhận đủ sát thương và tính chí mạng riêng; Sóng Hồi Phục không trừ Lương thực; phản sát thương của Vệ Binh tính trên sát thương sau Giáp của Vệ Binh.
- **Quân số đội hình theo Áo Choàng Chỉ Huy:** bậc 1 (mặc định) `2` lính, bậc 2 `4`, bậc 3 `6`, bậc 4 `8`; khảm **Lõi Cổ Thụ** (rơi từ Boss Cổ Thụ Hắc Ám, khảm ở Lò Rèn khi Áo Choàng bậc 4) → tối đa `10`. Lính đã huấn luyện vượt quá số này **tuần tra quanh Đài Tinh Thạch Gốc**.
  - Mỗi lính có cờ `squad`. Lính mới tự vào đội nếu còn chỗ, không thì tuần tra; nút **Vào đội** / **Về tuần tra** trên thẻ lính để đổi tay. **Lính chết vẫn giữ chỗ trong đội**, hồi sinh xong quay lại đội. Nâng Áo Choàng thì lính tuần tra tuyển sớm nhất tự vào chỗ mới.
  - **Lính tuần tra** (số ở `PATROL`): đi loanh quanh trong Thung Lũng quanh Đài, chỉ đánh quái lọt vào Thung Lũng, bỏ khi quái chạy ra gần vành đá; **không** theo mục tiêu chuột phải, **không** bị Tù Và kéo về và không nhận khiên, không rút khi Trưởng làng ngất. Vẫn hồi máu ngoài giao tranh (vẫn trừ Lương thực). Đồ rơi từ quái do lính tuần tra hạ vào **thẳng kho**.
  - Hit-stop / rung / tiếng chết khi hạ quái chỉ bật nếu chỗ quái chết trong `FX.feelRange` quanh Trưởng làng.
  - Phá Lồng Giam khi dân số đã đầy: dân được cứu đứng chờ ở Đài, chưa giao việc hay biên chế được cho đến khi xây thêm Nhà Gỗ.

## Cổ Vật Tinh Thạch: kỹ năng Trưởng làng (sau 1.2)

*Người dùng chốt 2026-12-09 ("Gói đề xuất"). Số ở `RELICS` trong `config.js`.*

- **Rèn ở Lò Rèn** (mục *Cổ Vật Tinh Thạch* trên bảng Lò Rèn, cần làng có Lò Rèn, rèn từ xa được): mỗi Cổ Vật rèn **1 lần là vĩnh viễn** (`state.relics`). Đã rèn thì hiện nút kỹ năng có thanh hồi chiêu cạnh nút *Đội hình* (bấm nút = nhấn phím). Chưa rèn mà nhấn phím thì báo cần rèn.
- **Giày Lướt Tinh Thạch (`Q`)** — `10 Lam Thạch + 2 Mảnh Bản Vẽ`: Trưởng làng lướt `5.5 m` trong `0.18 s`, hồi chiêu `6 s`.
  - Hướng: theo `WASD` đang giữ (tính theo camera như khi đi); không giữ thì theo hướng con trỏ chuột trên mặt đất; chuột ngoài khung / sát chân thì theo hướng đang quay.
  - **Miễn nhiễm `0.3 s`** từ lúc bắt đầu lướt: không nhận sát thương (kể cả đòn đánh thường, cú đập Golem, tia quét Cổ Thụ) và **không bị đẩy lùi** bởi cú đập đất. Cũng **không bị làm chậm** bởi tơ Nhện Phun Tơ trong lúc miễn nhiễm. Ngoài tơ Nhện, game không có hiệu ứng khống chế nào khác lên phe ta (không có "Trói Rễ Gai").
  - Vành đá chặn, trượt dọc vách như khi đi bộ (không xuyên đá); Hàng Rào không chặn Trưởng làng (như khi đi). Lướt ngắt kênh (thắp trụ, khai thác, mở rương, phá lồng) như đi bộ; không đánh trong lúc lướt; không dùng được khi ngất.
- **Cọc Tiêu Hồi Phục (`E`)** — `10 Hổ Phách + 3 Mảnh Bản Vẽ`: cắm cọc tại chân Trưởng làng, đứng `6 s`, hồi chiêu `18 s`.
  - Phát **1 xung mỗi giây** (xung đầu ngay lúc cắm, tổng `6` xung), mỗi xung hồi `6% MaxHP` cho Trưởng làng và **mọi lính** (đội hình lẫn tuần tra) còn sống trong `4.5 m` quanh cọc → tối đa `36%` MaxHP mỗi lần dùng. Hồi được cả trong Fog Raid / Thách Thức (khác hồi máu ngoài giao tranh). Không hồi dân làng, không trừ Lương thực.
  - Cọc không phải thực thể: quái không đánh, không chặn đường, không lưu (tải save thì cọc đang cắm mất, hồi chiêu vẫn giữ).

## Lương thực & Mảnh Bản Vẽ

- **Lương thực (không trừ theo giây):** chỉ tiêu hao ở 3 việc:
  1. Biên chế dân thành lính: `20`.
  2. Nâng Sao: `30–120`.
  3. Lính hồi đầy máu ngoài giao tranh: `2 / lính` (xem luật *Hồi máu ngoài giao tranh*).
- **Nguồn Mảnh Bản Vẽ:** **Rương Chiến Lợi Phẩm** trong vùng sương (`1` mảnh ở Vùng 1–2, `2` mảnh ở Vùng 3), **Tiểu Boss Golem Đá** (`2` lần hạ đầu, `1` các lần sau), **Boss Cổ Thụ Hắc Ám** (`3`), **Rương Sương Mù** khi thủ thắng Fog Raid (`1`).
  - **Ngân sách (chốt ở audit vòng 2, giữ nguyên là mục tiêu dài hạn có chủ đích):** nâng tối đa mọi thứ cần `60` Mảnh (vũ khí 5 loại bậc 4 = `15`, Áo Choàng bậc 4 = `3`, 10 lính 5★ = `30`, 4 Chòi Canh bậc 4 = `12`). Nguồn một lần cho `21` (12 rương = `16`, Golem lần đầu `2`, Cổ Thụ `3`); `~39` còn lại farm từ Rương Sương Mù (`1` mỗi lần thắng raid) và Golem (`1` mỗi `10 phút`).
- **Mảnh Bản Vẽ** dùng để mở khóa:
  - Rèn trang bị bậc 3 (Lam Thạch) và bậc 4 (Hổ Phách) cho Trưởng làng và binh chủng.
  - Đột phá Sao `3★ → 4★` và `4★ → 5★` tại Trại Huấn Luyện.
  - Nâng lõi Chòi Canh Tinh Thể (riêng từng chòi): Đồng Đỏ → **Lam Thạch** (bắn lan) → **Hổ Phách** (bắn lan + làm chậm); bậc Lam Thạch và Hổ Phách cần Mảnh Bản Vẽ.

## Chu kỳ Ngày – Đêm

- **Giờ trong ngày (M4):** 1 ngày dài `600 s` (10 phút chơi), tính thẳng từ thời gian ván chơi nên tải save là đúng giờ cũ. Ván mới bắt đầu ban ngày, Ngày 1. Bốn buổi: **Bình minh → Ban ngày → Hoàng hôn → Đêm**; ngày đếm tăng lúc bình minh. Ban ngày hẳn khoảng `4,4` phút, đêm hẳn khoảng `2,8` phút, hai buổi chuyển tiếp mỗi buổi khoảng `1,2` phút.
  - HUD góc trái ghi `☀ Ngày 2 · Ban ngày` (về đêm thêm nhắc *"sương dâng nhanh, quái mạnh hơn"*); vào đêm và lúc bình minh có thông báo.
  - **Ánh sáng** đổi màu mượt giữa các buổi: nắng, ánh trời, màu nền, màu mây sương. Đêm tối xanh nhưng vẫn nhìn rõ lính và quái.
  - **Ban đêm phát sáng mạnh hơn:** Trụ Ánh Sáng đang thắp và lõi Chòi Canh phát sáng tới `×2.5`; Đài Tinh Thạch Gốc tỏa một quầng sáng xanh (đèn điểm cố định duy nhất, ban ngày tắt). Gậy Tinh Thạch của Trưởng làng tỏa vòng sáng `6 m` (chỉ hình ảnh, không đổi sương hay tầm nhìn) để đội vẫn rõ khi ra ngoài làng.
- **Hiệu ứng gameplay ban đêm** (tăng dần theo độ tối, đêm hẳn mới đủ mức):
  - **Áp Lực Sương** đầy nhanh hơn `×1.5` (nhân sau phần cộng theo số trụ).
  - **Quái gây thêm `20%` sát thương** (đòn thường, đập đất của Golem, tia quét của Cổ Thụ, cả khi đánh Đài / Hàng Rào), trước khi trừ Giáp. Chòi Canh và phe ta không đổi.
- *Số TẠM, chờ chốt: `docs/decisions.md` › Số tạm chu kỳ Ngày – Đêm.*

## Điều khiển

- **Điều khiển PC chuẩn:**
  - `WASD` / `Phím mũi tên`: Di chuyển Trưởng làng (đội hình tự động chạy theo dạng bán nguyệt, cận chiến hàng trước, đánh xa hàng sau). Hướng di chuyển tính theo `cameraYaw` (bấm `W` luôn là "đi lên màn hình").
  - `Chuột phải` lên quái: Chỉ định mục tiêu ưu tiên cho toàn đội dồn sát thương. Chỉ đặt được khi quái cách Trưởng làng ≤ `14 m` (xa hơn thì không đặt vòng cam, hiện thông báo *"Mục tiêu quá xa, hãy tiến lại gần hơn"*); mục tiêu tự hủy khi quái cách Trưởng làng quá `16 m` (tính từ Trưởng làng, không phải từ hang — Boss có dây xích `16 m` quanh hang vẫn theo luật này).
  - `Space`: Kích hoạt **Tù Và Triệu Tập** (kéo toàn đội lùi ngay về sát Trưởng làng + tạo lớp khiên hấp thụ sát thương cho **cả lính lẫn Trưởng làng**). Đang Trấn giữ thì đội bỏ chốt, về Bám sát.
  - `H`: đổi chế độ đội hình **Bám sát ↔ Trấn giữ** (xem «Lính, Trưởng làng & đồ mang theo»). `Chuột phải` lên mặt đất khi đang Trấn giữ: dời điểm neo.
  - **Radar** (góc trên phải, tròn `144 px`, phủ bán kính `100 m`): xoay theo camera (lên radar = lên màn hình, chữ B chỉ hướng Bắc). Khu chưa thắp trụ phủ sương tím (trừ `10 m` quanh Trưởng làng — cùng luật với sương trên bản đồ, nên radar không lộ trại quái); vành đá và 4 cửa màu đá. Chấm trắng viền xanh = Trưởng làng; khung mờ = vùng camera đang nhìn; chấm xanh lá = dân làng và lính (đội hình lẫn tuần tra); chấm ngọc = Đài và 12 Bệ Đá Cổ (sáng hơn khi đã thắp trụ); ô nhỏ viền tối = điểm khai thác, màu theo tài nguyên (cạn thì xám, khu còn sương thì ẩn); ô vuông xanh chanh = điểm Trấn giữ; chấm đỏ nhấp nháy = quái Fog Raid, mũi tên đỏ ở cửa đang báo động / bị tràn vào; chấm đỏ sẫm = quái thường đang nhìn thấy; đầu lâu vàng = Golem Đá, tím = Cổ Thụ Hắc Ám (chỉ hiện khi chỗ đó không bị sương che).
  - **Bấm / kéo trên radar:** camera lướt tới điểm đó (**xem xa**) và ở lại tới khi Trưởng làng đi (`WASD`) thì lướt về. Trong lúc xem xa, nắng và bóng đổ theo chỗ đang xem; trại / Boss gần chỗ đang xem cũng thức (Zone Culling tính cả khoảng cách tới chỗ đang xem), sương vẫn chỉ tan quanh Trưởng làng.
  - `Q`: Giày Lướt, `E`: Cọc Tiêu Hồi Phục (Cổ Vật, rèn ở Lò Rèn — xem «Cổ Vật Tinh Thạch»).
  - `Z` / `C` hoặc giữ `Chuột giữa` kéo: Xoay góc camera (trước 2026-12-09 là `Q` / `E`, nhường cho kỹ năng). `Con lăn chuột`: Zoom.
  - `Chuột trái` vào công trình / mỏ tài nguyên: Tương tác xây dựng, thu hoạch hoặc mở bảng nâng cấp. Mỏ ở xa: Trưởng làng tự đi tới rồi khai thác. Nút *Thắp Trụ / Phá lồng / Mở rương* trên thẻ bấm được khi chỉ thiếu tầm: đi tới rồi kênh (bấm bệ / lồng / rương chỉ chọn, không tự đi).
  - `Chuột trái` lên đất trống (song song `WASD`): Trưởng làng đi tới đó với tốc độ chuẩn (vòng điểm đến màu ngọc), dừng khi còn cách `0.35 m`; giữ chuột thì đi theo con trỏ. Đi vòng qua cửa ngõ khi đích ở bên kia vành đá; bấm trúng vách đá thì đích lùi về phía Trưởng làng đang đứng; kẹt quá `0.4 s` thì bỏ đích. `WASD`, lướt `Q`, ngất hoặc bắt đầu kênh hủy đích ngay; đang xem xa bằng radar thì camera về Trưởng làng. Số trong `CHIEF.clickMove`.
  - **Tên riêng (sau 1.3):** mỗi dân làng / lính có tên (`UNIT_NAMES` trong `config.js`), dân thành lính giữ tên. Rê chuột vào người hiện nhãn tên trên đầu; `N` hoặc Cài đặt › *Tên dân / lính* đổi sang luôn hiện (nhớ cho lần mở sau).
  - **Danh sách Nhân lực** (nút `<` mép phải, mặc định thu gọn, kèm tổng số người): mỗi dân / lính một dòng — tên + trạng thái (*Rảnh rỗi*, *Khuân vác · tài nguyên*, *Vườn Nấm*, *Chờ chỗ ở*, *Nghỉ ở Đài*, *Đội hình*, *Trấn giữ*, *Tuần tra*, *Đã ngã*), lính thêm dòng binh chủng + Sao. Bấm tên: camera xem xa bám theo người đó + mở thẻ; `WASD` thì về Trưởng làng.
  - **Khám phá:** lần đầu bước vào Vùng 1 / 2 / 3 hoặc tới gần hang Golem Đá / gốc Cổ Thụ Hắc Ám (`12 m`) hiện dải chữ dẫn chuyện trên màn hình `4.5 s` rồi mờ dần (`DISCOVERY`). Chỉ hiện 1 lần mỗi khu (lưu trong save).
  - `U`: ẩn / hiện toàn bộ HUD để ngắm cảnh (menu tạm dừng, bảng lưu, bảng F3 không bị ẩn); Sương dâng **báo động** thì HUD tự hiện lại. Phím bị khóa khi đang gõ trong ô Save Code (như mọi phím khác).
  - Giữ `Tab` hoặc bấm nút `[?]` góc dưới phải: bảng phím tắt gọn (cùng bảng với Hướng dẫn — `KEY_HELP` trong `config.js`). `Esc` đóng bảng đang mở bằng nút.
  - **HUD tối giản** (sau 1.2): góc trên trái 3 dòng — `☀ Ngày X · 👥 dân/trần (Y rảnh) · ⚔ đội/trần` (đêm chữ đỏ; chú thích khi rê chuột: buổi, khuân vác, chờ chỗ ở, lính tuần tra; lúc Thách Thức dòng này hiện đợt / kỷ lục), kho bằng icon pixel + số (Gỗ, Đá, Lương thực luôn hiện; quặng hiếm và vật phẩm chỉ hiện khi > 0), đồ mang theo (ẩn khi không mang gì). Trên giữa: Áp Lực Sương — *Sương mù: Yên tĩnh* trước khi thắp trụ đầu tiên, sau đó thanh `220 px` với chữ ngắn; báo động viền đỏ nhấp nháy. Góc dưới trái: Action Bar ô `44 px` (Tù Và, Đội hình, Cổ Vật khi đã rèn, Xây dựng) có lớp phủ hồi chiêu, bấm ô như nhấn phím.
  - `M`: đổi chế độ âm thanh, xoay vòng *bật cả nhạc nền và hiệu ứng → tắt nhạc nền → tắt hết* (nhớ cho lần mở sau).
  - `Esc` (M5): đang xây thì hủy; không thì mở **menu tạm dừng** (gameplay đứng yên): Tiếp tục, Cài đặt (âm lượng Tổng / Nhạc / Hiệu ứng, nhớ cho lần mở sau), Hướng dẫn, Xuất / Nhập Save Code, Bản dự phòng, Lưu và về màn hình chính. `Esc` lần nữa lùi về / chơi tiếp.
  - **Màn hình chính** (M5) khi mở game: 3 ô lưu (ngày, thời gian chơi, số lính, số Trụ đã thắp, Boss đã hạ, giờ lưu), **Chơi tiếp** vào ô lưu gần nhất, mỗi ô có Chơi / Ván mới / Xóa (có xác nhận). Bắt đầu ván mới thì bảng Hướng dẫn tự mở.
  - Phím tắt khai báo tập trung trong `config.js` (bảng `KEYBINDS`), không rải rác trong code.
  - Phím debug: `F3` bảng thông số (FPS, draw call, giờ trong ngày), `F4` tua giờ tới buổi kế tiếp.

## Chỉ số & luật đã chốt (2026-12-08)

Người dùng chốt toàn bộ điểm mở cũ trong `docs/decisions.md`: giữ nguyên số đang có trong `config.js`, trừ các thay đổi dưới đây.

- **Đổi số:** Bọ Chúa Rêu `180 → 150 HP` (trại Vùng 1 đầu tiên với 2 lính 1★ bớt kẹt); quái trại / raid Vùng 3 `×2.6 máu, ×2.1 sát thương → ×2.3, ×1.8`; Vườn Nấm mọc `1` mỗi `20 s → 15 s` (bù Lương thực lính tuần tra tiêu); cấp sẵn Tinh Thạch Hồi Sinh `3 → 2`; nhà Bọ lang thang Vùng 0 dời ra xa đường dân đi, `wander 5 → 3`.
- **Hiệu ứng lúc hạ Cổ Thụ** (`ANCIENT_TREE.deathFx`): hạt màu gỗ nâu, rêu xanh, tím hắc ám; rung `0.45` trong `0.5 s` (Golem `0.3` / `0.3 s`).
- **Luật nhỏ giữ nguyên:**
  - Lính tuần tra chỉ đánh quái trong Thung Lũng (`22 m` quanh Đài), đồ rơi vào thẳng kho, vẫn hồi máu và trừ Lương thực.
  - Nâng Áo Choàng thì lính tuần tra tuyển sớm nhất tự vào đội; chỉ nâng Sao cho lính còn sống.
  - `DEBUG_TEST_SQUAD` chỉ để thử, phải tắt khi phát hành.
  - Mở rương: dọn trại + đứng `3.5 m` + kênh `1.5 s`, rương mở xong biến mất; rèn từ xa được.
  - Công thức Tinh Thạch Hồi Sinh cần Đồng Đỏ.
- **Tên & nhãn giữ nguyên:** Kiếm Sĩ, Cung Thủ, Pháp Sư, Bọ Chúa Rêu; nhãn thẻ "Công trình lõi", "Binh lính · Tuyến trước/sau", "Quái vật", "Chỉ huy".

## Ngày – Đêm, Thách Thức Sương Đêm & âm thanh (chốt 2026-12-08)

Người dùng giữ nguyên toàn bộ số và luật nhỏ đang có trong `config.js` (`DAY_NIGHT`, `CHALLENGE`, `AUDIO`).

- **Ngày – Đêm** (`DAY_NIGHT`): 1 ngày `600 s`, ván mới bắt đầu lúc `0.3`; đêm hẳn `0.86 → 0.14`, ngày hẳn `0.28–0.72`. Ban đêm: Áp Lực Sương `×1.5`, quái `+20%` sát thương, phát sáng `×2.5`, đèn Đài `40` (tầm `18 m`).
  - Hiệu ứng đêm tăng dần theo độ tối, áp cho **mọi quái** (raid, trại, Boss) — raid đêm khó hơn là có chủ đích; ngày đếm tăng lúc bình minh.
- **Thách Thức Sương Đêm** (`CHALLENGE`): báo động đợt 1 `30 s`, nghỉ `20 s`; quái Vùng 3, `6 + 2×(đợt−1)` bọ (≤ `16`) + `1 + ⌊(đợt−1)/2⌋` Bọ Chúa (≤ `4`); `+10%` máu, `+5%` sát thương mỗi đợt; thưởng mỗi đợt `3 + ⌊đợt/2⌋` Hổ Phách + `2 + ⌊đợt/3⌋` Lam Thạch, cứ `4` đợt `1` Mảnh + `1` Tinh Thạch Hồi Sinh.
  - Rút lui lúc nghỉ không bị phạt; thua không tăng số đợt raid thường.
- **Âm thanh & nhạc nền** (`AUDIO`): âm lượng chung `0.35`, nhạc `×0.8`; 5 bài: ngày `84 bpm`, đêm `64 bpm`, báo động `96 bpm`, chiến đấu `132 bpm`, Boss `144 bpm`.
  - Nhạc chiến đấu khi đang raid hoặc có quái nhắm phe ta trong `14 m` quanh Trưởng làng; nhạc Boss khi Boss giao chiến trong `24 m`; hết giao tranh giữ nhạc chiến đấu thêm `8 s`; nhạc đêm khi độ tối ≥ `0.5`; chuyển bài chồng mờ `1.5 s`.
