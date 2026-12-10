// DOM HUD. Chỉ đọc state và đẩy lệnh của người chơi vào state.commands; không chứa logic gameplay.
import {
  ENTITIES, RESOURCES, ITEMS, WEAPON_TIERS, UI, HORN, NODES, TOWER, BUILD, HAUL, CAGE, CHEST, FORGE, WEAPON_CLASSES,
  BLUEPRINT_SOURCES, TRAINING, COMMANDER_CLOAK, STAR_BREAKTHROUGHS, RAID, FENCE, WATCHTOWER, RING, CHALLENGE, SQUAD, RELICS,
  KEYBINDS, KEY_HELP, VILLAGE, RUINS, UNIT_NAMES, ROSTER, DISCOVERY, ZONES, PACK_BEAST,
} from './config.js';
import {
  findEntity, maxHpOf, sectorName, sectorOf, nodeMaxStock, populationOf, capacityOf, isNodeWorkable, campCleared,
  weaponTierInfo, isSoldier, squadCap, squadCount, armorOf, critChanceOf, challengeUnlocked, fenceMaxHp,
  hasUnitName, rosterStatus,
} from './state.js';
import {
  towerCost, towerBlockReason, workersAt, assignBlockReason, cageBlockReason, chestBlockReason, buildingCount,
  nextWeaponCost, forgeWeaponBlockReason, craftBlockReason, nextCloakCost, forgeCloakBlockReason,
  recruitBlockReason, nextStarCost, starBlockReason, nextCoreCost, coreUpgradeBlockReason, coreTierOf, socketCoreBlockReason,
  forgeRelicBlockReason, ruinBlockReason, ruinCost, isPackBeast, packBeastCount, packBeastBlockReason,
} from './economy.js';
import {
  pressureRate, raidGateNames, raidMonstersLeft, inChallenge, currentWave, alarmDuration, challengeBlockReason, quitBlockReason,
} from './raid.js';
import { phaseAt, dayNumber, dayTime, nightFactor } from './daynight.js';
import { initMinimap, updateMinimap } from './minimap.js';
import { hudIconUrl } from './hudicons.js';

let buildMenuEl;
let buildHintEl;
let buildMenuOpen = false;
let buildKey = '';
let buildPlacing = false; // đã chọn công trình, đang đặt (bảng ẩn)
let buildTipEl;
let buildTipType = null; // công trình đang rê chuột trong bảng xây
let buildTipKey = '';

const BUILD_REASONS = {
  max: (type) => `Đã đủ ${BUILD.buildings[type].max} ${BUILD.buildings[type].name}`,
  resources: (type) => `Kho chưa đủ: cần ${formatItems(BUILD.buildings[type].cost)}`,
  bounds: () => 'Ngoài bản đồ',
  fog: () => 'Chỉ xây được trên đất đã quang sương',
  blocked: () => 'Ô bị chặn (đè lên công trình hoặc điểm khai thác)',
  ring: () => 'Không xây lên vành đá hay chặn cửa ngõ',
  stream: () => 'Không xây đè lên suối hay bờ suối',
  gate: () => 'Hàng Rào chỉ dựng ở cửa ngõ — đưa chuột tới gần một cửa',
  gateTaken: () => 'Cửa này đã có Hàng Rào',
  raid: () => 'Không dựng Hàng Rào khi Fog Raid đang diễn ra',
};

const GATE_NAMES = RING.gates.map((g) => g.name);
let fenceHitWarned = new Set(); // rào đã báo "đang bị đập" trong đợt raid hiện tại

let channelEl;
let channelLabelEl;
let channelFillEl;

let debugEl;
let debugVisible = false;
let fps = 60;
let refreshTimer = 0;

let statusClockEl;
let statusStoreEl;
let statusCarryEl;
let statusKey = '';
let toastEl;
let toastTimer = 0;

let cardEl;
let cardNameEl;
let cardRoleEl;
let cardExtraEl;
let cardHpFillEl;
let cardHpTextEl;
let cardReviveEl;
let cardKey = ''; // chỉ cập nhật DOM khi nội dung đổi
let cardActionKey = ''; // khu nút vẽ lại riêng, để HP đổi liên tục (đang hồi máu/giao tranh) không làm mất lượt bấm

let saveStatusEl;
let saveSlotLabel = ''; // "Ô 2 · " trước dòng trạng thái lưu
let savePanelEl;
let savePanelMode = null; // 'export' | 'import' | 'backup' | 'recover' | 'otherTab'
let stickyPanel = null; // bảng khôi phục: đóng bảng khác thì quay lại bảng này

let raidEl;
let raidKey = '';

const actionEls = {}; // ô Action Bar: id → { el, img, cd, cdText, key }

let helpButtonEl;
let helpPanelEl;
let helpOpen = false; // bấm nút [?]
let helpHeld = false; // đang giữ Tab
let hudRestoreEl;
let hudRestoreTimer = 0;

let labelsEl; // nhãn tên trên đầu dân / lính (main.js đưa vị trí màn hình mỗi frame)
const labelPool = [];
let alwaysNames = readAlwaysNames();

let rosterEl;
let rosterTabCountEl;
let rosterListEl;
let rosterOpen = false; // mặc định thu gọn, không nhớ qua lần tải
let rosterTimer = 0;
let rosterKey = '';
let rosterCount = -1;

let bannerEl;
let bannerTitleEl;
let bannerTextEl;
const bannerQueue = []; // id khu vực chờ hiện (DISCOVERY.areas)
let bannerTimer = 0; // > 0: đang hiện khu đầu hàng (giây còn lại, gồm cả lúc mờ dần)

// slot: ô lưu đang chơi (hiện trên dòng trạng thái lưu)
export function initUI(state, slot) {
  saveSlotLabel = slot ? `Ô ${slot} · ` : '';
  debugEl = document.getElementById('debug');
  raidEl = document.getElementById('raid');
  initActionBar(state);
  initHelp();
  initMinimap(state);
  initRoster(state);
  labelsEl = document.getElementById('name-labels');
  bannerEl = document.getElementById('area-banner');
  bannerTitleEl = bannerEl.querySelector('.area-title');
  bannerTextEl = bannerEl.querySelector('.area-text');
  const statusEl = document.getElementById('status');
  statusClockEl = statusEl.querySelector('.status-clock');
  statusStoreEl = statusEl.querySelector('.status-store');
  statusCarryEl = statusEl.querySelector('.status-carry');
  toastEl = document.getElementById('toast');
  cardEl = document.getElementById('entity-card');
  cardNameEl = cardEl.querySelector('.name');
  cardRoleEl = cardEl.querySelector('.role');
  cardExtraEl = cardEl.querySelector('.extra');
  cardHpFillEl = cardEl.querySelector('.hp-fill');
  cardHpTextEl = cardEl.querySelector('.hp-text');
  cardReviveEl = cardEl.querySelector('.revive');
  buildMenuEl = document.getElementById('build-menu');
  buildHintEl = document.getElementById('build-hint');
  buildTipEl = document.getElementById('build-tip');
  // Nút không đủ điều kiện dùng aria-disabled (không dùng `disabled`): nút `disabled` không nhận sự kiện chuột
  // ở mọi trình duyệt, nên sẽ không hiện được chú thích vì sao chưa xây được.
  buildMenuEl.addEventListener('click', (e) => {
    const button = e.target.closest('button[data-build]');
    if (button && button.getAttribute('aria-disabled') !== 'true') {
      state.commands.push({ type: 'BUILD_MODE', building: button.dataset.build });
    }
  });
  buildMenuEl.addEventListener('mouseover', (e) => {
    const button = e.target.closest('button[data-build]');
    if (button) buildTipType = button.dataset.build;
  });
  buildMenuEl.addEventListener('mouseleave', () => {
    buildTipType = null;
  });
  initSaveUI(state);
  channelEl = document.getElementById('channel');
  channelLabelEl = channelEl.querySelector('.channel-label');
  channelFillEl = channelEl.querySelector('.channel-fill');

  cardEl.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button || button.disabled) return;
    if (button.dataset.revive) state.commands.push({ type: 'REVIVE', unitId: button.dataset.revive });
    if (button.dataset.challenge === 'start') state.commands.push({ type: 'START_CHALLENGE' });
    if (button.dataset.challenge === 'quit') state.commands.push({ type: 'QUIT_CHALLENGE' });
    if (button.dataset.tower) state.commands.push({ type: 'BUILD_TOWER', id: button.dataset.tower });
    if (button.dataset.cage) state.commands.push({ type: 'OPEN_CAGE', id: button.dataset.cage });
    if (button.dataset.chest) state.commands.push({ type: 'OPEN_CHEST', id: button.dataset.chest });
    if (button.dataset.ruin) state.commands.push({ type: 'RESTORE_RUIN', id: button.dataset.ruin });
    if (button.dataset.collect) state.commands.push({ type: 'COLLECT_PRODUCE', id: button.dataset.collect });
    if (button.dataset.raise) state.commands.push({ type: 'RAISE_PACK_BEAST', id: button.dataset.raise });
    if (button.dataset.forge) state.commands.push({ type: 'FORGE_WEAPON', weaponClass: button.dataset.forge });
    if (button.dataset.core) state.commands.push({ type: 'UPGRADE_CORE', id: button.dataset.core });
    if (button.dataset.craft) state.commands.push({ type: 'CRAFT', recipe: button.dataset.craft });
    if (button.dataset.cloak) state.commands.push({ type: 'FORGE_CLOAK' });
    if (button.dataset.socket) state.commands.push({ type: 'SOCKET_CORE' });
    if (button.dataset.relic) state.commands.push({ type: 'FORGE_RELIC', relic: button.dataset.relic });
    if (button.dataset.recruit) state.commands.push({ type: 'RECRUIT', soldierType: button.dataset.recruit });
    if (button.dataset.star) state.commands.push({ type: 'UPGRADE_STAR', id: button.dataset.star });
    if (button.dataset.squad) state.commands.push({ type: 'SET_SQUAD', id: button.dataset.squad, squad: button.dataset.join === '1' });
    if (button.dataset.assign) state.commands.push({ type: 'ASSIGN_WORKER', id: button.dataset.assign });
    if (button.dataset.unassign) state.commands.push({ type: 'UNASSIGN_WORKER', id: button.dataset.unassign });
  });
}

// ---------- Lưu game: Xuất / Nhập Save Code, Bản dự phòng (mở từ menu tạm dừng), bảng khôi phục ----------

const SAVE_PANELS = {
  export: { title: 'Save Code (đã sao chép nếu trình duyệt cho phép)', textarea: true, readOnly: true, actions: [['copy', 'Sao chép'], ['close', 'Đóng']] },
  import: { title: 'Dán Save Code rồi bấm Nạp — tiến trình hiện tại sẽ bị thay thế', textarea: true, readOnly: false, actions: [['load', 'Nạp save'], ['close', 'Hủy']] },
};

// Menu tạm dừng (menu.js): 'export' | 'import' | 'backup'
export function openSaveAction(state, mode) {
  if (mode === 'export') state.commands.push({ type: 'EXPORT_SAVE' }); // main.js tạo mã → sự kiện saveCode mở bảng
  else if (mode === 'backup') state.commands.push({ type: 'BACKUP_INFO' }); // → sự kiện backupInfo mở bảng
  else openSavePanel(mode);
}

function initSaveUI(state) {
  saveStatusEl = document.querySelector('#save-bar .save-status');
  savePanelEl = document.getElementById('save-panel');
  savePanelEl.addEventListener('click', (e) => {
    const button = e.target.closest('button[data-action]');
    if (!button) return;
    button.blur();
    const textarea = savePanelEl.querySelector('textarea');
    const action = button.dataset.action;
    if (action === 'close') closeSavePanel();
    else if (action === 'copy') copyText(textarea);
    else if (action === 'load') {
      const code = textarea.value.trim();
      if (code) state.commands.push({ type: 'IMPORT_SAVE', code });
    } else if (action === 'reset') state.commands.push({ type: 'NEW_GAME' });
    else if (action === 'restore') state.commands.push({ type: 'RESTORE_BACKUP' });
    else if (action === 'reload') location.reload();
    else if (action === 'menu') state.commands.push({ type: 'QUIT_TO_MENU' });
  });
}

function formatSavedAt(savedAt) {
  return savedAt ? new Date(savedAt).toLocaleString('vi-VN') : 'không rõ thời điểm';
}

function setSaveStatus(text, warn = false) {
  saveStatusEl.textContent = saveSlotLabel + text;
  saveStatusEl.classList.toggle('warn', warn);
}

