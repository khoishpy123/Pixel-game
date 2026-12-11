// Toàn bộ hằng số và bảng cân bằng. Không import module nào khác.
// Các chỉ số dưới đây đã được người dùng chốt (2026-12-08); luật gameplay ở docs/gameplay.md.

export const GAME_VERSION = '1.3.0'; // phiên bản phát hành (CHANGELOG.md), hiện ở màn hình chính; khác SAVE_VERSION
export const SAVE_VERSION = 12; // 2: thêm state.raid (M4); 3: thêm Tiểu Boss Golem Đá (M4); 4: Boss Cổ Thụ + khảm Lõi (M4); 5: chốt số TẠM (máu quái, nhà Bọ); 6: Thách Thức Sương Đêm (state.challenge); 7: chế độ đội hình Bám sát / Trấn giữ (squadStance, holdAnchor); 8: Cổ Vật Tinh Thạch (state.relics); 9: 5 loại quái mới (trại chưa đánh đổi đội hình); 10: 4 phế tích tái thiết ở Vùng 1; 11: Đền Tinh Thạch (phế tích Vùng 2, sinh vật phẩm); 12: tên riêng dân / lính (name), vùng đã khám phá (state.discovered)

// Bật để ván mới có sẵn 4 lính (và Áo Choàng Chỉ Huy bậc 2 cho đủ chỗ) — chỉ dùng khi kiểm thử.
export const DEBUG_TEST_SQUAD = false;

// Cảnh thử tải (Kiểm thử hiệu năng cuối M5) — chỉ bật bằng URL `?saveDb=tên&stress=raid` (hoặc `stress=challenge`),
// không bao giờ chạy trên save thật. Bật F3 để xem FPS / draw call. Chi tiết: docs/balance.md › Hiệu năng.
export const STRESS = {
  soldiers: 10, // lính trong đội (đủ 4 binh chủng)
  stars: 5,
  weaponTier: 4, // bậc vũ khí mọi binh chủng + bậc lõi Chòi Canh
  watchtowers: [[6, -6], [6, 6], [-6, 6], [-6, -6]], // (x, z) Chòi Canh quanh Đài
  fences: true, // Hàng Rào bịt cả 4 cửa
  monsters: 40, // quái raid sống cùng lúc: thiếu thì nạp thêm ngay trong vành đá
  lordEvery: 6, // cứ chừng này con nạp thêm thì có 1 Bọ Chúa
  // các con còn lại xoay vòng theo bảng này: đúng tỉ lệ raid Vùng 3 đợt 8 (RAID.mixByLevel[3]: 9 bọ, 1 Nhện, 1 Dơi, 1 Bọ Nổ,
  // 3 Sát Thủ, 1 Pháp Sư trên 16 con) để đo cả sprite / đạn / vòng đỏ của quái mới
  mix: [
    'mossBeetle', 'mistStalker', 'mossBeetle', 'webSpitter', 'mossBeetle', 'caveShrieker', 'mossBeetle', 'mistStalker',
    'mossBeetle', 'crystalExploder', 'mossBeetle', 'mistShaman', 'mossBeetle', 'mistStalker', 'mossBeetle', 'mossBeetle',
  ],
  raidWave: 8, // stress=raid: Fog Raid đợt này, quái cấp Vùng 3 (thắp mọi trụ)
  challengeWave: 9, // stress=challenge: Thách Thức Sương Đêm đợt này
  cameraDistance: 26,
};

// 16 px ảnh = 1 m trong thế giới → sprite 32 px cao 2 m.
export const PIXELS_PER_METER = 16;

export const LOOP = {
  maxDt: 0.05, // giây — kẹp dt khi đổi tab / giật khung
};

export const KEYBINDS = {
  moveUp: ['KeyW', 'ArrowUp'],
  moveDown: ['KeyS', 'ArrowDown'],
  moveLeft: ['KeyA', 'ArrowLeft'],
  moveRight: ['KeyD', 'ArrowRight'],
  rotateLeft: ['KeyZ'],
  rotateRight: ['KeyC'],
  horn: ['Space'],
  dash: ['KeyQ'], // Giày Lướt Tinh Thạch (Cổ Vật, rèn ở Lò Rèn)
  totem: ['KeyE'], // Cọc Tiêu Hồi Phục (Cổ Vật, rèn ở Lò Rèn)
  stance: ['KeyH'], // đổi chế độ đội hình: Bám sát ↔ Trấn giữ
  debug: ['F3'],
  skipTime: ['F4'], // debug: tua tới buổi kế tiếp của chu kỳ ngày đêm
  build: ['KeyB'], // mở/đóng bảng xây dựng
  audio: ['KeyM'], // đổi chế độ âm thanh: tất cả → tắt nhạc → tắt hết
  cancel: ['Escape'], // hủy chế độ đặt công trình; không đang xây thì mở / đóng menu tạm dừng
  hud: ['KeyU'], // ẩn / hiện toàn bộ HUD (ngắm cảnh)
  names: ['KeyN'], // luôn hiện tên dân / lính trên đầu ↔ chỉ hiện khi rê chuột
  help: ['Tab'], // giữ để xem bảng phím tắt (như nút [?] góc dưới phải)
};

// Bảng phím tắt: dùng chung cho Hướng dẫn (menu.js) và bảng [?] / giữ Tab (ui.js) — sửa một chỗ.
export const KEY_HELP = [
  ['WASD / mũi tên', 'Di chuyển Trưởng làng, đội lính tự bám theo'],
  ['Chuột trái', 'Chọn, khai thác gỗ / đá, mở bảng công trình; mỏ ở xa: tự đi tới'],
  ['Chuột trái (đất trống)', 'Di chuyển Trưởng làng tới đó; giữ để đi theo con trỏ'],
  ['Chuột phải', 'Đặt quái làm mục tiêu ưu tiên cho cả đội; lên đất khi trấn giữ: dời chốt'],
  ['Space', 'Tù Và: gọi cả đội lùi về, có khiên'],
  ['H', 'Đội hình Bám sát ↔ Trấn giữ tại chỗ'],
  ['Q / E', 'Cổ Vật (rèn ở Lò Rèn): Q lướt né đòn, E cắm Cọc Tiêu hồi máu'],
  ['B', 'Bảng xây dựng'],
  ['Bấm radar', 'Xem xa chỗ đó; đi WASD để quay về'],
  ['N', 'Luôn hiện tên dân / lính (mặc định: rê chuột mới hiện)'],
  ['Nút < mép phải', 'Danh sách nhân lực: bấm tên để camera tới người đó'],
  ['Z / C, giữ chuột giữa', 'Xoay camera'],
  ['Lăn chuột', 'Phóng to / thu nhỏ'],
  ['U', 'Ẩn / hiện HUD để ngắm cảnh'],
  ['Giữ Tab, nút [?]', 'Bảng phím tắt này'],
  ['M', 'Đổi chế độ âm thanh'],
  ['Esc', 'Hủy xây, mở menu tạm dừng'],
  ['F3', 'Bảng thông số (FPS)'],
];

export const CAMERA = {
  fov: 40,
  pitchDeg: 42, // góc nghiêng so với mặt đất
  startYaw: 0,
  distance: 22,
  minDistance: 10,
  maxDistance: 40,
  zoomStep: 2, // mét mỗi nấc con lăn
  zoomLerp: 10,
  rotateSpeed: 1.8, // rad/giây khi giữ Z/C
  dragSensitivity: 0.006, // rad mỗi pixel kéo chuột giữa
  followLerp: 8,
};

export const MAP = {
  halfSize: 100, // bản đồ vuông 200 x 200 m
  walkMargin: 2, // đơn vị không đi sát mép
  groundTileMeters: 4, // 1 ô texture cỏ (64 px) phủ 4 m
};

// 4 vùng đồng tâm quanh Đài (bán kính, m). Vùng 1–3 mỗi vùng chia 4 khu theo góc phần tư.
export const ZONES = [
  { name: 'Thung Lũng', inner: 0, outer: 25 },
  { name: 'Rừng Bóng Râm', inner: 25, outer: 50 },
  { name: 'Hang Đá', inner: 50, outer: 75 },
  { name: 'Lõi Rừng Sương Tím', inner: 75, outer: 100 }, // gồm cả 4 góc vuông của bản đồ
];
// Thứ tự khu theo góc tính từ trục +x, ngược chiều kim đồng hồ khi nhìn từ trên (Bắc = -z = lên màn hình lúc yaw 0)
export const SECTOR_NAMES = ['Đông Bắc', 'Tây Bắc', 'Tây Nam', 'Đông Nam'];

// Quái trại theo vùng: nhân máu/sát thương, tô màu, đội hình vòng quanh Bệ Đá Cổ (kèm 1 Bọ Chúa đứng ngoài).
// camp: loại quái theo thứ tự chỗ đứng trên vòng (id `camp-…-1`, `-2`…). Quái mới (sau 1.3) thay bọ thường 1:1 nên cỡ trại
// giữ nguyên 4 / 5 / 6 con (TẠM, docs/balance.md).
export const ZONE_MONSTERS = {
  1: { hpMul: 1, dmgMul: 1, tint: null, camp: ['mossBeetle', 'webSpitter', 'mossBeetle'] },
  2: { hpMul: 1.7, dmgMul: 1.5, tint: 0xfdba74, camp: ['mossBeetle', 'caveShrieker', 'mossBeetle', 'crystalExploder'] },
  // hạ từ ×2.6 / ×2.1 (raid V3 quá khó, chốt 2026-12-08)
  3: { hpMul: 2.3, dmgMul: 1.8, tint: 0xf0abfc, camp: ['mossBeetle', 'mistStalker', 'mistShaman', 'mistStalker', 'mossBeetle'] },
};
export const CAMP = {
  ringRadius: 3.5, // bọ thường đứng vòng quanh Bệ Đá Cổ
  lordOffset: 2, // Bọ Chúa đứng lệch ra phía ngoài bệ
  wander: 1.5,
};

// Sương mù (lớp phủ phía trên mặt đất, tan theo kiểu lốm đốm pixel — không mờ alpha)
export const FOG = {
  height: 5.5, // m — cao hơn sprite cao nhất để che hết vật bên dưới
  visionRadius: 10, // m — vùng nhìn thấy quanh Trưởng làng khi ở trong sương
  edgeSoftness: 2, // m — dải lốm đốm ở mép tầm nhìn
  cellsPerMeter: 2, // độ mịn của ô màu mây sương (pixel sương)
  ditherCellsPerMeter: 4, // độ mịn ô lốm đốm Bayer ở mép sương / sóng / chạng vạng (mịn hơn → bớt kiểu ô bàn cờ to)
  // Sóng ánh sáng khi thắp trụ: mặt sóng tròn lan từ Bệ Đá Cổ ra hết khu; Soft-Fail tắt trụ thì sương tràn ngược vào
  // (chỉ là hình ảnh — luật che quái vẫn theo isFogged(), đổi ngay khi trụ sáng / tắt)
  waveSeconds: 1.2,
  refogSeconds: 1.0,
  waveBand: 3, // m — bề dày dải lốm đốm ở mặt sóng
  waveColor: 0xbae6fd, // dải sáng ở mặt sóng (sương bị đẩy ra)
  // Viền chạng vạng: dải lốm đốm thưa màu tối lấn vào phía trong mép sương (lỗ nhìn quanh Trưởng làng, mép Vùng 0);
  // mép sương đặc cũng tối dần 2 bậc về màu này. Lốm đốm Bayer, không alpha mờ.
  shadeColor: 0x2a2042,
  penumbraMeters: 2.5,
  penumbraDensity: 0.07, // mật độ lốm đốm tối nhất của dải chạng vạng (sát mép sương)
  rimSoftness: 1, // m — mép sương ở ranh Vùng 0 lốm đốm trong ±chừng này (trước đây cắt thẳng)
  // Bệ Đá Cổ chưa thắp: đốm xanh lam lốm đốm nhìn xuyên sương, nhịp sáng chậm — gợi hướng khám phá
  pedestalGlow: { color: 0x7dd3fc, radius: 2, pulseSeconds: 3, mix: 0.45 },
  // Sau 1.2: viền năng lượng lam ngọc ở mép trong mặt sóng thắp trụ (chỗ ánh sáng trụ chạm bờ sương). Màu (tuyến tính)
  // được nhân để kênh mạnh nhất = hdr > bloom.threshold → hậu kỳ Bloom tỏa quầng; tắt hậu kỳ thì chỉ là lốm đốm lam ngọc
  // sáng. width: phần bề dày waveBand phía trong được tô viền (0–1). Chỉ khi sóng đang lan (rising), không khi sương tràn lại.
  waveRim: { color: 0x2dd4bf, hdr: 1.25, width: 0.5 },
  // Sau 1.2: ban đêm (dayLight().night) sương ngả sắc chàm và hiện vân năng lượng tím hồng trôi chậm, nhịp sáng tắt
  // lốm đốm Bayer. Vân không nhân màu đêm (vẫn nổi) và ở dưới ngưỡng Bloom (không tỏa quầng cả mảng sương).
  night: {
    color: 0x2a2266, // màu chàm sương ngả về (sau khi nhân fogTint)
    mix: 0.35,
    veinColor: 0xe58ae0,
    veinMix: 0.35,
    veinScale: 0.09, // độ to vân (càng nhỏ vân càng thưa, dài)
    veinWidth: 0.025, // độ dày vân (quanh đường đồng mức 0.5 của nhiễu)
    veinDrift: 0.5, // vân trôi theo gió chậm hơn gió thật
    veinPulseSeconds: 7, // nhịp sáng lên / tắt dần của vân (mỗi đoạn lệch pha nhau)
  },
  colorA: 0x2e1f4d,
  colorB: 0x6b4fa0,
  // M6 (đợt 6B): lớp mây mỏng thứ hai trên cao (lệch thị sai khi xoay camera), trôi theo gió chung
  wispColor: 0xa48fd0,
  wispHeight: 8.5, // m — mặt phẳng ảo của lớp mây trên (cao hơn mặt sương thật)
  wispScale: 0.11, // độ to cụm mây trên (càng nhỏ cụm càng to)
  wispDrift: 1.8, // lớp trên trôi nhanh hơn lớp dưới chừng này lần
  baseDrift: 0.35, // lớp dưới trôi theo gió chậm hơn gió thật
  breatheMeters: 0.5, // mép lỗ nhìn quanh Trưởng làng "thở" ra vào chừng này (nhỏ hơn edgeSoftness, isFogged vẫn khớp)
  breatheSeconds: 5,
};

// Vành đá tự nhiên quanh Vùng 0 + 4 cửa ngõ (M4). Ô lưới BUILD.gridSize là đá nếu tâm ô cách Đài trong [bandInner, bandOuter)
// và không phải ô cửa. Mỗi cửa rộng 3 ô (6 m), tâm cửa lệch gateCenter m theo trục ngang (lưới 2 m có tâm ô ở số lẻ).
// Mọi đơn vị (Trưởng làng, lính, dân, quái) bị vành đá chặn, chỉ qua được 4 cửa.
export const RING = {
  radius: 25,
  bandInner: 23.5,
  bandOuter: 26.5,
  gateCellCenters: [-3, -1, 1], // tâm 3 ô cửa theo trục ngang
  gateCenter: -1, // m — tâm cửa theo trục ngang
  gateInner: 20, // m — điểm dẫn đường phía trong cửa
  gateOuter: 30, // m — điểm dẫn đường phía ngoài cửa
  corridorHalfWidth: 2.8, // m — đang ở trong hành lang cửa (theo trục ngang): phủ hết khe cửa 6 m
  corridorRadial: [19, 31], // m — hành lang cửa theo bán kính
  throat: [22.2, 26.2], // m — khe cửa giữa 2 vách đá: đi dọc trục cửa cho tới khi ra khỏi khe
  arcRadius: 30, // m — đi vòng bên ngoài vành đá ở bán kính này
  arcStep: 0.6, // rad — mỗi điểm dẫn đường khi đi vòng
  clearRadius: 28.5, // đoạn thẳng bên ngoài đi gần Đài hơn mức này thì phải đi vòng
  unitRadius: 0.35, // m — bán kính va chạm của đơn vị với đá
  // 4 cửa: hướng trục (dx, dz) từ Đài ra ngoài; Bắc = -z
  gates: [
    { id: 'N', name: 'Bắc', dx: 0, dz: -1 },
    { id: 'E', name: 'Đông', dx: 1, dz: 0 },
    { id: 'S', name: 'Nam', dx: 0, dz: 1 },
    { id: 'W', name: 'Tây', dx: -1, dz: 0 },
  ],
  // Tường Đá Xếp Phủ Rêu (chỉ hình vẽ — va chạm vẫn theo ô đá ở terrain.js): mỗi ô đá 1 mảnh tường, biến thể rút theo
  // weight (seed cố định), lệch ngẫu nhiên ±jitter/2 m, cỡ trong scale. Cọc gỗ chỉ đặt khi cách trục cửa (theo trục ngang)
  // trên stakeGateClear m, để không lẫn với Hàng Rào Gỗ Đá bịt cửa. Không lật ngang (nắng vẽ sẵn từ bên phải).
  wall: {
    seed: 0x51ab1e,
    variants: [
      { sprite: 'wallStone', weight: 0.55 },
      { sprite: 'wallMossy', weight: 0.3 },
      { sprite: 'wallStakes', weight: 0.15 },
    ],
    stakeSprite: 'wallStakes',
    stakeGateClear: 8,
    jitter: 0.4,
    scale: [0.95, 1.08],
    widthScale: 0.85, // nhân bề ngang mảnh tường (chiều cao giữ nguyên): hai sườn trái / phải vòng tròn không chồng mép bậc thang
  },
  treeClearBand: [21.5, 28.5], // không mọc cây trong dải này
  treeClearGate: 4, // m — không mọc cây quanh trục cửa (theo trục ngang), trong dải bán kính treeClearGateRadial
  treeClearGateRadial: [15, 35], // m — lối vào cửa (theo bán kính) không mọc cây
  // Va chạm & dò đường (terrain.js): bước dò nhỏ để không xuyên đá
  pushOutStep: 0.1, // m — bước dò điểm trống khi đẩy đơn vị kẹt trong đá ra ngoài
  pushOutMax: 3, // m — dò tối đa bấy nhiêu theo hướng bán kính
  lineSampleStep: 0.25, // m — lấy mẫu đoạn thẳng khi kiểm tra đường đi không chạm đá
  sweepStep: 0.5, // m — đẩy lùi dài (Golem đập đất) chia thành bước ngắn bằng này
};

// Đội hình một đợt quái: `beetles` bọ thường (một phần đổi sang quái mới theo `mix`) + `lords` Bọ Chúa.
// Thứ tự khóa = thứ tự ra quân: bọ thường, quái mới, Bọ Chúa sau cùng.
function mixMonsters(beetles, lords, mix, wave) {
  const out = { mossBeetle: beetles };
  for (const { type, share, max, fromWave } of mix) {
    const n = wave >= fromWave ? Math.min(max, Math.floor(beetles * share), out.mossBeetle) : 0;
    if (n <= 0) continue;
    out[type] = n;
    out.mossBeetle -= n;
  }
  out.beetleLord = lords;
  return out;
}

