// Màn hình chính (chọn ô lưu), menu tạm dừng (Esc), Cài đặt âm lượng, Hướng dẫn. Chỉ DOM, không chứa logic gameplay.
// - Màn hình chính chạy TRƯỚC khi có ván chơi: main.js chờ runMainMenu() chọn xong ô rồi mới nạp save / dựng thế giới.
//   Thao tác ô (xóa, ván mới, khôi phục) gọi thẳng storage.js vì chưa có vòng lặp game.
// - Menu tạm dừng: main.js hỏi isPaused() mỗi frame (đang dừng thì không mô phỏng). Nút lưu đẩy lệnh vào
//   state.commands hoặc mở bảng lưu của ui.js; "Về màn hình chính" đẩy lệnh QUIT_TO_MENU cho main.js.
import { SAVE, GAME_VERSION } from './config.js';
import { listSlots, startFreshSlot, deleteSlot, restoreSlotBackup } from './storage.js';
import { getVolumes, setVolume, getAudioMode, cycleAudioMode } from './audio.js';
import { openSaveAction, closeSavePanel } from './ui.js';
import { getQuality, cycleQuality, getPostFxChoice, cyclePostFx, getTiltShiftChoice, toggleTiltShift } from './quality.js';

const AUDIO_MODE_LABEL = { all: 'Bật nhạc nền và hiệu ứng', sfx: 'Tắt nhạc nền', off: 'Tắt hết' };
const QUALITY_LABEL = { full: 'Đầy đủ', light: 'Nhẹ (máy yếu)' };
const POSTFX_LABEL = { off: 'Tắt', smooth: 'Bloom mượt', pixel: 'Bloom pixel' };
const onOff = (on) => (on ? 'Bật' : 'Tắt');
const VOLUME_ROWS = [['master', 'Âm lượng tổng'], ['music', 'Nhạc nền'], ['sfx', 'Hiệu ứng']];

const GUIDE_HTML = `
  <h2>Hướng dẫn</h2>
  <div class="guide-cols">
    <div>
      <h3>Điều khiển</h3>
      <table class="keys">
        <tr><td>WASD / mũi tên</td><td>Di chuyển Trưởng làng, đội lính tự bám theo</td></tr>
        <tr><td>Chuột trái</td><td>Chọn, khai thác gỗ / đá, mở bảng công trình</td></tr>
        <tr><td>Chuột phải</td><td>Đặt quái làm mục tiêu ưu tiên cho cả đội; lên đất khi trấn giữ: dời chốt</td></tr>
        <tr><td>Space</td><td>Tù Và: gọi cả đội lùi về, có khiên</td></tr>
        <tr><td>H</td><td>Đội hình Bám sát ↔ Trấn giữ tại chỗ</td></tr>
        <tr><td>Bấm radar</td><td>Xem xa chỗ đó; đi WASD để quay về</td></tr>
        <tr><td>B</td><td>Bảng xây dựng</td></tr>
        <tr><td>Q / E</td><td>Cổ Vật (rèn ở Lò Rèn): Q lướt né đòn, E cắm Cọc Tiêu hồi máu</td></tr>
        <tr><td>Z / C, giữ chuột giữa</td><td>Xoay camera</td></tr>
        <tr><td>Lăn chuột</td><td>Phóng to / thu nhỏ</td></tr>
        <tr><td>Esc</td><td>Hủy xây, mở menu tạm dừng</td></tr>
        <tr><td>M</td><td>Đổi chế độ âm thanh</td></tr>
        <tr><td>F3</td><td>Bảng thông số (FPS)</td></tr>
      </table>
    </div>
    <div>
      <h3>Vòng chơi</h3>
      <ol class="loop">
        <li><b>Khám phá:</b> đánh trại quái trong sương, rồi thắp Trụ Ánh Sáng trên Bệ Đá Cổ để sương cả khu tan. Khu sạch quái thì phá Lồng Giam cứu dân, mở Rương lấy Mảnh Bản Vẽ.</li>
        <li><b>Xây làng:</b> đồ nhặt được tự cất vào kho khi về gần Đài. Bấm vào điểm gỗ, đá, nấm để giao dân khai thác; bấm B xây nhà, Lò Rèn, Trại Huấn Luyện; rèn vũ khí và chiêu mộ lính.</li>
        <li><b>Thủ thành:</b> thắp trụ làm Áp Lực Sương tăng; đầy thì quái tràn vào qua 4 cửa ngõ. Dựng Hàng Rào, Chòi Canh để giữ Đài. Thua chỉ mất một phần kho, không mất ván.</li>
      </ol>
      <p class="muted">Game tự lưu sau mỗi việc quan trọng và mỗi phút. Ban đêm quái mạnh hơn.</p>
    </div>
  </div>`;

