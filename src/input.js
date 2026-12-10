// Bàn phím + chuột. Trạng thái phím giữ là tạm thời nên nằm trong module này, không vào state/save.
import { KEYBINDS, SELECTION } from './config.js';

const held = new Set();
const pressedThisFrame = new Set();
const boundCodes = new Set(Object.values(KEYBINDS).flat());

let wheelSteps = 0;
let dragX = 0;
let middleDown = false;
// Nút chuột → lệnh: trái = chọn, phải = chỉ định mục tiêu ưu tiên.
const CLICK_COMMANDS = { 0: 'SELECT', 2: 'TARGET' };
const downAt = {}; // button → { x, y } lúc nhấn
// vị trí chuột trên canvas (bóng mờ xây dựng, đi theo con trỏ); leftHeld: đang giữ chuột trái (nhấn trên canvas)
const pointer = { ndcX: 0, ndcY: 0, inside: false, leftHeld: false };

export function getPointer() {
  return pointer;
}

// commands: mảng state.commands — lệnh rời rạc được đẩy vào đây.
export function initInput(canvas, commands) {
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    pointer.ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    pointer.inside = true;
  });
  canvas.addEventListener('mouseleave', () => {
    pointer.inside = false;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (CLICK_COMMANDS[e.button]) downAt[e.button] = { x: e.clientX, y: e.clientY };
    if (e.button !== 0) return;
    // Chuột trái: nhấn trên đất trống là đi ngay (giữ thì đi theo con trỏ); trúng thực thể thì main.js bỏ qua,
    // đợi thả chuột (SELECT) như cũ
    const rect = canvas.getBoundingClientRect();
    pointer.leftHeld = true;
    commands.push({
      type: 'MOVE_PRESS',
      ndcX: ((e.clientX - rect.left) / rect.width) * 2 - 1,
      ndcY: -((e.clientY - rect.top) / rect.height) * 2 + 1,
    });
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) pointer.leftHeld = false;
    const start = downAt[e.button];
    if (!CLICK_COMMANDS[e.button] || !start) return;
    delete downAt[e.button];
    const moved = Math.hypot(e.clientX - start.x, e.clientY - start.y);
    if (moved > SELECTION.clickMaxMovePx || e.target !== canvas) return;
    const rect = canvas.getBoundingClientRect();
    commands.push({
      type: CLICK_COMMANDS[e.button],
      ndcX: ((e.clientX - rect.left) / rect.width) * 2 - 1,
      ndcY: -((e.clientY - rect.top) / rect.height) * 2 + 1,
    });
  });

  window.addEventListener('keydown', (e) => {
    if (!boundCodes.has(e.code)) return;
    if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return; // đang gõ Save Code
    e.preventDefault(); // F3 = tìm trang, mũi tên/Space = cuộn trang
    if (!e.repeat) pressedThisFrame.add(e.code);
    if (!e.repeat && KEYBINDS.horn.includes(e.code)) commands.push({ type: 'HORN' }); // lệnh gameplay rời rạc
    if (!e.repeat && KEYBINDS.stance.includes(e.code)) commands.push({ type: 'SET_SQUAD_STANCE', stance: 'TOGGLE' });
    // Cổ Vật: lướt kèm vị trí chuột (main.js đổi ra điểm trên mặt đất để lấy hướng khi không giữ WASD)
    if (!e.repeat && KEYBINDS.dash.includes(e.code)) {
      commands.push(pointer.inside ? { type: 'DASH', ndcX: pointer.ndcX, ndcY: pointer.ndcY } : { type: 'DASH' });
    }
    if (!e.repeat && KEYBINDS.totem.includes(e.code)) commands.push({ type: 'TOTEM' });
    held.add(e.code);
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => {
    held.clear();
    middleDown = false;
    pointer.leftHeld = false;
    for (const b of Object.keys(downAt)) delete downAt[b];
  });

  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      if (e.deltaY !== 0) wheelSteps += Math.sign(e.deltaY);
    },
    { passive: false },
  );
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 1) {
      e.preventDefault(); // chặn autoscroll của chuột giữa
      middleDown = true;
    }
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 1) middleDown = false;
  });
  window.addEventListener('mousemove', (e) => {
    if (middleDown) dragX += e.movementX;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

export function isHeld(action) {
  return KEYBINDS[action].some((code) => held.has(code));
}

export function wasPressed(action) {
  return KEYBINDS[action].some((code) => pressedThisFrame.has(code));
}

// x: phải(+)/trái(-), y: lên màn hình(+)/xuống(-). Đã chuẩn hóa độ dài <= 1.
export function getMoveAxis() {
  let x = 0;
  let y = 0;
  if (isHeld('moveRight')) x += 1;
  if (isHeld('moveLeft')) x -= 1;
  if (isHeld('moveUp')) y += 1;
  if (isHeld('moveDown')) y -= 1;
  const len = Math.hypot(x, y);
  return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
}

export function consumeWheel() {
  const v = wheelSteps;
  wheelSteps = 0;
  return v;
}

export function consumeDragX() {
  const v = dragX;
  dragX = 0;
  return v;
}

export function endInputFrame() {
  pressedThisFrame.clear();
}