// Áp Lực Sương & Fog Raid (M4). Áp lực chỉ tăng khi đã thắp ít nhất 1 Trụ Ánh Sáng.
export const RAID = {
  baseFillSeconds: 480, // áp lực 0 → 100% trong chừng này giây (mức gốc)
  fillBonusPerTower: 0.12, // mỗi trụ đang sáng tăng tốc độ đầy thêm 12%
  alarmSeconds: 60, // báo động trước khi quái tràn vào
  gatesByWave: (wave) => (wave <= 1 ? 1 : wave <= 3 ? 2 : 3), // số cửa quái tràn vào
  spawnRadius: 34, // m — quái xuất hiện ngoài cửa
  spawnLateral: 2, // m — lệch ngẫu nhiên theo trục ngang
  spawnInterval: 1.2, // giây giữa 2 lượt xuất quái (mỗi lượt 1 con ở mỗi cửa còn quái chờ)
  // Đội hình quái theo đợt: bọ thường + Bọ Chúa, cấp vùng quyết định máu/sát thương/Giáp (ZONE_MONSTERS, MONSTER_ARMOR)
  // level = cấp quái raid lúc bắt đầu đợt (raidLevel); lordCapByLevel giới hạn thêm số Bọ Chúa theo cấp.
  // Quái mới thay một phần bọ thường theo cấp raid (mixByLevel) → tổng số quái và trần 20 không đổi.
  waveMonsters: (wave, level = RAID.minLevel) => mixMonsters(
    Math.min(16, 4 + 2 * (wave - 1)),
    Math.min(4, RAID.lordCapByLevel[level] ?? Infinity, Math.floor(wave / 2)),
    RAID.mixByLevel[level] ?? [],
    wave,
  ),
  // Quái mới theo cấp raid (TẠM): mỗi loại thay min(max, ⌊số bọ × share⌋) bọ thường, chỉ từ đợt fromWave.
  // Cấp Vùng 1 có Nhện; Vùng 2 thêm Dơi + Bọ Nổ; Vùng 3 thêm Sát Thủ + Pháp Sư (tối đa 2 Pháp Sư).
  mixByLevel: {
    1: [{ type: 'webSpitter', share: 0.25, max: 3, fromWave: 2 }],
    2: [
      { type: 'webSpitter', share: 0.15, max: 2, fromWave: 2 },
      { type: 'caveShrieker', share: 0.2, max: 3, fromWave: 2 },
      { type: 'crystalExploder', share: 0.15, max: 2, fromWave: 2 },
    ],
    3: [
      { type: 'webSpitter', share: 0.1, max: 2, fromWave: 2 },
      { type: 'caveShrieker', share: 0.1, max: 2, fromWave: 2 },
      { type: 'crystalExploder', share: 0.1, max: 2, fromWave: 2 },
      { type: 'mistStalker', share: 0.2, max: 3, fromWave: 2 },
      { type: 'mistShaman', share: 0.1, max: 2, fromWave: 3 },
    ],
  },
  // Tối đa 3 Bọ Chúa khi quái raid cấp Vùng 3 (TẠM — đợt 8+ bớt 1 con; mô phỏng ở docs/balance.md)
  lordCapByLevel: { 3: 3 },
  // Cấp vùng của quái raid = vùng cao nhất có ít nhất levelMinLitTowers Trụ Ánh Sáng đang sáng (state.js raidLevel):
  // thắp 1 trụ đầu tiên ở vùng mới chưa làm raid vọt khó (chốt ở D6, audit vòng 3).
  // Không vùng nào đủ trụ (vd. Soft-Fail tắt bớt) thì dùng minLevel.
  minLevel: 1,
  levelMinLitTowers: 2,
  chaseRadius: 10, // m — quái raid đuổi Trưởng làng/lính tối đa chừng này rồi quay lại đánh Đài
  reaggroDelay: 6, // s — vừa bỏ đuổi (quá chaseRadius) thì không phát hiện lại phe ta, đi thẳng về Đài (chống thả diều)
  altarReach: 2.4, // m — đứng cách tâm Đài chừng này để đánh Đài
  altarMinDistance: 1.8, // m — quái raid không đứng gần tâm Đài hơn mức này (thân Đài)
  retreatSeconds: 12, // Soft-Fail: quái rút lui, quá thời gian này thì biến mất
  softFailAltarHp: 0.5, // Đài hồi về 50% HP
  softFailStorageLoss: 0.2, // mất 20% tài nguyên trong kho
  altarRegenPerSecond: 0.02, // ngoài Fog Raid Đài hồi 2% MaxHP/giây
  chestOffset: 3.5, // m — Rương Sương Mù xuất hiện cạnh Đài
  chestStartAngle: Math.PI * 0.25, // rad — góc rương đầu tiên quanh Đài
  chestAngleStep: 1.1, // rad — nhiều rương chưa mở thì xếp vòng quanh Đài
};

// Thách Thức Sương Đêm (M4): chế độ vô tận, mở khóa khi hạ Boss có cờ `unlocks` (Cổ Thụ Hắc Ám).
// Người chơi bấm ở Đài để bắt đầu; trời đêm suốt thử thách; đợt nối đợt, quái mạnh dần không giới hạn.
// Dùng lại máy Fog Raid (raid.js): pha ALARM = giờ nghỉ giữa đợt, RAID = đang đánh. Thua = phạt đúng như Soft-Fail (RAID.softFail*, đã chốt 2026-12-08).
// Mọi số dưới đây là TẠM (docs/decisions.md).
export const CHALLENGE = {
  name: 'Thách Thức Sương Đêm',
  firstAlarmSeconds: 30, // báo động trước đợt 1
  breakSeconds: 20, // nghỉ giữa 2 đợt (dựng lại rào, hồi sinh lính được)
  level: 3, // quái dùng chỉ số trại Vùng 3 (ZONE_MONSTERS[3])
  gatesByWave: (wave) => (wave <= 1 ? 2 : wave <= 3 ? 3 : 4),
  // Số quái theo đợt, tối đa 16 bọ + 4 Bọ Chúa (cùng trần hiệu năng 20 quái của Fog Raid)
  // Quái mới pha theo bảng cấp Vùng 3 của Fog Raid (thay bọ thường, không thêm quái)
  waveMonsters: (wave) => mixMonsters(
    Math.min(16, 6 + 2 * (wave - 1)),
    Math.min(4, 1 + Math.floor((wave - 1) / 2)),
    RAID.mixByLevel[3],
    wave,
  ),
  // Quá trần số lượng thì quái mạnh dần mãi: nhân thêm máu / sát thương theo đợt (trên nền Vùng 3)
  hpPerWave: 0.1, // +10% máu mỗi đợt sau đợt 1
  dmgPerWave: 0.05, // +5% sát thương mỗi đợt sau đợt 1
  // Thưởng mỗi đợt thắng: vào thẳng kho / túi vật phẩm (cao hơn raid thường vì thua bị phạt Soft-Fail)
  waveReward: (wave) => ({ amber: 3 + Math.floor(wave / 2), bluestone: 2 + Math.floor(wave / 3) }),
  milestoneEvery: 4, // cứ 4 đợt thêm thưởng mốc
  milestoneItems: { blueprint: 1, reviveCrystal: 1 },
  // Đợt mốc (cùng nhịp milestoneEvery): 1 Tiểu Boss dẫn đầu, ra trước tiên ở cửa đông quái nhất, có đập đất.
  // level 0 = không nhân theo vùng (như Golem ở hang), vẫn nhân máu / sát thương theo đợt như quái thử thách khác.
  // slots: số chỗ chiếm trong trần 20 quái — quá trần thì bớt bọ (replaces) cho vừa.
  leader: { type: 'challengeGolem', level: 0, slots: 2, replaces: 'mossBeetle', maxMonsters: 20 },
};

// Ngủ đông trại quái (CLAUDE.md mục 4)
export const CULLING = {
  sleepDistance: 25,
  wakeDistance: 22,
};

// Trụ Ánh Sáng
export const TOWER = {
  buildCost: { wood: 40, stone: 30 }, // xây lần đầu
  relightCost: { wood: 20, stone: 15 }, // thắp lại sau Soft-Fail (M4)
  channelSeconds: 3,
  interactRange: 3.5, // m tính từ tâm bệ
  litGlowColor: 0x0e7490, // trụ đang sáng phát quang nhẹ
  litGlowIntensity: 0.3,
};

// Điểm khai thác Gỗ Sồi / Đá Rêu ở Vùng 0 (maxStock / regenSeconds mặc định; loại nào khai báo riêng trong ENTITIES thì theo loại đó)
export const NODES = {
  harvestRange: 3, // m
  harvestSeconds: 2, // thời gian kênh mỗi lần khai thác
  harvestAmount: 5,
  maxStock: 20,
  regenSeconds: 15, // mỗi chừng này giây hồi 1 đơn vị, tới maxStock
};

// Làm nổi bật điểm thu hoạch (sau 1.3): điểm khai thác còn hàng mà Trưởng làng khai thác được (mỏ phải đã thắp trụ) hiện
// viền pixel 1 px (không chịu ánh sáng, không bắt Bloom) khi Trưởng làng đứng gần; trong tầm khai thác thì viền đậm hơn
// và lấp lánh. Chỉ hình ảnh: state.js › harvestHint() chọn mức, world.js đặt uniform của shader sprite chung.
export const HARVEST_HINT = {
  range: 5, // m — bắt đầu hiện viền mờ (tầm khai thác thật là NODES.harvestRange)
  color: 0xfde68a, // viền vàng nhạt
  nearLevel: 0.5, // độ sáng viền khi ở gần nhưng chưa trong tầm khai thác (0–1)
  reachLevel: 0.85, // trong tầm khai thác
  nightBoost: 0.3, // ban đêm cộng thêm (× nightFactor), kẹp tối đa 1
  pulse: 0.15, // biên độ thở của viền (± phần độ sáng)
  pulseSpeed: 3, // rad/s
  sparkleColor: 0xfffbeb,
  sparkleRate: 1.6, // số đốm lấp lánh mỗi giây (mỗi đốm: chấm → dấu cộng → tắt)
};

export const SPRITE = {
  weaponLayerOffset: 0.01, // m — sprite vũ khí nằm trước thân một chút để không nhấp nháy chồng hình
  bobSpeed: 12,
  bobHeight: 0.12,
  tiltAngle: 0.08, // rad
};

// Khung hình diễn hoạt (M6 đợt 6D — anim.js chọn khung, sprites.js vẽ khung, combat.js áp lên mesh).
// Bộ khung mỗi sprite: idle 2, walk 4, attack 3, death 3 (+ dân làng: work 3 theo dụng cụ, carry 4).
export const ANIM = {
  strideMeters: 0.32, // đi được chừng này (m) thì sang khung đi kế (đổi theo quãng đường, chân không trượt)
  carryStrideMeters: 0.26, // khuân đồ: bước ngắn hơn
  breatheSeconds: 1.8, // chu kỳ thở khi đứng (2 khung), lệch pha theo id
  attack: [0.06, 0.14, 0.12], // giây cho 3 khung đánh: gồng / ra đòn / thu (chạy khi có sự kiện 'attack')
  death: { frameSeconds: [0.14, 0.16], holdSeconds: 0.45, dissolveSeconds: 0.6 }, // khuỵu, ngã, nằm giữ rồi tan Bayer
  faint: { frameSeconds: [0.12, 0.14] }, // Trưởng làng ngất: khuỵu, ngã rồi nằm (không tan)
  // Dân làng khai thác: 3 khung vung dụng cụ mỗi nhịp AUDIO.gatherTapSeconds, khung ra đòn trùng tiếng chặt / đào
  work: { strikeShare: 0.35, raiseShare: 0.4 }, // phần nhịp: [0, strike) ra đòn, [strike, strike + raise) thu, còn lại gồng
  workTool: { wood: 'axe', food: 'sickle', default: 'pick' },
  // Kiểu ra đòn (ENTITIES.swing): mỗi khung { fist: [x, y] góc trên-trái nắm tay 3×3 trên thân 32×32,
  // rot: góc xoay vũ khí con (rad, dương = ngửa ra sau) }. weaponFollowsFist: false → vũ khí đứng yên (cung: tay kéo dây).
  baseFist: [23, 20],
  swings: {
    slash: { weaponFollowsFist: true, frames: [{ fist: [21, 13], rot: 0.9 }, { fist: [25, 21], rot: -1.2 }, { fist: [24, 20], rot: -0.35 }] },
    thrust: { weaponFollowsFist: true, frames: [{ fist: [21, 19], rot: -1.0 }, { fist: [26, 19], rot: -1.45 }, { fist: [24, 20], rot: -0.5 }] },
    draw: { weaponFollowsFist: false, frames: [{ fist: [22, 20], rot: 0 }, { fist: [19, 20], rot: 0 }, { fist: [23, 20], rot: 0 }] },
    raise: { weaponFollowsFist: true, frames: [{ fist: [23, 17], rot: 0.15 }, { fist: [23, 14], rot: 0 }, { fist: [23, 19], rot: 0.05 }] },
  },
};

// ---------- Cảm giác đánh (CLAUDE.md mục 3.4) ----------

export const FX = {
  // Tấn công: lao về phía mục tiêu + kéo giãn rồi nảy về
  lungeDistance: 0.35, // m (cận chiến)
  castLungeDistance: 0.1, // m (đánh xa — chỉ nhích nhẹ)
  lungeSeconds: 0.18,
  stretch: { x: 0.85, y: 1.25 },
  // Trúng đòn: chớp trắng + đẩy lùi
  flashSeconds: 0.08,
  knockbackDistance: 0.25,
  knockbackSeconds: 0.15,
  knockSquash: { x: 1.15, y: 0.85 }, // bị đẩy lùi: bẹt ra rồi nảy về trong knockbackSeconds
  // Hit-stop & rung camera
  hitStopSeconds: 0.05, // khi hạ gục quái
  killShake: { strength: 0.12, seconds: 0.15 },
  feelRange: 16, // m — hit-stop/rung/tiếng chết khi hạ quái chỉ khi chỗ quái chết gần Trưởng làng chừng này (lính tuần tra đánh ở xa thì không)
  faintShake: { strength: 0.35, seconds: 0.4 },
  // Số sát thương
  numberPool: 40,
  numberRise: 0.9, // m
  numberSeconds: 0.7,
  numberPixelsPerMeter: 28,
  numberColors: { toEnemy: '#fff7d6', toAlly: '#f87171', shield: '#67e8f9', crit: '#facc15', heal: '#4ade80' },
  shieldTint: 0x0e7490, // thân phát sáng xanh nhạt khi còn khiên
  shieldTintIntensity: 0.5,
  hornShake: { strength: 0.12, seconds: 0.12 }, // Tù Và: rung nhẹ, không hit-stop
  shockwaveSeconds: 0.35, // sóng xung kích Tù Và lan ra rồi tắt
  totemWaveSeconds: 0.5, // sóng xung Cọc Tiêu lan từ cọc ra hết tầm hồi
  shockwaveRadius: 5, // m
  auraPulseAmount: 0.02,
  // Hạt hiệu ứng
  particlePool: 160,
  particleSize: 0.14, // m
  particleSeconds: 0.5,
  particleGravity: 9,
  deathBurst: 12,
  sparkleBurst: 14, // hồi sinh / tỉnh lại
  // Đạn bay (hình ảnh — vị trí lấy từ state.projectiles)
  projectilePool: 40,
  projectileSize: 0.35,
  // Đồ rơi bay về Trưởng làng
  lootPoolPerResource: 8, // mỗi loại tài nguyên (gỗ, đá, lương thực, 3 quặng) 8 sprite đồ rơi dùng lại
  lootPopSeconds: 0.35,
  lootPopHeight: 0.8,
  lootFlySpeed: 14, // m/giây
  // Vệt chém / đâm (chỉ hiển thị): lính cận chiến có `swing` khớp một kiểu ở đây thì mỗi đòn hiện 1 vệt pixel 3 khung
  // đè lên mục tiêu, màu theo bậc vũ khí (WEAPON_TIERS.trail). sprite: tiền tố tên khung trong sprites.js (…0, …1, …2).
  // back: m lùi về phía người đánh theo chiều ngang màn hình (vệt vẽ hướng sang phải, lật khi đòn đi sang trái);
  // height: m (nhân scale mục tiêu); size: cỡ vệt (1 = 24 px ↔ 1,5 m); towardCamera: m kéo về phía camera để nổi
  // trước mục tiêu (kéo xa quá thì vệt tụt xuống trên màn hình vì camera nhìn chéo xuống).
  // bloom: nhân màu khi Bloom bật (bậc 2+ vượt trắng → tỏa quầng).
  slashTrail: {
    pool: 8, seconds: 0.22, maxDistance: 24, towardCamera: 0.3, bloom: 1.6,
    swings: {
      slash: { sprite: 'trailArc', back: 0.5, height: 0.95, size: 1.3 },
      thrust: { sprite: 'trailStab', back: 0.8, height: 0.8, size: 1.2 },
    },
  },
  // Dấu vết chiến trường (decal mặt đất, chỉ hiển thị): chiêu `slam` / `beam` của Boss để lại vết, sống seconds giây rồi
  // tan lốm đốm Bayer trong dissolveSeconds cuối (không mờ alpha). pool: số vết mỗi loại (hồi chiêu ngắn hơn đời vết).
  // size: m (cạnh plane; vết quạt theo beam.length của Boss).
  scars: {
    seconds: 15, dissolveSeconds: 6, pool: 2,
    crack: { sprite: 'scarCrack', size: 6.5 },
    scorch: { sprite: 'scarScorch', angleDeg: 70 }, // angleDeg: góc quạt vẽ sẵn, khớp beam.angleDeg của Boss
  },
  // Mảnh vụn khi Hàng Rào vỡ: count mảnh nảy ra, lăn lóc rồi nằm lại, hết seconds thì nhấp nháy tắt
  debris: { pool: 16, count: [6, 8], seconds: 1.2, speed: [1.6, 3.2], up: [2.6, 3.8], gravity: 14, bounce: 0.35, friction: 0.55 },
  // Bong bóng biểu cảm 16×16 trên đầu (chỉ hiển thị, đọc state + sự kiện): mỗi loại 1 InstancedMesh, tối đa pool thể hiện.
  // alert: báo động raid (dân + lính) và lúc dân bắt đầu chạy trốn; heart: thắng raid / đợt Thách Thức; sleep: dân nhàn
  // rỗi đứng nghỉ khi đêm (nightFactor ≥ sleepNight). height: m trên chân (nhân scale thực thể); popSeconds: nảy lúc hiện.
  emotes: {
    pool: 24, seconds: 2, height: 2.4, scale: 0.9, popSeconds: 0.18, bob: 0.06, sleepNight: 0.6, sleepRise: 0.25,
    sprites: { alert: 'emoteAlert', heart: 'emoteHeart', sleep: 'emoteSleep' },
  },
};