// Đọc save lỗi / game gặp lỗi: bảng không đóng được, phải chọn khôi phục hoặc ván mới (Nhập Save Code vẫn dùng được)
export function showRecovery(state, info, backup) {
  const title = info.reason === 'loadFailed'
    ? `Không đọc được bản lưu (${info.detail}). Bản lưu cũ vẫn còn nguyên — game không lưu gì cho tới khi bạn chọn.`
    : `Game gặp lỗi và đã dừng (${info.detail}). Bản lưu chưa bị ghi đè.`;
  const actions = [];
  if (info.reason === 'crashed') actions.push(['reload', 'Tải lại từ bản lưu gần nhất']); // bản lưu còn nguyên → lựa chọn an toàn nhất
  if (backup) actions.push(['restore', `Khôi phục bản dự phòng (${formatSavedAt(backup.savedAt)})`]);
  actions.push(['reset', 'Ván mới ở ô này']);
  actions.push(['menu', 'Về màn hình chính']);
  stickyPanel = { title, textarea: false, actions };
  openSavePanel('recover', '', stickyPanel);
  setSaveStatus('Đã dừng lưu — chọn cách khôi phục', true);
}

// Game đang mở ở tab khác: tab này vẫn chơi được nhưng không lưu gì
export function showOtherTab() {
  openSavePanel('otherTab', '', {
    title: 'Game đang mở ở một tab khác. Tab này chỉ xem: không lưu, không nhập save hay bắt đầu ván mới. Hãy chơi ở tab kia, hoặc đóng tab kia rồi tải lại trang này.',
    textarea: false,
    actions: [['reload', 'Tải lại trang'], ['close', 'Xem tiếp (không lưu)']],
  });
  setSaveStatus('Chỉ xem — game đang mở ở tab khác', true);
}

const SAVE_FAIL_REASONS = {
  invalid: 'Save Code không hợp lệ',
  newer: 'Save Code của phiên bản game mới hơn',
  tooBig: 'Save Code quá dài',
  otherTab: 'Game đang mở ở tab khác — tab này không ghi được',
  noBackup: 'Chưa có bản dự phòng',
  recovery: 'đang ở chế độ khôi phục — hãy khôi phục hoặc bắt đầu ván mới trước',
  invalidData: 'Dữ liệu game bị lỗi (NaN)',
  write: 'Không ghi được vào bộ nhớ trình duyệt',
};
const SAVE_FAIL_ACTIONS = {
  importFailed: 'Không nạp được save',
  newGameFailed: 'Không bắt đầu ván mới được',
  restoreFailed: 'Không khôi phục được',
  exportFailed: 'Không xuất được Save Code',
};

function openSavePanel(mode, text = '', override = null) {
  const cfg = override ?? SAVE_PANELS[mode];
  savePanelMode = mode;
  savePanelEl.querySelector('.save-title').textContent = cfg.title;
  const textarea = savePanelEl.querySelector('textarea');
  textarea.style.display = cfg.textarea ? 'block' : 'none';
  textarea.readOnly = !!cfg.readOnly;
  textarea.value = text;
  savePanelEl.querySelector('.save-actions').innerHTML = cfg.actions
    .map(([action, label]) => `<button data-action="${action}">${label}</button>`)
    .join('');
  savePanelEl.style.display = 'block';
  if (cfg.textarea) {
    textarea.focus();
    textarea.select();
  }
}

export function isSavePanelOpen() {
  return savePanelMode !== null;
}

// Esc / menu: đóng bảng lưu đang mở (bảng khôi phục thì không đóng được)
export function closeSavePanel() {
  if (stickyPanel) { openSavePanel('recover', '', stickyPanel); return; } // bảng khôi phục không đóng được, chỉ tạm nhường bảng Nhập save
  savePanelMode = null;
  savePanelEl.style.display = 'none';
  savePanelEl.querySelector('textarea').blur();
}

function copyText(textarea) {
  textarea.select();
  navigator.clipboard?.writeText(textarea.value).then(
    () => showToast('Đã sao chép Save Code'),
    () => showToast('Không sao chép tự động được — hãy bấm Ctrl+C'),
  );
}

function handleSaveEvent(ev) {
  if (ev.type === 'saved') {
    setSaveStatus(`Đã lưu lúc ${new Date(ev.at).toLocaleTimeString('vi-VN')}`);
  } else if (ev.type === 'saveFailed') {
    // Không im lặng: tiến trình từ giờ không được lưu cho tới khi lần lưu sau thành công
    const why = SAVE_FAIL_REASONS[ev.reason] ?? SAVE_FAIL_REASONS.write;
    setSaveStatus(`KHÔNG LƯU ĐƯỢC: ${why}`, true);
    showToast(`Lưu thất bại — ${why}. Bản lưu trước vẫn giữ nguyên.`);
  } else if (ev.type === 'saveCode') {
    openSavePanel('export', ev.code);
    navigator.clipboard?.writeText(ev.code).catch(() => {});
  } else if (ev.type === 'backupInfo') {
    if (!ev.backup) openSavePanel('backup', '', { title: 'Chưa có bản dự phòng. Bản dự phòng được chép tự động sau vài giây chơi ổn định, và trước khi nhập save hay bắt đầu ván mới.', textarea: false, actions: [['close', 'Đóng']] });
    else openSavePanel('backup', '', { title: `Bản dự phòng lúc ${formatSavedAt(ev.backup.savedAt)}. Khôi phục sẽ thay bản lưu hiện tại (bản lưu hiện tại chuyển thành bản dự phòng; tiến trình chơi sau lần lưu gần nhất sẽ mất).`, textarea: false, actions: [['restore', 'Khôi phục'], ['close', 'Hủy']] });
  } else if (SAVE_FAIL_ACTIONS[ev.type]) {
    showToast(`${SAVE_FAIL_ACTIONS[ev.type]}: ${SAVE_FAIL_REASONS[ev.reason] ?? SAVE_FAIL_REASONS.invalid}`);
  }
}

// Chế độ khôi phục (main.js): chỉ xử lý sự kiện lưu + thông báo, không đọc phần còn lại của state (có thể đang hỏng)
export function updateSafeUI(state, rawDt) {
  for (const ev of state.events) handleSaveEvent(ev);
  updateToast(rawDt);
}

export function toggleBuildMenu(state) {
  if (buildMenuOpen) {
    closeBuildMenu();
    state.commands.push({ type: 'BUILD_CANCEL' });
    return;
  }
  buildMenuOpen = true;
  buildKey = '';
  buildMenuEl.style.display = 'block';
}

export function isBuildMenuOpen() {
  return buildMenuOpen;
}

export function closeBuildMenu() {
  buildMenuOpen = false;
  buildPlacing = false;
  buildTipType = null;
  buildMenuEl.style.display = 'none';
  buildHintEl.style.display = 'none';
  hideBuildTip();
}

export function toggleDebug() {
  debugVisible = !debugVisible;
  debugEl.style.display = debugVisible ? 'block' : 'none';
  refreshTimer = 0;
}

// rawDt: thời gian thật giữa 2 frame (chưa kẹp) để đo FPS đúng.
export function updateUI(state, rawDt, renderInfo) {
  if (rawDt > 0) fps += (1 / rawDt - fps) * 0.1;
  for (const ev of state.events) {
    handleSaveEvent(ev);
    handleEvent(state, ev);
  }
  updateToast(rawDt);
  updateBanner(rawDt);
  updateRoster(state, rawDt);
  updateHudRestore(rawDt);
  updateStatus(state);
  updateActionBar(state);
  updateMinimap(state, rawDt);
  updateRaidHud(state);
  updateChannelBar(state);
  updateBuildMenu(state);
  updateEntityCard(state);
  updateDebug(state, rawDt, renderInfo);
}

// ---------- Thông báo ----------

// Tài nguyên và vật phẩm (Mảnh Bản Vẽ…) dùng chung một cách hiển thị
function itemName(key) {
  return RESOURCES[key] ?? ITEMS[key]?.name ?? key;
}

function formatItems(items) {
  const parts = Object.entries(items)
    .filter(([, n]) => n > 0)
    .map(([key, n]) => `${n} ${itemName(key)}`);
  return parts.length > 0 ? parts.join(', ') : 'không có';
}

function weaponClassName(weaponClass) {
  return ENTITIES[weaponClass].name;
}

// Tên trong thông báo: dân / lính có tên riêng thì "Rêu (Kiếm Sĩ)"
function nameOf(state, id) {
  const e = findEntity(state, id);
  if (!e) return '';
  return e.name ? `${e.name} (${ENTITIES[e.type].name})` : ENTITIES[e.type].name;
}

const AUDIO_MODE_TEXT = {
  all: '🔊 Âm thanh: bật cả nhạc nền và hiệu ứng [M]',
  sfx: '🔉 Âm thanh: tắt nhạc nền, giữ hiệu ứng [M]',
  off: '🔇 Âm thanh: tắt hết [M]',
};