// ---------- Dùng chung: Cài đặt & Hướng dẫn ----------

function settingsHtml() {
  const v = getVolumes();
  const rows = VOLUME_ROWS.map(([k, label]) => `
    <label class="vol-row"><span>${label}</span>
      <input type="range" min="0" max="100" step="5" value="${Math.round(v[k] * 100)}" data-vol="${k}" />
      <span class="vol-val">${Math.round(v[k] * 100)}%</span>
    </label>`).join('');
  return `
    <h2>Cài đặt</h2>
    ${rows}
    <div class="vol-row"><span>Chế độ (phím M)</span><button data-menu="audioMode">${AUDIO_MODE_LABEL[getAudioMode()]}</button></div>
    <div class="vol-row"><span>Đồ họa</span><button data-menu="graphics">${QUALITY_LABEL[getQuality()]}</button></div>
    <div class="vol-row"><span>Hậu kỳ</span><button data-menu="postfx">${POSTFX_LABEL[getPostFxChoice()]}</button></div>
    <div class="vol-row"><span>Tilt-shift</span><button data-menu="tiltshift">${onOff(getTiltShiftChoice())}</button></div>
    <p class="muted">Nhẹ: tắt bụi cỏ, sương sát đất, hạt bay, bớt đèn đêm, hậu kỳ, giảm độ phân giải, hợp với máy yếu.</p>`;
}

// Thanh trượt: kéo thì nghe ngay, thả mới ghi nhớ cho lần sau
function bindSettings(root) {
  root.addEventListener('input', (e) => {
    const k = e.target.dataset?.vol;
    if (!k) return;
    setVolume(k, e.target.value / 100);
    e.target.nextElementSibling.textContent = `${e.target.value}%`;
  });
  root.addEventListener('change', (e) => {
    const k = e.target.dataset?.vol;
    if (!k) return;
    setVolume(k, e.target.value / 100, true);
    e.target.blur(); // phím sau đó (Esc, WASD) về lại game, không kéo thanh trượt
  });
}