// Hiệu ứng pixelfx (thư viện ngoài, MIT — src/vendor/pixelfx): mỗi hiệu ứng vẽ vào khung pixel riêng rồi đẩy lên
// DataTexture của một billboard MeshBasicMaterial + alphaTest (không mờ alpha). Mỗi loại có pool cố định.
// module: tên trong bảng MODULES ở src/effects/index.js. pixelsPerMeter: độ to (16 = cùng cỡ điểm ảnh với sprite).
// glow (mặc định 1): nhân độ sáng quầng — quầng mờ được vẽ thành lốm đốm Bayer, glow nhỏ thì lốm đốm thưa hơn.
export const PIXEL_FX = {
  enabled: true,
  redrawFps: 30, // mỗi ô vẽ lại texture chừng này lần/giây (hiệu ứng gốc 30 fps), nhịp riêng từng ô nên không dồn vào 1 frame
  paintBudgetMs: 2, // ms CPU tối đa mỗi frame để vẽ lại texture (đông hiệu ứng thì ô tới lượt chờ frame sau; luôn vẽ ≥ 1 ô)
  maxDistance: 24, // m — xa Trưởng làng hơn thì không sinh hiệu ứng (ngoài màn hình, đỡ tốn)
  towardCamera: 0.35, // m — đẩy billboard về phía camera để không lẫn vào sprite mục tiêu
  kinds: {
    // Tia lửa khi lính / Trưởng làng đánh trúng quái
    hit: { module: 'hitSpark', pool: 10, pixelsPerMeter: 20, options: { height: 22 } },
    // Chí mạng: vòng sáng vàng + tia lửa to hơn
    crit: { module: 'critHit', pool: 3, pixelsPerMeter: 32, options: {} },
    // Quái chết: khói "poof" màu rêu
    poof: {
      module: 'poof', pool: 6, pixelsPerMeter: 24,
      options: { palette: ['#1c2414', '#3f4a2a', '#6b7a4a', '#a3b38a', '#dfe8cc', '#ffffff'], stars: ['#84cc16', '#d9f99d', '#ffffff'] },
    },
    // Thắp Trụ Ánh Sáng: cột sáng thánh màu ngọc lam (hợp màu tinh thể)
    pillar: {
      module: 'holyPillar', pool: 1, pixelsPerMeter: 24,
      options: { palette: ['#083344', '#0e7490', '#22d3ee', '#67e8f9', '#cffafe', '#ffffff'] },
    },
    // Đom đóm ban đêm (hiệu ứng tự viết theo chuẩn pixelfx: src/effects/night-fireflies.js)
    fireflies: { module: 'fireflies', pool: 4, pixelsPerMeter: 16, options: {}, bloom: 1.8 }, // bloom: nhân màu khi hậu kỳ bật
  },
  fireflies: {
    minNight: 0.6, // bật khi nightFactor ≥ chừng này (0 ngày → 1 đêm hẳn)
    radius: { min: 4, max: 11 }, // m quanh Trưởng làng, chỉ chỗ không bị sương che
    relocateDistance: 15, // m — bầy cách Trưởng làng xa hơn thì dời tới chỗ mới
  },
};

// Đạn bay của đơn vị đánh xa: sát thương tính khi đạn chạm mục tiêu
export const PROJECTILES = {
  speed: 22, // m/giây
  hitRadius: 0.35,
  launchHeight: 1.1, // m — đạn bay ở độ cao này
  styles: {
    bolt: { color: 0x5eead4, bloom: 1.8 }, // gậy tinh thể Trưởng làng (bloom: nhân màu khi hậu kỳ bật)
    arrow: { color: 0xd9f99d }, // Cung thủ
    orb: { color: 0xc4b5fd, bloom: 1.8 }, // Pháp sư
    // Đạn của quái (sound: tiếng phát khi bắn, dùng lại âm có sẵn)
    web: { color: 0xf5f5f4, sound: 'arrow' }, // Nhện Phun Tơ: tia tơ trắng
    mistBolt: { color: 0xd946ef, bloom: 1.6, sound: 'orb' }, // Pháp Sư Sương Mù: cầu sương tím
    beam: { color: 0xa7f3d0 }, // Chòi Canh (lõi Gỗ); lõi bậc 2–4 lấy màu WEAPON_TIERS
  },
};

// Chất lượng đồ họa (M6 đợt 6E, quality.js): chọn trong Cài đặt, ghi nhớ cho lần sau (chỉ ghi khi bấm, ngoài vòng lặp).
// 'light' cho máy yếu (vd. Intel UHD 620): tắt đèn dùng chung trên sprite, bụi cỏ, sương sát đất, hạt không khí / khói /
// tàn lửa, lớp mây trên của sương; độ phân giải điểm ảnh tối đa lightPixelRatio. Đổi mức thì các shader có đèn biên dịch
// lại 1 lần (số đèn đổi) — chỉ xảy ra lúc bấm nút trong menu, không lúc đang chơi.
export const GRAPHICS = {
  levels: ['full', 'light'],
  storageKey: 'lrtt-graphics',
  fullPixelRatio: 2, // trần devicePixelRatio ở mức Đầy đủ
  lightPixelRatio: 1,
  // Hậu kỳ (sau 1.2, postfx.js): EffectComposer → bloom → tilt-shift → OutputPass. Chọn trong Cài đặt, ghi nhớ như mức
  // đồ họa; mức Nhẹ luôn tắt. Số chỉnh bằng mắt (ảnh so sánh 2026-12-08).
  postProcessing: {
    modes: ['off', 'smooth', 'pixel'], // tắt | bloom mượt (UnrealBloomPass) | bloom pixel (bậc màu + lốm đốm Bayer)
    defaultMode: 'smooth', // người dùng chốt 2026-12-08: giữ cả hai kiểu, mặc định mượt
    storageKey: 'lrtt-postfx',
    tiltStorageKey: 'lrtt-tiltshift', // tilt-shift bật / tắt riêng, mặc định tắt
    bloom: {
      threshold: 1.0, // kênh màu mạnh nhất (tuyến tính); sprite thường bị kẹp dưới trắng → chỉ vật được đẩy sáng mới tỏa quầng
      strength: 0.45,
      radius: 0.55,
      resolutionScale: 0.5, // bloom tính từ 1/4 điểm ảnh màn hình (UnrealBloomPass tự chia đôi thêm) cho máy yếu
    },
    // Bloom pixel: ô quầng = cellPx điểm ảnh CSS; quầng (kênh mạnh nhất) chia bands bậc, đạt bậc cao nhất ở full, bậc
    // cao nhất cộng thêm peak; mép mỗi bậc lốm đốm rộng edge (như vũng sáng); dưới cut phần bậc đầu thì bỏ hẳn.
    pixelBloom: { strength: 0.6, cellPx: 3, bands: 3, full: 0.6, peak: 0.55, edge: 0.5, cut: 0.35 },
    tiltShift: { top: 0.18, bottom: 0.15, maxRadiusPx: 2.5 }, // mờ dần tới mép trên / dưới, giữa sắc nét
    // Đẩy sáng chọn lọc (chỉ khi hậu kỳ bật — tắt thì nhìn y như cũ): điểm ảnh tinh thể của sprite (crystal() / p.glow()
    // trong sprites.js) cộng thêm chính màu của nó × sprite × spriteGain[tên]; đạn / hiệu ứng pixelfx nhân màu theo
    // PROJECTILES.styles[].bloom / PIXEL_FX.kinds[].bloom.
    glow: { sprite: 1.0, spriteGain: { copperMine: 0, crystalBug: 0.55 } }, // Bọ Nổ: khung gồng gần trắng, gain 1 thì cháy trắng mất hình
    poolGround: 0.15, // độ sáng (sRGB 0–1) mặt đất đêm điển hình: vũng sáng qua hậu kỳ khớp đúng ở mức này
  },
};

// Âm thanh (audio.js): hiệu ứng tổng hợp + nhạc nền theo trạng thái. Số âm lượng, nhịp, vùng nghe là số TẠM (chỉnh bằng tai).
export const AUDIO = {
  masterVolume: 0.35,
  sfxVolume: 1, // nhân thêm cho hiệu ứng
  musicVolume: 0.8, // nhân thêm cho nhạc nền
  minIntervalMs: 35, // cùng 1 loại âm không phát dày hơn mức này
  modes: ['all', 'sfx', 'off'], // phím M xoay vòng: tất cả → chỉ hiệu ứng (tắt nhạc) → tắt hết
  modeStorageKey: 'lrtt-audio-mode', // chỉ ghi khi bấm M (không ghi trong vòng lặp)
  // Thanh trượt Cài đặt (M5): hệ số 0–1 nhân thêm vào masterVolume / musicVolume / sfxVolume ở trên
  volumeStorageKey: 'lrtt-audio-volume', // chỉ ghi khi thả thanh trượt (không ghi trong vòng lặp)
  defaultVolumes: { master: 1, music: 1, sfx: 1 },
  // Tiếng đào / chặt khi Trưởng làng kênh khai thác, và tiếng dân khai thác ở gần
  harvestTapSeconds: 0.45,
  gatherTapSeconds: 0.9,
  gatherHearRange: 12, // m — dân khai thác xa hơn mức này thì không nghe
  music: {
    lookahead: 0.2, // giây lên lịch nốt trước
    fadeSeconds: 1.5, // chuyển bài: bài cũ tắt dần, bài mới lên dần
    battleRange: 14, // m — quái đang nhắm phe ta trong tầm này quanh Trưởng làng → nhạc chiến đấu
    bossRange: 24, // m — Boss đang giao chiến trong tầm này → nhạc Boss
    battleHoldSeconds: 8, // hết giao tranh vẫn giữ nhạc chiến đấu thêm chừng này (tránh đổi bài liên tục)
    nightThreshold: 0.5, // nightFactor ≥ mức này → nhạc đêm
    // Mỗi bài: nhịp, nốt gốc (MIDI), thang âm & vòng hợp âm (bán cung so với gốc, 1 hợp âm / ô nhịp),
    // các lớp nhạc cụ; bước = nốt móc kép (16 bước / ô nhịp)
    moods: {
      day: {
        bpm: 84, root: 50, scale: [0, 2, 4, 7, 9],
        chords: [[0, 4, 7], [-3, 0, 4], [-5, -1, 2], [-7, -3, 0]],
        pad: { wave: 'triangle', volume: 0.1, cutoff: 1400 },
        bass: { wave: 'sine', volume: 0.32, steps: [0, 10] },
        lead: { wave: 'triangle', volume: 0.14, density: 0.4, octave: 24, release: 0.5, steps: [0, 2, 4, 6, 8, 10, 12, 14] },
        hat: { volume: 0.03, steps: [4, 12] },
      },
      night: {
        bpm: 64, root: 45, scale: [0, 3, 5, 7, 10],
        chords: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]],
        pad: { wave: 'sine', volume: 0.14, cutoff: 800 },
        bass: { wave: 'sine', volume: 0.26, steps: [0] },
        lead: { wave: 'sine', volume: 0.12, density: 0.22, octave: 24, release: 1.4, steps: [0, 4, 6, 8, 12] },
      },
      alarm: {
        bpm: 96, root: 38, scale: [0, 1, 3, 5, 7, 8, 10],
        chords: [[0, 3, 7], [0, 3, 7], [1, 5, 8], [0, 3, 7]],
        pad: { wave: 'sawtooth', volume: 0.08, cutoff: 500 },
        bass: { wave: 'sawtooth', volume: 0.2, cutoff: 380, steps: [0, 3, 6, 8, 11, 14] },
        kick: { volume: 0.8, steps: [0, 8] },
        lead: { wave: 'square', volume: 0.05, density: 0.15, octave: 24, release: 0.3, cutoff: 1200, steps: [0, 4, 8, 12] },
      },
      battle: {
        bpm: 132, root: 45, scale: [0, 2, 3, 5, 7, 8, 10],
        chords: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-5, -1, 2]],
        pad: { wave: 'square', volume: 0.05, cutoff: 900 },
        bass: { wave: 'sawtooth', volume: 0.18, cutoff: 650, steps: [0, 2, 4, 6, 8, 10, 12, 14] },
        lead: { wave: 'square', volume: 0.06, arp: true, octave: 12, release: 0.12, cutoff: 2200, steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] },
        kick: { volume: 0.9, steps: [0, 4, 8, 12] },
        snare: { volume: 0.24, steps: [4, 12] },
        hat: { volume: 0.04, steps: [2, 6, 10, 14] },
      },
      boss: {
        bpm: 144, root: 40, scale: [0, 1, 3, 5, 7, 8, 10],
        chords: [[0, 3, 7], [1, 4, 8], [0, 3, 7], [-1, 2, 5]],
        pad: { wave: 'sawtooth', volume: 0.08, cutoff: 700 },
        bass: { wave: 'sawtooth', volume: 0.2, cutoff: 500, steps: [0, 1, 3, 4, 6, 8, 9, 11, 12, 14] },
        lead: { wave: 'sawtooth', volume: 0.07, density: 0.35, octave: 24, release: 0.18, cutoff: 1600, steps: [0, 2, 3, 6, 8, 10, 11, 14] },
        kick: { volume: 1, steps: [0, 3, 6, 8, 11, 14] },
        snare: { volume: 0.28, steps: [4, 12] },
        hat: { volume: 0.04, steps: [1, 3, 5, 7, 9, 11, 13, 15] },
      },
    },
  },
  // Âm nền theo vùng (sau 1.1): tiếng ồn hồng qua 1 bộ lọc dải (freq Hz, q) + 1 nốt trầm (drone, droneHz), theo vùng Trưởng
  // làng đứng (trọng số zoneWeights, chuyển dần trong glideSeconds). Cơn gió: biên độ dao động gust (0–1) với nhịp gustHz.
  // Đi qua bus hiệu ứng (thanh trượt Hiệu ứng; phím M "tắt hết" thì tắt). Nhạc chiến đấu / báo động / Boss (musicMood)
  // → nhỏ còn duck lần; ban đêm nhân nightMul. gain chỉnh để mỗi vùng nhỏ hơn nhạc nền ban ngày ~7–8 dB.
  ambience: {
    glideSeconds: 1.5,
    duck: 0.35,
    nightMul: 0.8,
    zones: [
      { freq: 420, q: 0.5, gain: 0.125, gustHz: 0.07, gust: 0.6, drone: 0, droneHz: 55 }, // Thung Lũng: gió nhẹ thoáng
      { freq: 2400, q: 0.8, gain: 0.19, gustHz: 0.19, gust: 0.75, drone: 0, droneHz: 55 }, // Rừng Bóng Râm: lá xào xạc
      { freq: 700, q: 7, gain: 0.45, gustHz: 0.05, gust: 0.5, drone: 0.012, droneHz: 73 }, // Hang Đá: gió rít vang hang
      { freq: 200, q: 1.2, gain: 0.12, gustHz: 0.11, gust: 0.45, drone: 0.022, droneHz: 49 }, // Lõi Rừng Sương Tím: trầm rung
    ],
  },
};

export const UI = {
  toastSeconds: 2.5,
  hudRestoreHintSeconds: 3, // phím U ẩn HUD: dòng nhắc "nhấn U để hiện lại" hiện bấy nhiêu giây
};

// Tên riêng của dân làng và binh lính (sau 1.3). Gán lúc sinh ra (addEntity / ván mới), lưu trong save (trường `name`);
// dân thành lính giữ nguyên tên. Chọn tên theo id (băm) rồi dò tới tên chưa ai dùng → mỗi ván đa dạng mà vẫn cố định;
// dùng hết danh sách thì đánh số ("Rêu 2").
export const UNIT_NAMES = {
  kinds: ['villager', 'soldier'], // loại thực thể (ENTITIES.kind) có tên riêng
  pool: [
    'Rêu', 'Đá Cuội', 'Sỏi', 'Mầm', 'Nấm', 'Hổ Phách', 'Sương', 'Lá Non', 'Cỏ May', 'Đom Đóm', 'Suối', 'Gió',
    'Than', 'Thông', 'Sồi', 'Dương Xỉ', 'Hạt Dẻ', 'Bấc', 'Mây', 'Rơm', 'Bèo', 'Củ Mài', 'Lam', 'Đồng',
  ],
  // Nhãn tên pixel trên đầu (DOM, font VT323 của HUD): rê chuột vào đơn vị thì hiện; phím N / Cài đặt: luôn hiện
  label: {
    height: 2.1, // m — sát trên đầu (sprite người 32 px = 2 m)
    carryHeight: 2.8, // m — dân đang mang hàng: trên icon nguyên liệu (HAUL.iconHeight)
    hoverHz: 10, // dò con trỏ (raycast) bấy nhiêu lần mỗi giây
    storageKey: 'lrtt-unit-names', // localStorage: '1' = luôn hiện
  },
};

// Rùa Đá Thồ Hàng (sau 1.3): nuôi ở thẻ Trại Khai Thác & Kho (ENTITIES.storehouse.raises). Tự đi tuyến khai thác xa:
// điểm đang có dân khuân vác và xa điểm tập kết nhất (ưu tiên tuyến chưa có rùa khác), xét lại sau mỗi chuyến.
// Không có tuyến nào thì loanh quanh Kho. Số đã chốt 2026-12-11 — docs/balance.md.
export const PACK_BEAST = {
  type: 'packTurtle',
  max: 2, // tối đa cả làng
  cost: { food: 30, wood: 20 },
  spawnOffset: 2.8, // m — rùa mới đứng cạnh Kho
  idleRadius: 3.5, // m — rảnh thì loanh quanh Kho trong chừng này
};

// Ngăn kéo Danh sách Nhân lực ở mép phải (ui.js): mặc định thu gọn, bấm < / > để mở / đóng.
// Bấm tên → camera xem xa bám theo người đó + mở thẻ (lệnh FOCUS_UNIT, main.js); đi WASD thì camera về Trưởng Làng.
export const ROSTER = {
  refreshSeconds: 0.25, // đang mở: cập nhật trạng thái bấy lâu một lần
  status: {
    idle: 'Rảnh rỗi',
    waiting: 'Chờ chỗ ở',
    sheltering: 'Trú ẩn', // Fog Raid: dân / thú thồ trú quanh Đài
    resting: 'Nghỉ ở Đài', // bị quái đánh → chạy về Đài hồi máu
    garden: 'Vườn Nấm',
    haul: 'Khuân vác', // + tên nguyên liệu khi đang ở điểm khai thác
    squad: 'Đội hình',
    hold: 'Trấn giữ',
    patrol: 'Tuần tra',
    down: 'Đã ngã',
  },
};

// Dải chữ dẫn chuyện khi Trưởng Làng lần đầu bước vào một vùng / hang Boss (sau 1.3). Đã khám phá lưu ở
// state.discovered (mảng id). economy.js dò mỗi frame → sự kiện areaDiscovered → ui.js hiện dải dưới khung Áp Lực Sương.
export const DISCOVERY = {
  bannerSeconds: 4.5, // hiện rõ bấy lâu rồi mờ dần
  fadeSeconds: 1.2,
  areas: [
    // zone: bước vào vùng (theo ZONES); lair: tới gần hang Boss trong radius m. Hang xét trước vùng.
    { id: 'zone-1', zone: 1, text: 'Tán lá dày nuốt mất nắng, rêu phủ kín những thân cây già. Trong bóng râm có gì đó đang dõi theo.' },
    { id: 'zone-2', zone: 2, text: 'Vách đá lạnh lấp lánh Lam Thạch, tiếng bước chân vọng mãi giữa những khe nứt sâu hun hút.' },
    { id: 'zone-3', zone: 3, text: 'Sương tím đặc quánh như hơi thở của khu rừng. Ánh sáng ở đây hiếm hoi và yếu ớt.' },
    { id: 'lair-golem', lair: 'golem', name: 'Hang Golem Đá', radius: 12, text: 'Mặt đất rung lên theo từng nhịp thở nặng nề. Một khối đá khổng lồ canh giữ nơi này.' },
    { id: 'lair-ancient-tree', lair: 'ancient-tree', name: 'Gốc Cổ Thụ Hắc Ám', radius: 12, text: 'Rễ đen trườn trên đất như mạch máu. Trái tim của màn sương đang đập ở đây.' },
  ],
};