function handleEvent(state, ev) {
  let text = null;
  if (ev.type === 'raidStart') fenceHitWarned = new Set();
  if (ev.type === 'raidAlarm') setHudHidden(false); // đang ẩn HUD ngắm cảnh thì báo động bật lại, không lỡ đợt raid
  if (ev.type === 'faint') text = `Trưởng Làng ngất! Mất đồ mang theo: ${formatItems(ev.lost)}`;
  else if (ev.type === 'wake') text = 'Trưởng Làng đã tỉnh lại ở Đài Tinh Thạch Gốc';
  else if (ev.type === 'deposit') text = `Đã cất vào kho: ${formatItems(ev.items)}`;
  else if (ev.type === 'revive') text = `${nameOf(state, ev.id)} đã hồi sinh`;
  else if (ev.type === 'priority') text = `Mục tiêu ưu tiên: ${nameOf(state, ev.id)}`;
  else if (ev.type === 'hornNotReady') text = `Tù Và đang hồi: còn ${Math.ceil(ev.seconds)} giây`;
  else if (ev.type === 'skillFailed') text = SKILL_REASONS[ev.reason](ev);
  else if (ev.type === 'relicForged') text = `Đã rèn ${ev.name} — nhấn [${ev.key}] để dùng`;
  else if (ev.type === 'priorityTooFar') text = 'Mục tiêu quá xa, hãy tiến lại gần hơn';
  else if (ev.type === 'squadStance' && ev.stance === 'HOLD') text = '🛡️ Trấn giữ: đội hình chốt tại chỗ — chuột phải lên đất để dời chốt, H / Tù Và để bám sát lại';
  else if (ev.type === 'squadStance' && ev.reason === 'horn') text = '🏃 Tù Và: đội bỏ chốt, tập hợp về Trưởng Làng';
  else if (ev.type === 'squadStance' && ev.reason === 'command') text = '🏃 Bám sát: đội hình theo Trưởng Làng';
  else if (ev.type === 'stanceFailed') text = ev.reason === 'noSquad' ? 'Đội hình chưa có lính để trấn giữ' : 'Trưởng Làng đang ngất';
  else if (ev.type === 'holdMoved') text = '🛡️ Đã dời điểm trấn giữ';
  else if (ev.type === 'holdTooFar') text = `Điểm trấn giữ quá xa — chọn trong ${SQUAD.priorityClickRange} m quanh Trưởng Làng`;
  else if (ev.type === 'harvestTooFar') text = `Lại gần hơn để khai thác (trong ${NODES.harvestRange} m)`;
  else if (ev.type === 'nodeEmpty') text = 'Điểm khai thác đã cạn, chờ tái sinh';
  else if (ev.type === 'harvested') text = `+${ev.amount} ${RESOURCES[ev.resource]} (mang theo)`;
  else if (ev.type === 'channelCancelled' && ev.reason === 'moved') text = 'Bị ngắt: Trưởng Làng di chuyển';
  else if (ev.type === 'channelCancelled' && ev.reason === 'hurt') text = 'Bị ngắt: Trưởng Làng trúng đòn';
  else if (ev.type === 'channelCancelled' && ev.reason === 'raid') text = 'Bị ngắt: Fog Raid bắt đầu';
  else if (ev.type === 'nightfall') text = '🌙 Màn đêm buông xuống — Áp Lực Sương dâng nhanh hơn, quái hung hãn hơn';
  else if (ev.type === 'audioMode') text = AUDIO_MODE_TEXT[ev.mode];
  else if (ev.type === 'daybreak') text = `🌅 Trời sáng — Ngày ${ev.day}`;
  else if (ev.type === 'raidAlarm' && ev.challenge) {
    text = `🌙 Sương Đêm đợt ${ev.wave}: quái tràn vào cửa ${ev.gates.join(', ')} sau ${ev.seconds} giây`;
    if (ev.leader) text += ` — ${ev.leader} dẫn đầu ở cửa ${ev.gates[0]}!`;
  }
  else if (ev.type === 'raidAlarm') text = `Sương dâng! Quái tràn vào cửa ${ev.gates.join(', ')} sau ${ev.seconds} giây`;
  else if (ev.type === 'challengeStarted') text = `🌙 ${CHALLENGE.name} bắt đầu — màn đêm không tan, giữ Đài càng lâu càng tốt (kỷ lục ${ev.best} đợt)`;
  else if (ev.type === 'challengeWaveWon') {
    text = `Đã giữ Đài qua đợt ${ev.wave}! +${formatItems(ev.resources)}`;
    const items = Object.entries(ev.items).map(([k, n]) => `${n} ${ITEMS[k].name}`).join(', ');
    if (items) text += ` · mốc ${ev.wave} đợt: +${items}`;
    if (ev.newRecord) text += ' · KỶ LỤC MỚI';
  } else if (ev.type === 'challengeEnded') {
    text = ev.reason === 'lost' ? `Đài thất thủ — ${CHALLENGE.name} kết thúc sau ${ev.cleared} đợt` : `Đã rút khỏi ${CHALLENGE.name} sau ${ev.cleared} đợt`;
    if (ev.reason === 'lost') {
      const p = findEntity(state, ev.towerId);
      text += ` · mất ${formatItems(ev.lost)}`;
      if (p) text += ` · Trụ ở ${sectorName(p.zone, p.quadrant)} đã tắt`;
    }
    text += ev.newRecord ? ' · KỶ LỤC MỚI!' : ` · kỷ lục ${ev.best} đợt`;
  } else if (ev.type === 'challengeFailed') text = CHALLENGE_REASONS[ev.reason];
  else if (ev.type === 'fenceBroken') text = `Hàng Rào cửa ${ev.gate} đã vỡ — quái tràn vào!`;
  else if (ev.type === 'bossKilled') {
    text = `Đã hạ ${ev.name}!`;
    if (ev.respawnSeconds) text += ` Hồi lại sau ${Math.round(ev.respawnSeconds / 60)} phút`;
    if (ev.unlocks) text += ` Mở khóa ${ev.unlocks} — bấm vào Đài để bắt đầu`;
  } else if (ev.type === 'bossSummon') text = `${nameOf(state, ev.id)} gọi ${ev.count} bọ tới trợ chiến!`;
  else if (ev.type === 'coreSocketed') text = `Đã khảm ${ITEMS.ancientCore.name} — đội hình tối đa ${ev.cap} lính`;
  else if (ev.type === 'respawn' && ev.boss) text = `${nameOf(state, ev.id)} đã hồi lại trong hang`;
  else if (ev.type === 'bossReset') text = `${nameOf(state, ev.id)} quay về hang và hồi đầy máu`;
  else if (ev.type === 'damage' && !fenceHitWarned.has(ev.targetId) && findEntity(state, ev.targetId)?.type === 'fence') {
    fenceHitWarned.add(ev.targetId);
    text = `Quái đang đập Hàng Rào cửa ${GATE_NAMES[findEntity(state, ev.targetId).gate]}!`;
  } else if (ev.type === 'coreUpgraded') text = `Chòi Canh lên lõi ${ev.name}${coreEffectText(ev.tier) ? ` — ${coreEffectText(ev.tier)}` : ''}`;
  else if (ev.type === 'coreFailed') text = FORGE_REASONS[ev.reason]();
  else if (ev.type === 'raidStart' && ev.challenge) {
    text = `🌙 Sương Đêm đợt ${ev.wave}: ${ev.total} quái tràn vào cửa ${ev.gates.join(', ')} — giữ Đài!`;
    if (ev.leader) text += ` ${ev.leader} dẫn đầu — tránh vòng đỏ đập đất!`;
  }
  else if (ev.type === 'raidStart') text = `Fog Raid đợt ${ev.wave}: ${ev.total} quái tràn vào cửa ${ev.gates.join(', ')} — bảo vệ Đài!`;
  else if (ev.type === 'raidWon') text = `Đã đẩy lùi Fog Raid đợt ${ev.wave}! Rương Sương Mù xuất hiện cạnh Đài`;
  else if (ev.type === 'raidLost') {
    const p = findEntity(state, ev.towerId);
    text = `Đài thất thủ — quái rút lui. Mất ${formatItems(ev.lost)}`;
    if (p) text += ` · Trụ ở ${sectorName(p.zone, p.quadrant)} đã tắt`;
  }
  else if (ev.type === 'towerLit') {
    const p = findEntity(state, ev.id);
    text = `Trụ Ánh Sáng đã ${ev.relit ? 'thắp lại' : 'thắp'} — sương tan ở ${sectorName(p.zone, p.quadrant)}`;
  } else if (ev.type === 'towerFailed') text = TOWER_REASONS[ev.reason](state, findEntity(state, ev.id));
  else if (ev.type === 'built') {
    text = ev.restored
      ? `Đã tái thiết ${ENTITIES[ev.ruin].name} thành ${BUILD.buildings[ev.building].name}`
      : `Đã xây ${BUILD.buildings[ev.building].name}`;
    closeBuildMenu();
  } else if (ev.type === 'buildFailed') text = BUILD_REASONS[ev.reason](ev.building);
  else if (ev.type === 'villagerSettled') text = 'Một dân làng đã có chỗ ở';
  else if (ev.type === 'villagerFled') text = 'Dân làng bị quái tấn công — bỏ việc chạy về Đài';
  else if (ev.type === 'nodeLocked') text = 'Phải thắp Trụ Ánh Sáng ở khu này trước khi khai thác mỏ';
  else if (ev.type === 'assignFailed') text = ASSIGN_REASONS[ev.reason]();
  else if (ev.type === 'workerStopped') text = 'Dân làng thôi việc: điểm khai thác không còn dùng được';
  else if (ev.type === 'cageFailed') text = CAGE_REASONS[ev.reason]();
  else if (ev.type === 'cageOpened') {
    text = `Đã giải cứu ${ev.rescued} dân làng — họ đang về Đài`;
    if (ev.waiting > 0) text += ` (${ev.waiting} người chờ chỗ ở: xây thêm Nhà Gỗ)`;
  }
  else if (ev.type === 'chestFailed') text = CHEST_REASONS[ev.reason]();
  else if (ev.type === 'ruinFailed') text = RUIN_REASONS[ev.reason](findEntity(state, ev.id));
  else if (ev.type === 'chestOpened') {
    const parts = [];
    if (Object.keys(ev.items).length > 0) parts.push(formatItems(ev.items));
    if (Object.keys(ev.resources).length > 0) parts.push(`${formatItems(ev.resources)} (mang theo)`);
    text = `Mở rương: ${parts.join(' · ') || 'trống'}`;
  } else if (ev.type === 'itemsGained' || ev.type === 'produceCollected') text = `Nhận được: ${formatItems(ev.items)}`;
  else if (ev.type === 'produced') {
    text = `${nameOf(state, ev.id)} kết tinh 1 ${itemName(ev.item)} (${ev.stored}/${ev.cap}) — bấm vào để nhận`;
  }
  else if (ev.type === 'forged') text = `Đã rèn vũ khí ${weaponClassName(ev.weaponClass)} lên bậc ${ev.name}`;
  else if (ev.type === 'crafted') text = `Đã rèn ${ev.amount} ${itemName(ev.item)}`;
  else if (ev.type === 'forgeFailed') text = FORGE_REASONS[ev.reason]();
  else if (ev.type === 'cloakForged') text = `Áo Choàng Chỉ Huy lên bậc ${ev.tier} — đội hình tối đa ${ev.cap} lính`;
  else if (ev.type === 'recruitFailed') text = RECRUIT_REASONS[ev.reason]();
  else if (ev.type === 'recruited') {
    text = `Đã chiêu mộ ${ENTITIES[ev.soldierType].name} — ${ev.squad ? 'vào đội hình' : 'đội đã đủ, đi tuần tra quanh Đài'}`;
  } else if (ev.type === 'starFailed') text = STAR_REASONS[ev.reason]();
  else if (ev.type === 'starUp') text = `${nameOf(state, ev.id)} lên ${ev.stars}★`;
  else if (ev.type === 'squadFull') text = `Đội hình đã đủ ${ev.cap} lính — nâng Áo Choàng ở Lò Rèn`;
  else if (ev.type === 'squadChanged') text = `${nameOf(state, ev.id)} ${ev.squad ? 'vào đội hình' : 'về tuần tra quanh Đài'}`;
  else if (ev.type === 'reviveFailed') {
    text = ev.reason === 'raid' ? 'Không thể hồi sinh khi Fog Raid đang diễn ra' : `Hết ${ITEMS.reviveCrystal.name}`;
  } else if (ev.type === 'died') {
    const e = findEntity(state, ev.id);
    if (e && ENTITIES[e.type].kind === 'soldier') text = `${nameOf(state, e.id)} đã ngã — hồi sinh tại Đài`;
  } else if (ev.type === 'areaDiscovered') bannerQueue.push(ev.id);
  else if (ev.type === 'packBeastRaised') text = `${nameOf(state, ev.id)} đã về làng — tự thồ hàng ở tuyến khai thác xa nhất`;
  else if (ev.type === 'packBeastFailed') text = PACK_BEAST_REASONS[ev.reason]();
  else if (ev.type === 'namesMode') text = ev.always ? 'Luôn hiện tên dân / lính [N]' : 'Tên dân / lính chỉ hiện khi rê chuột [N]';
  else if (ev.type === 'gameLoaded') text = ev.slot ? `Đã tải tiến trình Ô ${ev.slot}` : 'Đã tải tiến trình đã lưu';
  if (text) showToast(text);
}

function showToast(text) {
  toastEl.textContent = text;
  toastEl.style.display = 'block';
  toastTimer = UI.toastSeconds;
}

const ASSIGN_REASONS = {
  locked: () => 'Khu này chưa thắp Trụ Ánh Sáng',
  full: () => `Điểm này đã đủ ${HAUL.maxWorkersPerNode} dân`,
  noIdle: () => 'Không còn dân làng nhàn rỗi',
};

const CAGE_REASONS = {
  camp: () => 'Phải dọn sạch trại quái của khu này trước',
  far: () => `Lại gần Lồng Giam hơn (trong ${CAGE.interactRange} m)`,
};

const CHEST_REASONS = {
  camp: () => 'Phải dọn sạch trại quái của khu này trước',
  far: () => `Lại gần rương hơn (trong ${CHEST.interactRange} m)`,
};

const RUIN_REASONS = {
  fog: () => 'Phải thắp Trụ Ánh Sáng ở khu này trước',
  max: (r) => {
    const b = BUILD.buildings[ENTITIES[r.type].restores];
    return b.max === 1 ? `Làng đã có ${b.name}` : `Đã đủ ${b.max} ${b.name}`;
  },
  resources: (r) => `Kho chưa đủ: cần ${formatItems(ruinCost(r))}`,
  far: () => `Lại gần phế tích hơn (trong ${RUINS.interactRange} m)`,
};

const SKILL_REASONS = {
  locked: (ev) => `Chưa có ${RELICS[ev.skill].name} — rèn ở Lò Rèn Tinh Thạch`,
  fainted: () => 'Trưởng Làng đang ngất',
  cooldown: (ev) => `${RELICS[ev.skill].name} đang hồi: còn ${Math.ceil(ev.seconds)} giây`,
};

const FORGE_REASONS = {
  relicOwned: () => 'Đã rèn Cổ Vật này',
  noForge: () => 'Làng chưa có Lò Rèn Tinh Thạch (xây bằng phím B)',
  max: () => 'Đã đạt bậc cao nhất',
  blueprint: () => `Thiếu ${ITEMS.blueprint.name}`,
  resources: () => 'Kho chưa đủ nguyên liệu',
  socketed: () => `Đã khảm ${ITEMS.ancientCore.name}`,
  cloakTier: () => `Cần Áo Choàng Chỉ Huy bậc ${COMMANDER_CLOAK.maxTier}`,
  noCore: () => `Chưa có ${ITEMS.ancientCore.name} (hạ Boss Cổ Thụ Hắc Ám)`,
};

const PACK_BEAST_REASONS = {
  max: () => `Làng đã có đủ ${PACK_BEAST.max} ${ENTITIES[PACK_BEAST.type].name}`,
  resources: () => `Kho chưa đủ: cần ${formatItems(PACK_BEAST.cost)}`,
};

const RECRUIT_REASONS = {
  noCamp: () => 'Làng chưa có Trại Huấn Luyện (xây bằng phím B)',
  resources: () => `Kho chưa đủ: cần ${formatItems(TRAINING.recruitCost)}`,
  noIdle: () => 'Không còn dân làng nhàn rỗi (rút bớt dân khỏi điểm khai thác)',
};