const formatDate = (t) => (t ? new Date(t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : 'không rõ');

function formatPlayTime(seconds) {
  const m = Math.floor(seconds / 60);
  return m >= 60 ? `${Math.floor(m / 60)} giờ ${m % 60} phút` : `${m} phút`;
}

// ---------- Màn hình chính ----------

let mainEl = null;

// Hiện màn hình chính, trả về Promise<{ slot, fresh }> khi người chơi vào một ô (fresh = bắt đầu ván mới).
// readOnly: game đang mở ở tab khác → chỉ được vào xem, không xóa / ván mới / khôi phục.
export function runMainMenu({ readOnly = false } = {}) {
  mainEl = document.getElementById('main-menu');
  mainEl.style.display = 'flex';
  bindSettings(mainEl);
  return new Promise((resolve) => {
    let view = 'slots'; // 'slots' | 'settings' | 'guide'
    let confirm = null; // { slot, action: 'delete' | 'fresh' }
    let slots = [];
    let message = readOnly ? 'Game đang mở ở một tab khác: tab này chỉ xem được, không lưu.' : '';
    let busy = false;

    const enter = (slot, fresh) => {
      mainEl.style.display = 'none';
      mainEl.innerHTML = '';
      resolve({ slot, fresh });
    };

    const refresh = async () => {
      try {
        slots = await listSlots();
      } catch (err) {
        console.error('Không đọc được danh sách ô lưu', err);
        message = 'Không đọc được bộ nhớ trình duyệt (IndexedDB). Game vẫn chạy được nhưng có thể không lưu.';
        slots = SAVE.slots.map((slot) => ({ slot, empty: true, summary: null, error: null, backup: null }));
      }
      render();
    };

    const act = async (fn, failText) => {
      if (busy) return;
      busy = true;
      try {
        await fn();
      } catch (err) {
        console.error(failText, err);
        message = `${failText}: ${err.message}`;
      }
      busy = false;
      confirm = null;
      await refresh();
    };

    function slotCard(s) {
      const title = `<div class="slot-title">Ô ${s.slot}</div>`;
      if (confirm?.slot === s.slot) {
        const text = confirm.action === 'delete'
          ? 'Xóa bản lưu ở ô này? Bản lưu được cất làm bản dự phòng, còn khôi phục được.'
          : 'Bắt đầu ván mới ở ô này? Tiến trình cũ được cất làm bản dự phòng.';
        return `<div class="slot confirm">${title}<div class="slot-body">${text}</div>
          <div class="slot-actions"><button data-menu="yes">${confirm.action === 'delete' ? 'Xóa' : 'Ván mới'}</button><button data-menu="no">Hủy</button></div></div>`;
      }
      const lock = readOnly ? 'disabled' : '';
      if (s.error) {
        return `<div class="slot broken">${title}<div class="slot-body warn">Bản lưu bị lỗi: ${s.error}</div>
          <div class="slot-actions"><button data-menu="play" data-slot="${s.slot}">Mở để khôi phục</button>
          <button data-menu="delete" data-slot="${s.slot}" ${lock}>Xóa</button></div></div>`;
      }
      if (s.empty) {
        const undo = s.backup && !readOnly
          ? `<button data-menu="restore" data-slot="${s.slot}">Khôi phục bản ${formatDate(s.backup.savedAt)}</button>` : '';
        return `<div class="slot empty">${title}<div class="slot-body muted">Trống</div>
          <div class="slot-actions"><button data-menu="new" data-slot="${s.slot}" ${lock}>Ván mới</button>${undo}</div></div>`;
      }
      const m = s.summary;
      const lines = [
        `Ngày ${m.day} · chơi ${formatPlayTime(m.playSeconds)}`,
        `${m.soldiers} lính · ${m.towersLit} Trụ Ánh Sáng`,
        m.bossesKilled > 0 ? `Đã hạ ${m.bossesKilled} Boss` + (m.challengeBest > 0 ? ` · kỷ lục ${m.challengeBest} đợt đêm` : '') : '',
        `<span class="muted">Lưu lúc ${formatDate(m.savedAt)}</span>`,
      ].filter(Boolean);
      return `<div class="slot">${title}<div class="slot-body">${lines.join('<br>')}</div>
        <div class="slot-actions"><button data-menu="play" data-slot="${s.slot}" class="primary">Chơi</button>
        <button data-menu="fresh" data-slot="${s.slot}" ${lock}>Ván mới</button>
        <button data-menu="delete" data-slot="${s.slot}" ${lock}>Xóa</button></div></div>`;
    }

    function render() {
      let body;
      if (view === 'settings') body = settingsHtml();
      else if (view === 'guide') body = GUIDE_HTML;
      else {
        const latest = slots.filter((s) => s.summary).sort((a, b) => (b.summary.savedAt ?? 0) - (a.summary.savedAt ?? 0))[0];
        const cont = latest
          ? `<button class="primary big" data-menu="play" data-slot="${latest.slot}">Chơi tiếp · Ô ${latest.slot} · Ngày ${latest.summary.day}</button>`
          : '';
        body = `${cont}<div class="slots">${slots.map(slotCard).join('')}</div>`;
      }
      const nav = view === 'slots'
        ? '<button data-menu="settings">Cài đặt</button><button data-menu="guide">Hướng dẫn</button>'
        : '<button data-menu="back">Quay lại</button>';
      mainEl.innerHTML = `<div class="menu-box main">
        <h1>Làng Rêu Tinh Thạch</h1>
        <div class="tagline">Dẫn đội lính, dựng làng, giữ Đài Tinh Thạch trước sương mù</div>
        ${body}
        ${message ? `<div class="menu-msg">${message}</div>` : ''}
        <div class="menu-nav">${nav}</div>
        <div class="menu-version">Phiên bản ${GAME_VERSION}</div>
      </div>`;
    }

    mainEl.onclick = (e) => {
      const b = e.target.closest('button[data-menu]');
      if (!b || b.disabled || busy) return;
      const slot = Number(b.dataset.slot);
      const what = b.dataset.menu;
      if (what === 'play') enter(slot, false);
      else if (what === 'new') enter(slot, true);
      else if (what === 'fresh' || what === 'delete') {
        confirm = { slot, action: what };
        render();
      } else if (what === 'no') {
        confirm = null;
        render();
      } else if (what === 'yes') {
        const c = confirm;
        if (c.action === 'fresh') {
          busy = true;
          startFreshSlot(c.slot).then(() => enter(c.slot, true), (err) => {
            busy = false;
            confirm = null;
            message = `Không bắt đầu ván mới được: ${err.message}`;
            render();
          });
        } else act(() => deleteSlot(c.slot), 'Không xóa được');
      } else if (what === 'restore') act(() => restoreSlotBackup(slot), 'Không khôi phục được');
      else if (what === 'settings' || what === 'guide') {
        view = what;
        render();
      } else if (what === 'back') {
        view = 'slots';
        render();
      } else if (what === 'audioMode') {
        b.textContent = AUDIO_MODE_LABEL[cycleAudioMode()];
      } else if (what === 'graphics') {
        b.textContent = QUALITY_LABEL[cycleQuality()];
      } else if (what === 'postfx') {
        b.textContent = POSTFX_LABEL[cyclePostFx()];
      } else if (what === 'tiltshift') {
        b.textContent = onOff(toggleTiltShift());
      }
    };

    mainEl.innerHTML = '<div class="menu-box main"><h1>Làng Rêu Tinh Thạch</h1><div class="tagline">Đang đọc bản lưu…</div></div>';
    refresh();
  });
}

// ---------- Menu tạm dừng (Esc) ----------

let pauseEl = null;
let pauseView = null; // null = đang chơi; 'main' | 'settings' | 'guide' | 'quitting'
let pauseState = null;

export function initPauseMenu(state) {
  pauseState = state;
  pauseEl = document.getElementById('pause-menu');
  bindSettings(pauseEl);
  pauseEl.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-menu]');
    if (!b || b.disabled) return;
    b.blur(); // Space sau đó là Tù Và, không bấm lại nút
    const what = b.dataset.menu;
    if (what === 'resume') closePause();
    else if (what === 'settings' || what === 'guide') showPause(what);
    else if (what === 'back') showPause('main');
    else if (what === 'audioMode') b.textContent = AUDIO_MODE_LABEL[cycleAudioMode()];
    else if (what === 'graphics') b.textContent = QUALITY_LABEL[cycleQuality()];
    else if (what === 'postfx') b.textContent = POSTFX_LABEL[cyclePostFx()];
    else if (what === 'tiltshift') b.textContent = onOff(toggleTiltShift());
    else if (what === 'export' || what === 'import' || what === 'backup') openSaveAction(pauseState, what);
    else if (what === 'quit') {
      pauseState.commands.push({ type: 'QUIT_TO_MENU' });
      showPause('quitting');
    }
  });
}