// Radar góc trên phải (minimap.js, canvas 2D — không thêm draw call WebGL). Radar xoay theo camera: lên radar = lên
// màn hình (khớp WASD). Sương theo đúng isFogged() nên radar không lộ trại quái. Bấm / kéo trên radar = xem xa.
export const MINIMAP = {
  sizePx: 144, // khung tròn 144×144 px
  rangeMeters: 100, // bán kính bản đồ phủ trên radar (vùng ngoài cùng tới 100 m)
  refreshHz: 10, // vẽ lại bấy nhiêu lần mỗi giây
  blinkSeconds: 0.5, // chu kỳ nhấp nháy của quái Fog Raid và mũi tên cửa báo động
  fogDither: 0.18, // độ lốm đốm Bayer của lớp sương tím (0 = phẳng)
  colors: {
    ground: ['#6b9a4c', '#456e35', '#8a8270', '#8e86a6'], // vùng 0–3 đã quang sương: rêu sáng, rêu, đá, tím nhạt
    fog: '#2a1f3d', // khu chưa thắp trụ
    fogLight: '#3a2c55',
    rock: '#a8a29e', // vành đá
    rim: '#0b1410', // viền khung radar
    chief: '#ffffff',
    chiefEdge: '#38bdf8',
    ally: '#4ade80', // dân làng + lính (đội hình lẫn tuần tra)
    altar: '#5eead4',
    pedestalLit: '#2dd4bf',
    pedestal: '#0f766e', // bệ chưa thắp
    raid: ['#ef4444', '#7f1d1d'], // quái Fog Raid nhấp nháy giữa đỏ tươi và đỏ sẫm
    monster: '#b91c1c', // quái thường đang nhìn thấy được
    alarm: ['#f87171', '#991b1b'], // mũi tên ở cửa đang báo động / bị tràn vào (nhấp nháy)
    hold: '#bef264', // điểm trấn giữ
    // điểm khai thác theo tài nguyên (khu còn sương thì ẩn); cạn hàng thì xám
    nodes: { wood: '#c08552', stone: '#d6d3d1', food: '#f472b6', copper: '#f97316', bluestone: '#38bdf8', amber: '#fbbf24' },
    nodeEmpty: '#57534e',
    ruin: '#fde047', // phế tích chờ tái thiết (khu còn sương thì ẩn), nhấp nháy như dấu "!"
    view: 'rgba(231, 245, 220, 0.55)', // khung vùng nhìn của camera
    label: '#e7f5dc',
    north: '#f87171', // chữ B (Bắc)
  },
  arrowRadius: 33, // m — mũi tên cửa báo động đặt ngoài vành đá, chĩa vào trong
  labelRadiusPx: 63, // chữ B / Đ / N / T sát mép radar
};

// ---------- Tài nguyên & vật phẩm ----------

export const RESOURCES = {
  wood: 'Gỗ Sồi',
  stone: 'Đá Rêu',
  food: 'Lương thực',
  copper: 'Đồng Đỏ',
  bluestone: 'Lam Thạch',
  amber: 'Hổ Phách',
};

export const ITEMS = {
  reviveCrystal: { name: 'Tinh Thạch Hồi Sinh' },
  blueprint: { name: 'Mảnh Bản Vẽ' },
  ancientCore: { name: 'Lõi Cổ Thụ' }, // khảm vào Áo Choàng Chỉ Huy để mở đội hình 10 lính
};

export const STARTING = {
  items: { reviveCrystal: 2 }, // cấp sẵn lúc đầu (rèn thêm ở Lò Rèn, rơi từ Rương Chiến Lợi Phẩm)
  villagers: 2, // dân làng nhàn rỗi đứng ở Đài khi bắt đầu ván mới (0 lính)
  villagerRadius: 3.2, // m — đứng quanh Đài
  villagerStartAngle: Math.PI * 0.75, // rad — dân đầu tiên
  villagerAngleStep: 0.5, // rad — các dân sau xếp tiếp theo vòng
  cloakTier: DEBUG_TEST_SQUAD ? 2 : 1, // bậc Áo Choàng Chỉ Huy lúc đầu
};

// ---------- Làng: dân số, khuân vác, xây dựng ----------

export const VILLAGE = {
  baseCapacity: 2, // sức chứa có sẵn ở Đài
  capacityPerHouse: 4, // mỗi Nhà Gỗ Dân Làng
  maxHouses: 7, // → trần 2 + 7×4 = 30 dân (cả lính lẫn dân hậu phương)
  // Dân nhàn rỗi đi loanh quanh Đài
  idleMinRadius: 2.5,
  idleMaxRadius: 6,
  idleWalkRatio: 0.5, // đi chậm bằng nửa tốc độ
  idlePauseMin: 1.5,
  idlePauseMax: 4.5,
  farFromAltar: 8, // xa Đài hơn mức này (vd. dân vừa được cứu) thì đi bằng tốc độ đầy đủ
  idleArriveRadius: 0.3, // m — tới gần điểm đi loanh quanh bằng này là coi như tới
  // Dân bị quái đánh: bỏ việc chạy về Đài, không chết (HP không xuống dưới 1), nghỉ ở Đài hồi đầy rồi làm tiếp
  fleeSpeedRatio: 1.3,
  restRadius: 3.5, // m quanh Đài — tới đây thì nghỉ hồi máu
  restHealPerSecond: 0.1, // 10% MaxHP/giây khi nghỉ ở Đài
};

// Dân làng khuân vác thật: đi từ điểm tài nguyên về điểm tập kết gần nhất, nộp 1 mẻ mỗi chuyến.
// Tốc độ đi lấy từ ENTITIES.villager.moveSpeed.
export const HAUL = {
  dropOffTypes: ['altar', 'storehouse'], // Đài Tinh Thạch Gốc hoặc Trại Khai Thác & Kho
  batchSize: 3, // số nguyên liệu nộp mỗi chuyến
  gatherSeconds: 3, // thời gian khai thác tại điểm trước khi quay về
  maxWorkersPerNode: 3,
  nodeReach: 1.3, // m — tới gần điểm khai thác chừng này là bắt đầu làm
  dropReach: { altar: 3, storehouse: 2.6 }, // m — tới gần điểm tập kết chừng này là nộp
  emptyRetrySeconds: 1, // điểm cạn: đứng chờ, thử lại sau chừng này giây
  iconHeight: 2.15, // m — icon nguyên liệu trên đầu dân đang mang hàng về
  iconScale: 0.6,
};

// Icon nguyên liệu (sprite 16x16) hiện trên đầu dân khuân vác
export const RESOURCE_ICONS = {
  wood: 'lootWood',
  stone: 'lootStone',
  food: 'lootFood',
  copper: 'lootCopper',
  bluestone: 'lootBluestone',
  amber: 'lootAmber',
};

// Mỗi khu sương có 1 mỏ quặng theo vùng; chỉ khai thác được (Trưởng làng lẫn dân làng) khi khu đã thắp trụ.
export const ORE_MINES = {
  byZone: { 1: 'copperMine', 2: 'bluestoneMine', 3: 'amberMine' },
  offset: 9, // m — lệch sang ngang so với Bệ Đá Cổ
};

// Lồng Giam Dân Làng: mỗi khu sương 1 lồng. Dọn sạch trại quái → đứng gần bấm → kênh → cứu dân.
export const CAGE = {
  offset: 8, // m — lệch sang ngang so với Bệ Đá Cổ, phía đối diện mỏ quặng
  villagers: 2, // số dân được cứu mỗi lồng
  rescueSpread: 1.2, // m — dân được cứu xuất hiện quanh lồng ở bán kính này
  channelSeconds: 2, // cùng luật ngắt như kênh thắp trụ
  interactRange: 3.5,
};

// Xây công trình làng: đặt tự do, bám lưới 2 m × 2 m, chỉ trên đất quang đãng.
// Trụ Ánh Sáng là ngoại lệ: chỉ dựng trên Bệ Đá Cổ có sẵn trong vùng sương (xem TOWER).
export const BUILD = {
  gridSize: 2, // m
  // inMenu: có trong bảng xây (phím B) ở giai đoạn hiện tại.
  buildings: {
    // max: số công trình loại này tối đa (bỏ trống = không giới hạn)
    house: { name: 'Nhà Gỗ Dân Làng', cells: [1, 1], cost: { wood: 20, stone: 10 }, inMenu: true, max: VILLAGE.maxHouses },
    storehouse: { name: 'Trại Khai Thác & Kho', cells: [2, 2], cost: { wood: 30, stone: 20 }, inMenu: true },
    mushroomGarden: { name: 'Vườn Nấm', cells: [1, 1], cost: { wood: 15 }, inMenu: true },
    forge: { name: 'Lò Rèn Tinh Thạch', cells: [2, 2], cost: { wood: 40, stone: 40 }, inMenu: true, max: 1 },
    trainingCamp: { name: 'Trại Huấn Luyện', cells: [2, 2], cost: { wood: 50, stone: 30 }, inMenu: true, max: 1 },
    // gate: chỉ dựng ở cửa ngõ, bịt trọn 1 cửa (3 ô); cells theo cửa Bắc/Nam, cửa Đông/Tây xoay 90° (xem FENCE)
    fence: { name: 'Hàng Rào Gỗ Đá', cells: [3, 1], cost: { wood: 25, stone: 25 }, inMenu: true, max: 4, gate: true },
    watchtower: { name: 'Chòi Canh Tinh Thể', cells: [1, 1], cost: { wood: 30, stone: 25 }, inMenu: true, max: 4 },
    // Chỉ có được bằng tái thiết Đền Tinh Thạch Vỡ (giá ở ENTITIES.ruinShrine.restoreCost), không có trong bảng xây
    crystalShrine: { name: 'Đền Tinh Thạch', cells: [2, 2], cost: { wood: 60, stone: 60, bluestone: 10 }, inMenu: false, max: 1 },
  },
  // Bán kính (m) quanh các vật cố định mà công trình không được đè lên
  blockRadius: { altar: 3, pedestal: 3.5, node: 1.2, cage: 1.2, chest: 1.2 },
};

// Phế tích tái thiết (sau 1.3): mỗi khu Vùng 1 có sẵn 1 phế tích (ENTITIES kind 'ruin', trường restores = loại công trình).
// Thắp Trụ Ánh Sáng khu đó → bấm phế tích → Tái thiết: trả costMul × giá xây mới (làm tròn), dựng ngay công trình tại
// chỗ (tính vào giới hạn max như xây mới). Chỗ đặt đã bám lưới theo công trình sẽ dựng (tests/ruins.test.mjs kiểm tra).
export const RUINS = {
  costMul: 0.6, // TẠM — phần giá xây mới
  interactRange: 4, // m — đứng trong tầm này mới tái thiết được (ở xa thì Trưởng làng tự đi tới)
  clearRadius: 3.2, // m — cỏ, nấm khổng lồ, tượng đá không mọc quanh phế tích
  treeClear: 4, // m — cây không mọc quanh phế tích (lọc sau khi rải, không làm lệch khu rừng)
  sites: [
    { type: 'ruinTower', x: 41, z: -19 }, // Đông Bắc
    { type: 'ruinForge', x: -16, z: -42 }, // Tây Bắc
    { type: 'ruinStorehouse', x: -42, z: 16 }, // Tây Nam
    { type: 'ruinHouse', x: 19, z: 41 }, // Đông Nam
    { type: 'ruinShrine', x: 24, z: 58 }, // Vùng 2 · Đông Nam
  ],
  // Dấu "!" vàng nhấp nháy trên phế tích (lớp phát sáng, chỉ hiện chỗ không bị sương che)
  mark: { glow: 'ruinMark', y: -3, day: 1.3, clearOnly: true, pulse: { period: 1.4, hits: [0], on: 0.9 } },
};

// ---------- Phòng thủ (Đợt 4B) ----------

// Hàng Rào Gỗ Đá: bịt trọn 1 cửa ngõ. Chỉ chặn quái Fog Raid (phe ta, quái thường đi xuyên qua).
export const FENCE = {
  // MaxHP gốc; MaxHP thật = maxHp × hpMul của cấp quái raid hiện tại (ZONE_MONSTERS, state.js fenceMaxHp):
  // V1 400, V2 680, V3 1040 — rào giữ khoảng 18–30 s ở mọi giai đoạn (chốt ở D6)
  maxHp: 400,
  regenPerSecond: 0.02, // phần MaxHP mỗi giây, chỉ ngoài lúc raid
  snapRadius: 7, // m — bóng xây bám vào cửa có tâm cách con trỏ trong bán kính này
  bashDetourMax: 75, // m — cửa mở gần nhất (đi vòng ngoài vành đá) xa hơn ngưỡng này thì quái raid đập rào
  bashRadial: 27.1, // m tính từ Đài — quái đứng ở mặt ngoài rào để đập
  bashLateral: 2.6, // m — quái đứng dàn ngang trong khoảng ± này quanh tâm cửa
  bashReach: 0.6, // m — tới chỗ đứng trong bán kính này là đập được
};

// Chòi Canh Tinh Thể: tự bắn tia vào quái gần nhất trong tầm. Lõi 4 bậc, nâng riêng từng chòi trên thẻ chòi.
// Sát thương = damage × WEAPON_TIERS[bậc − 1].damageMul; màu lõi / tia theo WEAPON_TIERS.
export const WATCHTOWER = {
  range: 9, // m
  attackInterval: 1.5, // giây
  damage: 8,
  launchHeight: 3.2, // m — tia bắn ra từ lõi trên đỉnh chòi
  splashFromTier: 3, // Lam Thạch trở lên: bắn lan
  splashRadius: 2, // m quanh mục tiêu
  splashMul: 0.6, // quái quanh mục tiêu nhận 60% sát thương
  slowFromTier: 4, // Hổ Phách: làm chậm (giữ bắn lan)
  slowMul: 0.35, // giảm 35% tốc độ di chuyển
  slowSeconds: 2,
  // Chi phí nâng lõi lên bậc N (khóa = bậc đích); khóa vật phẩm (blueprint) trừ từ túi vật phẩm
  coreCost: {
    2: { copper: 12, wood: 10 },
    3: { bluestone: 12, copper: 6, blueprint: 1 },
    4: { amber: 12, bluestone: 6, blueprint: 2 },
  },
};

// ---------- Trang bị ----------

// Bậc vũ khí đánh số 1–4 (state.classWeaponTier[loại] lưu số bậc; mảng dưới tra bằng [bậc - 1]).
export const WEAPON_TIERS = [
  // trail: màu vệt chém / đâm của lính cận chiến theo bậc (fx.js, chỉ hiển thị)
  { level: 1, name: 'Gỗ Sồi', emissive: null, damageMul: 1, trail: 0xf5ecd6 },
  { level: 2, name: 'Đồng Đỏ', emissive: 0xea580c, damageMul: 1.25, trail: 0xfb923c },
  { level: 3, name: 'Lam Thạch', emissive: 0x38bdf8, damageMul: 1.55, trail: 0x5eead4 },
  { level: 4, name: 'Hổ Phách', emissive: 0xfbbf24, damageMul: 1.9, trail: 0xfde047 },
];
// Bậc vũ khí đồng bộ theo binh chủng: rèn bậc mới → mọi lính hiện có và lính tuyển mới của loại đó nhận ngay.
export const WEAPON_CLASSES = ['chief', 'guard', 'swordsman', 'archer', 'mage'];
export const CLASS_WEAPON_TIER_DEFAULT = 1;

// Lò Rèn Tinh Thạch. Chi phí là object { khóa: số lượng }: khóa tài nguyên (RESOURCES) trừ từ kho,
// khóa vật phẩm (ITEMS, vd. blueprint) trừ từ túi vật phẩm. Rèn từ xa được, không cần đứng gần Lò Rèn.
export const FORGE = {
  // Chi phí rèn vũ khí của một binh chủng lên bậc N (khóa = bậc đích)
  weaponCost: {
    2: { copper: 12, wood: 10 },
    3: { bluestone: 12, copper: 6, blueprint: 1 },
    4: { amber: 12, bluestone: 6, blueprint: 2 },
  },
  // Áo Choàng Chỉ Huy lên bậc N (khóa = bậc đích); quân số theo COMMANDER_CLOAK.squadCapByTier
  cloakCost: {
    2: { copper: 15, wood: 20 },
    3: { bluestone: 15, copper: 10, blueprint: 1 },
    4: { amber: 15, bluestone: 10, blueprint: 2 },
  },
  // Vật phẩm rèn được
  recipes: [
    { id: 'reviveCrystal', item: 'reviveCrystal', amount: 1, cost: { stone: 10, food: 5, copper: 3 } },
  ],
};

// Rương Chiến Lợi Phẩm: mỗi khu sương 1 rương. Dọn sạch trại → đứng gần bấm → kênh → nhận đồ.
// Vật phẩm (Mảnh Bản Vẽ, Tinh Thạch Hồi Sinh) vào thẳng túi vật phẩm; quặng vào đồ mang theo.
export const CHEST = {
  offset: 6, // m — lệch vào phía trong (hướng về làng) so với Bệ Đá Cổ
  channelSeconds: 1.5, // cùng luật ngắt như kênh thắp trụ
  interactRange: 3.5,
};

// Áo Choàng Chỉ Huy quyết định số lính tối đa trong đội hình; lính dư tuần tra quanh Đài.
export const COMMANDER_CLOAK = {
  squadCapByTier: { 1: 2, 2: 4, 3: 6, 4: 8 },
  squadCapWithAncientCore: 10, // sau khi khảm Lõi Cổ Thụ (M4)
  maxTier: 4,
};

// Lính tuần tra (không nằm trong đội hình): đi loanh quanh Đài, chỉ đánh quái lọt vào Thung Lũng, không ra ngoài vành đá.
// Đồ rơi từ quái do lính tuần tra hạ vào thẳng kho.
export const PATROL = {
  radius: 16, // m quanh Đài — điểm đi loanh quanh (gần phủ cả Thung Lũng, trong vành đá 25 m)
  minRadiusRatio: 0.4, // điểm đi loanh quanh cách Đài từ 0.4 × radius trở ra
  hurryMargin: 2, // xa Đài hơn radius + chừng này (vừa đổi sang tuần tra) thì đi nhanh về
  engageRadius: 22, // m quanh Đài — quái trong vùng này thì lính tuần tra lao vào đánh
  leashRadius: 25, // m quanh Đài — mục tiêu chạy ra xa hơn thì bỏ, quay về
  walkRatio: 0.5, // đi chậm bằng nửa tốc độ khi tuần tra
  pauseMin: 2,
  pauseMax: 5,
};