const STAR_REASONS = {
  noCamp: () => 'Cần xây Trại Huấn Luyện để nâng Sao',
  max: () => 'Đã đạt Sao tối đa',
  dead: () => 'Lính đã ngã — hồi sinh trước',
  blueprint: () => `Thiếu ${ITEMS.blueprint.name}`,
  resources: () => 'Kho chưa đủ Lương thực',
};

const HAUL_PHASES = { TO_NODE: 'đang đi tới', GATHER: 'đang khai thác', TO_DROP: 'đang mang về kho' };

const TOWER_REASONS = {
  lit: () => 'Trụ Ánh Sáng ở đây đã sáng',
  camp: () => 'Phải dọn sạch trại quái quanh Bệ Đá Cổ trước',
  resources: (state, p) => `Kho chưa đủ: cần ${formatItems(towerCost(p))}`,
  far: () => `Lại gần Bệ Đá Cổ hơn (trong ${TOWER.interactRange} m)`,
  raid: () => 'Không thắp trụ được khi Fog Raid đang diễn ra',
};

function updateToast(rawDt) {
  if (toastTimer <= 0) return;
  toastTimer -= rawDt;
  if (toastTimer <= 0) toastEl.style.display = 'none';
}

// ---------- Khung thông tin góc trên trái ----------

// Thứ tự hiện trong kho; ALWAYS_SHOWN luôn hiện (kể cả 0), còn lại chỉ hiện khi > 0
const STORE_ORDER = ['wood', 'stone', 'food', 'copper', 'bluestone', 'amber'];
const ALWAYS_SHOWN = new Set(['wood', 'stone', 'food']);

function iconItems(entries) {
  return entries
    .map(([key, n]) => `<span class="res" title="${itemName(key)}"><img src="${hudIconUrl(key)}" alt="">${n}</span>`)
    .join('');
}

function updateStatus(state) {
  const villagers = state.entities.filter((e) => e.type === 'villager');
  const idle = villagers.filter((v) => v.job === null).length;
  const hauling = villagers.filter((v) => v.job === 'HAUL' || v.job === 'DELIVER').length;
  const waiting = villagers.filter((v) => v.job === 'WAITING').length;
  const pop = `${populationOf(state)}/${capacityOf(state)}`;
  const soldiers = state.entities.filter(isSoldier);
  const patrol = soldiers.filter((s) => !s.squad).length;
  const squad = `${squadCount(state)}/${squadCap(state)}`;
  const phase = phaseAt(state.time);
  const night = !inChallenge(state) && nightFactor(state.time) > 0.5;
  const clock = inChallenge(state)
    ? `🌙 ${CHALLENGE.name} · đợt ${state.challenge.wave} (kỷ lục ${state.challenge.best})`
    : `${phase.icon} Ngày ${dayNumber(state.time)}`;
  const army = soldiers.length > 0 ? ` · ⚔ ${squad}` : '';
  const store = STORE_ORDER.filter((k) => ALWAYS_SHOWN.has(k) || state.storage[k] > 0).map((k) => [k, state.storage[k] ?? 0]);
  const items = Object.keys(ITEMS).filter((k) => state.items[k] > 0).map((k) => [k, state.items[k]]);
  const carried = STORE_ORDER.filter((k) => state.chief.carried[k] > 0).map((k) => [k, state.chief.carried[k]]);
  const key = `${clock}|${night}|${phase.name}|${pop}|${idle}|${hauling}|${waiting}|${squad}|${patrol}|${soldiers.length}|${store}|${items}|${carried}`;
  if (key === statusKey) return;
  statusKey = key;
  statusClockEl.textContent = `${clock} · 👥 ${pop} (${idle} rảnh)${army}`;
  statusClockEl.dataset.night = String(night);
  statusClockEl.title = [
    inChallenge(state) ? `${CHALLENGE.name}: đợt ${state.challenge.wave}, kỷ lục ${state.challenge.best} đợt` : `${phase.name}${night ? ' — sương dâng nhanh, quái mạnh hơn' : ''}`,
    `Dân số ${pop}: nhàn rỗi ${idle} · khuân vác ${hauling}${waiting > 0 ? ` · chờ chỗ ở ${waiting}` : ''}`,
    ...(soldiers.length > 0 ? [`Lính: đội hình ${squad} · tuần tra ${patrol}`] : []),
  ].join('\n');
  statusStoreEl.innerHTML = iconItems([...store, ...items]);
  statusCarryEl.hidden = carried.length === 0;
  statusCarryEl.innerHTML = carried.length > 0 ? `<span title="Đồ Trưởng Làng đang mang — cất vào kho khi về gần Đài, mất một phần nếu ngất">Mang theo</span>${iconItems(carried)}` : '';
}

// ---------- Áp Lực Sương & Fog Raid ----------

function updateRaidHud(state) {
  const r = state.raid;
  let text; // chữ ngắn trong thanh
  let title; // chú thích đầy đủ khi rê chuột
  let fill = 0;
  let mode = r.phase.toLowerCase();
  const challenge = inChallenge(state);
  const prefix = challenge ? `🌙 đợt ${currentWave(state)} · ` : '';
  if (r.phase === 'ALARM') {
    const gates = raidGateNames(state).join(', ');
    text = `${challenge ? prefix : '⚠ '}${gates} · ${Math.ceil(r.timer)}s`;
    title = challenge
      ? `Sương Đêm · đợt ${currentWave(state)} tràn vào cửa ${gates} sau ${Math.ceil(r.timer)} giây`
      : `Sương dâng! Quái tràn vào cửa ${gates} sau ${Math.ceil(r.timer)} giây`;
    fill = r.timer / alarmDuration(state);
  } else if (r.phase === 'RAID') {
    const altar = state.entities.find((e) => e.type === 'altar');
    text = `${challenge ? prefix : `⚔ Đợt ${currentWave(state)} · `}còn ${raidMonstersLeft(state)} · Đài ${Math.ceil(altar.hp)}/${maxHpOf(altar)}`;
    title = `${challenge ? 'Sương Đêm' : 'Fog Raid'} đợt ${currentWave(state)}: còn ${raidMonstersLeft(state)} quái · thanh = máu Đài Tinh Thạch`;
    fill = altar.hp / maxHpOf(altar);
  } else if (pressureRate(state) <= 0) {
    text = '🌫️ Sương mù: Yên tĩnh';
    title = 'Áp Lực Sương chưa tăng — thắp Trụ Ánh Sáng đầu tiên để bắt đầu';
    mode = 'idle';
  } else {
    text = `🌫️ ${Math.floor(r.pressure * 100)}% · đợt ${r.wave}`;
    title = `Áp Lực Sương ${Math.floor(r.pressure * 100)}% — đầy thì báo động, quái tràn vào qua cửa ngõ (đợt ${r.wave})`;
    fill = r.pressure;
  }
  const key = `${text}|${mode}|${Math.round(fill * 200)}`;
  if (key === raidKey) return;
  raidKey = key;
  raidEl.dataset.mode = mode;
  raidEl.title = title;
  raidEl.querySelector('.raid-text').textContent = text;
  raidEl.querySelector('.raid-fill').style.width = `${Math.max(0, Math.min(1, fill)) * 100}%`;
}

// ---------- Action Bar (góc dưới trái) ----------

const keyLabel = (action) => KEYBINDS[action][0].replace(/^Key/, '');

// relic: chỉ hiện khi đã rèn Cổ Vật đó. Bấm ô = như nhấn phím (lướt không có hướng chuột → theo WASD / hướng đang quay)
const ACTIONS = [
  { id: 'horn', keybind: 'horn', icon: 'horn', command: { type: 'HORN' } },
  { id: 'stance', keybind: 'stance', icon: 'follow', command: { type: 'SET_SQUAD_STANCE', stance: 'TOGGLE' } },
  { id: 'dash', keybind: 'dash', icon: 'dash', command: { type: 'DASH' }, relic: 'dash' },
  { id: 'totem', keybind: 'totem', icon: 'totem', command: { type: 'TOTEM' }, relic: 'totem' },
  { id: 'build', keybind: 'build', icon: 'build' },
];

function initActionBar(state) {
  const bar = document.getElementById('action-bar');
  for (const a of ACTIONS) {
    const el = document.createElement('div');
    el.className = 'act';
    el.dataset.action = a.id;
    el.innerHTML = `<img src="${hudIconUrl(a.icon)}" alt=""><div class="act-cd"></div><div class="act-cd-text"></div><span class="act-key">${keyLabel(a.keybind)}</span>`;
    el.addEventListener('click', () => {
      if (a.command) state.commands.push({ ...a.command });
      else toggleBuildMenu(state);
    });
    bar.append(el);
    actionEls[a.id] = { el, img: el.querySelector('img'), cd: el.querySelector('.act-cd'), cdText: el.querySelector('.act-cd-text'), key: '' };
  }
}

// → { hidden, state ('ready' | 'blocked' | 'hold' | 'open' | ''), left (0..1 thời gian hồi còn lại), seconds, icon, title }
function actionView(state, a) {
  const c = state.chief;
  const fainted = c.status !== 'ALIVE';
  const k = keyLabel(a.keybind);
  if (a.id === 'horn') {
    const cd = Math.max(0, c.hornCooldown);
    return {
      state: fainted ? 'blocked' : cd <= 0 ? 'ready' : '', left: cd / HORN.cooldown, seconds: cd, icon: 'horn',
      title: `Tù Và Triệu Tập [${k}] — gọi cả đội lùi về sát Trưởng Làng, khiên ${HORN.shieldAmount} điểm ${HORN.shieldSeconds} s · hồi ${HORN.cooldown} s${fainted ? ' (Trưởng Làng đang ngất)' : ''}`,
    };
  }
  if (a.id === 'stance') {
    const hold = state.squadStance === 'HOLD';
    const empty = squadCount(state) === 0;
    return {
      state: hold ? 'hold' : '', left: 0, seconds: 0, icon: hold ? 'hold' : 'follow',
      title: hold
        ? `🛡️ Trấn giữ [${k}] — đội đứng chốt, đánh quái trong ${SQUAD.hold.engageRadius} m quanh điểm neo. Bấm / ${k} / Tù Và để bám sát lại`
        : `🏃 Bám sát [${k}] — ${empty ? 'chưa có lính trong đội hình' : `đội hình theo Trưởng Làng. Bấm / ${k} để trấn giữ tại chỗ`}`,
    };
  }
  if (a.relic) {
    if (!state.relics?.[a.relic]) return { hidden: true };
    const cd = Math.max(0, a.relic === 'dash' ? c.dashCooldown : c.totemCooldown);
    return {
      state: fainted ? 'blocked' : cd <= 0 ? 'ready' : '', left: cd / RELICS[a.relic].cooldown, seconds: cd, icon: a.icon,
      title: `${RELICS[a.relic].name} [${k}] — ${relicDescription(a.relic)}${fainted ? ' (Trưởng Làng đang ngất)' : ''}`,
    };
  }
  return {
    state: buildMenuOpen ? 'open' : '', left: 0, seconds: 0, icon: 'build',
    title: `Xây dựng [${k}] — mở / đóng bảng xây nhà, Lò Rèn, Trại Huấn Luyện, Hàng Rào, Chòi Canh`,
  };
}

function updateActionBar(state) {
  for (const a of ACTIONS) {
    const s = actionEls[a.id];
    const v = actionView(state, a);
    const key = v.hidden ? 'hidden' : `${v.state}|${Math.ceil(v.left * 44)}|${Math.ceil(v.seconds)}|${v.icon}|${v.title}`;
    if (key === s.key) continue;
    s.key = key;
    s.el.hidden = !!v.hidden;
    if (v.hidden) continue;
    s.el.dataset.state = v.state;
    s.el.title = v.title;
    s.img.src = hudIconUrl(v.icon);
    s.cd.style.height = `${Math.min(1, v.left) * 100}%`;
    s.cdText.textContent = v.seconds > 0 && v.state !== 'blocked' ? String(Math.ceil(v.seconds)) : '';
  }
}

// ---------- Bảng phím tắt [?] / giữ Tab ----------

function initHelp() {
  helpButtonEl = document.getElementById('help-button');
  helpPanelEl = document.getElementById('help-panel');
  hudRestoreEl = document.getElementById('hud-restore');
  helpPanelEl.innerHTML = `<table class="keys">${KEY_HELP.map(([keys, text]) => `<tr><td>${keys}</td><td>${text}</td></tr>`).join('')}</table>`;
  helpButtonEl.addEventListener('click', () => {
    helpOpen = !helpOpen;
    syncHelp();
  });
}

function syncHelp() {
  const show = helpOpen || helpHeld;
  helpPanelEl.style.display = show ? 'block' : 'none';
  helpButtonEl.dataset.open = String(show);
}

// main.js gọi mỗi frame với trạng thái giữ Tab (input.js); ui.js không đọc input trực tiếp
export function setHelpHeld(held) {
  if (held === helpHeld) return;
  helpHeld = held;
  syncHelp();
}