export function isPaused() {
  return pauseView !== null;
}

function showPause(view) {
  pauseView = view;
  let body;
  if (view === 'settings') body = `${settingsHtml()}<div class="menu-nav"><button data-menu="back">Quay lại</button></div>`;
  else if (view === 'guide') body = `${GUIDE_HTML}<div class="menu-nav"><button data-menu="back">Quay lại</button><button data-menu="resume" class="primary">Vào chơi</button></div>`;
  else if (view === 'quitting') body = '<h2>Đang lưu…</h2>';
  else {
    body = `<h2>Tạm dừng</h2>
      <div class="pause-list">
        <button data-menu="resume" class="primary">Tiếp tục</button>
        <button data-menu="settings">Cài đặt</button>
        <button data-menu="guide">Hướng dẫn</button>
        <button data-menu="export">Xuất Save Code</button>
        <button data-menu="import">Nhập Save Code</button>
        <button data-menu="backup">Bản dự phòng</button>
        <button data-menu="quit">Lưu và về màn hình chính</button>
      </div>`;
  }
  pauseEl.innerHTML = `<div class="menu-box ${view === 'guide' ? 'wide' : ''}">${body}</div>`;
  pauseEl.style.display = 'flex';
}

// view: 'main' (Esc) hoặc 'guide' (ván mới: tự mở hướng dẫn 1 lần)
export function openPause(view = 'main') {
  showPause(view);
}

export function closePause() {
  pauseView = null;
  pauseEl.style.display = 'none';
  pauseEl.innerHTML = '';
  closeSavePanel();
}

// Esc khi đang dừng: trang con → về trang chính của menu; trang chính → chơi tiếp. Đang lưu để thoát thì bỏ qua.
export function pauseBack() {
  if (pauseView === 'quitting') return;
  if (pauseView === 'main') closePause();
  else showPause('main');
}

// Về màn hình chính thất bại (vd. dữ liệu NaN): mở lại menu để người chơi biết, ván vẫn tiếp tục được
export function quitFailed() {
  if (pauseView === 'quitting') showPause('main');
}