// Trại Huấn Luyện: biên chế dân nhàn rỗi thành lính, nâng Sao. Bấm từ xa được, cần làng có Trại.
export const TRAINING = {
  recruitCost: { food: 20 }, // docs/gameplay.md › Lương thực & Mảnh Bản Vẽ: biên chế dân thành lính 20 Lương thực
  recruitClasses: ['guard', 'swordsman', 'archer', 'mage'],
  maxStars: 5,
  statBonusPerStar: 0.1, // mỗi Sao trên 1★: +10% HP và +10% sát thương (nhân với hệ số bậc vũ khí)
  // Chi phí nâng lên N★ (khóa = Sao đích)
  starCost: {
    2: { food: 30 },
    3: { food: 60 },
    4: { food: 90, blueprint: 1 },
    5: { food: 120, blueprint: 2 },
  },
};

// Đột phá Sao: kỹ năng mở ở mốc 3★ và 5★ của từng binh chủng (đạt Sao là có, kỹ năng 3★ vẫn giữ ở 5★)
export const STAR_BREAKTHROUGHS = {
  guard: {
    3: { name: 'Húc Khiên', desc: 'Đòn thứ 4 húc khiên gây choáng 1.2 giây', everyNthHit: 4, stunSeconds: 1.2 },
    5: { name: 'Tường Sồi', desc: 'Phản 25% sát thương cận chiến, bán kính khiêu khích 4 m', reflectMelee: 0.25, tauntRadius: 4.0 },
  },
  swordsman: {
    // cleaveArcDeg, cleaveMaxTargets tính cả mục tiêu chính
    3: { name: 'Chém Quạt', desc: 'Đòn thứ 3 chém lan hình quạt 2.2 m, tối đa 3 quái', everyNthHit: 3, cleaveRange: 2.2, cleaveMaxTargets: 3, cleaveArcDeg: 120 },
    // critChance thay tỉ lệ chí mạng riêng của Kiếm Sĩ (ENTITIES.swordsman.critChance) từ 5★
    5: { name: 'Huyết Kiếm', desc: 'Chí mạng 25%, hồi máu bằng 25% sát thương chí mạng', critLifesteal: 0.25, critChance: 0.25 },
  },
  archer: {
    // Mũi thứ 2 bắn quái khác trong tầm nếu có, không thì cùng mục tiêu. Mỗi mũi bỏ qua floor(Giáp × armorIgnore)
    3: { name: 'Song Tiễn', desc: 'Bắn 2 mũi tên cùng lúc, mỗi mũi 65% sát thương, bỏ qua 50% Giáp', arrows: 2, arrowDamageMul: 0.65, armorIgnore: 0.5 },
    // pierceTargets: tổng số quái một mũi tên trúng; pierceReach: quái kế tiếp phải ở gần chỗ trúng chừng này
    5: { name: 'Tiễn Xuyên', desc: 'Tên xuyên tối đa 2 mục tiêu, +25% tầm bắn', pierceTargets: 2, pierceReach: 3, rangeBonus: 0.25 },
  },
  mage: {
    3: { name: 'Vùng Sáng', desc: 'Đòn đánh giảm 2 Giáp của quái trong 4 giây', armorShred: 2, shredSeconds: 4 },
    // Mỗi đòn thứ 3: hồi healRatio MaxHP cho healTargets đồng minh (kể cả Trưởng làng) thấp máu nhất trong healRadius
    5: { name: 'Sóng Hồi Phục', desc: 'Đòn thứ 3 hồi 8% máu cho 3 đồng minh thấp máu nhất', everyNthHit: 3, healRatio: 0.08, healTargets: 3, healRadius: 6 },
  },
};

// ---------- Giáp, Chí mạng, Khiêu khích, Choáng ----------

// Sát thương nhận vào = max(minDamage, sát thương − Giáp). Giáp lính khai báo ở ENTITIES (armor).
export const COMBAT = {
  minDamage: 1,
  // Chí mạng của Trưởng làng và binh lính (quái không chí mạng): số hiện màu vàng.
  // Binh chủng có critChance riêng trong ENTITIES thì dùng số đó (Kiếm Sĩ 15%, 5★ 25%).
  critChance: 0.05,
  critMultiplier: 1.5,
  // Vệ Binh: mỗi đòn đánh kéo quái trong bán kính sang đánh mình, khóa mục tiêu trong tauntSeconds
  guardTauntRadius: 2.5,
  tauntSeconds: 3,
  // Choáng: quái đứng yên, không đánh, không di chuyển. Boss (M4) chỉ chịu (1 − bossStunResist) thời gian choáng
  bossStunResist: 0.5,
};

// Giáp của quái theo vùng: lang thang Vùng 0 = 0; trại Vùng 1/2/3 = 1/2/3; Bọ Chúa cộng thêm armorBonus
export const MONSTER_ARMOR = { byLevel: { 0: 0, 1: 1, 2: 2, 3: 3 } };

// ---------- Lưu game (storage.js) ----------

export const SAVE = {
  maxNameLength: 24, // tên riêng dân / lính dài hơn (Save Code sửa tay) thì cắt bớt khi nạp
  dbName: 'lang-reu-tinh-thach', // IndexedDB; thêm ?saveDb=tên vào URL để dùng DB riêng khi kiểm thử
  storeName: 'saves',
  slots: [1, 2, 3], // M5: 3 ô lưu độc lập (khóa IndexedDB); save của bản 1 ô (M3–M4) vốn nằm ở khóa 1 → thành Ô 1
  autoSaveSeconds: 60,
  backupHealthySeconds: 10, // phiên chạy ổn định chừng này giây (giờ thật) thì chép slot sang bản dự phòng
  maxCodeLength: 1_000_000, // Save Code dài hơn thì từ chối nhập (chặn dán nhầm / mã bất thường)
  tabLockWaitMs: 2000, // chờ tab cũ nhả khóa (tải lại trang) trước khi coi tab này là tab thứ hai → chỉ xem
  // Sự kiện cột mốc → tự lưu ngay
  milestoneEvents: [
    'built', 'towerLit', 'chestOpened', 'cageOpened', 'forged', 'crafted', 'cloakForged', 'recruited', 'starUp', 'revive',
    'raidAlarm', 'raidWon', 'raidLost', 'fenceBroken', 'coreUpgraded', 'bossKilled', 'coreSocketed',
    'challengeStarted', 'challengeWaveWon', 'challengeEnded', 'relicForged', 'produceCollected',
    'areaDiscovered', 'packBeastRaised',
  ],
};

// Nguồn Mảnh Bản Vẽ
export const BLUEPRINT_SOURCES = {
  chestByZone: { 1: 1, 2: 1, 3: 2 }, // Rương Chiến Lợi Phẩm trong vùng sương
  stoneGolem: 2, // Tiểu Boss Golem Đá (M4) — lần hạ đầu
  stoneGolemRepeat: 1, // các lần hạ sau (Golem hồi lại sau 10 phút)
  ancientTree: 3, // Boss Cổ Thụ Hắc Ám (M4)
  fogRaidChest: 1, // Rương Sương Mù khi thắng Fog Raid
};

function chestBlueprints(zone) {
  const n = BLUEPRINT_SOURCES.chestByZone[zone];
  return { item: 'blueprint', min: n, max: n, chance: 1 };
}

const BEETLE_LOOT = [
  { resource: 'stone', min: 1, max: 2, chance: 1 },
  { resource: 'food', min: 1, max: 1, chance: 0.3 },
];

// Bảng rơi đồ. chance: xác suất rơi; min–max: số lượng.
export const LOOT = {
  depositRadius: 4, // Trưởng làng đứng trong bán kính này quanh Đài thì đồ mang theo tự cất vào kho
  // Rương Chiến Lợi Phẩm theo vùng (Mảnh Bản Vẽ theo BLUEPRINT_SOURCES)
  chestByZone: {
    1: [chestBlueprints(1), { resource: 'copper', min: 3, max: 5, chance: 1 }],
    2: [chestBlueprints(2), { resource: 'bluestone', min: 3, max: 5, chance: 1 }],
    3: [chestBlueprints(3), { resource: 'amber', min: 3, max: 5, chance: 1 }],
  },
  chestBonus: [{ item: 'reviveCrystal', min: 1, max: 1, chance: 0.25 }], // thêm vào rương mọi vùng
  // Rương Sương Mù (thắng Fog Raid): Mảnh Bản Vẽ + quặng
  fogRaidChest: [
    { item: 'blueprint', min: BLUEPRINT_SOURCES.fogRaidChest, max: BLUEPRINT_SOURCES.fogRaidChest, chance: 1 },
    { resource: 'copper', min: 2, max: 4, chance: 1 },
    { resource: 'bluestone', min: 1, max: 3, chance: 0.5 },
    { item: 'reviveCrystal', min: 1, max: 1, chance: 0.25 },
  ],
  tables: {
    mossBeetle: BEETLE_LOOT,
    beetleLord: [
      { resource: 'stone', min: 5, max: 5, chance: 1 },
      { resource: 'food', min: 3, max: 3, chance: 1 },
    ],
    // 5 quái mới (TẠM): rơi như bọ thường để không đổi nhịp kinh tế (Bọ Nổ tự nổ thì không rơi gì)
    webSpitter: BEETLE_LOOT,
    caveShrieker: BEETLE_LOOT,
    crystalExploder: BEETLE_LOOT,
    mistStalker: BEETLE_LOOT,
    mistShaman: BEETLE_LOOT,
    // Golem Đá: lần hạ đầu / các lần sau (hồi lại sau 10 phút)
    stoneGolem: [
      { item: 'blueprint', min: BLUEPRINT_SOURCES.stoneGolem, max: BLUEPRINT_SOURCES.stoneGolem, chance: 1 },
      { resource: 'bluestone', min: 8, max: 12, chance: 1 },
      { item: 'reviveCrystal', min: 1, max: 1, chance: 1 },
    ],
    // Boss Cổ Thụ Hắc Ám (hạ 1 lần): Mảnh + Lõi Cổ Thụ + Hổ Phách + Tinh Thạch
    ancientTree: [
      { item: 'blueprint', min: BLUEPRINT_SOURCES.ancientTree, max: BLUEPRINT_SOURCES.ancientTree, chance: 1 },
      { item: 'ancientCore', min: 1, max: 1, chance: 1 },
      { resource: 'amber', min: 10, max: 15, chance: 1 },
      { item: 'reviveCrystal', min: 2, max: 2, chance: 1 },
    ],
    // Golem dẫn đầu đợt mốc Thách Thức Sương Đêm (vào thẳng kho như đồ quái raid)
    challengeGolem: [
      { resource: 'amber', min: 3, max: 5, chance: 1 },
      { resource: 'bluestone', min: 3, max: 5, chance: 1 },
      { resource: 'stone', min: 8, max: 8, chance: 1 },
    ],
    stoneGolemRepeat: [
      { item: 'blueprint', min: BLUEPRINT_SOURCES.stoneGolemRepeat, max: BLUEPRINT_SOURCES.stoneGolemRepeat, chance: 1 },
      { resource: 'bluestone', min: 8, max: 12, chance: 1 },
      { item: 'reviveCrystal', min: 1, max: 1, chance: 0.25 },
    ],
  },
};

// ---------- Đơn vị ----------

export const CHIEF = {
  maxHp: 100,
  moveSpeed: 6, // m/giây
  spawn: { x: 0, z: 5 },
  // Đánh thường: tia ngắn từ gậy tinh thể
  damage: 5,
  attackInterval: 1.0,
  range: 5,
  // Ngất khi về 0 HP
  faintSeconds: 5,
  wakeHpRatio: 0.5,
  carriedLossRatio: 0.5, // tỉ lệ đồ mang theo bị mất
  wakeOffset: { x: 2, z: 2.5 }, // chỗ tỉnh lại, tính từ Đài
  // Đi bằng chuột trái (song song WASD): đi qua stepToward (vòng qua cửa ngõ như mọi đơn vị)
  clickMove: {
    arriveRadius: 0.35, // m — tới trong bán kính này là dừng
    stuckSeconds: 0.4, // đi được dưới minProgressRatio quãng đường chuẩn liên tục chừng này giây = kẹt → bỏ đích
    minProgressRatio: 0.25,
    reachMargin: 0.4, // m — bấm mỏ / nút bệ, lồng, rương ở xa: dừng trong tầm tương tác trừ khoảng này rồi tự làm
  },
};

export const SQUAD = {
  frontRadius: 1.8, // khoảng cách hàng trước (cận chiến) sau lưng Trưởng làng
  backRadius: 3.4, // hàng sau (đánh xa)
  frontArcDeg: 80,
  backArcDeg: 60,
  slotTolerance: 0.25,
  catchUpDistance: 3, // xa vị trí đội hình hơn mức này thì chạy nhanh hơn
  catchUpMultiplier: 1.35,
  separationRadius: 1.0, // 2 đơn vị gần hơn mức này thì bị đẩy tách ra
  approachRangeRatio: 0.9, // tiến tới khi còn cách mục tiêu = tầm đánh x hệ số này
  engageRadius: 8, // lính tự đánh quái nằm trong bán kính này quanh Trưởng làng
  leashFromChief: 14, // mục tiêu xa Trưởng làng hơn mức này thì bỏ, quay về đội hình
  priorityClickRange: 14, // chuột phải chỉ đặt được mục tiêu ưu tiên trong bán kính này quanh Trưởng làng
  priorityCancelRange: 16, // mục tiêu ưu tiên chạy xa hơn mức này thì tự hủy
  reviveOffset: { x: -2, z: 2.5 }, // chỗ lính hồi sinh, tính từ Đài
  // Trấn giữ (phím H): đội đứng quanh điểm neo, không theo Trưởng làng. Hàng trước đứng phía ngoài điểm neo (quay mặt
  // ra xa Đài, phía quái tràn tới), hàng sau lùi vào trong. Tù Và / Trưởng làng ngất → về Bám sát.
  hold: {
    engageRadius: 5, // m quanh điểm neo — quái vào vùng này thì lính lao ra đánh
    leashRadius: 8, // m quanh điểm neo — mục tiêu chạy xa hơn thì bỏ, quay về chốt
    frontRadius: 1.6, // hàng trước cách điểm neo (phía ngoài)
    backRadius: 1.4, // hàng sau cách điểm neo (phía trong)
    frontArcDeg: 110,
    backArcDeg: 90,
    faceAltarMin: 3, // m — điểm neo sát Đài hơn mức này thì quay theo hướng Trưởng làng đang nhìn
  },
};

// Hồi máu ngoài giao tranh (không áp dụng trong Fog Raid)
export const HEAL = {
  outOfCombatSeconds: 4, // không đánh và không bị đánh trong chừng này giây thì bắt đầu hồi
  chiefPercentPerSecond: 0.05, // Trưởng làng: 5% MaxHP/giây, miễn phí
  soldierPercentPerSecond: 0.08, // lính: 8% MaxHP/giây khi kho còn Lương thực
  soldierPercentNoFood: 0.04, // lính: 4% MaxHP/giây khi kho hết Lương thực
  soldierFoodOnFull: 2, // trừ 2 Lương thực trong kho mỗi khi 1 lính hồi đầy 100%
};

// Vòng Hào Quang Chỉ Huy: lính đứng trong vòng quanh Trưởng làng được tăng sức
export const AURA = {
  radius: 5, // m
  damageBonus: 0.25, // +25% sát thương
  attackSpeedBonus: 0.2, // đánh nhanh hơn 20% (nhịp đánh chia cho 1.2)
};

// Tù Và Triệu Tập (phím Space)
export const HORN = {
  cooldown: 20, // giây
  shieldAmount: 40, // điểm khiên cho mỗi lính và Trưởng làng
  shieldSeconds: 6,
  recallSeconds: 1.5, // thời gian lính bỏ mục tiêu, chạy gấp về sát Trưởng làng
  recallSpeedMultiplier: 2.5,
  recallFormationScale: 0.6, // đội hình co lại khi triệu tập
};

// Cổ Vật Tinh Thạch: rèn 1 lần ở Lò Rèn (vĩnh viễn, state.relics) → kỹ năng chủ động của Trưởng làng (phím Q / E).
// Chi phí như FORGE: khóa tài nguyên trừ từ kho, khóa vật phẩm (blueprint) trừ từ túi vật phẩm.
export const RELICS = {
  order: ['dash', 'totem'], // thứ tự hàng trên bảng Lò Rèn và nút trên HUD
  dash: {
    name: 'Giày Lướt Tinh Thạch',
    key: 'Q',
    cost: { bluestone: 10, blueprint: 2 },
    distance: 5.5, // m — lướt theo hướng WASD đang giữ; không giữ thì theo hướng chuột trên mặt đất, không có thì hướng đang quay
    seconds: 0.18,
    immuneSeconds: 0.3, // miễn sát thương + miễn đẩy lùi (đập đất Golem) tính từ lúc bắt đầu lướt
    cooldown: 6,
    minAimDistance: 0.4, // m — chuột sát chân Trưởng làng quá thì không lấy hướng chuột
    // Vệt bóng (fx.js, chỉ hiển thị): bóng copy khung hình hiện tại, tô lam ngọc, tan lốm đốm Bayer (không mờ alpha)
    ghosts: 4,
    ghostSeconds: 0.4,
    ghostHold: 0.35, // phần đời bóng giữ nguyên hình trước khi bắt đầu tan
    color: 0x2dd4bf,
  },
  totem: {
    name: 'Cọc Tiêu Hồi Phục',
    key: 'E',
    cost: { amber: 10, blueprint: 3 },
    seconds: 6, // cọc đứng tại chân Trưởng làng chừng này giây
    pulseSeconds: 1, // phát 1 xung mỗi giây, xung đầu ngay lúc cắm (6 xung)
    healPercentPerSecond: 0.06, // mỗi xung hồi 6% MaxHP × pulseSeconds cho Trưởng làng + lính trong bán kính
    radius: 4.5, // m
    cooldown: 18,
    color: 0x86efac, // vòng tầm hồi + sóng xung: xanh lá hồi máu (khác vòng Hào Quang lam ngọc)
  },
};

export const MONSTER = {
  wanderPauseMin: 1.5,
  wanderPauseMax: 4,
  wanderSpeedRatio: 0.5,
  homeTolerance: 0.4,
  respawnSeconds: 30, // quái lang thang Vùng 0 hồi lại tại chỗ cũ; quái trại (respawn: false) không hồi
  // ----- AI chống thả diều (sau 1.3, TẠM) -----
  leashRegen: 0.2, // quái thường bị kéo quá dây xích, đang quay về nhà: hồi 20% MaxHP/giây (Boss vốn hồi đầy khi về hang)
  // Bọc sườn: ≥ 2 quái cận chiến cùng nhắm 1 mục tiêu → hướng đi lệch ±angleDeg luân phiên, tới gần hơn minDistance thì đi thẳng
  flank: { angleDeg: 28, minDistance: 2 },
  // Lao vồ: quái cận chiến (không phải Boss) vào trong range tới mục tiêu → tốc độ ×speedMul trong seconds, hồi cooldown
  lunge: { range: 3, speedMul: 1.45, seconds: 0.35, cooldown: 4 },
  kiteLeashMargin: 2, // quái đánh xa ở trại chỉ lùi giữ khoảng cách khi chỗ lùi còn cách mép dây xích ≥ chừng này
  kiteStandOff: 0.4, // quái đánh xa tiến tới cách mục tiêu keepDistance + chừng này rồi đứng bắn
};