export function isHelpOpen() {
  return helpOpen;
}

export function closeHelp() {
  helpOpen = false;
  syncHelp();
}

// ---------- Nhãn tên trên đầu (UNIT_NAMES.label) ----------

function readAlwaysNames() {
  try {
    return globalThis.localStorage?.getItem(UNIT_NAMES.label.storageKey) === '1';
  } catch {
    return false;
  }
}

export function getAlwaysShowNames() {
  return alwaysNames;
}

// Phím N / nút trong Cài đặt: ghi nhớ cho lần mở sau (chỉ khi bấm, không trong vòng lặp)
export function toggleAlwaysShowNames() {
  alwaysNames = !alwaysNames;
  try {
    globalThis.localStorage?.setItem(UNIT_NAMES.label.storageKey, alwaysNames ? '1' : '0');
  } catch {
    // chế độ riêng tư / bị chặn: chỉ nhớ trong phiên
  }
  return alwaysNames;
}

// labels: [{ id, name, x, y, hovered }] — x, y: px trên màn hình (điểm trên đầu). Tái dùng thẻ div có sẵn.
export function updateNameLabels(labels) {
  if (!labelsEl) return;
  while (labelPool.length < labels.length) {
    const el = document.createElement('div');
    el.className = 'name-label';
    labelsEl.append(el);
    labelPool.push(el);
  }
  for (let i = 0; i < labelPool.length; i++) {
    const el = labelPool[i];
    const l = labels[i];
    if (!l) {
      if (el.style.display !== 'none') el.style.display = 'none';
      continue;
    }
    if (el.textContent !== l.name) el.textContent = l.name;
    el.style.display = 'block';
    el.style.transform = `translate(${Math.round(l.x)}px, ${Math.round(l.y)}px) translate(-50%, -100%)`;
    el.classList.toggle('hovered', l.hovered);
  }
}

// ---------- Dải chữ khám phá vùng (DISCOVERY) ----------

function updateBanner(rawDt) {
  if (bannerTimer > 0) {
    bannerTimer -= rawDt;
    if (bannerTimer <= DISCOVERY.fadeSeconds) bannerEl.classList.add('fading');
    if (bannerTimer > 0) return;
    bannerEl.style.display = 'none';
    bannerEl.classList.remove('fading');
  }
  const id = bannerQueue.shift();
  const area = DISCOVERY.areas.find((a) => a.id === id);
  if (!area) return;
  bannerTitleEl.textContent = area.zone !== undefined ? `Vùng ${area.zone} · ${ZONES[area.zone].name}` : area.name;
  bannerTextEl.textContent = area.text;
  bannerEl.style.display = 'block';
  bannerTimer = DISCOVERY.bannerSeconds + DISCOVERY.fadeSeconds;
}

// ---------- Ngăn kéo Danh sách Nhân lực (mép phải) ----------

function initRoster(state) {
  rosterEl = document.getElementById('roster');
  rosterTabCountEl = rosterEl.querySelector('.roster-count');
  rosterListEl = rosterEl.querySelector('.roster-list');
  rosterEl.querySelector('.roster-tab').addEventListener('click', (e) => {
    e.currentTarget.blur(); // Space sau đó là Tù Và, không bấm lại nút
    setRosterOpen(!rosterOpen);
  });
  rosterListEl.addEventListener('click', (e) => {
    const row = e.target.closest('button[data-unit]');
    if (!row) return;
    row.blur();
    state.commands.push({ type: 'FOCUS_UNIT', id: row.dataset.unit });
  });
}

function setRosterOpen(open) {
  rosterOpen = open;
  rosterEl.dataset.open = String(open);
  rosterEl.querySelector('.roster-arrow').textContent = open ? '>' : '<';
  rosterTimer = 0;
  rosterKey = '';
}

// [trạng thái, dòng phụ dưới tên] — lính có dòng phụ binh chủng + Sao
function rosterInfo(state, e) {
  const st = rosterStatus(state, e);
  let text = ROSTER.status[st.key];
  if (st.key === 'haul' && st.resource) text += ` · ${RESOURCES[st.resource]}`;
  return [text, isSoldier(e) ? `${ENTITIES[e.type].name} ${e.stars}★` : ''];
}

function updateRoster(state, rawDt) {
  rosterTimer -= rawDt;
  if (rosterTimer > 0) return;
  rosterTimer = ROSTER.refreshSeconds;
  const units = state.entities.filter((e) => hasUnitName(e) && e.name);
  if (units.length !== rosterCount) {
    rosterCount = units.length;
    rosterTabCountEl.textContent = String(units.length);
  }
  if (!rosterOpen) return;
  const groups = [
    ['Dân làng', units.filter((e) => !isSoldier(e) && !isPackBeast(e))],
    ['Binh lính', units.filter((e) => isSoldier(e))],
  ];
  const beasts = units.filter(isPackBeast);
  if (beasts.length > 0) groups.push(['Thú thồ', beasts]);
  const rows = groups.map(([title, list]) => [title, list.map((e) => [e.id, e.name, rosterInfo(state, e)])]);
  const key = JSON.stringify([rows, state.selectedEntityId]);
  if (key === rosterKey) return;
  rosterKey = key;
  rosterListEl.replaceChildren();
  for (const [title, list] of rows) {
    const head = document.createElement('div');
    head.className = 'roster-head';
    head.textContent = `${title} · ${list.length}`;
    rosterListEl.append(head);
    if (list.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'roster-empty';
      empty.textContent = 'Chưa có ai';
      rosterListEl.append(empty);
    }
    for (const [id, name, [info, sub]] of list) {
      const row = document.createElement('button');
      row.className = 'roster-row';
      row.dataset.unit = id;
      row.dataset.selected = String(id === state.selectedEntityId);
      const n = document.createElement('span');
      n.className = 'roster-name';
      n.textContent = name; // textContent: tên có thể đến từ Save Code dán tay
      const i = document.createElement('span');
      i.className = 'roster-info';
      i.textContent = info;
      row.append(n, i);
      if (sub) {
        const c = document.createElement('span');
        c.className = 'roster-sub';
        c.textContent = sub;
        row.append(c);
      }
      rosterListEl.append(row);
    }
  }
}

// ---------- Ẩn / hiện toàn bộ HUD (phím U) ----------

export function toggleHud() {
  setHudHidden(!document.body.classList.contains('hud-hidden'));
}

function setHudHidden(hidden) {
  if (hidden === document.body.classList.contains('hud-hidden')) return;
  document.body.classList.toggle('hud-hidden', hidden);
  hudRestoreTimer = hidden ? UI.hudRestoreHintSeconds : 0;
  hudRestoreEl.style.display = hidden ? 'block' : 'none';
}

function updateHudRestore(rawDt) {
  if (hudRestoreTimer <= 0) return;
  hudRestoreTimer -= rawDt;
  if (hudRestoreTimer <= 0) hudRestoreEl.style.display = 'none';
}

// ---------- Mô tả Cổ Vật (Action Bar, bảng Lò Rèn) ----------

function relicDescription(skill) {
  const d = RELICS[skill];
  if (skill === 'dash') return `lướt ${d.distance} m, né mọi đòn và đẩy lùi ${d.immuneSeconds} s · hồi ${d.cooldown} s`;
  return `hồi ${Math.round(d.healPercentPerSecond * 100)}% máu/giây cho cả đội trong ${d.radius} m, ${d.seconds} s · hồi ${d.cooldown} s`;
}

// ---------- Thẻ thông tin ----------

function updateEntityCard(state) {
  const entity = findEntity(state, state.selectedEntityId);
  if (!entity || entity.status === 'DEAD') {
    if (cardKey !== '') {
      cardEl.style.display = 'none';
      cardKey = '';
      cardActionKey = '';
    }
    return;
  }
  const def = ENTITIES[entity.type];
  const maxHp = maxHpOf(entity);
  const hp = maxHp === undefined ? null : Math.max(0, Math.ceil(entity.hp));
  const dead = def.kind === 'structure' ? deadSoldiers(state) : [];
  const crystals = state.items.reviveCrystal ?? 0;
  const lines = cardLines(state, entity, def);
  const towerReason = def.kind === 'pedestal' ? towerBlockReason(state, entity) : null;
  const cageReason = def.kind === 'cage' ? cageBlockReason(state, entity) : null;
  const chestReason = def.kind === 'chest' ? chestBlockReason(state, entity) : null;
  const ruinReason = def.kind === 'ruin' ? ruinBlockReason(state, entity) : null;
  // Lò Rèn: nút rèn phụ thuộc kho, túi vật phẩm và bậc vũ khí hiện tại
  const forgeKey = entity.type === 'forge' ? [state.storage, state.items, state.classWeaponTier, state.cloakTier, state.cloakCore, state.relics] : null;
  const assignReason = def.kind === 'node' ? assignBlockReason(state, entity) : null;
  // Trại Huấn Luyện & thẻ lính: nút phụ thuộc kho, dân nhàn rỗi, Sao, chỗ trong đội
  const squadKey = [squadCount(state), squadCap(state)];
  const campKey = entity.type === 'trainingCamp' ? [recruitBlockReason(state), squadKey, state.classWeaponTier] : null;
  const soldierKey = def.kind === 'soldier' ? [entity.stars, entity.squad, starBlockReason(state, entity), squadKey] : null;
  const coreKey = entity.type === 'watchtower' ? [coreTierOf(entity), coreUpgradeBlockReason(state, entity)] : null;
  const challengeKey = entity.type === 'altar'
    ? [challengeBlockReason(state), quitBlockReason(state), state.challenge.best, state.challenge.wave]
    : null;
  const actionKey = JSON.stringify([
    entity.id, dead.map((d) => d.id), crystals, state.raidActive, towerReason, cageReason, assignReason,
    def.kind === 'node' ? workersAt(state, entity.id).length : null, state.channel !== null, chestReason, state.chief.status, forgeKey,
    campKey, soldierKey, coreKey, challengeKey, ruinReason, def.produces ? entity.stored : null,
    def.raises ? [packBeastBlockReason(state), packBeastCount(state)] : null,
  ]);
  const key = JSON.stringify([entity.id, hp, entity.status, lines]);
  if (actionKey !== cardActionKey) {
    cardActionKey = actionKey;
    if (def.kind === 'pedestal') renderTowerAction(state, entity, towerReason);
    else if (def.kind === 'cage') renderCageAction(state, entity, cageReason);
    else if (def.kind === 'chest') renderChestAction(state, entity, chestReason);
    else if (def.kind === 'ruin') renderRuinAction(state, entity, ruinReason);
    else if (entity.type === 'forge') renderForge(state);
    else if (entity.type === 'trainingCamp') renderTrainingCamp(state);
    else if (entity.type === 'watchtower') renderWatchtower(state, entity);
    else if (def.kind === 'soldier') renderSoldierActions(state, entity);
    else if (def.kind === 'node') renderWorkerActions(state, entity, assignReason);
    else if (def.produces) renderProduceAction(state, entity);
    else if (def.raises) renderRaiseAction(state, entity);
    else renderReviveList(state, dead, crystals);
  }
  if (key === cardKey) return;
  cardKey = key;

  cardEl.style.display = 'block';
  cardEl.dataset.faction = def.faction;
  cardNameEl.textContent = entity.name ? `${entity.name} · ${def.name}` : def.name;
  cardRoleEl.textContent = entity.status === 'FAINTED' ? `${def.role} · Đang ngất` : def.role;
  cardExtraEl.textContent = lines.join('\n');
  cardExtraEl.style.display = lines.length > 0 ? 'block' : 'none';
  cardHpFillEl.parentElement.parentElement.style.display = hp === null ? 'none' : 'flex';
  if (hp !== null) {
    cardHpFillEl.style.width = `${(hp / maxHp) * 100}%`;
    cardHpTextEl.textContent = `${hp} / ${maxHp}`;
  }
}

