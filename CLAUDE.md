# CLAUDE.md — Làng Rêu Tinh Thạch (2.5D HD-Pixel Web Game)

## 1. Tổng quan Dự án
- **Tên game:** Làng Rêu Tinh Thạch
- **Thể loại:** Squad-Command Action RPG + Xây dựng & Quản lý Làng + Khám phá Sương Mù (Fog of War) + Thủ Thành (Fog Raid).
- **Nền tảng:** Trình duyệt Web PC (ưu tiên điều khiển Chuột + Bàn phím, mục tiêu ổn định **60 FPS**).
- **Phong cách đồ họa:** **2.5D HD-Pixel** — Môi trường mặt đất, địa hình, ánh sáng động và sương mù dựng bằng **Three.js**; toàn bộ nhân vật, quái vật, cây cối và công trình sử dụng **2D Pixel Sprite** dựng đứng (Y-axis Billboard) có đổ bóng và phản xạ ánh sáng.
- **Nguyên tắc thiết kế:** Dữ liệu cấu hình tách biệt hoàn toàn khỏi logic; **không dùng bước build**: Vanilla JS ES Modules + Three.js qua CDN bằng `<script type="importmap">`, **ghim một phiên bản cụ thể** (không dùng `@latest`). Chạy thử bằng `node tools/serve.mjs` (static server không phụ thuộc gói ngoài, mở http://localhost:5173) vì ES Modules không chạy từ `file://`. Chạy test logic (không cần trình duyệt, Node ≥ 22.15, đã thử trên 24.18): `node --import ./tests/hooks.mjs --test "tests/*.test.mjs"`. Mọi đường dẫn asset dùng đường dẫn tương đối để deploy thẳng lên GitHub Pages.
- **Repo & bản chơi trên web:** repo công khai https://github.com/khoishpy123/Pixel-game (nhánh `main`, `.claude/` nằm trong `.gitignore`). GitHub Pages lấy thẳng từ gốc nhánh `main` → https://khoishpy123.github.io/Pixel-game/, **mỗi lần đẩy lên `main` là tự triển khai lại** (khoảng 1 phút). Chỉ commit / đẩy khi người dùng yêu cầu. Kiểm thử bản trên web cũng chỉ với `?saveDb=tên` rồi xóa DB thử.

---

## 2. Kiến trúc Thư mục & Phân tách Module

```text
Pixel-game/             # (tên dự án: lang-reu-tinh-thach)
├── index.html          # Viewport full-screen, HUD tối giản, font pixel sắc nét, importmap Three.js
├── .nojekyll           # Bắt buộc: không có thì GitHub Pages (Jekyll) bỏ các file `_lib.js` của pixelfx → màn hình đen
├── README.md           # Giới thiệu game, link chơi, phím, cách chạy / test (cho người ngoài)
├── CHANGELOG.md        # Lịch sử phiên bản phát hành (`GAME_VERSION` trong config.js)
├── CLAUDE.md           # Tài liệu quy chuẩn kiến trúc & luật thiết kế (file này)
├── TODO.md             # Danh sách công việc chia theo từng Milestone
├── docs/               # Tài liệu chi tiết — đọc phần liên quan trước khi sửa (xem mục 2, 4, 5, 6)
│   ├── architecture.md # Chi tiết từng module: rào, Boss, raid, đạn, lệnh, kênh năng lượng
│   ├── gameplay.md     # Toàn bộ luật gameplay (trước đây là mục 5)
│   ├── balance.md      # Số đo, kết quả mô phỏng, ghi chú "cân bằng để sau"
│   ├── save-system.md  # Lưu game, an toàn save, lịch sử saveVersion
│   └── decisions.md    # Điểm thiết kế cần chốt + số đo thử (trước đây là mục 6)
├── .claude/
│   └── launch.json     # Cấu hình chạy thử trong khung trình duyệt của Claude
├── tools/
│   └── serve.mjs       # Static server cục bộ (chỉ dùng khi phát triển)
├── tests/              # Test node:test cho logic thuần (state, terrain, raid, storage, economy, mô phỏng có seed)
│   ├── hooks.mjs       # Thay sprites.js bằng bản giả ném lỗi nếu bị gọi → mô phỏng không được đụng mesh
│   └── helpers.mjs     # RNG có seed, step() chạy combat → economy → raid như main.js (bỏ world)
└── src/
    ├── main.js         # Entry point, WebGLRenderer, Camera rig sa bàn, game loop (dt), nối các module, raycast chọn đối tượng
    ├── config.js       # Toàn bộ hằng số, chỉ số lính/quái, công thức rèn, bảng sao
    ├── state.js        # Trạng thái runtime (dữ liệu thuần) & hàm khởi tạo ván mới; tên riêng dân / lính, `rosterStatus`, khám phá vùng (hàm thuần)
    ├── input.js        # Bàn phím/chuột → lệnh rời rạc (SELECT…) vào state.commands
    ├── sprites.js      # Vẽ sprite pixel bằng code (canvas → texture), mesh billboard, decal mặt đất
    ├── terrain.js      # Vành đá quanh Vùng 0 + 4 cửa ngõ: va chạm lưới, chỉ đường đi vòng qua cửa (hàm thuần)
    ├── raid.js         # Áp Lực Sương, báo động, xuất quái Fog Raid, thắng (Rương Sương Mù) / Soft-Fail, Thách Thức Sương Đêm
    ├── daynight.js     # Chu kỳ Ngày – Đêm: giờ trong ngày, mốc ánh sáng, hệ số ban đêm (hàm thuần từ state.time)
    ├── lighting.js     # (M6) Nguồn sáng từ trường `light` của ENTITIES, chọn đèn dùng chung, vũng sáng mặt đất (hàm thuần)
    ├── decor.js        # (sau 1.1) Đường mòn 4 cửa (`pathDistance`), suối & cầu gỗ (`streamInfo`, `streamCells`), vị trí tiểu cảnh (hàm thuần)
    ├── atmosphere.js   # (M6) Màu theo vùng, mức sương sát đất, gió (hàm thuần từ vị trí + state.time)
    ├── ambient.js      # (M6) Hiển thị không khí: sương sát đất, hạt theo vùng, khói, tàn lửa (chỉ world.js gọi)
    ├── anim.js         # (M6, đợt 6D) Chọn khung hình đi / đánh / chết / đứng + nhún, nắm tay theo thực thể (hàm thuần)
    ├── world.js        # Mặt đất 3D, vùng sương mù, chu kỳ ngày/đêm, đặt công trình
    ├── combat.js       # Điều khiển Trưởng làng, AI đội hình bám đuôi, AI quái, Fog Raid
    ├── economy.js      # Tài nguyên, phân công dân làng, công thức Lò Rèn, Trại Huấn Luyện
    ├── fx.js           # Object Pool (đạn, hạt, số sát thương), hit-stop, rung camera
    ├── pixelfx.js      # Cầu nối pixelfx → Three.js: pool billboard DataTexture cho hiệu ứng pixel (chỉ fx.js gọi)
    ├── effects/        # Bảng module hiệu ứng (index.js), ghép lốm đốm Bayer (dither.js), hiệu ứng tự viết theo chuẩn pixelfx
    ├── vendor/pixelfx/ # Thư viện pixelfx (MIT) chép nguyên, không sửa — nguồn & commit ở VENDOR.md
    ├── audio.js        # Âm thanh tổng hợp Web Audio API (không cần file mp3/wav)
    ├── storage.js      # Lưu bất đồng bộ IndexedDB (3 ô lưu) & Export/Import Save Code
    ├── quality.js      # (M6) Mức đồ họa Đầy đủ / Nhẹ + kiểu hậu kỳ / tilt-shift: giữ + ghi nhớ lựa chọn (main.js áp)
    ├── postfx.js       # (sau 1.2) Hậu kỳ EffectComposer: bloom mượt / bloom pixel, tilt-shift (chỉ main.js gọi)
    ├── menu.js         # Màn hình chính (chọn ô lưu), menu tạm dừng Esc, Cài đặt âm lượng, Hướng dẫn (chỉ DOM)
    ├── hudicons.js     # (sau 1.2) Icon pixel 9×9 của HUD (kho, Action Bar) khai báo dạng lưới chữ → data URL (chỉ ui.js gọi)
    ├── minimap.js      # (sau 1.2) Radar góc trên phải: canvas 2D, đổi tọa độ thế giới ↔ radar (hàm thuần), bấm = xem xa
    ├── stress.js       # Cảnh thử tải hiệu năng, chỉ bật bằng `?saveDb=tên&stress=raid|challenge` (main.js gọi)
    └── ui.js           # Cập nhật DOM HUD, bảng Lò Rèn, Trại Huấn Luyện, thông báo; ngăn kéo Nhân lực, nhãn tên trên đầu, dải khám phá vùng
```

**Quy tắc phụ thuộc (Dependency Rules):**
- `config.js` không import bất kỳ module nào khác.
- `terrain.js` chỉ import `config.js`, gồm hàm thuần (không mesh, không state): ô đá, va chạm (`slideMove`, `pushOutOfRock`) và chỉ đường qua cửa (`stepToward`). **Mọi bước đi của đơn vị** đi qua `stepToward()` (`moveToward` ở `combat.js`, `walkTo` ở `economy.js`); Trưởng làng đi WASD dùng `slideMove()`, đi bằng chuột trái dùng `stepToward()` (`followMoveTarget` ở `combat.js`). `world.js` đọc `rockCells()` để vẽ đá.
  - Chi tiết mặt nạ cửa bịt (Hàng Rào): `docs/architecture.md` › Va chạm & chỉ đường (`terrain.js`).
- `daynight.js` chỉ import `config.js`, gồm hàm thuần tính từ `state.time` (không lưu trạng thái riêng); `world.js` đọc để chỉnh ánh sáng, `raid.js` / `combat.js` đọc hệ số ban đêm.
- `lighting.js` (M6) chỉ import `config.js`: hàm thuần đọc `state` → danh sách nguồn sáng, không mesh, không giữ trạng thái; `world.js` đưa kết quả vào vũng sáng mặt đất, đèn lồng và đèn dùng chung. `anim.js` (M6) cũng thuần, chỉ import `config.js`; `combat.js` áp kết quả lên mesh. Thời gian khung hình / đèn đang chuyển nằm ở mesh hoặc module hiển thị, **không vào `state`**.
- `decor.js` (sau 1.1) chỉ import `config.js` và `terrain.js`, hàm thuần: `pathDistance()` (shader mặt đất trong `world.js` tô đường mòn bằng đúng công thức này — sửa một bên thì sửa cả bên kia), `decorPlacements()` / `scatterPlacements()` và suối (sau 1.3: `streamCells()` tính sẵn bản đồ ô cho shader mặt đất, nên suối chỉ có 1 công thức JS; `economy.js` import `rectHitsStream()` để chặn xây đè lên suối). Tiểu cảnh **không phải thực thể** (không vào `state` / save, không va chạm, không chọn được): `world.js` vẽ gộp như cây; đèn của tiểu cảnh khai báo bằng `DECOR.sprites[tên].light` / `glows`, đưa vào vũng sáng qua `staticLightSources()` của `lighting.js`.
- `atmosphere.js` (M6) chỉ import `config.js` và `daynight.js`, hàm thuần (màu theo vùng `zoneGrade`, `groundMistLevel`, `wind`); `audio.js` đọc `zoneWeights()` để trộn âm nền theo vùng. `ambient.js` là module hiển thị (giữ mesh sương sát đất và hạt), chỉ `world.js` gọi; nguồn khói / tàn lửa khai báo bằng trường `smoke` / `embers` trong `ENTITIES`, không rẽ nhánh theo tên loại.
- `state.js` chỉ import `config.js`. **`state` chỉ chứa dữ liệu thuần (số, chuỗi, mảng, object phẳng) — không chứa mesh, material hay đối tượng Three.js**, để luôn serialize được khi lưu. Mesh được giữ trong `Map<entityId, mesh>`: `combat.js` giữ mesh đơn vị (Trưởng làng, lính, quái — vì combat còn diễn hoạt lao người/đẩy lùi); `world.js` giữ công trình, cây và decal mặt đất.
- `combat.js`, `world.js`, `economy.js` cập nhật `state.js` (và điều khiển mesh với combat/world); **không import `ui.js` và không chạm DOM**. Khi cần báo UI (thông báo, mở bảng), đẩy sự kiện vào hàng đợi `state.events`. Người đọc hàng đợi: `combat.js` (diễn hoạt lao người/chớp trắng/đẩy lùi), `fx.js` (hiệu ứng, và gọi `audio.js` để phát âm — `audio.js` không tự đọc sự kiện; riêng nhạc nền `updateMusic()` do `main.js` gọi mỗi frame, chỉ đọc `state` để chọn bài), `ui.js` (thông báo), `storage.js` (sự kiện cột mốc → tự lưu, qua `autoSave()` do `main.js` gọi), `world.js` (chỉ `horn` / `groundSlam` → sóng rạp cỏ). **`main.js` xả hàng đợi một lần ở cuối frame** sau khi mọi module đã đọc.
- **Thêm/bớt thực thể lúc đang chơi** chỉ qua `addEntity()` / `removeEntity()` trong `state.js`. `combat.js` (đơn vị) và `world.js` (công trình, điểm khai thác, Bệ Đá Cổ) tự tạo mesh cho thực thể mới và gỡ mesh (`releaseSpriteMesh`) của thực thể đã xóa ngay frame sau — không module nào tự `new` mesh cho thực thể ngoài luồng này. Id của thực thể sinh ra lúc chơi lấy qua `newId(state, type)` (bỏ qua id đã có, vd. dân khởi đầu `villager-1`), không tự ghép chuỗi từ `state.nextId`.
- **Thêm / gỡ thực thể giữa vòng lặp thực thể:** không xóa giữa vòng lặp — đánh dấu `DEAD`, gỡ ở đầu frame sau; thực thể sinh ra trong vòng lặp thì gom hàng chờ, `addEntity()` **sau** vòng lặp (vd. Hàng Rào vỡ, bọ triệu hồi).
- **Màn hình chính & tạm dừng (`menu.js`):** chỉ DOM, không logic gameplay. Màn hình chính chạy trước khi có ván (gọi thẳng `storage.js` để xem / xóa ô); trong ván `main.js` hỏi `isPaused()` — đang dừng thì không mô phỏng. Chi tiết: `docs/architecture.md` › Đạn bay, đầu vào & lệnh.
- **Mức đồ họa (`quality.js`, M6):** chỉ import `config.js`, chỉ giữ giá trị + `localStorage` (đọc lúc tải, ghi khi bấm nút, không trong vòng lặp). `menu.js` đổi mức; `main.js` thấy mức đổi thì áp độ phân giải điểm ảnh và gọi `applyGraphicsQuality()` của `world.js` (ẩn / hiện lớp, không tạo / xóa mesh, đèn).
- **Hậu kỳ (`postfx.js`, sau 1.2):** chỉ `main.js` gọi; import `config.js` + `sprites.js` (đặt `setSpriteGlowBoost`), không đọc / ghi `state`. `main.js` vẽ qua `renderFrame()` (kiểu `'off'` thì vẫn `renderer.render` thẳng) và reset `renderer.info` đầu frame (`autoReset = false`, để F3 đếm cả các lượt hậu kỳ). Kiểu hậu kỳ giữ ở `quality.js`; `fx.js` / `pixelfx.js` chỉ hỏi `isBloomActive()` để nhân màu đạn / đom đóm. Chi tiết: `docs/architecture.md` › Hậu kỳ.
- **Radar (`minimap.js`, sau 1.2):** chỉ DOM (canvas 2D, không mesh), import `config.js`, `state.js`, `terrain.js`; chỉ `ui.js` gọi. Chỉ đọc `state` và đẩy lệnh `RADAR_FOCUS` (`main.js` đặt `state.cameraFocus` → camera xem xa). `state.cameraFocus` / `state.cameraView` là trường tạm thời (không lưu) do `main.js` ghi. Chi tiết: `docs/architecture.md` › Radar & xem xa.
- **Icon HUD (`hudicons.js`, sau 1.2):** không import gì, chỉ DOM (canvas 2D → data URL), chỉ `ui.js` gọi. Icon kho / Action Bar vẽ bằng lưới chữ như sprite, không dùng emoji đời mới (Windows 10 thiếu) hay file ảnh.
- **Cảnh thử tải (`stress.js`):** chỉ import `config.js`, `state.js`, `terrain.js`, `daynight.js`; chỉ sửa `state` qua `addEntity()` / `state.commands` (không mesh). `main.js` gọi khi URL có cả `?saveDb` lẫn `?stress`, không bao giờ trên save thật.
- **Chiều UI / đầu vào:** `ui.js` chỉ đọc `state` và đẩy lệnh vào `state.commands`; `input.js` chỉ ghi lệnh rời rạc vào `state.commands` (trạng thái phím giữ nằm trong module). Logic xử lý lệnh ở `economy.js` / `combat.js` / `main.js` (bảng đầy đủ: `docs/architecture.md` › Đạn bay, đầu vào & lệnh).
- `main.js` là nơi duy nhất nối các module và gọi `update(dt)` theo thứ tự cố định: `combat` → `economy` → `raid` → `world`.
  - `step()` trong `tests/helpers.mjs` chép lại thứ tự này (và cách xử lý `state.commands`): đổi vòng lặp ở `main.js` thì sửa cả `step()`, không test nào tự báo lệch.
- **Boss:** khai báo chiêu (`slam`, `beam`, `summon`) và hiệu ứng lúc bị hạ (`deathFx`) bằng trường trong `ENTITIES`, **không rẽ nhánh theo tên loại** (`tests/config.test.mjs` canh luật này).
- **Đọc `docs/architecture.md` trước khi sửa:** Hàng Rào / Chòi Canh, Boss (trạng thái chiêu, bọ triệu hồi), `raid.js`, `daynight.js`, ánh sáng ban đêm (`lighting.js`), không khí theo vùng (`atmosphere.js` / `ambient.js`), đường mòn / cây theo vùng / tiểu cảnh / âm nền theo vùng (`decor.js`), chuyển động môi trường (shader sprite, bụi cỏ, viền / lấp lánh điểm thu hoạch `HARVEST_HINT`), khung hình nhân vật (`anim.js`, `getFrames`), vệt chém / vết chiến trường / bong bóng biểu cảm / lớp phát sáng `pulse` / `stockSprites`, mức đồ họa (`quality.js`), hậu kỳ bloom / tilt-shift (`postfx.js`, đánh dấu tinh thể `p.glow()`), đạn bay, `input.js`, thêm lệnh mới vào `state.commands` (bảng ai xử lý lệnh nào), radar / xem xa (`minimap.js`), chế độ đội hình Bám sát / Trấn giữ, Cổ Vật Tinh Thạch (Giày Lướt / Cọc Tiêu, Golem dẫn đầu Thách Thức), quái mới & AI chống thả diều (trường hành vi trong `ENTITIES`, bọc sườn, tự nổ), phế tích tái thiết (`kind: 'ruin'`, `restores`, `restoreCost`, dấu `!` `clearOnly`, công trình tự sinh vật phẩm `produces` — Đền Tinh Thạch), tên riêng / nhãn tên / ngăn kéo Nhân lực (`FOCUS_UNIT`), khám phá vùng (`DISCOVERY`), thú thồ (`packBeast`, `raises`), kênh năng lượng.

---

## 3. Quy chuẩn Kỹ thuật Đồ họa 2.5D HD-Pixel (BẮT BUỘC)

Mọi code liên quan đến hiển thị sprite (`sprites.js`, `world.js`, `combat.js`, `fx.js`) phải tuân thủ nghiêm ngặt 6 quy tắc sau:

1. **Khóa bộ lọc điểm ảnh sắc nét:**
   ```js
   texture.magFilter = THREE.NearestFilter;
   texture.minFilter = THREE.NearestFilter;
   texture.colorSpace = THREE.SRGBColorSpace;
   texture.generateMipmaps = false;
   ```
2. **Xử lý viền trong suốt chuẩn chiều sâu 3D:**
   - Sử dụng `alphaTest: 0.5` và `transparent: false` trên vật liệu sprite (`THREE.MeshStandardMaterial`) để tránh lỗi sắp xếp chiều sâu (Z-fighting / transparency sorting bug) khi nhiều nhân vật đứng chồng chéo lên nhau.
   - **Decal mặt đất** (vòng chọn, vòng phản hồi click, Vòng Hào Quang, tầm bắn Chòi Canh, vòng đỏ cảnh báo Golem đập đất và Bọ Nổ Lam Thạch tự nổ, quạt tím cảnh báo tia quét Cổ Thụ, vòng tầm hồi + sóng xung Cọc Tiêu): plane nằm phẳng ở `y = 0.02`, `MeshBasicMaterial` + `alphaTest`, `polygonOffset` để không nhấp nháy chồng với mặt cỏ, không billboard, không đổ/nhận bóng. Hiệu ứng biến mất bằng thu nhỏ/nhấp nháy, **không làm mờ alpha**. Mỗi loại decal dùng lại 1 mesh, không tạo mới mỗi lần.
     - **Vết chiến trường** (vết nứt Golem đập đất, vết cháy tím tia quét — `fx.js`, `FX.scars`): mỗi loại pool `FX.scars.pool` mesh (hồi chiêu ngắn hơn đời vết), tạo sẵn lúc dựng; tan bằng lốm đốm Bayer theo ô pixel ảnh (`createScarDecal`, uniform độ tan), không mờ alpha.
   - **Raycast lên sprite** phải bỏ qua pixel trong suốt (đọc alpha tại `uv` điểm trúng) và chỉ xét thực thể chọn được (không xét cây), để không bấm trúng khoảng trống quanh hình.
   - **Texture dùng chung, material riêng:** mỗi thực thể có thể nhấp nháy/đổi màu (lính, quái, Trưởng làng) phải có **material riêng** (`material.clone()`, vẫn dùng chung `texture`). Nếu dùng chung material, chớp trắng 1 con sẽ làm chớp cả đàn.
   - **Ngoại lệ cho sương mù (`world.js`):** một mặt phẳng `ShaderMaterial` phủ cả bản đồ ở độ cao `FOG.height` (cao hơn sprite cao nhất). Shader tính điểm mặt đất phía sau mỗi điểm sương theo tia nhìn từ camera, rồi `discard` theo ma trận lốm đốm Bayer 4×4 → sương tan/mở kiểu **lốm đốm pixel**, vẫn không dùng alpha mờ. Logic "điểm nào bị sương che" viết lại trong JS (`isFogged()` ở `state.js`) để ẩn quái — hai bên phải khớp nhau. Sóng sáng khi thắp / tắt trụ (kèm viền lam ngọc HDR bắt Bloom), viền chạng vạng, đốm Bệ Đá Cổ và sắc chàm + vân tím ban đêm cũng nằm trong shader này (chỉ hình ảnh, `isFogged()` không đổi) — chi tiết: `docs/architecture.md` › Sương chiến tranh.
   - **Cây** vẽ gộp bằng `InstancedMesh` (`createSpriteInstances`), chỉ cập nhật ma trận khi `cameraYaw` đổi.
   - **Ngoại lệ cho hiệu ứng trong `fx.js`:** hạt, đạn bay và số sát thương dùng `MeshBasicMaterial` (không chịu ánh sáng, vẫn `alphaTest`). Số sát thương tắt `depthTest` + `renderOrder` cao để luôn nổi trên sprite. Đơn vị còn khiên Tù Và thì thân phát sáng xanh nhạt (`emissive` theo `FX.shieldTint`), chớp trắng vẫn ưu tiên hơn. Bóng lướt của Giày Lướt (`createGhostSprite`, khung đi tô một màu, tan lốm đốm Bayer — `docs/architecture.md` › Cổ Vật Tinh Thạch), vệt chém / đâm (`FX.slashTrail`, khung vẽ sẵn nhân màu theo bậc) và bong bóng biểu cảm trên đầu (`FX.emotes`, mỗi loại 1 `InstancedMesh`, ẩn khi không ai hiện) cũng không chịu ánh sáng, dùng pool tạo sẵn; `fx.js` đọc `daynight.js` để biết đêm (Zzz).
   - **Ngoại lệ cho hiệu ứng pixelfx (`pixelfx.js`):** mỗi hiệu ứng vẽ vào khung pixel riêng rồi đẩy lên `DataTexture` (lọc Nearest, sRGB, không mipmap) của billboard `MeshBasicMaterial` + `alphaTest`, không đổ/nhận bóng. Quầng sáng và khói mỏng (alpha lẻ) đổi thành **lốm đốm Bayer 4×4** (`effects/dither.js`), không dùng alpha mờ. Pool cố định theo loại (`PIXEL_FX.kinds`), mỗi ô vẽ lại tối đa `PIXEL_FX.redrawFps` lần/giây, cả frame vẽ trong ngân sách `PIXEL_FX.paintBudgetMs` (điểm nóng CPU lớn nhất — `docs/balance.md` › Hiệu năng). Hiệu ứng vẽ sẵn nhân vật mẫu của pixelfx (vd. `impacts/hit-flash`) không dùng được.
   - **Ngoại lệ cho hậu kỳ (`postfx.js`, người dùng chốt 2026-12-08):** bloom và tilt-shift làm mờ trên **ảnh cuối** (không phải alpha của vật liệu, nên không gây lỗi xếp chiều sâu). Chọn trong Cài đặt: Tắt / Bloom mượt (mặc định) / Bloom pixel (quầng lấy theo ô, bậc màu cứng, mép lốm đốm Bayer); tilt-shift mặc định tắt; mức Nhẹ luôn tắt hậu kỳ. Bloom **chỉ** bắt màu vượt trắng (`GRAPHICS.postProcessing.bloom.threshold` ≥ 1, lọc theo kênh mạnh nhất): sprite thường bị kẹp dưới trắng trong shader sprite chung (chớp trắng trúng đòn không lóa), chỉ điểm ảnh đánh dấu phát sáng cộng thêm màu của chính nó. Đánh dấu bằng `p.glow(() => …)` trong `sprites.js` (`crystal()` tự đánh dấu); vật khác tỏa quầng qua trường `bloom` (`PROJECTILES.styles`, `PIXEL_FX.kinds`) hoặc lớp `glows` ban đêm. Shader tự viết xuất màu thẳng (không qua `colorspace_fragment`) phải giữ đúng màu cả khi vẽ vào render target tuyến tính — xem `docs/architecture.md` › Hậu kỳ.
3. **Tâm tọa độ & Góc xoay Billboard:**
   - Mọi `PlaneGeometry` của sprite phải dịch tâm lên `y = height / 2` (`geometry.translate(0, height / 2, 0)`) để chân nhân vật/công trình chạm đúng mặt đất `y = 0`.
   - Quy ước tỉ lệ: hằng số `PIXELS_PER_METER` trong `config.js` quyết định kích thước plane từ kích thước ảnh, để sprite 32/48/64 px có tỉ lệ thống nhất.
   - Camera dùng **rig 2 tầng** (node yaw xoay trục Y → camera con nghiêng 42°). Mỗi frame chỉ đọc **một giá trị `cameraYaw`** từ rig rồi gán `spriteMesh.rotation.y = cameraYaw` cho mọi sprite (chỉ xoay trục Y, không nghiêng trục X). **Không** dùng `camera.rotation.y` trực tiếp — với camera vừa nghiêng vừa xoay, giá trị Euler đó không phải góc yaw thật.
4. **Diễn hoạt: khung hình vẽ bằng code + chuyển động bằng code:**
   - **Khung hình (M6, người dùng chốt 2026-12-08):** mỗi đơn vị có bộ khung vẽ bằng code (không PNG): đứng 2, đi 4 (đổi khung theo quãng đường đi, không theo thời gian), đánh 3 (gồng / ra đòn / thu), chết 3 (khuỵu / ngã / nằm) rồi tan theo lốm đốm Bayer; dân làng thêm khung làm việc. Đổi khung chỉ đổi `material.map` (cùng shader); khung nướng 1 lần bằng `getFrames()` (`frames` của sprite, `humanoid()` đọc tư thế). `anim.js` chọn khung; kiểu ra đòn khai báo bằng trường `swing` trong `ENTITIES` + `ANIM.swings` (nắm tay từng khung để vũ khí con bám theo), không rẽ nhánh theo tên loại. Tan khi chết qua uniform `uDissolve` của shader sprite chung. Trưởng làng ngất dùng khung nằm, không tan. Các chuyển động dưới đây chồng lên khung.
   - **Chuyển động pixel trong shader (M6):** đung đưa (`sway`), cờ bay (`motion.wave`), lơ lửng (`motion.bob`), cỏ rạp khi bị giẫm khai báo bằng trường của sprite trong `sprites.js`; shader dời **nguyên ô pixel** (bước 1 pixel), không kéo méo plane, không dời đỉnh. Mọi material sprite dùng chung đoạn shader này (`customProgramCacheKey` cố định) — không thêm biến thể shader cho từng sprite.
   - **Di chuyển:** Nhún nảy theo `Math.abs(Math.sin(time * speed))` kết hợp nghiêng nhẹ `rotation.z`.
   - **Tấn công:** Lao nhanh về phía mục tiêu `0.35m` + kéo giãn `scale.set(0.85, 1.25, 1)` rồi nảy về trạng thái gốc.
   - **Trúng đòn:** Chớp sáng trắng (`emissive.setHex(0xffffff)`, `emissiveIntensity = 1.0`) trong `80ms` + đẩy lùi nhẹ (knockback).
   - **Cảm giác lực (Game Feel):** *Hit-stop* `50ms` + rung nhẹ camera **chỉ ở đòn kết liễu hạ gục quái** và **cú đập đất của Golem** (rung theo `GOLEM.slam.shake`), cả hai chỉ khi Trưởng làng ở trong `FX.feelRange`. Tia quét của Cổ Thụ **không hit-stop**, chỉ rung nhẹ theo `ANCIENT_TREE.beam.shake`. Bọ Nổ tự nổ không tính là đòn kết liễu (không hit-stop / rung). **Tù Và không dùng hit-stop** — chỉ sóng xung kích lan ra + rung nhẹ `120ms`, để phản hồi rút lui tức thì.
   - **Game loop:** `dt` luôn được kẹp tối đa (vd. `0.05s`) để tránh nhảy cóc khi đổi tab. Hit-stop thực hiện bằng `timeScale = 0` cho gameplay trong `main.js` (render, rung camera và UI vẫn chạy), không dùng `setTimeout` chặn vòng lặp.
5. **Tối ưu Ánh sáng & Bóng đổ:**
   - Bật `renderer.shadowMap.enabled = true` với `THREE.PCFShadowMap` (`PCFSoftShadowMap` đã bị bỏ từ Three.js 0.187).
   - **Hướng nắng xoay theo `cameraYaw`:** mặt trời (DirectionalLight) bám theo tâm camera (`state.cameraView` — bình thường là Trưởng làng, khi xem xa bằng radar là chỗ đang xem) và giữ góc cố định so với camera. Nếu để nắng cố định trong thế giới, khi xoay camera 90° bóng sprite chỉ còn vệt mỏng và ở 180° sprite bị ngược sáng tối hẳn.
   - Chỉ bật `castShadow = true` cho Trưởng làng, binh lính, quái vật và các công trình lớn; cây, vật thể nhỏ và cỏ không đổ bóng để giữ vững 60 FPS.
     - **Vật thể nhỏ** khai báo bằng cờ `noShadow` trong `ENTITIES`: điểm Gỗ / Đá, Vườn Nấm, 3 loại mỏ, Lồng Giam, 2 loại rương, Hàng Rào. **Vũ khí con** của lính / Trưởng làng không đổ bóng (bóng thân đã đủ). Bệ Đá Cổ / Trụ Ánh Sáng, Đài và nhà vẫn đổ bóng.
     - Audit vòng 2 (cảnh 10 lính + 4 Chòi Canh, chưa raid): tắt bóng vũ khí + vật thể nhỏ giảm `85 → 64` draw call.
   - Vũ khí nâng cấp theo 4 bậc đổi màu phát sáng (`emissive`): **Gỗ Sồi** (tắt), **Đồng Đỏ** (`#ea580c`), **Lam Thạch** (`#38bdf8`), **Hổ Phách** (`#fbbf24`).
     - Vũ khí là **sprite con riêng** gắn vào thân nhân vật (material riêng), để màu phát sáng chỉ áp lên vũ khí chứ không lên cả người. Chớp trắng khi trúng đòn đặt `emissive` tạm thời rồi **khôi phục về màu bậc vũ khí** (lưu màu gốc trong `userData`), không reset về đen.
   - **Giới hạn đèn động:** tổng số `PointLight` cố định và ít (khai báo trong `config.js`), không bật bóng cho `PointLight`. Không thêm/xóa đèn lúc đang chơi (gây biên dịch lại shader, giật khung hình) — chỉ đổi `intensity` / vị trí. Tinh thể, đèn lồng ban đêm ưu tiên dùng `emissive` + sprite quầng sáng thay vì đèn thật.
     - **Đèn ban đêm (M6):** nguồn sáng khai báo bằng trường `light` trong `ENTITIES` (không rẽ nhánh theo tên loại). Mặt đất nhận ánh sáng qua **vũng sáng** (1 `InstancedMesh` phẳng sát mặt cỏ, mỗi nguồn 1 thể hiện): tô theo **bậc màu cứng, mép ghép lốm đốm Bayer**, hòa kiểu "screen" (ngoại lệ hòa màu duy nhất — chỉ làm sáng, không phải alpha mờ). Đèn điểm **không** chiếu lên mặt cỏ (shader mặt cỏ bỏ khối đèn điểm) để mặt đất không có gradient mượt. Sprite được hắt sáng bởi Đài + vài `PointLight` dùng chung (`NIGHT_LIGHTS.shared`) gán cho nguồn gần Trưởng làng nhất, tắt / sáng dần khi đổi nguồn. Đèn lồng / lửa lò khai báo bằng trường `glows`, gộp theo sprite vào `InstancedMesh` (lớp phát sáng `MeshBasicMaterial` + `instanceColor`). Mesh / `InstancedMesh` mới phải tạo lúc dựng thế giới (không tạo lúc chơi); `main.js` gọi `renderer.compile(scene, camera)` sau khi dựng xong để biên dịch sẵn mọi shader, kể cả mesh đang ẩn (đom đóm, lớp bị mức Nhẹ tắt).
   - `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))` để màn hình độ phân giải cao không kéo FPS xuống.

6. **Luật vẽ sprite bằng code (`sprites.js`) — không dùng file PNG, không thuê họa sĩ:**
   - Giữ nguyên kích thước khung (`w`, `h`) của sprite đã có: kích thước plane, raycast và vị trí vũ khí con phụ thuộc vào nó.
   - **Nắng chiếu từ bên phải** (khớp `LIGHTING.sunOffset`, bóng đổ sang trái): mặt trái / đáy tối, mép phải sáng.
   - Mỗi chất liệu dùng dải 4 tông `[tối, bóng, nền, sáng]`; vẽ khối bằng `p.block()` / `p.orb()`, mái bằng `roof()`, tường bằng `planks()` / `stoneWall()`, tinh thể bằng `crystal()`.
   - Viền 1 px do `addOutline()` tự thêm theo kiểu **chọn màu** (lấy sắc pixel kề kéo về tối), không tự vẽ viền đen.
   - Người 32×32 dùng `humanoid()`: đầu chibi 10×9, nắm tay phải ở (23–25, 20–22); sprite vũ khí đặt cán ở `x = 24` để vẽ đè lên nắm tay. Người không cầm vũ khí (dân làng) dùng `grip: false`.
   - Quái có `tint` / màu theo vùng (`ZONE_MONSTERS`) nhân với màu sprite: giữ tông nền đủ sáng để đổi màu vẫn rõ.

---

## 4. Tối ưu Hiệu năng & Quản lý Dữ liệu

- **Tuyệt đối không dùng `localStorage` trong vòng lặp game:** Tránh gây khựng khung hình (synchronous blocking).
- **Lưu game (`storage.js`):** IndexedDB + Export / Import Save Code, an toàn save, lịch sử `saveVersion` — chi tiết ở `docs/save-system.md`, **đọc trước khi sửa `storage.js` hoặc đổi cấu trúc `state`**. Luôn giữ:
  - Đổi cấu trúc `state` → tăng `SAVE_VERSION` + viết `migrate[v]`.
  - Kiểm thử trong trình duyệt chỉ với `?saveDb=tên` (mở thẳng URL đó), không đụng save thật.
  - Đọc save lỗi thì **không ghi đè**; từ chối lưu NaN / Infinity.
- **Object Pooling:** Khởi tạo sẵn pool (trong `fx.js`) cho đạn bay (projectiles), hạt hiệu ứng tinh thể và chữ số sát thương nảy lên; tái sử dụng mesh thay vì `new` và `dispose()` liên tục trong giao tranh.
- **Zone Culling:** Các trại quái nằm trong vùng sương mù cách Trưởng làng trên `25m` phải chuyển sang trạng thái *Ngủ đông* (bỏ qua cập nhật AI và ẩn mesh).
  - Dùng ngưỡng trễ (vd. ngủ khi > `25m`, thức khi < `22m`) để quái không bật/tắt liên tục ở đường biên.
  - **Ngoại lệ:** quái thuộc đợt *Fog Raid* đang tấn công làng và Boss đang giao chiến **không bao giờ** ngủ đông.
  - Đang xem xa bằng radar (`state.cameraFocus`): khoảng cách tính theo mức nhỏ hơn giữa Trưởng làng và chỗ đang xem.
- **Theo dõi hiệu năng:** luôn có bộ đếm FPS/draw calls bật được bằng phím debug (vd. `F3`) từ Milestone 1; kiểm tra ở mỗi milestone, không đợi đến cuối.

---

## 5. Luật Gameplay & Cân bằng Cốt lõi

- **Mọi chỉ số phải đọc từ `src/config.js`:** Không hardcode máu, sát thương, tốc độ đánh, thời gian hồi, chi phí hay tỉ lệ phần trăm ở bất kỳ module nào khác. Các con số trong `docs/gameplay.md` chỉ là giá trị mặc định ban đầu của `config.js`.
- **Luật chi tiết ở `docs/gameplay.md`** — đọc phần liên quan trước khi sửa / thêm tính năng: «Lính, Trưởng làng & đồ mang theo» (gồm chế độ đội hình Bám sát / Trấn giữ) · «Cổ Vật Tinh Thạch» (kỹ năng Q / E) · «Quái vật trại & AI chống thả diều» · «Bản đồ, vành đá & phòng thủ» · «Boss» · «Fog Raid & Soft-Fail» · «Trụ Ánh Sáng, khai thác & hồi máu» · «Làng: dân, mỏ, lồng, rương, xây dựng» · «Trang bị, huấn luyện & chiến đấu» · «Lương thực & Mảnh Bản Vẽ» · «Điều khiển».
- **Số đo & cân bằng để sau** (rào, Golem, độ khó raid, thả diều, audit mô phỏng): `docs/balance.md`.

---

## 6. Điểm thiết kế cần chốt (Open Questions)

Claude **không tự quyết** các điểm trong `docs/decisions.md` (kèm chi tiết và số đo thử); hỏi người dùng khi bắt đầu làm tính năng liên quan, chốt xong thì cập nhật luật vào `docs/gameplay.md` và xóa điểm đó khỏi **cả** `docs/decisions.md` lẫn danh sách tên ở `CLAUDE.md` mục 6. Hiện không còn điểm nào mở.

---

## 7. Quy trình làm việc với Claude

- Trả lời và viết tài liệu bằng **tiếng Việt**; tên biến, hàm, file trong code dùng tiếng Anh.
- **Luôn hỏi người dùng trước khi chỉnh sửa bất kỳ file nào** (tài liệu hay code): nêu đề xuất kèm lý do, chờ đồng ý rồi mới sửa.
- **Mỗi lần nhận yêu cầu mới**, rà nhanh xem yêu cầu đó có mâu thuẫn hoặc làm lỗi thời nội dung trong `CLAUDE.md` / `docs/*.md` / `TODO.md` không. Nếu có (lỗi kỹ thuật, mâu thuẫn, thiếu sót kiến trúc, luật gameplay cần chốt, hạng mục `TODO.md` đã xong cần đánh dấu `[x]`), liệt kê trong một khối ngắn **"📝 Đề xuất cập nhật tài liệu"** ở cuối câu trả lời, mỗi mục kèm 1 dòng lý do. Không có gì thì không cần khối này.