// Tiểu Boss Golem Đá (M4): 1 hang riêng ở Vùng 2 phía Bắc, không thuộc trại nào, không chặn việc thắp trụ.
// Hang lệch 3 m về Tây Bắc để sương của Golem luôn theo khu Hang Đá · Tây Bắc (trục Bắc là ranh giới 2 khu).
export const GOLEM = {
  id: 'golem',
  type: 'stoneGolem',
  lair: { x: -3, z: -62 },
  wander: 2, // m — đi loanh quanh hang
  respawnSeconds: 600, // hồi lại sau 10 phút (đồng hồ vẫn chạy khi Trưởng làng ở xa)
  treeClearRadius: 7, // m — khoảng trống quanh hang (dọn sau khi rải cây, không đổi khu rừng của save cũ)
  // Đập đất: vòng đỏ cảnh báo → hết giờ gồng thì mọi đồng minh còn trong vòng nhận sát thương + bị đẩy lùi
  slam: {
    radius: 4, // m
    windupSeconds: 1.5, // vòng đỏ hiện bấy lâu; Golem đứng yên, không đấm. Bị choáng → hủy cú đập, hồi chiêu đếm lại
    damage: 35, // qua Giáp và khiên Tù Và như đòn thường
    cooldown: 8, // s giữa 2 cú đập
    firstDelay: 4, // s từ lúc bắt đầu giao chiến tới cú đập đầu
    knockback: 3, // m
    shake: { strength: 0.3, seconds: 0.3 }, // rung camera khi đập (kèm hit-stop), chỉ khi gần Trưởng làng
  },
  // Hiệu ứng khi bị hạ (fx.js đọc trường này, không rẽ nhánh theo tên Boss)
  deathFx: { colors: ['#78716c', '#a8a29e', '#38bdf8', '#e0f2fe'], shake: { strength: 0.3, seconds: 0.3 } },
};

// Boss Vùng Cổ Thụ Hắc Ám (M4): 1 hang riêng ở Vùng 3 phía Nam, hạ 1 lần là xong (không hồi lại).
// Hang lệch 3 m về Đông Nam để sương của Boss luôn theo khu Lõi Rừng Sương Tím · Đông Nam (trục Nam là ranh giới 2 khu).
export const ANCIENT_TREE = {
  id: 'ancient-tree',
  type: 'ancientTree',
  lair: { x: 3, z: 86 },
  wander: 1,
  treeClearRadius: 9,
  // Tia quét hình quạt: hình quạt đỏ cảnh báo → hết giờ gồng thì mọi đồng minh trong quạt nhận sát thương (không đẩy lùi)
  beam: {
    length: 9, // m — chỉ bắt đầu gồng khi mục tiêu trong tầm này; hướng quạt khóa lúc bắt đầu gồng
    angleDeg: 70,
    windupSeconds: 1.5, // đứng yên, không đánh; bị choáng → hủy, hồi chiêu đếm lại
    damage: 30, // qua Giáp và khiên Tù Và
    cooldown: 10,
    firstDelay: 6,
    shake: { strength: 0.15, seconds: 0.2 }, // rung nhẹ, không hit-stop
  },
  // Hiệu ứng khi bị hạ: mảnh gỗ, rêu và sương tím; rung mạnh hơn Golem (Boss cuối)
  deathFx: { colors: ['#78350f', '#a16207', '#4d7c0f', '#a855f7', '#e9d5ff'], shake: { strength: 0.45, seconds: 0.5 } },
  // Triệu hồi bọ mỗi khi máu tụt qua một mốc (một đòn qua 2 mốc thì gọi cả 2 lượt). Bọ không rơi đồ, không hồi lại,
  // biến mất khi Boss chết hoặc về hang (về hang thì các mốc đếm lại từ đầu).
  summon: {
    thresholds: [0.75, 0.5, 0.25],
    count: 3,
    type: 'mossBeetle',
    level: 3, // chỉ số trại Vùng 3
    radius: 2.5, // m — bọ xuất hiện vòng quanh Boss
  },
};

// Định nghĩa loại thực thể. kind: chief | structure | soldier | monster | villager | node | building | pedestal | cage | chest.
export const ENTITIES = {
  chief: {
    kind: 'chief', name: 'Trưởng Làng', role: 'Chỉ huy', faction: 'ally',
    maxHp: CHIEF.maxHp, sprite: 'chief', weapon: 'staff', swing: 'raise', ringSize: 1.4, attackStyle: 'bolt',
    // Quầng sáng gậy Tinh Thạch ban đêm: vũng sáng quanh đội + luôn giữ 1 đèn dùng chung (nguồn gần Trưởng làng nhất)
    light: { color: 0xa5d8f5, radius: 6, front: 3 },
  },
// light: nguồn sáng ban đêm (M6, lighting.js) — color, radius (m, vũng sáng mặt đất), flicker (0–1, nhấp nháy kiểu lửa),
// requires (chỉ sáng khi trường thực thể khớp), tierColor (màu theo bậc ở trường này), ownLight (đã có PointLight riêng),
// front (m, đèn dùng chung đặt lệch về phía camera để soi mặt trước sprite).
// glows: đèn lồng / lửa phát sáng ban đêm — sprite (khung, chịu ánh sáng, tùy chọn) + glow (lớp phát sáng), đáy-giữa đặt ở
// pixel (x, y) của sprite cha; day: độ sáng lớp phát sáng ban ngày (mặc định NIGHT_LIGHTS.glowDay). world.js gộp theo sprite.
  altar: {
    kind: 'structure', name: 'Đài Tinh Thạch Gốc', role: 'Công trình lõi', faction: 'ally',
    maxHp: 1000, sprite: 'altar', ringSize: 3.4,
    light: { color: 0x7dd3fc, radius: 8, intensity: 1.1, ownLight: true },
  },
  pedestal: {
    kind: 'pedestal', name: 'Bệ Đá Cổ', role: 'Nơi dựng Trụ Ánh Sáng', faction: 'ally',
    sprite: 'pedestal', litSprite: 'tower', ringSize: 3.2,
    light: { color: 0x22d3ee, radius: 7, requires: { tower: 'LIT' } },
  },
  // noShadow: vật thể nhỏ không đổ bóng (CLAUDE.md §3.5) — điểm khai thác, mỏ, lồng, rương, Hàng Rào
  // Gỗ hồi nhanh và chứa nhiều hơn Đá (TẠM, 2026-12-11): xây dựng tốn Gỗ gấp ~1,5 lần Đá, còn quái chỉ rơi Đá
  woodNode: {
    kind: 'node', name: 'Gỗ Sồi', role: 'Điểm khai thác', faction: 'ally', resource: 'wood',
    sprite: 'woodNode', ringSize: 1.8, maxStock: 30, regenSeconds: 10, noShadow: true,
  },
  stoneNode: {
    kind: 'node', name: 'Đá Rêu', role: 'Điểm khai thác', faction: 'ally', resource: 'stone',
    sprite: 'stoneNode', ringSize: 1.8, noShadow: true,
  },
  // Vườn Nấm: vừa có sẵn ở Vùng 0, vừa tự xây được (cùng một loại). maxStock/regen riêng.
  mushroomGarden: {
    kind: 'node', name: 'Vườn Nấm', role: 'Nguồn Lương thực', faction: 'ally', resource: 'food',
    sprite: 'mushroomGarden', ringSize: 1.8, maxStock: 15, regenSeconds: 15, noShadow: true,
    // Hình theo lượng còn lại (chỉ hiển thị): stock / maxStock ≥ from → sprite (mốc cao nhất khớp)
    stockSprites: [{ from: 0, sprite: 'mushroomSprout' }, { from: 0.34, sprite: 'mushroomGrowing' }, { from: 0.8, sprite: 'mushroomGarden' }],
  },
  // Mỏ quặng trong vùng sương (requiresLight: chỉ khai thác khi khu đã thắp trụ).
  copperMine: {
    kind: 'node', name: 'Mỏ Đồng Đỏ', role: 'Mỏ quặng · Vùng 1', faction: 'ally', resource: 'copper',
    sprite: 'copperMine', ringSize: 1.8, maxStock: 15, regenSeconds: 30, requiresLight: true, noShadow: true,
  },
  bluestoneMine: {
    kind: 'node', name: 'Mỏ Lam Thạch', role: 'Mỏ quặng · Vùng 2', faction: 'ally', resource: 'bluestone',
    sprite: 'bluestoneMine', ringSize: 1.8, maxStock: 15, regenSeconds: 40, requiresLight: true, noShadow: true,
  },
  amberMine: {
    kind: 'node', name: 'Mỏ Hổ Phách', role: 'Mỏ quặng · Vùng 3', faction: 'ally', resource: 'amber',
    sprite: 'amberMine', ringSize: 1.8, maxStock: 15, regenSeconds: 50, requiresLight: true, noShadow: true,
  },
  cage: {
    kind: 'cage', name: 'Lồng Giam Dân Làng', role: 'Giải cứu dân làng', faction: 'ally',
    sprite: 'cage', ringSize: 2, noShadow: true,
  },
  house: {
    kind: 'building', name: 'Nhà Gỗ Dân Làng', role: 'Nhà ở · +4 dân', faction: 'ally',
    sprite: 'house', ringSize: 2.2,
    light: { color: 0xfbbf24, radius: 3.5, flicker: 0.2 }, glows: [{ sprite: 'lantern', glow: 'lanternGlow', x: 9, y: 31 }],
    smoke: { x: 22, y: 1 }, // ống khói: khói bếp chiều tối / ban đêm (M6, ambient.js)
  },
  forge: {
    kind: 'building', name: 'Lò Rèn Tinh Thạch', role: 'Rèn trang bị & vật phẩm', faction: 'ally',
    sprite: 'forge', ringSize: 3.6,
    light: { color: 0xfb923c, radius: 5, intensity: 1.2, flicker: 0.3 },
    // pulse: lớp phát sáng chỉ hiện chớp nhoáng — mỗi period giây, ở các mốc hits (giây), sáng on giây (búa gõ đe)
    glows: [{ glow: 'forgeFire', x: 32, y: 56, day: 1 }, { glow: 'anvilSpark', x: 32, y: 56, day: 1.4, pulse: { period: 1.7, hits: [0, 0.32], on: 0.1 } }],
    smoke: { x: 47, y: 1, always: true }, embers: { x: 32, y: 44 }, // lò luôn đỏ lửa: khói cả ngày + tàn lửa
  },
  trainingCamp: {
    kind: 'building', name: 'Trại Huấn Luyện', role: 'Chiêu mộ & nâng Sao', faction: 'ally',
    sprite: 'trainingCamp', ringSize: 3.6,
    light: { color: 0xfbbf24, radius: 4.5, flicker: 0.2 }, glows: [{ sprite: 'lantern', glow: 'lanternGlow', x: 38, y: 33 }],
  },
  chest: {
    kind: 'chest', name: 'Rương Chiến Lợi Phẩm', role: 'Mở sau khi dọn sạch trại', faction: 'ally',
    sprite: 'chest', ringSize: 1.6, noShadow: true,
  },
  // Phần thưởng thắng Fog Raid: xuất hiện cạnh Đài, mở ngay được (không cần dọn trại)
  fogChest: {
    kind: 'chest', name: 'Rương Sương Mù', role: 'Phần thưởng đẩy lùi Fog Raid', faction: 'ally',
    sprite: 'fogChest', ringSize: 1.6, noCamp: true, noShadow: true,
  },
  // Đợt 4B: công trình phòng thủ. noShadow: không đổ bóng (vật thể thấp, 3 cọc mỗi rào)
  fence: {
    kind: 'building', name: 'Hàng Rào Gỗ Đá', role: 'Phòng thủ · chặn quái Fog Raid', faction: 'ally',
    maxHp: FENCE.maxHp, sprite: 'fence', ringSize: 3.6, noShadow: true,
  },
  watchtower: {
    kind: 'building', name: 'Chòi Canh Tinh Thể', role: 'Phòng thủ · tự bắn quái', faction: 'ally',
    sprite: 'watchtower', core: 'towerCore', ringSize: 2, attackStyle: 'beam',
    light: { color: 0xa7f3d0, radius: 4, tierColor: 'coreTier' }, glows: [{ sprite: 'lantern', glow: 'lanternGlow', x: 27, y: 21 }],
  },
  storehouse: {
    kind: 'building', name: 'Trại Khai Thác & Kho', role: 'Điểm tập kết tài nguyên', faction: 'ally',
    sprite: 'storehouse', ringSize: 3.6,
    light: { color: 0xfbbf24, radius: 4.5, flicker: 0.2 }, glows: [{ sprite: 'lantern', glow: 'lanternGlow', x: 43, y: 39 }],
    raises: 'packTurtle', // thẻ công trình có nút nuôi thú thồ (PACK_BEAST)
  },
  // Phế tích (sau 1.3): restores = loại công trình dựng lại (BUILD.buildings), x của dấu "!" = giữa sprite
  ruinTower: {
    kind: 'ruin', name: 'Tháp Canh Hoang', role: 'Phế tích chờ tái thiết', faction: 'ally',
    sprite: 'ruinTower', restores: 'watchtower', ringSize: 2, noShadow: true, glows: [{ ...RUINS.mark, x: 16 }],
  },
  ruinForge: {
    kind: 'ruin', name: 'Lò Rèn Cổ', role: 'Phế tích chờ tái thiết', faction: 'ally',
    sprite: 'ruinForge', restores: 'forge', ringSize: 3.6, noShadow: true, glows: [{ ...RUINS.mark, x: 32 }],
  },
  ruinStorehouse: {
    kind: 'ruin', name: 'Kho Thợ Mỏ Bỏ Hoang', role: 'Phế tích chờ tái thiết', faction: 'ally',
    sprite: 'ruinStorehouse', restores: 'storehouse', ringSize: 3.6, noShadow: true, glows: [{ ...RUINS.mark, x: 32 }],
  },
  ruinHouse: {
    kind: 'ruin', name: 'Nhà Dân Đổ Nát', role: 'Phế tích chờ tái thiết', faction: 'ally',
    sprite: 'ruinHouse', restores: 'house', ringSize: 2.2, noShadow: true, glows: [{ ...RUINS.mark, x: 16 }],
  },
  // restoreCost: giá tái thiết cố định (bỏ qua RUINS.costMul) — công trình không xây mới được
  ruinShrine: {
    kind: 'ruin', name: 'Đền Tinh Thạch Vỡ', role: 'Phế tích chờ tái thiết', faction: 'ally',
    sprite: 'ruinShrine', restores: 'crystalShrine', ringSize: 3.6, noShadow: true,
    restoreCost: { wood: 60, stone: 60, bluestone: 10 }, // TẠM
    glows: [{ ...RUINS.mark, x: 32 }],
  },
  crystalShrine: {
    kind: 'building', name: 'Đền Tinh Thạch', role: 'Kết tinh Tinh Thạch Hồi Sinh', faction: 'ally',
    sprite: 'crystalShrine', ringSize: 3.6,
    light: { color: 0x5eead4, radius: 5 },
    // produces: tự sinh vật phẩm (ITEMS) mỗi seconds giây, giữ tối đa cap; bấm thẻ công trình để nhận (từ xa được)
    produces: { item: 'reviveCrystal', seconds: 480, cap: 3 }, // TẠM
  },
  // Thú thồ (sau 1.3): kind 'villager' để dùng chung luồng khuân vác / bỏ chạy / trú ẩn của dân, trường packBeast khác
  // dân ở chỗ: không tính dân số, không giao bằng nút +/−, tự chọn tuyến (PACK_BEAST), mỗi chuyến mang gấp carryMul.
  packTurtle: {
    kind: 'villager', name: 'Rùa Đá Thồ Hàng', role: 'Thú thồ · mỗi chuyến gấp 3 dân', faction: 'ally',
    maxHp: 90, // không chết như dân: bị đánh thì chạy về Đài nghỉ
    sprite: 'packTurtle', ringSize: 1.7, moveSpeed: 2.6, // chậm hơn dân (3.5)
    packBeast: { carryMul: 3 },
    carryIconHeight: 1.95, // m — icon nguyên liệu trên mai (thấp hơn dân)
  },
  villager: {
    kind: 'villager', name: 'Dân Làng', role: 'Dân hậu phương', faction: 'ally',
    maxHp: 40, // dân không chết, HP chỉ để biết khi nào bỏ chạy/nghỉ
    sprite: 'villager', ringSize: 1.2, moveSpeed: 3.5,
  },
  guard: {
    kind: 'soldier', name: 'Vệ Binh Khiên Sồi', role: 'Binh lính · Tuyến trước', faction: 'ally', row: 'front',
    maxHp: 120, damage: 6, attackInterval: 1.2, range: 1.2, moveSpeed: 5.5, armor: 3,
    sprite: 'guard', weapon: 'spear', swing: 'thrust', ringSize: 1.4, attackStyle: 'melee',
  },
  swordsman: {
    kind: 'soldier', name: 'Kiếm Sĩ', role: 'Binh lính · Tuyến trước', faction: 'ally', row: 'front',
    maxHp: 90, damage: 10, attackInterval: 0.9, range: 1.2, moveSpeed: 6, armor: 1, critChance: 0.15,
    sprite: 'swordsman', weapon: 'sword', swing: 'slash', ringSize: 1.4, attackStyle: 'melee',
  },
  archer: {
    kind: 'soldier', name: 'Cung Thủ', role: 'Binh lính · Tuyến sau', faction: 'ally', row: 'back',
    maxHp: 60, damage: 8, attackInterval: 1.1, range: 7, moveSpeed: 5.5, armor: 0,
    sprite: 'archer', weapon: 'bow', swing: 'draw', ringSize: 1.4, attackStyle: 'arrow',
  },
  mage: {
    kind: 'soldier', name: 'Pháp Sư', role: 'Binh lính · Tuyến sau', faction: 'ally', row: 'back',
    maxHp: 55, damage: 14, attackInterval: 1.6, range: 6, moveSpeed: 5.2, armor: 0,
    sprite: 'mage', weapon: 'wand', swing: 'raise', ringSize: 1.4, attackStyle: 'orb',
  },
  mossBeetle: {
    kind: 'monster', name: 'Bọ Cánh Cứng Rêu', role: 'Quái vật', faction: 'enemy',
    maxHp: 60, damage: 5, attackInterval: 1.4, range: 1.2, moveSpeed: 3.5, aggroRadius: 7, leashRadius: 14,
    sprite: 'beetle', ringSize: 1.7, loot: 'mossBeetle', attackStyle: 'melee',
  },
  beetleLord: {
    kind: 'monster', name: 'Bọ Chúa Rêu', role: 'Quái vật · Đầu trại', faction: 'enemy',
    maxHp: 150, damage: 10, attackInterval: 1.6, range: 1.5, moveSpeed: 3.2, aggroRadius: 8, leashRadius: 16,
    sprite: 'beetle', scale: 1.4, tint: 0xc4b5fd, ringSize: 2.3, loot: 'beetleLord', attackStyle: 'melee',
    armorBonus: 1, // cộng vào Giáp theo vùng (MONSTER_ARMOR)
  },
  // ----- 5 loại quái mới (sau 1.3, số TẠM). Hành vi khai báo bằng trường, combat.js không rẽ nhánh theo tên loại:
  // keepDistance (đánh xa, lùi giữ khoảng cách), onHitSlow (đạn làm chậm phe ta), leap (lướt áp sát),
  // selfDestruct (gồng rồi tự nổ), ignoreFrontline (nhắm Trưởng làng / hàng sau), support (sóng hồi máu + Giáp cho đồng bọn).
  // zoneTint: false → giữ màu gốc ở mọi vùng (quái đã có màu riêng của vùng mình).
  webSpitter: {
    kind: 'monster', name: 'Nhện Phun Tơ', role: 'Quái vật · Đánh xa', faction: 'enemy',
    maxHp: 45, damage: 4, attackInterval: 1.8, range: 6.5, moveSpeed: 3.2, aggroRadius: 8, leashRadius: 14,
    sprite: 'spider', ringSize: 1.7, loot: 'webSpitter', attackStyle: 'web',
    keepDistance: 4.5, onHitSlow: { mul: 0.35, seconds: 2.5 },
  },
  caveShrieker: {
    kind: 'monster', name: 'Dơi Sóng Âm', role: 'Quái vật · Áp sát', faction: 'enemy',
    maxHp: 40, damage: 4, attackInterval: 1.0, range: 1.2, moveSpeed: 4.8, aggroRadius: 8, leashRadius: 14,
    sprite: 'bat', ringSize: 1.7, loot: 'caveShrieker', attackStyle: 'melee',
    leap: { triggerRange: 6, distance: 4.5, seconds: 0.2, cooldown: 5 },
  },
  crystalExploder: {
    kind: 'monster', name: 'Bọ Nổ Lam Thạch', role: 'Quái vật · Tự nổ', faction: 'enemy', zoneTint: false,
    maxHp: 50, damage: 4, attackInterval: 1.4, range: 1.2, moveSpeed: 3.0, aggroRadius: 7, leashRadius: 14,
    sprite: 'crystalBug', ringSize: 1.7, loot: 'crystalExploder', attackStyle: 'melee',
    // < hpRatio máu hoặc cách mục tiêu ≤ triggerRange: đứng gồng windupSeconds (vòng đỏ radius) rồi nổ, chết luôn, không rơi đồ.
    // Bị hạ / bị choáng lúc gồng thì không nổ. Trúng phe ta trong vòng (qua Giáp, khiên Tù Và; Giày Lướt né được);
    // quái raid đang đánh Đài / Hàng Rào thì nổ trúng luôn công trình đó.
    selfDestruct: { hpRatio: 0.25, triggerRange: 1.5, windupSeconds: 1.0, radius: 1.8, damage: 18 },
  },
  mistStalker: {
    kind: 'monster', name: 'Sát Thủ Sương Tím', role: 'Quái vật · Sát thủ', faction: 'enemy', zoneTint: false,
    maxHp: 45, damage: 6, attackInterval: 1.2, range: 1.2, moveSpeed: 4.2, aggroRadius: 8, leashRadius: 14,
    sprite: 'stalker', ringSize: 1.7, loot: 'mistStalker', attackStyle: 'melee',
    // Chọn mục tiêu: Trưởng làng / lính hàng sau gần nhất trong tầm phát hiện (không có thì ai gần nhất).
    // Khiêu khích lan của Vệ Binh không kéo được, trừ khi chính nó là mục tiêu của đòn Vệ Binh.
    ignoreFrontline: true,
  },
  mistShaman: {
    kind: 'monster', name: 'Pháp Sư Sương Mù', role: 'Quái vật · Hỗ trợ', faction: 'enemy', zoneTint: false,
    maxHp: 50, damage: 6, attackInterval: 2.0, range: 7, moveSpeed: 3.0, aggroRadius: 8, leashRadius: 14,
    sprite: 'mistShaman', ringSize: 1.7, loot: 'mistShaman', attackStyle: 'mistBolt',
    keepDistance: 5,
    // Đang giao chiến: mỗi interval giây hồi healRatio MaxHP + cộng armor Giáp trong armorSeconds (không cộng dồn) cho
    // quái khác trong radius. Không hồi Boss, không tự hồi; chưa có đồng bọn nào trong vòng thì chờ.
    support: { interval: 5, radius: 4, healRatio: 0.12, armor: 1, armorSeconds: 4 },
  },
  // Tiểu Boss: level 0 → không nhân máu theo vùng, Giáp = 0 + armorBonus 4. boss: kháng choáng, Chòi Canh không bắn
  stoneGolem: {
    kind: 'monster', name: 'Golem Đá', role: 'Tiểu Boss · Hang Đá', faction: 'enemy', boss: true, slam: GOLEM.slam, deathFx: GOLEM.deathFx,
    radarColor: '#facc15', // đầu lâu trên radar
    maxHp: 1200, damage: 16, attackInterval: 2, range: 1.9, moveSpeed: 2.6, aggroRadius: 8, leashRadius: 14,
    sprite: 'golem', ringSize: 3.2, loot: 'stoneGolem', lootRepeat: 'stoneGolemRepeat', attackStyle: 'melee',
    armorBonus: 4, respawnSeconds: GOLEM.respawnSeconds,
  },
  // Golem dẫn đầu đợt mốc của Thách Thức Sương Đêm (CHALLENGE.leader): như Golem ở hang nhưng là quái raid
  // (tiến về Đài, không hồi lại), rơi đồ riêng (không có Mảnh Bản Vẽ — đợt mốc đã thưởng Mảnh)
  challengeGolem: {
    kind: 'monster', name: 'Golem Đá', role: 'Tiểu Boss · Thách Thức Sương Đêm', faction: 'enemy', boss: true,
    slam: GOLEM.slam, deathFx: GOLEM.deathFx, radarColor: '#facc15',
    maxHp: 1200, damage: 16, attackInterval: 2, range: 1.9, moveSpeed: 2.6, aggroRadius: 8, leashRadius: 14,
    sprite: 'golem', ringSize: 3.2, loot: 'challengeGolem', attackStyle: 'melee', armorBonus: 4,
  },
  // Boss Vùng: level 0 → không nhân theo vùng, Giáp = armorBonus 5. Hạ 1 lần là xong (spawn respawn: false)
  ancientTree: {
    kind: 'monster', name: 'Cổ Thụ Hắc Ám', role: 'Boss Vùng · Lõi Rừng Sương Tím', faction: 'enemy', boss: true,
    beam: ANCIENT_TREE.beam, summon: ANCIENT_TREE.summon, deathFx: ANCIENT_TREE.deathFx, radarColor: '#c084fc',
    maxHp: 2600, damage: 22, attackInterval: 2.2, range: 2.4, moveSpeed: 1.8, aggroRadius: 9, leashRadius: 16,
    sprite: 'ancientTree', scale: 1.4, ringSize: 4, loot: 'ancientTree', attackStyle: 'melee',
    armorBonus: 5, unlocks: 'Thách Thức Sương Đêm',
  },
};