// Các dòng thông tin thêm theo loại thực thể
function cardLines(state, e, def) {
  const lines = [];
  const extras = [];
  if (def.kind === 'soldier') extras.push(`${e.stars}★ · Vũ khí: ${weaponTierInfo(state, e).name}`);
  if (def.kind === 'chief') extras.push(`Gậy: ${weaponTierInfo(state, e).name}`);
  if (def.kind === 'soldier' || def.kind === 'monster') extras.push(`Giáp ${armorOf(e)}`);
  if ((e.stunTimer ?? 0) > 0) extras.push('Choáng');
  if (e.inAura) extras.push('Hào Quang');
  const shield = Math.ceil(e.shield ?? 0);
  if (shield > 0) extras.push(`Khiên ${shield}`);
  if (extras.length > 0) lines.push(extras.join(' · '));
  if (def.slam) {
    lines.push(e.slamWindup > 0 ? 'ĐANG GỒNG ĐẬP ĐẤT — chạy ra khỏi vòng đỏ!' : `Đập đất mỗi ${def.slam.cooldown} giây: tránh vòng đỏ hoặc dùng Tù Và`);
  }
  if (def.beam) {
    lines.push(e.beamWindup > 0 ? 'ĐANG GỒNG TIA QUÉT — tránh khỏi hình quạt!' : `Quét tia hình quạt mỗi ${def.beam.cooldown} giây: tránh quạt tím hoặc dùng Tù Và`);
  }
  if (def.summon) {
    const marks = def.summon.thresholds.map((t) => `${Math.round(t * 100)}%`).join(' / ');
    lines.push(`Gọi ${def.summon.count} bọ khi máu xuống ${marks} (đã gọi ${e.summonStage ?? 0}/${def.summon.thresholds.length})`);
  }
  if (def.boss) {
    lines.push(`Đuổi tối đa ${def.leashRadius} m quanh hang · Chòi Canh không bắn được Boss`);
    lines.push(def.respawnSeconds ? `Đã bị hạ ${e.kills ?? 0} lần · hồi lại sau ${Math.round(def.respawnSeconds / 60)} phút` : 'Hạ 1 lần là xong');
  }
  if (def.kind === 'soldier') {
    lines.push(`${e.squad ? 'Trong đội hình' : 'Tuần tra quanh Đài'} · Chí mạng ${Math.round(critChanceOf(e) * 100)}%`);
    for (const n of [3, 5]) {
      const b = STAR_BREAKTHROUGHS[e.type][n];
      lines.push(e.stars >= n ? `${n}★ ${b.name}: ${b.desc}` : `${n}★ ${b.name} (mở ở ${n}★)`);
    }
  }

  if (def.kind === 'node') {
    lines.push(`Còn ${e.stock}/${nodeMaxStock(e)} ${RESOURCES[e.resource]}`);
    if (!isNodeWorkable(state, e)) {
      lines.push('Khu chưa thắp Trụ Ánh Sáng — chưa khai thác được');
    } else {
      const near = Math.hypot(e.x - state.chief.x, e.z - state.chief.z) <= NODES.harvestRange;
      lines.push(near ? 'Bấm chuột trái để tự khai thác' : `Lại gần (trong ${NODES.harvestRange} m) rồi bấm để tự khai thác`);
    }
  }
  if (def.kind === 'villager') lines.push(villagerStatus(state, e));
  if (def.kind === 'cage') {
    const s = sectorOf(e.x, e.z);
    if (s) lines.push(sectorName(s.zone, s.quadrant));
    lines.push(`Bên trong: ${CAGE.villagers} dân làng`);
    lines.push(campCleared(state, e.campId) ? 'Trại quái: đã dọn sạch' : 'Trại quái còn canh giữ');
  }
  if (e.type === 'fogChest') lines.push(`Có ${BLUEPRINT_SOURCES.fogRaidChest} ${ITEMS.blueprint.name} và quặng · mở ngay được`);
  else if (def.kind === 'chest') {
    const s = sectorOf(e.x, e.z);
    if (s) lines.push(sectorName(s.zone, s.quadrant));
    lines.push(`Có ${BLUEPRINT_SOURCES.chestByZone[e.zone]} ${ITEMS.blueprint.name} và quặng của vùng`);
    lines.push(campCleared(state, e.campId) ? 'Trại quái: đã dọn sạch' : 'Trại quái còn canh giữ');
  }
  if (def.kind === 'ruin') {
    const s = sectorOf(e.x, e.z);
    if (s) lines.push(sectorName(s.zone, s.quadrant));
    lines.push(`Dựng lại thành ${BUILD.buildings[def.restores].name}`);
    const share = def.restoreCost ? '' : ` · ${Math.round(RUINS.costMul * 100)}% giá xây mới`;
    lines.push(`Chi phí (từ kho): ${formatItems(ruinCost(e))}${share}`);
  }
  if (def.produces) {
    const p = def.produces;
    const left = Math.ceil(p.seconds - e.produceTimer);
    const next = e.stored >= p.cap ? 'đã đầy, nhận để tiếp tục' : `viên kế tiếp sau ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    lines.push(`Kết tinh 1 ${itemName(p.item)} mỗi ${Math.round(p.seconds / 60)} phút · giữ tối đa ${p.cap}`);
    lines.push(`Đang có ${e.stored}/${p.cap} · ${next}`);
  }
  if (e.type === 'forge') lines.push('Rèn từ xa được · bậc vũ khí áp cho cả binh chủng');
  if (e.type === 'trainingCamp') {
    const idle = state.entities.filter((v) => v.type === 'villager' && v.job === null && !v.fleeing).length;
    lines.push(`Biên chế dân nhàn rỗi thành lính · dân nhàn rỗi: ${idle}`);
    lines.push(`Đội hình: ${squadCount(state)}/${squadCap(state)} · lính dư tuần tra quanh Đài`);
  }
  if (e.type === 'house') lines.push(`Sức chứa làng: ${populationOf(state)}/${capacityOf(state)}`);
  if (e.type === 'storehouse') lines.push('Dân làng nộp tài nguyên ở đây (như Đài)');
  if (e.type === 'fence') {
    lines.push(`Bịt cửa ${GATE_NAMES[e.gate]} · chỉ chặn quái Fog Raid, phe ta đi xuyên qua`);
    lines.push(`Ngoài lúc raid tự hồi ${Math.round(FENCE.regenPerSecond * 100)}% máu/giây · vỡ thì phải xây lại`);
  }
  if (e.type === 'watchtower') {
    const tier = coreTierOf(e);
    const dmg = WATCHTOWER.damage * WEAPON_TIERS[tier - 1].damageMul;
    lines.push(`Lõi ${WEAPON_TIERS[tier - 1].name} · sát thương ${+dmg.toFixed(1)} mỗi ${WATCHTOWER.attackInterval} giây · tầm ${WATCHTOWER.range} m`);
    lines.push(coreEffectText(tier) || 'Bắn đơn');
  }
  if (def.kind === 'pedestal') {
    lines.push(sectorName(e.zone, e.quadrant));
    lines.push(e.tower === 'LIT' ? 'Trụ Ánh Sáng: đang sáng' : e.tower === 'OFF' ? 'Trụ Ánh Sáng: đã tắt' : 'Chưa có Trụ Ánh Sáng');
    const left = state.entities.filter((m) => m.campId === e.campId && ENTITIES[m.type].kind === 'monster' && m.status !== 'DEAD').length;
    lines.push(left > 0 ? `Trại quái: còn ${left} con` : 'Trại quái: đã dọn sạch');
    if (e.tower !== 'LIT') lines.push(`Chi phí (từ kho): ${formatItems(towerCost(e))}`);
  }
  return lines;
}

function villagerStatus(state, v) {
  if (state.raidActive) return 'Fog Raid — trú ẩn quanh Đài';
  if (v.fleeing) return 'Bị tấn công — chạy về Đài nghỉ';
  if (v.job === 'WAITING') return 'Đang chờ chỗ ở (xây thêm Nhà Gỗ)';
  if (v.job === 'DELIVER') return 'Nộp nốt chuyến hàng rồi nghỉ';
  if (v.job === 'HAUL') {
    const node = findEntity(state, v.nodeId);
    return `Khuân vác ${node ? ENTITIES[node.type].name : ''} · ${HAUL_PHASES[v.phase] ?? ''}`;
  }
  return 'Nhàn rỗi';
}

// Một dòng nút trong khu hành động của thẻ thông tin
function actionRow(label, buttons) {
  const row = document.createElement('div');
  row.className = 'revive-row';
  const span = document.createElement('span');
  span.textContent = label;
  row.append(span, ...buttons);
  return row;
}

function actionButton(text, data, disabled) {
  const button = document.createElement('button');
  Object.assign(button.dataset, data);
  button.textContent = text;
  button.disabled = disabled;
  return button;
}

function renderWorkerActions(state, node, reason) {
  cardReviveEl.replaceChildren();
  cardReviveEl.style.display = 'block';
  const n = workersAt(state, node.id).length;
  const label = reason === 'locked' ? 'Chưa giao dân được' : `Dân khuân vác: ${n}/${HAUL.maxWorkersPerNode}`;
  cardReviveEl.append(actionRow(label, [
    actionButton('− Rút', { unassign: node.id }, n === 0),
    actionButton('+ Giao', { assign: node.id }, reason !== null),
  ]));
  if (reason === 'noIdle' && n < HAUL.maxWorkersPerNode) {
    const hint = document.createElement('div');
    hint.className = 'revive-title';
    hint.textContent = ASSIGN_REASONS.noIdle();
    cardReviveEl.append(hint);
  }
}

// Ở xa (chỉ thiếu tầm) thì nút vẫn bấm được: Trưởng làng tự đi tới rồi kênh (economy.js approachInstead)
function canApproach(state, reason) {
  return reason === 'far' && state.chief.status === 'ALIVE';
}

function channelLabel(state, reason, seconds, reasons, ...args) {
  if (canApproach(state, reason)) return `Đi tới rồi kênh ${seconds} giây`;
  return reason ? reasons[reason](...args) : `Kênh ${seconds} giây, đứng yên`;
}

function channelBlocked(state, reason) {
  return (reason !== null && !canApproach(state, reason)) || state.channel !== null;
}

function renderCageAction(state, cage, reason) {
  cardReviveEl.replaceChildren();
  cardReviveEl.style.display = 'block';
  const label = channelLabel(state, reason, CAGE.channelSeconds, CAGE_REASONS);
  cardReviveEl.append(actionRow(label, [actionButton('Phá lồng', { cage: cage.id }, channelBlocked(state, reason))]));
}

function renderChestAction(state, chest, reason) {
  cardReviveEl.replaceChildren();
  cardReviveEl.style.display = 'block';
  const label = channelLabel(state, reason, CHEST.channelSeconds, CHEST_REASONS);
  cardReviveEl.append(actionRow(label, [actionButton('Mở rương', { chest: chest.id }, channelBlocked(state, reason))]));
}

// Công trình nuôi thú thồ (trường raises — Trại Khai Thác & Kho): nuôi từ xa được
function renderRaiseAction(state, e) {
  cardReviveEl.replaceChildren();
  cardReviveEl.style.display = 'block';
  const def = ENTITIES[ENTITIES[e.type].raises];
  const reason = packBeastBlockReason(state);
  const n = packBeastCount(state);
  const label = reason === 'resources' || !reason
    ? `${def.name}: ${n}/${PACK_BEAST.max} · ${formatItems(PACK_BEAST.cost)}`
    : PACK_BEAST_REASONS[reason]();
  cardReviveEl.append(actionRow(label, [actionButton('Nuôi', { raise: e.id }, reason !== null)]));
  const hint = document.createElement('div');
  hint.className = 'revive-title';
  hint.textContent = `Mỗi chuyến thồ gấp ${def.packBeast.carryMul} dân, tự đi tuyến có dân khuân vác xa Kho nhất`;
  cardReviveEl.append(hint);
}

// Công trình tự sinh vật phẩm (Đền Tinh Thạch): nhận từ xa được
function renderProduceAction(state, e) {
  cardReviveEl.replaceChildren();
  cardReviveEl.style.display = 'block';
  const p = ENTITIES[e.type].produces;
  const label = e.stored > 0 ? `${e.stored} ${itemName(p.item)} chờ nhận` : 'Chưa có gì để nhận';
  cardReviveEl.append(actionRow(label, [actionButton('Nhận', { collect: e.id }, e.stored <= 0)]));
}

// Phế tích: tái thiết ngay (không kênh); ở xa thì nút vẫn bấm được — Trưởng làng tự đi tới
function renderRuinAction(state, ruin, reason) {
  cardReviveEl.replaceChildren();
  cardReviveEl.style.display = 'block';
  let label = 'Dựng lại ngay';
  if (canApproach(state, reason)) label = 'Đi tới rồi dựng lại';
  else if (reason) label = RUIN_REASONS[reason](ruin);
  cardReviveEl.append(actionRow(label, [actionButton('Tái thiết', { ruin: ruin.id }, reason !== null && !canApproach(state, reason))]));
}

// Một dòng của bảng Lò Rèn: tên + dòng phụ (chi phí) bên trái, nút bên phải
function forgeRow(title, sub, button, color = null, short = false) {
  const row = document.createElement('div');
  row.className = 'revive-row forge-row';
  const left = document.createElement('div');
  const head = document.createElement('div');
  head.textContent = title;
  if (color !== null) head.style.color = `#${color.toString(16).padStart(6, '0')}`;
  const cost = document.createElement('div');
  cost.className = short ? 'forge-cost short' : 'forge-cost'; // short: chưa đủ nguyên liệu → tô đỏ
  cost.textContent = sub;
  left.append(head, cost);
  row.append(left, button);
  return row;
}

function renderForge(state) {
  cardReviveEl.replaceChildren();
  cardReviveEl.style.display = 'block';
  const title = document.createElement('div');
  title.className = 'revive-title';
  title.textContent = 'Rèn vũ khí (cả binh chủng)';
  cardReviveEl.append(title);
  for (const wc of WEAPON_CLASSES) {
    const tier = state.classWeaponTier[wc];
    const cur = WEAPON_TIERS[tier - 1];
    const cost = nextWeaponCost(state, wc);
    const reason = forgeWeaponBlockReason(state, wc);
    const sub = cost ? `→ ${WEAPON_TIERS[tier].name}: ${formatItems(cost)}` : 'Bậc cao nhất';
    const button = actionButton(cost ? 'Rèn' : '✓', { forge: wc }, reason !== null);
    if (reason && reason !== 'max') button.title = FORGE_REASONS[reason]();
    const short = reason === 'resources' || reason === 'blueprint';
    cardReviveEl.append(forgeRow(`${weaponClassName(wc)} · ${cur.name}`, sub, button, cur.emissive, short));
  }
  // Áo Choàng Chỉ Huy: bậc quyết định quân số đội hình
  const cloakCost = nextCloakCost(state);
  const cloakReason = forgeCloakBlockReason(state);
  const caps = COMMANDER_CLOAK.squadCapByTier;
  const cloakSub = cloakCost
    ? `→ bậc ${state.cloakTier + 1} (${caps[state.cloakTier + 1]} lính): ${formatItems(cloakCost)}`
    : 'Bậc cao nhất';
  const cloakButton = actionButton(cloakCost ? 'Rèn' : '✓', { cloak: '1' }, cloakReason !== null);
  if (cloakReason && cloakReason !== 'max') cloakButton.title = FORGE_REASONS[cloakReason]();
  const cloakShort = cloakReason === 'resources' || cloakReason === 'blueprint';
  cardReviveEl.append(forgeRow(`Áo Choàng Chỉ Huy · bậc ${state.cloakTier} (${squadCap(state)} lính)`, cloakSub, cloakButton, null, cloakShort));
  // Khảm Lõi Cổ Thụ: chỉ hiện khi đã có Lõi hoặc đã khảm
  if (state.cloakCore || (state.items.ancientCore ?? 0) > 0) {
    const socketReason = socketCoreBlockReason(state);
    const socketSub = state.cloakCore
      ? `Đã khảm · đội hình ${COMMANDER_CLOAK.squadCapWithAncientCore} lính`
      : `Cần Áo Choàng bậc ${COMMANDER_CLOAK.maxTier} + 1 ${ITEMS.ancientCore.name} → ${COMMANDER_CLOAK.squadCapWithAncientCore} lính`;
    const socketButton = actionButton(state.cloakCore ? '✓' : 'Khảm', { socket: '1' }, socketReason !== null);
    if (socketReason && socketReason !== 'socketed') socketButton.title = FORGE_REASONS[socketReason]();
    cardReviveEl.append(forgeRow(`Khảm ${ITEMS.ancientCore.name}`, socketSub, socketButton, 0xa855f7, socketReason === 'noCore'));
  }

  // Cổ Vật Tinh Thạch: rèn 1 lần, mở kỹ năng Q / E của Trưởng Làng
  const relicTitle = document.createElement('div');
  relicTitle.className = 'revive-title';
  relicTitle.textContent = 'Cổ Vật Tinh Thạch (kỹ năng Trưởng Làng)';
  cardReviveEl.append(relicTitle);
  for (const relic of RELICS.order) {
    const def = RELICS[relic];
    const owned = state.relics[relic];
    const reason = forgeRelicBlockReason(state, relic);
    const button = actionButton(owned ? '✓' : 'Rèn', { relic }, reason !== null);
    if (reason && !owned) button.title = FORGE_REASONS[reason]();
    const short = reason === 'resources' || reason === 'blueprint';
    const sub = owned ? relicDescription(relic) : formatItems(def.cost);
    const row = forgeRow(`${def.name} [${def.key}]`, sub, button, def.color, short);
    row.title = relicDescription(relic);
    cardReviveEl.append(row);
  }

  const sub2 = document.createElement('div');
  sub2.className = 'revive-title';
  sub2.textContent = 'Rèn vật phẩm';
  cardReviveEl.append(sub2);
  for (const r of FORGE.recipes) {
    const reason = craftBlockReason(state, r);
    const button = actionButton('Rèn', { craft: r.id }, reason !== null);
    if (reason) button.title = FORGE_REASONS[reason]();
    const short = reason === 'resources' || reason === 'blueprint';
    cardReviveEl.append(forgeRow(`${itemName(r.item)} (có ${state.items[r.item] ?? 0})`, formatItems(r.cost), button, null, short));
  }
}

// Hiệu ứng thêm của lõi Chòi Canh theo bậc ('' = chỉ bắn đơn)
function coreEffectText(tier) {
  const parts = [];
  if (tier >= WATCHTOWER.splashFromTier) parts.push(`bắn lan ${WATCHTOWER.splashRadius} m (${Math.round(WATCHTOWER.splashMul * 100)}%)`);
  if (tier >= WATCHTOWER.slowFromTier) parts.push(`làm chậm ${Math.round(WATCHTOWER.slowMul * 100)}% trong ${WATCHTOWER.slowSeconds} giây`);
  return parts.join(' + ');
}

// Chòi Canh: nâng lõi riêng chòi này (bấm từ xa được)
function renderWatchtower(state, tower) {
  cardReviveEl.replaceChildren();
  cardReviveEl.style.display = 'block';
  const tier = coreTierOf(tower);
  const cost = nextCoreCost(tower);
  const reason = coreUpgradeBlockReason(state, tower);
  const next = cost ? WEAPON_TIERS[tier] : null;
  const effect = next ? coreEffectText(tier + 1) : '';
  const sub = cost ? `→ ${next.name}${effect ? ` (${effect})` : ''}: ${formatItems(cost)}` : 'Lõi cao nhất';
  const button = actionButton(cost ? 'Nâng' : '✓', { core: tower.id }, reason !== null);
  if (reason && reason !== 'max') button.title = FORGE_REASONS[reason]();
  const short = reason === 'resources' || reason === 'blueprint';
  cardReviveEl.append(forgeRow(`Lõi chòi · ${WEAPON_TIERS[tier - 1].name}`, sub, button, WEAPON_TIERS[tier - 1].emissive, short));
}

function renderTrainingCamp(state) {
  cardReviveEl.replaceChildren();
  cardReviveEl.style.display = 'block';
  const reason = recruitBlockReason(state);
  const title = document.createElement('div');
  title.className = 'revive-title';
  title.textContent = `Chiêu mộ (${formatItems(TRAINING.recruitCost)} / lính)`;
  cardReviveEl.append(title);
  for (const type of TRAINING.recruitClasses) {
    const def = ENTITIES[type];
    const sub = `${def.row === 'front' ? 'Tuyến trước' : 'Tuyến sau'} · Vũ khí: ${WEAPON_TIERS[state.classWeaponTier[type] - 1].name}`;
    const button = actionButton('Chiêu mộ', { recruit: type }, reason !== null);
    cardReviveEl.append(forgeRow(def.name, sub, button));
  }
  if (reason) {
    const hint = document.createElement('div');
    hint.className = 'revive-title';
    hint.textContent = RECRUIT_REASONS[reason]();
    cardReviveEl.append(hint);
  }
}

function renderSoldierActions(state, unit) {
  cardReviveEl.replaceChildren();
  cardReviveEl.style.display = 'block';
  const cost = nextStarCost(unit);
  const reason = starBlockReason(state, unit);
  const starSub = cost ? `→ ${unit.stars + 1}★ (+${Math.round(TRAINING.statBonusPerStar * 100)}% HP, sát thương): ${formatItems(cost)}` : 'Đã đạt Sao tối đa';
  const starButton = actionButton(cost ? 'Nâng Sao' : '✓', { star: unit.id }, reason !== null);
  if (reason && reason !== 'max') starButton.title = STAR_REASONS[reason]();
  const short = reason === 'resources' || reason === 'blueprint';
  cardReviveEl.append(forgeRow(`Sao: ${unit.stars}★`, reason === 'noCamp' ? STAR_REASONS.noCamp() : starSub, starButton, null, short));

  const full = squadCount(state) >= squadCap(state);
  const squadButton = unit.squad
    ? actionButton('Về tuần tra', { squad: unit.id, join: '0' }, false)
    : actionButton('Vào đội', { squad: unit.id, join: '1' }, full);
  const squadSub = !unit.squad && full ? 'Đội đã đủ — nâng Áo Choàng ở Lò Rèn' : 'Đổi giữa đội hình và tuần tra quanh Đài';
  cardReviveEl.append(forgeRow(`Đội hình: ${squadCount(state)}/${squadCap(state)}`, squadSub, squadButton));
}

function renderTowerAction(state, pedestal, reason) {
  cardReviveEl.replaceChildren();
  if (pedestal.tower === 'LIT') {
    cardReviveEl.style.display = 'none';
    return;
  }
  cardReviveEl.style.display = 'block';
  const row = document.createElement('div');
  row.className = 'revive-row';
  const label = document.createElement('span');
  label.textContent = channelLabel(state, reason, TOWER.channelSeconds, TOWER_REASONS, state, pedestal);
  const button = document.createElement('button');
  button.dataset.tower = pedestal.id;
  button.textContent = pedestal.tower === 'OFF' ? 'Thắp lại' : 'Thắp Trụ';
  button.disabled = channelBlocked(state, reason);
  row.append(label, button);
  cardReviveEl.append(row);
}

// ---------- Bảng xây dựng (phím B) ----------

// Đang đặt công trình thì ẩn bảng (để thấy chỗ đặt), chỉ giữ dòng gợi ý ở đáy màn hình.
// Đặt xong hoặc hủy (chuột phải / Esc / B) thì đóng hẳn bảng.
function updateBuildMenu(state) {
  if (!buildMenuOpen) return;
  const bm = state.buildMode;
  if (bm === null && buildPlacing) {
    closeBuildMenu();
    return;
  }
  buildPlacing = bm !== null;
  buildMenuEl.style.display = buildPlacing ? 'none' : 'block';
  buildHintEl.style.display = buildPlacing ? 'block' : 'none';
  if (buildPlacing) {
    hideBuildTip();
    const name = BUILD.buildings[bm.type].name;
    const status = bm.x === null ? 'đưa chuột tới chỗ muốn đặt' : bm.reason ? BUILD_REASONS[bm.reason](bm.type) : 'chuột trái đặt';
    buildHintEl.textContent = `${name}: ${status} · chuột phải / Esc hủy`;
    buildHintEl.classList.toggle('blocked', bm.x !== null && bm.reason !== null);
    return;
  }

  const items = Object.entries(BUILD.buildings).filter(([, b]) => b.inMenu);
  const counts = items.map(([type]) => buildingCount(state, type));
  const key = JSON.stringify([state.storage, counts]);
  if (key !== buildKey) {
    buildKey = key;
    renderBuildMenu(state, items, counts);
  }
  updateBuildTip(state);
}

function renderBuildMenu(state, items, counts) {

  buildMenuEl.replaceChildren();
  const title = document.createElement('div');
  title.className = 'build-title';
  title.textContent = `Xây dựng [${keyLabel('build')}] · chọn rồi đặt lên mặt đất`;
  buildMenuEl.append(title);
  for (const [i, [type, b]] of items.entries()) {
    const button = document.createElement('button');
    button.dataset.build = type;
    const capped = b.max !== undefined && counts[i] >= b.max;
    const affordable = Object.entries(b.cost).every(([res, n]) => state.storage[res] >= n);
    button.setAttribute('aria-disabled', String(capped || !affordable)); // lý do hiện trong chú thích khi rê chuột
    const name = document.createElement('span');
    name.className = 'build-name';
    name.textContent = b.max !== undefined ? `${b.name} ${counts[i]}/${b.max}` : b.name;
    const cost = document.createElement('span');
    cost.className = 'build-cost';
    cost.innerHTML = Object.entries(b.cost)
      .map(([res, n]) => `<span class="res"><img src="${hudIconUrl(res)}" alt="">${n}</span>`)
      .join('');
    button.append(name, cost);
    buildMenuEl.append(button);
  }
}

// Chú thích khi rê chuột vào một dòng của bảng xây: công dụng, hiệu ứng / chỉ số, điều kiện xây.
// Số đọc từ config.js; chữ mô tả là chữ giao diện nên để ở đây (như chú thích Action Bar).
const BUILD_INFO = {
  house: (state) => ({
    use: 'Chỗ ở cho dân làng và lính. Thiếu chỗ thì dân được cứu phải đứng chờ ở Đài.',
    stats: [
      `+${VILLAGE.capacityPerHouse} sức chứa dân · làng đang ${populationOf(state)}/${capacityOf(state)}`,
      `Đài có sẵn ${VILLAGE.baseCapacity} chỗ; đủ ${VILLAGE.maxHouses} nhà → trần ${VILLAGE.baseCapacity + VILLAGE.maxHouses * VILLAGE.capacityPerHouse} dân`,
    ],
  }),
  storehouse: () => ({
    use: 'Điểm tập kết thứ hai: dân khuân vác nộp hàng ở chỗ gần nhất (Đài hoặc Kho).',
    stats: [
      'Xây gần mỏ xa Đài → bớt đường đi, hàng về kho nhanh hơn',
      `Mỗi chuyến dân nộp ${HAUL.batchSize} nguyên liệu`,
    ],
  }),
  mushroomGarden: () => ({
    use: 'Nguồn Lương thực (biên chế lính, nâng Sao). Giao dân khai thác như mỏ.',
    stats: [
      `Mọc 1 Lương thực mỗi ${ENTITIES.mushroomGarden.regenSeconds} s, chứa tối đa ${ENTITIES.mushroomGarden.maxStock}`,
      'Vườn mới xây bắt đầu trống, nấm mọc dần',
    ],
  }),
  forge: () => ({
    use: 'Bấm vào Lò Rèn để mở bảng rèn. Rèn từ xa được, chỉ cần làng có Lò Rèn.',
    stats: [
      `Vũ khí từng binh chủng: ${WEAPON_TIERS[0].name} → ${WEAPON_TIERS[WEAPON_TIERS.length - 1].name} (sát thương tới ×${WEAPON_TIERS[WEAPON_TIERS.length - 1].damageMul})`,
      'Tinh Thạch Hồi Sinh · Áo Choàng Chỉ Huy (thêm quân số đội hình)',
      `Cổ Vật: ${RELICS.dash.name} [${keyLabel('dash')}], ${RELICS.totem.name} [${keyLabel('totem')}]`,
    ],
  }),
  trainingCamp: () => ({
    use: 'Bấm vào Trại để biên chế dân nhàn rỗi thành lính.',
    stats: [
      `Biên chế: ${formatItems(TRAINING.recruitCost)} mỗi lính (${TRAINING.recruitClasses.map((c) => ENTITIES[c].name).join(', ')})`,
      `Nâng Sao tới ${TRAINING.maxStars}★: mỗi Sao +${Math.round(TRAINING.statBonusPerStar * 100)}% máu và sát thương`,
    ],
  }),
  fence: (state) => ({
    use: 'Bịt trọn 1 cửa ngõ. Chỉ chặn quái Fog Raid, quái thường và phe ta đi qua được.',
    stats: [
      `Máu ${fenceMaxHp(state)} (tăng theo cấp raid), tự hồi ${Math.round(FENCE.regenPerSecond * 100)}% mỗi giây ngoài raid`,
      'Vỡ thì cửa mở lại, phải xây lại đủ giá',
    ],
    where: 'Chỉ dựng ở cửa ngõ, mỗi cửa 1 rào',
    extra: [{ ok: !state.raidActive, text: state.raidActive ? 'Fog Raid đang diễn ra: chưa dựng được' : 'Không dựng được lúc Fog Raid' }],
  }),
  watchtower: () => ({
    use: 'Tự bắn tia vào quái gần nhất (trừ Boss). Đồ rơi từ quái chòi hạ vào thẳng kho.',
    stats: [
      `Tầm ${WATCHTOWER.range} m · ${WATCHTOWER.damage} sát thương mỗi ${WATCHTOWER.attackInterval} s`,
      `Nâng lõi trên thẻ chòi: ${WEAPON_TIERS[WATCHTOWER.splashFromTier - 1].name} bắn lan, ${WEAPON_TIERS[WATCHTOWER.slowFromTier - 1].name} thêm làm chậm`,
    ],
  }),
};

const BUILD_TIP_GAP = 10; // px — khoảng cách chú thích với mép phải bảng xây (bằng 2 lớp viền + bóng)
const BUILD_TIP_MARGIN = 8; // px — chú thích không sát mép màn hình

function hideBuildTip() {
  if (!buildTipEl || buildTipKey === '') return;
  buildTipEl.style.display = 'none';
  buildTipKey = '';
}

function updateBuildTip(state) {
  const type = buildTipType;
  const b = type ? BUILD.buildings[type] : null;
  const row = b ? buildMenuEl.querySelector(`button[data-build="${type}"]`) : null;
  if (!row) {
    hideBuildTip();
    return;
  }
  const info = BUILD_INFO[type]?.(state) ?? { use: '', stats: [] };
  const count = buildingCount(state, type);
  const cost = Object.entries(b.cost).map(([res, n]) => ({ res, n, have: state.storage[res] ?? 0 }));
  const key = JSON.stringify([type, info, count, cost]);
  if (key === buildTipKey) return;
  buildTipKey = key;

  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const line = (cls, html) => `<div class="tip-line ${cls}">${html}</div>`;
  const missing = cost.filter((c) => c.have < c.n).map((c) => `${c.n - c.have} ${itemName(c.res)}`);
  const conditions = [];
  conditions.push(line(
    missing.length === 0 ? 'ok' : 'bad',
    `Giá ${cost.map((c) => `<span class="res"><img src="${hudIconUrl(c.res)}" alt="">${c.n}</span>`).join(' ')}`
      + ` <span class="tip-have">· ${missing.length === 0 ? 'kho đủ' : `thiếu ${missing.join(', ')}`}</span>`,
  ));
  if (b.max !== undefined) {
    conditions.push(line(count < b.max ? 'ok' : 'bad', count < b.max ? `Đã xây ${count}/${b.max}` : `Đã đủ ${b.max}/${b.max} — không xây thêm được`));
  }
  conditions.push(line('info', esc(info.where ?? 'Chỉ đặt ở Vùng 0 hoặc khu đã thắp trụ')));
  for (const x of info.extra ?? []) conditions.push(line(x.ok ? 'info' : 'bad', esc(x.text)));

  const [cw, ch] = b.cells.map((n) => n * BUILD.gridSize);
  buildTipEl.innerHTML = `<div class="tip-head"><span class="tip-name">${esc(b.name)}</span><span class="tip-size">nền ${cw}×${ch} m</span></div>`
    + `<div class="tip-use">${esc(info.use)}</div>`
    + `<div class="tip-sec">Hiệu ứng</div>${info.stats.map((t) => line('stat', esc(t))).join('')}`
    + `<div class="tip-sec">Điều kiện</div>${conditions.join('')}`;
  buildTipEl.style.display = 'block';

  // Bên phải bảng xây, ngang dòng đang rê; kẹp trong màn hình
  const menuRect = buildMenuEl.getBoundingClientRect();
  const rowRect = row.getBoundingClientRect();
  const tipH = buildTipEl.offsetHeight;
  const top = Math.max(BUILD_TIP_MARGIN, Math.min(rowRect.top - BUILD_TIP_MARGIN, window.innerHeight - tipH - BUILD_TIP_MARGIN));
  buildTipEl.style.left = `${Math.round(menuRect.right + BUILD_TIP_GAP)}px`;
  buildTipEl.style.top = `${Math.round(top)}px`;
}

// ---------- Thanh kênh năng lượng ----------

function updateChannelBar(state) {
  const ch = state.channel;
  channelEl.style.display = ch ? 'block' : 'none';
  if (!ch) return;
  const target = findEntity(state, ch.targetId); // có thể null: mục tiêu vừa bị gỡ, kênh sẽ hủy ở frame sau
  const labels = {
    harvest: () => (target ? `Đang khai thác ${ENTITIES[target.type].name}…` : 'Đang khai thác…'),
    tower: () => 'Đang thắp Trụ Ánh Sáng…',
    cage: () => 'Đang phá Lồng Giam…',
    chest: () => 'Đang mở Rương Chiến Lợi Phẩm…',
  };
  channelLabelEl.textContent = labels[ch.kind]();
  channelFillEl.style.width = `${Math.min(1, ch.t / ch.duration) * 100}%`;
}

function deadSoldiers(state) {
  return state.entities.filter((e) => ENTITIES[e.type].kind === 'soldier' && e.status === 'DEAD');
}

function renderReviveList(state, dead, crystals) {
  cardReviveEl.replaceChildren();
  const def = ENTITIES[findEntity(state, state.selectedEntityId).type];
  if (def.kind !== 'structure') {
    cardReviveEl.style.display = 'none';
    return;
  }
  cardReviveEl.style.display = 'block';
  const title = document.createElement('div');
  title.className = 'revive-title';
  title.textContent = dead.length > 0 ? `Lính đã ngã (${ITEMS.reviveCrystal.name}: ${crystals})` : 'Không có lính nào đã ngã';
  cardReviveEl.append(title);
  for (const unit of dead) {
    const row = document.createElement('div');
    row.className = 'revive-row';
    const label = document.createElement('span');
    label.textContent = `${unit.name ? `${unit.name} · ` : ''}${ENTITIES[unit.type].name} ${unit.stars}★`;
    const button = document.createElement('button');
    button.dataset.revive = unit.id;
    button.textContent = state.raidActive ? 'Đang Fog Raid' : 'Hồi sinh (1)';
    button.disabled = state.raidActive || crystals <= 0;
    row.append(label, button);
    cardReviveEl.append(row);
  }
  if (findEntity(state, state.selectedEntityId).type === 'altar') renderChallenge(state);
}

const CHALLENGE_REASONS = {
  locked: 'Hạ Boss Cổ Thụ Hắc Ám để mở khóa Thách Thức Sương Đêm',
  active: 'Đang trong Thách Thức Sương Đêm',
  raid: 'Đợi Fog Raid kết thúc rồi mới bắt đầu được',
  inactive: 'Chưa vào Thách Thức Sương Đêm',
  fighting: 'Chỉ rút lui được lúc nghỉ giữa 2 đợt',
};

// Nút Thách Thức Sương Đêm trên thẻ Đài: bắt đầu (khi mở khóa) hoặc rút lui (lúc nghỉ giữa đợt)
function renderChallenge(state) {
  if (!challengeUnlocked(state)) return;
  const c = state.challenge;
  const title = document.createElement('div');
  title.className = 'revive-title';
  title.textContent = `${CHALLENGE.name} · kỷ lục ${c.best} đợt`;
  const row = document.createElement('div');
  row.className = 'revive-row';
  const label = document.createElement('span');
  const button = document.createElement('button');
  if (inChallenge(state)) {
    const reason = quitBlockReason(state);
    label.textContent = `Đang ở đợt ${c.wave}`;
    button.dataset.challenge = 'quit';
    button.textContent = 'Rút lui';
    button.disabled = !!reason;
    if (reason) button.title = CHALLENGE_REASONS[reason];
  } else {
    const reason = challengeBlockReason(state);
    label.textContent = reason ? CHALLENGE_REASONS[reason] : 'Đêm không tan, quái mạnh dần mãi · thua bị phạt như Đài thất thủ';
    button.dataset.challenge = 'start';
    button.textContent = 'Bắt đầu';
    button.disabled = !!reason;
  }
  row.append(label, button);
  cardReviveEl.append(title, row);
}

// ---------- Debug ----------

function updateDebug(state, rawDt, renderInfo) {
  if (!debugVisible) return;
  refreshTimer -= rawDt;
  if (refreshTimer > 0) return;
  refreshTimer = 0.25;

  const c = state.chief;
  const yawDeg = ((((state.camera.yaw * 180) / Math.PI) % 360) + 360) % 360;
  const alive = state.entities.filter((e) => e.status === 'ALIVE').length;
  debugEl.textContent = [
    `FPS        ${fps.toFixed(0)}  (${(1000 / fps).toFixed(1)} ms)`,
    `Draw calls ${renderInfo.render.calls}`,
    `Tam giác   ${renderInfo.render.triangles}`,
    `Trưởng làng x ${c.x.toFixed(2)}  z ${c.z.toFixed(2)}  HP ${Math.ceil(c.hp)}`,
    `Camera yaw ${yawDeg.toFixed(0)}°  zoom ${state.camera.distance.toFixed(0)} m`,
    `Thực thể sống ${alive}/${state.entities.length}`,
    `Đang chọn  ${state.selectedEntityId ?? '—'}  · Ưu tiên ${state.priorityTargetId ?? '—'}`,
    `Giờ trong ngày ${dayTime(state.time).toFixed(3)}  · đêm ${nightFactor(state.time).toFixed(2)}  (F4: tua giờ)`,
  ].join('\n');
}