export const SELECTION = {
  decalY: 0.02, // decal mặt đất nằm sát cỏ
  clickMaxMovePx: 5, // chuột di chuyển quá ngưỡng này giữa nhấn–thả thì không tính là click
  pulseSpeed: 4,
  pulseAmount: 0.06,
  pingDuration: 0.5, // giây
  pingSize: 0.9, // m
  targetPulseSpeed: 9,
  priorityRingScale: 1.15, // vòng mục tiêu ưu tiên to hơn vòng chọn
  priorityPulseAmount: 0.12,
  colors: { ally: 0xfde68a, enemy: 0xf87171, ping: 0xe7f5dc, movePing: 0x22d3ee, priority: 0xfb923c, aura: 0x5eead4, range: 0xa7f3d0, slam: 0xef4444, beam: 0xc026d3 },
  blastPool: 6, // vòng đỏ cảnh báo Bọ Nổ tự nổ: tạo sẵn chừng này cặp (vòng + vòng gồng), nhiều con gồng hơn thì con xa nhất không hiện
};

export const LIGHTING = {
  sunColor: 0xfff1d6,
  sunIntensity: 2.4,
  sunOffset: { x: 12, y: 26, z: 16 }, // hướng nắng khi cameraYaw = 0; xoay theo camera
  hemiSky: 0xcfe8ff,
  hemiGround: 0x3d5a2a,
  hemiIntensity: 1.3,
  shadowMapSize: 2048,
  shadowRange: 24, // nửa cạnh vùng bóng quanh Trưởng làng
  fogColor: 0x9bb89a,
  fogNear: 45,
  fogFar: 95,
};

// Chu kỳ Ngày – Đêm (M4). Giờ trong ngày tính thẳng từ state.time (không lưu riêng): dayTime = (time / cycleSeconds + startAt) mod 1,
// 0 = nửa đêm, 0.25 ≈ bình minh, 0.5 = giữa trưa, 0.75 ≈ hoàng hôn. Mọi số ở đây là TẠM (docs/decisions.md).
// keys: các mốc ánh sáng theo dayTime (tăng dần, mốc đầu 0 và mốc cuối 1 phải giống hệt nhau để qua nửa đêm không giật);
// giữa 2 mốc thì nội suy tuyến tính. night: 0 = ban ngày, 1 = đêm hẳn — hiệu ứng gameplay ban đêm tỉ lệ theo số này.
// glow: hệ số nhân độ phát sáng (emissive) của Trụ Ánh Sáng, lõi Chòi Canh, vũ khí; altarLight: cường độ PointLight ở Đài.
// fogTint: nhân màu mây sương mù (shader). sky: màu nền + sương chân trời (scene.fog).
export const DAY_NIGHT = {
  cycleSeconds: 600, // TẠM — 1 ngày = 10 phút chơi (ngày hẳn ≈ 4,4 phút, đêm hẳn ≈ 2,8 phút)
  startAt: 0.3, // TẠM — ván mới bắt đầu lúc sáng sớm
  // Ranh giới các buổi (để hiện HUD, đếm ngày và báo sự kiện). Ngày mới tính từ lúc bình minh.
  phases: [
    { id: 'night', name: 'Đêm', icon: '🌙', from: 0 },
    { id: 'dawn', name: 'Bình minh', icon: '🌅', from: 0.14 },
    { id: 'day', name: 'Ban ngày', icon: '☀', from: 0.26 },
    { id: 'dusk', name: 'Hoàng hôn', icon: '🌇', from: 0.74 },
    { id: 'night', name: 'Đêm', icon: '🌙', from: 0.84 },
  ],
  newDayAt: 0.14, // bình minh
  keys: [
    { at: 0, night: 1, sunColor: 0x8fa8ff, sunIntensity: 0.9, hemiSky: 0x3b4a7a, hemiGround: 0x1a2436, hemiIntensity: 0.75, sky: 0x1c2438, fogTint: 0x6f7fb0, glow: 2.5, altarLight: 1 },
    { at: 0.14, night: 1, sunColor: 0x8fa8ff, sunIntensity: 0.9, hemiSky: 0x3b4a7a, hemiGround: 0x1a2436, hemiIntensity: 0.75, sky: 0x1c2438, fogTint: 0x6f7fb0, glow: 2.5, altarLight: 1 },
    { at: 0.22, night: 0.3, sunColor: 0xffb48a, sunIntensity: 1.5, hemiSky: 0xf0b8a8, hemiGround: 0x3a3a2c, hemiIntensity: 0.9, sky: 0xc79a8a, fogTint: 0xd8b8c8, glow: 1.4, altarLight: 0.3 },
    { at: 0.28, night: 0, sunColor: 0xfff1d6, sunIntensity: 2.4, hemiSky: 0xcfe8ff, hemiGround: 0x3d5a2a, hemiIntensity: 1.3, sky: 0x9bb89a, fogTint: 0xffffff, glow: 1, altarLight: 0 },
    { at: 0.72, night: 0, sunColor: 0xfff1d6, sunIntensity: 2.4, hemiSky: 0xcfe8ff, hemiGround: 0x3d5a2a, hemiIntensity: 1.3, sky: 0x9bb89a, fogTint: 0xffffff, glow: 1, altarLight: 0 },
    { at: 0.78, night: 0.3, sunColor: 0xff9a5c, sunIntensity: 1.6, hemiSky: 0xe8a07a, hemiGround: 0x3a3022, hemiIntensity: 0.9, sky: 0xb8846a, fogTint: 0xe0a8a8, glow: 1.4, altarLight: 0.3 },
    { at: 0.86, night: 1, sunColor: 0x8fa8ff, sunIntensity: 0.9, hemiSky: 0x3b4a7a, hemiGround: 0x1a2436, hemiIntensity: 0.75, sky: 0x1c2438, fogTint: 0x6f7fb0, glow: 2.5, altarLight: 1 },
    { at: 1, night: 1, sunColor: 0x8fa8ff, sunIntensity: 0.9, hemiSky: 0x3b4a7a, hemiGround: 0x1a2436, hemiIntensity: 0.75, sky: 0x1c2438, fogTint: 0x6f7fb0, glow: 2.5, altarLight: 1 },
  ],
  // Đèn điểm duy nhất của chu kỳ ngày đêm: đặt cố định ở Đài, không đổ bóng, chỉ đổi intensity (CLAUDE.md mục 3.5)
  altarLight: { color: 0x7dd3fc, intensity: 40, distance: 18, decay: 1.5, height: 3 },
  // Hiệu ứng gameplay ban đêm (TẠM), nhân theo night (0 → 1)
  nightPressureMul: 1.5, // Áp Lực Sương đầy nhanh hơn 50% khi đêm hẳn
  nightMonsterDamageMul: 1.2, // quái gây thêm 20% sát thương khi đêm hẳn (đòn thường, đập đất, tia quét)
};

// Ánh sáng ban đêm (M6, đợt 6A — lighting.js / world.js). Bật theo nightFactor (0 ngày → 1 đêm hẳn).
// Vũng sáng mặt đất: tối đa poolMax nguồn gần Trưởng làng nhất (1 InstancedMesh), tô theo poolBands bậc cứng; mép mỗi bậc
// rộng poolEdge (0–1 của 1 bậc) ghép lốm đốm Bayer 4×4, ô lốm đốm poolCellsPerMeter (= điểm ảnh mặt cỏ). Màu hòa kiểu
// "screen" lên mặt cỏ, tính trong không gian màu màn hình (sRGB): poolIntensity là độ sáng thêm ở tâm vũng.
// shared: PointLight dùng chung cho sprite — tạo 1 lần, gán cho nguồn gần nhất, chỉ đổi vị trí / intensity (CLAUDE.md 3.5).
export const NIGHT_LIGHTS = {
  poolMax: 40, // 8 đèn lồng cửa + 8 Trụ Cổng + 11 cột đèn đường + công trình trong làng
  poolRange: 30, // m — chỉ xét nguồn có vũng sáng chạm vòng này quanh Trưởng làng
  poolBands: 3,
  poolEdge: 0.35,
  poolCellsPerMeter: 16,
  poolIntensity: 0.32,
  poolHeight: 0.012, // m — nằm ngay trên mặt cỏ, dưới decal (y = 0.02)
  shared: { count: 3, intensity: 22, distance: 7, decay: 1.5, height: 2.2, fadeSeconds: 0.6 },
  flickerHz: 8, // lửa / đèn lồng đổi bậc sáng 8 lần mỗi giây
  breathe: { seconds: 3.2, amount: 0.25, steps: 3 }, // tinh thể "thở": ±25%, 3 bậc mỗi nửa chu kỳ
  glowIntensity: 1.5, // độ sáng lớp phát sáng (đèn lồng, lửa lò) lúc đêm hẳn — nhân màu texture, MeshBasicMaterial
  glowDay: 0.6, // độ sáng kính đèn lồng ban ngày (đèn tắt); lửa lò khai báo day: 1 trong glows
  glowCapacity: 48, // số thể hiện tối đa mỗi sprite đèn lồng / lửa (InstancedMesh tạo 1 lần lúc dựng thế giới)
  weaponGlowShare: 0.4, // vũ khí chỉ nhận 40% phần tăng sáng ban đêm (glow 2.5 → 1.6) để không lóa
};

// Không khí từng vùng (M6, đợt 6B — atmosphere.js / world.js / ambient.js). zones[i] = vùng i của ZONES.
// sky / sun / hemiSky / hemiGround: hệ số nhân màu (0xffffff = giữ nguyên) chồng lên màu ngày – đêm, theo vùng Trưởng
// làng đang đứng (chuyển dần trong dải blendMeters quanh ranh giới). fogDistance: nhân khoảng cách sương chân trời
// (scene.fog) — rừng sâu nhìn gần hơn. ground: dải 4 tông mặt đất + đốm (đá, lá rụng, bào tử) của vùng.
export const ZONE_ATMOSPHERE = {
  blendMeters: 10,
  groundBlendMeters: 3, // ranh giới chất đất giữa 2 vùng: dải lốm đốm rộng chừng này (m)
  zones: [
    { // Thung Lũng — giữ nguyên như trước M6
      sky: 0xffffff, sun: 0xffffff, hemiSky: 0xffffff, hemiGround: 0xffffff, fogDistance: 1,
      ground: { base: '#4a6b33', tones: ['#3f5e2b', '#55783a', '#5f8541', '#44652f'], specks: [['#7aa552', '#3a5527', 18]] },
      motes: null,
    },
    { // Rừng Bóng Râm — lục thẫm, lá rụng
      sky: 0xa8c8a0, sun: 0xe8f0d0, hemiSky: 0xc0dcb0, hemiGround: 0xa8c098, fogDistance: 0.85,
      ground: { base: '#3b5a2c', tones: ['#33502a', '#466b33', '#4f733a', '#38552a'], specks: [['#a8743f', '#5b3a1e', 14], ['#c2410c', '#5b3a1e', 6], ['#6b9a45', '#2c4420', 10]] },
      motes: 'leaf',
    },
    { // Hang Đá — xám cam, sỏi
      sky: 0xe6cdb4, sun: 0xffe8cc, hemiSky: 0xe8d8c8, hemiGround: 0xd8c0a8, fogDistance: 0.9,
      ground: { base: '#5b5446', tones: ['#4e483c', '#6a6252', '#756c5a', '#544d40'], specks: [['#9c9482', '#3a352c', 22], ['#5f7a3a', '#3a4a24', 6]] },
      motes: 'dust',
    },
    { // Lõi Rừng Sương Tím — tím lạnh, rêu tím, bào tử
      sky: 0xc8b4e0, sun: 0xe8e0ff, hemiSky: 0xd8ccf0, hemiGround: 0xc8b8d8, fogDistance: 0.7,
      ground: { base: '#413c4a', tones: ['#383342', '#4a4456', '#534b60', '#3c3746'], specks: [['#7c6a9a', '#2c2838', 16], ['#d8b4fe', '#4c3a70', 5]] },
      motes: 'spore',
    },
  ],
  // Hạt bay (ambient.js): count hạt trong hộp box (m: rộng x, cao y, sâu z) quanh Trưởng làng, neo theo thế giới (gió
  // thổi, Trưởng làng đi thì hạt cuộn vòng trong hộp). density[i]: tỉ lệ hạt hiện ở vùng i (loại hạt theo zones[i].motes).
  motes: { count: 140, box: [36, 6, 36], density: [0, 0.55, 0.45, 0.6], size: 0.5 },
  // Khói / tàn lửa từ công trình khai báo smoke / embers (pixel trên sprite cha): mỗi nguồn perEmitter hạt, sống life giây
  emitters: { max: 16, smoke: { perEmitter: 6, life: 4.5, rise: 2.6, drift: 1.1 }, embers: { perEmitter: 5, life: 1.3, rise: 1.4, spread: 0.5 } },
  // Sương sát đất: tam giác theo giờ trong ngày [bắt đầu, dày nhất, hết] quanh bình minh; ban đêm mức night × nightFactor
  // Vệt sương = đường đồng mức của nhiễu (rộng band), kéo dài stretch lần theo hướng gió; ô lốm đốm cellsPerMeter
  groundMist: {
    dawn: [0.1, 0.2, 0.32], night: 0.2, height: 0.25, size: 90, cellsPerMeter: 8, maxDensity: 0.5,
    color: 0xe2e8f0, scale: 0.07, stretch: 3, band: 0.11,
  },
  // Độ sáng hạt bay / sương sát đất (shader không chịu ánh sáng): màu đèn trời × hemi + màu nắng × sun
  ambientLight: { hemi: 0.5, sun: 0.22 },
  // Gió chung: hướng angle (rad, từ trục +x), tốc độ base lúc lặng → gust lúc cơn gió mạnh nhất, chu kỳ gustSeconds
  wind: { angle: 0.6, base: 0.4, gust: 1.6, gustSeconds: 14 },
};

// Chuyển động môi trường (M6, đợt 6C — sprites.js / world.js). Mọi độ lệch tính bằng pixel của sprite, làm tròn tới
// bước 1 pixel trong shader (không vỡ nét). Gió lấy từ wind() (ZONE_ATMOSPHERE.wind) — cây, cỏ, sương, hạt cùng nhịp.
export const ENV_MOTION = {
  // Đung đưa (sprite khai báo sway: { fromRow, px }): độ lệch ngọn = px × (calm + (1 − calm) × gust) × (sideMin + (1 −
  // sideMin) × |gió ngang màn hình|), dao động wobble quanh mức đó với tốc độ speed (rad/giây), lệch pha theo vị trí.
  sway: { calm: 0.45, sideMin: 0.5, wobble: 0.45, speed: 1.7 },
  // Bụi cỏ / hoa: rải count bụi (flowerShare là hoa) trong bán kính radius quanh Đài, tránh đá / điểm khai thác / công
  // trình. Đơn vị trong pressRange quanh Trưởng làng (tối đa maxPressers) giẫm bụi trong pressRadius → rạp xuống còn
  // (1 − squash) chiều cao, dựng lại sau recoverSeconds (3 bậc). tints[i]: màu nhân của vùng i.
  grass: {
    count: 900, radius: 72, flowerShare: 0.18, cellMeters: 2,
    clearRocks: 1.2, clearNodes: 1.2, clearSpots: 1.5, clearPath: 0.3, // clearPath: m tính từ mép đường mòn (PATHS)
    pressRadius: 0.45, pressRange: 14, maxPressers: 24, recoverSeconds: 1.8, squash: 0.55,
    // Sóng rạp cỏ (Tù Và, chiêu `slam` của Boss): bụi trong bán kính sóng rạp xuống lần lượt từ tâm ra, tốc độ waveSpeed
    // m/giây (Tù Và theo FX.shockwaveRadius / FX.shockwaveSeconds để khớp vòng sóng); slamRadiusMul × slam.radius.
    waveSpeed: 12, slamRadiusMul: 1.5,
    tints: [0xffffff, 0xb4d4a0, 0xd8c49a, 0xc4b0e0],
    // Hoa dại nhiều màu (sau 1.3): wildShare số bụi hoa rải ngẫu nhiên đổi sang sprite hoa dại (seed riêng, không đổi chỗ)
    wildShare: 0.45,
    // Viền cỏ dọc mép đường mòn & bờ suối (sau 1.3): mỗi step m 1 bụi, cách mép offset [min, max] m ra phía ngoài (lấn vào
    // dải lốm đốm mép đường); tỉ lệ bụi hoa thường / hoa dại flowerShare / wildShare. Đường ra ngoài cửa thưa dần như
    // đường (PATHS.fadeFrom → end). Seed riêng.
    fringe: { step: 0.55, offset: [-0.05, 0.35], jitter: 0.2, flowerShare: 0.1, wildShare: 0.16, bankStep: 0.7 },
  },
  // Cờ bay (motion.wave px): sóng chạy dọc cờ với tốc độ waveSpeed, mỗi cột lệch pha waveRipple; tinh thể lơ lửng
  // (motion.bob px) nhích lên / xuống mỗi nửa chu kỳ bobSeconds.
  waveSpeed: 6, waveRipple: 0.9, bobSeconds: 2.6,
};

export const WORLD = {
  seed: 1337,
  treeCount: 440, // cùng mật độ cây như bản đồ 80 m cũ
  treeClearRadius: 9, // khoảng trống quanh Đài Tinh Thạch Gốc
  treeClearAroundSpots: 7, // khoảng trống quanh Bệ Đá Cổ / trại quái
  treeClearAroundNodes: 2.5,
  treeClearPath: 1.5, // m — không mọc cây cách mép đường mòn (PATHS) gần hơn chừng này
  // Thực thể cố định khi bắt đầu ván mới (trại quái + Bệ Đá Cổ của 12 khu sương do state.js sinh ra).
  // wander: bán kính quái đi lang thang quanh chỗ sinh ra.
  spawns: [
    { id: 'altar', type: 'altar', x: 0, z: 0 },
    // Ván mới không có lính (chỉ 2 dân làng — Phần 2 của M3). Bật DEBUG_TEST_SQUAD để có sẵn 4 lính thử.
    ...(DEBUG_TEST_SQUAD
      ? [
          { id: 'guard-1', type: 'guard', x: -1.2, z: 6.8 },
          { id: 'swordsman-1', type: 'swordsman', x: 1.2, z: 6.8 },
          { id: 'archer-1', type: 'archer', x: -1.6, z: 8.4 },
          { id: 'mage-1', type: 'mage', x: 1.6, z: 8.4 },
        ]
      : []),
    // Quái yếu lang thang ở Vùng 0
    // Nhà đặt ở 3 khoảng trống cách mọi điểm khai thác và đường dân đi (Đài → điểm) ≥ 9 m; wander 3 + phát hiện 7 m
    // vẫn không chạm đường dân (thử 3 phút mỗi điểm: dân không bỏ chạy lần nào trừ 1 lần ở stone-1 / stone-3)
    { id: 'beetle-1', type: 'mossBeetle', x: 4, z: -19, wander: 3 },
    { id: 'beetle-2', type: 'mossBeetle', x: -15, z: -13, wander: 3 },
    { id: 'beetle-3', type: 'mossBeetle', x: 14, z: 13, wander: 3 },
    // Điểm khai thác Vùng 0
    { id: 'wood-1', type: 'woodNode', x: -14, z: 8 },
    { id: 'wood-2', type: 'woodNode', x: -18, z: -4 },
    { id: 'wood-3', type: 'woodNode', x: 6, z: 18 },
    { id: 'stone-1', type: 'stoneNode', x: 16, z: 4 },
    { id: 'stone-2', type: 'stoneNode', x: 14, z: -16 },
    { id: 'stone-3', type: 'stoneNode', x: -6, z: -18 },
    { id: 'garden-1', type: 'mushroomGarden', x: -10, z: 15 },
    { id: 'garden-2', type: 'mushroomGarden', x: 20, z: -8 },
  ],
};

// Đường mòn đất nện (sau 1.1): sân đất quanh Đài + 4 đường từ sân ra 4 cửa ngõ, ra ngoài cửa thì hẹp và thưa dần tới end.
// world.js tô trong shader mặt đất (ô atlas riêng, mép ghép lốm đốm Bayer), decor.js › pathDistance() là bản JS cùng công
// thức để cỏ / cây chừa đường. Đường đi dọc trục cửa (lệch ngang RING.gateCenter), uốn nhẹ meander m (bước sóng
// meanderWave m) trong khoảng [start, straightFrom] rồi thẳng vào khe cửa. Chỉ là hình ảnh, không đổi đường đi của đơn vị.
export const PATHS = {
  plazaRadius: 4.5, // m — sân đất quanh Đài
  halfWidth: 1.1, // m — nửa bề rộng đường
  edge: 0.6, // m — dải lốm đốm ở mép đường
  start: 3,
  meander: 0.8,
  meanderWave: 11,
  straightFrom: 17, // m — từ đây ra tới cửa đường thẳng theo trục cửa
  fadeFrom: 27, // m — ra ngoài cửa: hẹp và thưa dần (lốm đốm) tới end
  end: 42,
  endHalfWidth: 0.5,
  ground: { base: '#806c46', tones: ['#715f3d', '#8c7650', '#97815c', '#786543'], specks: [['#b39c70', '#56472e', 26], ['#5f503a', '#433727', 10], ['#5f8541', '#44652f', 8]] },
};

// Suối & cầu gỗ (sau 1.3): mạch nước ở góc Đông Bắc làng, chảy vòng qua góc Đông Nam rồi luồn dưới tường ra ngoài phía
// Tây Nam, cắt đường Đông và đường Nam → 2 cầu gỗ. Chỉ là hình vẽ trên mặt đất (shader mặt đất ở world.js, cùng công thức
// với decor.js › streamDistance()): đơn vị lội qua được, không đổi va chạm / dò đường; không xây công trình đè lên nước / bờ.
// points: điểm điều khiển (m), nối mượt Catmull-Rom thành samples điểm (cùng một mảng cho JS và shader).
export const STREAM = {
  points: [[14, -8], [14.6, -4.5], [14.2, -1], [13.2, 2.5], [12.6, 6], [12.4, 10], [10, 13.6], [6.5, 15.3], [2.5, 16.1], [-1, 16.8], [-4.5, 18], [-7.8, 20.2], [-9.9, 23.6], [-11.3, 28], [-12.8, 32.5]],
  samples: 34,
  halfWidth: 0.6, // m — nửa bề rộng mặt nước
  widthWave: 0.15, // bề rộng nước dao động ±15% dọc dòng (bước sóng widthWaveLength m)
  widthWaveLength: 7,
  spring: 1.5, // m — vũng mạch nước ở đầu nguồn (nửa bề rộng), thu dần về halfWidth trong springLength m
  springLength: 3,
  endTaper: 4, // m — ra ngoài tường, đoạn cuối hẹp dần về 0 (suối chảy khuất vào rừng)
  bank: 0.4, // m — bờ đất ướt / sỏi quanh nước
  edge: 0.3, // m — dải lốm đốm Bayer giữa nước – bờ và bờ – cỏ
  shallow: 0.12, // m — dải nước nông sáng hơn sát bờ
  shallowLift: 1.18, // nước nông = màu nước × hệ số này
  flowSpeed: 0.55, // m/giây — vân nước trôi theo dòng (bước 1 điểm ảnh mặt đất)
  buildClear: 0.2, // m — công trình không được chạm dải nước + bờ + khoảng này
  treeClear: 1.2, // m — không mọc cây cách mép bờ gần hơn chừng này
  water: { base: '#2c7472', tones: ['#276a69', '#317e7b', '#378985', '#296e6c'], specks: [['#8fd9cc', '#2c7472', 14], ['#d5f5ee', '#378985', 5]] },
  bankGround: { base: '#5a4a32', tones: ['#4f412c', '#655338', '#6e5c40', '#544530'], specks: [['#9a9282', '#3e3426', 26], ['#7d8a6a', '#3e3426', 8]] },
  // Cầu gỗ ở chỗ suối cắt đường mòn của các cửa gates: mặt ván phẳng vẽ trong shader mặt đất (không xoay theo camera),
  // dài 2 × halfLength theo hướng đường, rộng 2 × halfWidth. Ván ngang plankPx điểm ảnh, khe 1 điểm ảnh, dầm 2 bên beamPx.
  bridges: {
    gates: ['E', 'S'],
    halfLength: 1.75,
    halfWidth: 1,
    plankPx: 3,
    beamPx: 2,
    wood: ['#3a2716', '#5a3f25', '#7a5733', '#9b7445'], // [tối, bóng, nền, sáng]
  },
};

// Cây theo vùng (sau 1.1): cây rải như cũ (cùng vị trí, cùng seed); mỗi vùng đổi tỉ lệ swap số cây sang sprite riêng
// (Hang Đá: cột đá nhọn + cụm Lam Thạch; Lõi Rừng Sương Tím: cây khô thân xoắn + gai Hổ Phách), mọi cây nhân màu
// (instanceColor, không thêm draw call) theo tint của vùng × lệch ngẫu nhiên ±jitter từng cây. Không vào save.
export const ZONE_FLORA = {
  seed: 0x7a3e, // seed riêng: không làm lệch cách rải cây / đá / cỏ
  jitter: 0.08,
  zones: [
    { tint: 0xffffff, sprite: null, swap: 0 }, // Thung Lũng
    { tint: 0xb0cca8, sprite: null, swap: 0 }, // Rừng Bóng Râm: cây cũ, tán tối và lạnh hơn
    { tint: 0xc8bc9c, sprite: 'caveSpire', swap: 0.75, swapTint: 0xffffff }, // Hang Đá: cây còn lại ngả xám ô liu
    { tint: 0xa898c8, sprite: 'twistedTree', swap: 1, swapTint: 0xffffff }, // Lõi Rừng Sương Tím: toàn cây khô (cây lá xanh nhân màu vẫn xanh)
  ],
};

// Tiểu cảnh kể chuyện (sau 1.1): vật trang trí cố định — không phải thực thể (không vào state / save, không va chạm, không
// chọn được, không đổ bóng). decor.js › decorPlacements() tính vị trí, world.js vẽ gộp mỗi sprite 1 InstancedMesh (nhóm
// quanh hang Boss tự bỏ vẽ khi ngoài khung nhìn), dọn vật nằm trong chỗ đã xây công trình như cây.
// sprites[tên]: light / glows như trường cùng tên của ENTITIES (đèn lồng sáng ban đêm, có vũng sáng mặt đất).
export const DECOR = {
  sprites: {
    stoneLantern: { light: { color: 0xfbbf24, radius: 3.2, flicker: 0.2 }, glows: [{ glow: 'lanternGlow', x: 8.5, y: 18 }] },
    gatePillar: { light: { color: 0x5eead4, radius: 2.6 }, glows: [{ glow: 'pillarGlow', x: 8, y: 14, day: 1 }] },
    // Cột Đèn Lồng Gỗ (sau 1.3): treo đèn lồng sắt dùng chung khung / lớp phát sáng với đèn trên công trình
    lanternPost: { light: { color: 0xfbbf24, radius: 3.4, flicker: 0.2 }, glows: [{ sprite: 'lantern', glow: 'lanternGlow', x: 14.5, y: 19 }] },
  },
  scales: { minecart: 1.2, mineBeam: 1.2, darkRoots: 1.4, runeStone: 1.2 }, // phóng to cả sprite (mặc định 1)
  // Đèn Lồng Đá Rêu: 2 chiếc 2 bên mỗi cửa (lệch ngang ±lateral m so với tâm cửa), phía trong vành đá
  gateLanterns: { sprite: 'stoneLantern', radial: 20.5, lateral: 4.3 },
  // Trụ Đá Cổng Làng: 2 trụ ở 2 mép khe mỗi cửa (lệch ngang ±lateral m so với tâm cửa — khe cửa rộng 6 m), trên vành đá
  gatePillars: { sprite: 'gatePillar', radial: 25, lateral: 4 },
  // Biển Chỉ Đường & Rào Gỗ Mục dọc đường mòn ra Vùng 1: mỗi cửa 1 chiếc ở mỗi bán kính, so le hai bên đường
  signposts: { sprite: 'signpost', radial: [31, 38], lateral: 2.6 },
  // Cột Đèn Lồng Gỗ dọc đường mòn trong làng (sau 1.3): mỗi đường 1 cột ở mỗi bán kính radial, so le hai bên, cách tâm
  // đường lateral m; mỗi cầu gỗ thêm 2 cột chéo nhau ở 2 đầu cầu (lùi bridgeEnd m khỏi đầu cầu); cột đường cách tâm cầu
  // dưới bridgeGap m thì bỏ (cầu đã có cột).
  lanternPosts: { sprite: 'lanternPost', radial: [8.5, 17.5], lateral: 1.9, bridgeGap: 3.5, bridgeEnd: 0.15 },
  // Nấm Khổng Lồ & Tượng Đá Cổ Phủ Rêu (sau 1.3): rải theo seed ở Vùng 1–3 (từ bán kính minRadius ra), mỗi loại count cái
  // mỗi vùng, cách nhau ≥ spacing m, cách đường mòn / bờ suối ≥ clearPath m, tránh thực thể cố định (clearSpots quanh Bệ
  // Đá Cổ, clearNodes quanh mỏ / lồng / rương), hang Boss và cây (clearTrees). Không va chạm, không chọn được, không đổ bóng.
  scatter: {
    seed: 0x6d75,
    minRadius: 30,
    mapLimit: 96,
    spacing: 3,
    clearPath: 1.5,
    clearSpots: 7,
    clearNodes: 3,
    clearTrees: 1.3,
    zones: {
      1: [
        { sprite: 'giantMushroomPink', count: 6, scale: [0.85, 1.1] },
        { sprite: 'giantMushroomTeal', count: 5, scale: [0.85, 1.1] },
        { sprite: 'giantMushroomRed', count: 6, scale: [0.8, 1.05] },
        { sprite: 'mossStatue', count: 3, scale: [0.95, 1.05] },
      ],
      2: [
        { sprite: 'giantMushroomTeal', count: 5, scale: [0.8, 1] },
        { sprite: 'giantMushroomRed', count: 3, scale: [0.8, 1] },
        { sprite: 'mossStatue', count: 6, scale: [0.95, 1.1] },
      ],
      3: [
        { sprite: 'giantMushroomPink', count: 8, scale: [0.9, 1.2] },
        { sprite: 'giantMushroomTeal', count: 7, scale: [0.9, 1.2] },
        { sprite: 'giantMushroomRed', count: 2, scale: [0.85, 1.05] },
        { sprite: 'mossStatue', count: 4, scale: [0.95, 1.1] },
      ],
    },
  },
  // Quanh hang Boss: dx, dz (m) tính từ hang, ngoài vùng đánh (đập đất 4 m, tia quét 9 m)
  lairs: [
    {
      at: GOLEM.lair, // xe goòng hỏng, cột chống mỏ: báo khu nguy hiểm ở Hang Đá phía Bắc
      items: [
        { sprite: 'minecart', dx: 5, dz: 4.5 }, { sprite: 'mineBeam', dx: -5.5, dz: 4 }, { sprite: 'mineBeam', dx: 6.5, dz: -1.5 },
        { sprite: 'minecart', dx: -6.5, dz: -2 }, { sprite: 'mineBeam', dx: 1.5, dz: 6.5 },
      ],
    },
    {
      at: ANCIENT_TREE.lair, // bia đá cổ, rễ hắc ám quanh bãi Cổ Thụ ở Lõi Rừng phía Nam
      items: [
        { sprite: 'darkRoots', dx: -7, dz: -7 }, { sprite: 'runeStone', dx: 0.5, dz: -10 }, { sprite: 'darkRoots', dx: 8, dz: -6 },
        { sprite: 'darkRoots', dx: -10, dz: 1 }, { sprite: 'runeStone', dx: 10, dz: 2 }, { sprite: 'darkRoots', dx: 7.5, dz: 7 },
        { sprite: 'darkRoots', dx: -7, dz: 7.5 },
      ],
    },
  ],
};
