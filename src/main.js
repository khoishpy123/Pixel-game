// Entry point: renderer, camera rig, game loop, nối các module.
import * as THREE from 'three';
import { CAMERA, LOOP, ENTITIES, SQUAD, SAVE, MAP, RING, UNIT_NAMES } from './config.js';
import { freeSpotOnSide } from './terrain.js';
import { createNewGame, findEntity, moveTarget, hasUnitName } from './state.js';
import {
  initInput, isHeld, wasPressed, getMoveAxis, consumeWheel, consumeDragX, endInputFrame, getPointer,
} from './input.js';
import { updateBillboards, isOpaqueAt } from './sprites.js';
import {
  createWorld,
  updateWorld,
  getSelectableMeshes as worldSelectables,
  getGroundMesh,
  showClickPing,
  getFogClear,
  applyGraphicsQuality,
} from './world.js';
import { handleEconomyCommand, updateEconomy, updateBuildPreview } from './economy.js';
import {
  createUnits,
  updateCombat,
  syncUnitMeshes,
  handleCommand as combatCommand,
  getSelectableMeshes as combatSelectables,
} from './combat.js';
import {
  initUI, toggleDebug, toggleBuildMenu, closeBuildMenu, isBuildMenuOpen, isSavePanelOpen, closeSavePanel, updateUI, updateSafeUI,
  toggleHud, setHelpHeld, isHelpOpen, closeHelp,
  showRecovery, showOtherTab, updateNameLabels, getAlwaysShowNames, toggleAlwaysShowNames,
} from './ui.js';
import { runMainMenu, initPauseMenu, isPaused, openPause, pauseBack, quitFailed } from './menu.js';
import { initFx, handleFxEvents, updateFx, getTimeScale, getShakeOffset } from './fx.js';
import { initAudio, updateMusic, cycleAudioMode } from './audio.js';
import { updateRaid } from './raid.js';
import { secondsToNextPhase, dayNightEvent } from './daynight.js';
import { stressSceneFromUrl, setupStress, updateStress } from './stress.js';
import { getQuality, isLightQuality, pixelRatioFor, activePostFx, getTiltShiftChoice } from './quality.js';
import { initPostFx, setPostFx, resizePostFx, compilePostFx, renderFrame, resetRenderInfo } from './postfx.js';
import {
  loadGame, autoSave, saveGame, exportCode, importCode, deleteSave, restoreBackup, getBackupInfo, rotateBackup,
  acquireTabLock, setSaveGate, resumeSlot, setActiveSlot, forgetActiveSlot, saveAndClose,
} from './storage.js';

// ---------- Renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: false });
let appliedQuality = getQuality(); // mức đồ họa đang áp (quality.js, M6 đợt 6E)
renderer.setPixelRatio(pixelRatioFor(appliedQuality, window.devicePixelRatio));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap; // PCFSoftShadowMap đã bị bỏ từ Three.js 0.187
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();

// ---------- Camera rig: node yaw (trục Y) → camera con nghiêng cố định ----------
const camera = new THREE.PerspectiveCamera(CAMERA.fov, window.innerWidth / window.innerHeight, 0.1, 200);
// Hậu kỳ (sau 1.2, postfx.js): composer dựng sẵn, chỉ dùng khi kiểu hậu kỳ khác 'off'
initPostFx(renderer, scene, camera);
let appliedPost = null; // 'kiểu|tilt' đang áp
const rig = new THREE.Object3D();
rig.add(camera);
scene.add(rig);
const pitch = THREE.MathUtils.degToRad(CAMERA.pitchDeg);
camera.rotation.x = -pitch;
let viewDistance = CAMERA.distance;

function placeCamera(distance) {
  camera.position.set(0, Math.sin(pitch) * distance, Math.cos(pitch) * distance);
}

// ---------- Chế độ khôi phục: đọc save lỗi hoặc game gặp lỗi ----------
// Ngừng mô phỏng và tự lưu (cổng ghi 'hold'), bản lưu giữ nguyên; chỉ còn xử lý lệnh lưu (khôi phục / ván mới / nhập / xuất).
let recovery = null; // { reason: 'loadFailed' | 'crashed', detail }

function enterRecovery(reason, err) {
  if (recovery) return;
  console.error(reason === 'loadFailed' ? 'Không đọc được bản lưu' : 'Game gặp lỗi, dừng mô phỏng', err);
  recovery = { reason, detail: err?.message ?? String(err) };
  setSaveGate('hold');
  getBackupInfo().then(
    (backup) => showRecovery(state, recovery, backup),
    () => showRecovery(state, recovery, null),
  );
}

// ---------- Game: chọn ô lưu (màn hình chính), tải bản lưu (IndexedDB) nếu có, không thì ván mới ----------
let state = null;
let bootEvent = null;
let loadError = null;
const tabOwner = await acquireTabLock(); // tab khác đang chơi → tab này chỉ xem, không ghi
if (!tabOwner) setSaveGate('readOnly');
// Trang tải lại khi đang chơi (nhập save, khôi phục…) → vào thẳng ô cũ; không thì hiện màn hình chính
let slot = resumeSlot();
let freshGame = false;
if (slot === null) ({ slot, fresh: freshGame } = await runMainMenu({ readOnly: !tabOwner }));
setActiveSlot(slot);
try {
  state = freshGame ? null : await loadGame();
  if (state) bootEvent = { type: 'gameLoaded', slot };
} catch (err) {
  loadError = err;
  setSaveGate('hold'); // không để ván mới trong bộ nhớ ghi đè bản lưu đọc lỗi
}
state ??= createNewGame();
if (bootEvent) state.events.push(bootEvent);
// Cảnh thử tải (?saveDb=tên&stress=raid|challenge): dựng ngay trên ván vừa vào, F3 xem FPS
const stressScene = loadError ? null : stressSceneFromUrl(location.search);
if (stressScene) setupStress(state, stressScene);
initInput(renderer.domElement, state.commands);
initUI(state, slot);
initPauseMenu(state);
try {
  createWorld(scene, state);
  createUnits(scene, state);
  initFx(scene);
  initAudio();
  rig.position.set(state.chief.x, 0, state.chief.z);
  placeCamera(viewDistance);
  // Mức đồ họa có thể vừa đổi ở màn hình chính (trước khi dựng thế giới): áp đúng mức hiện tại trước khi biên dịch sẵn
  appliedQuality = getQuality();
  renderer.setPixelRatio(pixelRatioFor(appliedQuality, window.devicePixelRatio));
  renderer.setSize(window.innerWidth, window.innerHeight);
  applyGraphicsQuality(isLightQuality(appliedQuality));
  resizePostFx();
  syncPostFx();
  // Biên dịch sẵn mọi shader, kể cả mesh đang ẩn (đom đóm, hiệu ứng pixelfx, sương / cỏ khi ở mức Nhẹ) → không giật
  // khung hình lần đầu chúng hiện ra (vd. lúc đêm xuống)
  rig.updateMatrixWorld(true);
  renderer.compile(scene, camera);
  compilePostFx();
} catch (err) {
  enterRecovery('crashed', err);
}
if (loadError) {
  recovery = null; // lỗi đọc save được ưu tiên báo hơn lỗi dựng thế giới phát sinh sau đó
  enterRecovery('loadFailed', loadError);
}
if (!tabOwner) showOtherTab(state);
else if (!bootEvent && !recovery && !stressScene) openPause('guide'); // ván mới: mở hướng dẫn 1 lần (game dừng tới khi bấm Vào chơi)

function updateCameraControls(dt) {
  const cam = state.camera;
  if (isHeld('rotateLeft')) cam.yaw += CAMERA.rotateSpeed * dt;
  if (isHeld('rotateRight')) cam.yaw -= CAMERA.rotateSpeed * dt;
  cam.yaw -= consumeDragX() * CAMERA.dragSensitivity;

  const wheel = consumeWheel();
  if (wheel !== 0) {
    cam.distance = THREE.MathUtils.clamp(cam.distance + wheel * CAMERA.zoomStep, CAMERA.minDistance, CAMERA.maxDistance);
  }
}

// ---------- Lệnh rời rạc (state.commands) ----------
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();

// Ưu tiên 1: thực thể (bỏ qua pixel trong suốt; xét cả sprite vũ khí con). Ưu tiên 2: mặt đất.
// Trả về { entityId } hoặc { groundPoint } hoặc null — dùng chung cho chuột trái và chuột phải.
function pick(ndcX, ndcY) {
  ndc.set(ndcX, ndcY);
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects([...worldSelectables(), ...combatSelectables()], true);
  const hit = hits.find((h) => h.object.visible && isOpaqueAt(h.object, h.uv));
  if (hit) return { entityId: hit.object.userData.entityId };
  const groundHit = raycaster.intersectObject(getGroundMesh(), false)[0];
  return groundHit ? { groundPoint: groundHit.point } : null;
}

function groundPointAt(ndcX, ndcY) {
  ndc.set(ndcX, ndcY);
  raycaster.setFromCamera(ndc, camera);
  return raycaster.intersectObject(getGroundMesh(), false)[0]?.point ?? null;
}

// Chuột trái nhấn xuống (trước SELECT lúc thả): trúng đất trống → Trưởng làng đi tới đó, giữ chuột thì đích bám
// con trỏ (updatePointerFollow). Trúng thực thể / đang đặt công trình → không đi, để SELECT xử lý như cũ.
function handleMovePress(cmd) {
  if (state.buildMode) return;
  const result = pick(cmd.ndcX, cmd.ndcY);
  if (!result?.groundPoint) return;
  const p = result.groundPoint;
  showClickPing(p, 'move');
  if (state.chief.status !== 'ALIVE') return;
  state.cameraFocus = null; // đang xem xa bằng radar → camera về bám Trưởng làng như khi đi WASD
  const q = mouseGoal(p);
  state.chiefMoveTarget = moveTarget(q.x, q.z, { follow: true });
}

// Đang giữ chuột trái sau khi nhấn trên đất: đích đi bám theo con trỏ. Thả chuột → bỏ cờ follow (tới đích thì dừng).
// WASD / Q / ngất / bắt đầu kênh xóa đích → thôi bám, kể cả khi vẫn giữ chuột.
function updatePointerFollow() {
  const t = state.chiefMoveTarget;
  if (!t?.follow) return;
  const ptr = getPointer();
  if (!ptr.leftHeld) {
    t.follow = false;
    return;
  }
  const p = ptr.inside ? groundPointAt(ptr.ndcX, ptr.ndcY) : null;
  if (!p) return;
  const q = mouseGoal(p);
  t.x = q.x;
  t.z = q.z;
}

// Điểm trên đất → đích đi: trong bản đồ, bấm trúng vách đá thì lùi về phía Trưởng làng đang đứng
function mouseGoal(p) {
  const lim = MAP.halfSize;
  const c = state.chief;
  return freeSpotOnSide(
    THREE.MathUtils.clamp(p.x, -lim, lim), THREE.MathUtils.clamp(p.z, -lim, lim), Math.hypot(c.x, c.z) < RING.radius,
  );
}

function handleSelect(cmd) {
  // Đang đặt công trình: chuột trái = xây tại ô dưới con trỏ
  if (state.buildMode) {
    const p = groundPointAt(cmd.ndcX, cmd.ndcY);
    if (p) state.commands.push({ type: 'BUILD', building: state.buildMode.type, x: p.x, z: p.z });
    return;
  }
  const result = pick(cmd.ndcX, cmd.ndcY);
  state.selectedEntityId = result?.entityId ?? null; // đất trống: bỏ chọn (vòng ping + đi đã làm lúc nhấn, MOVE_PRESS)
  // Chuột trái vào điểm khai thác: chọn + bắt đầu khai thác (docs/gameplay.md › Điều khiển)
  const entity = findEntity(state, result?.entityId);
  if (entity && ENTITIES[entity.type].kind === 'node') state.commands.push({ type: 'HARVEST', id: entity.id });
}

// Chuột phải lên quái → mục tiêu ưu tiên cho cả đội; lên chỗ khác → bỏ mục tiêu ưu tiên.
function handleTarget(cmd) {
  if (state.buildMode) {
    state.commands.push({ type: 'BUILD_CANCEL' }); // chuột phải khi đang đặt = hủy
    return;
  }
  const result = pick(cmd.ndcX, cmd.ndcY);
  const entity = findEntity(state, result?.entityId);
  if (entity && ENTITIES[entity.type].kind === 'monster' && entity.status === 'ALIVE') {
    const c = state.chief;
    if (c.status !== 'ALIVE') return;
    if (Math.hypot(entity.x - c.x, entity.z - c.z) > SQUAD.priorityClickRange) {
      state.events.push({ type: 'priorityTooFar', id: entity.id }); // không đặt vòng cam
      return;
    }
    state.priorityTargetId = entity.id;
    state.events.push({ type: 'priority', id: entity.id });
    return;
  }
  state.priorityTargetId = null;
  // Đang Trấn giữ: chuột phải lên mặt đất (kể cả trúng công trình) = dời điểm neo; combat.js kiểm tra tầm 14 m
  const ground = state.squadStance === 'HOLD' ? (result?.groundPoint ?? groundPointAt(cmd.ndcX, cmd.ndcY)) : result?.groundPoint;
  if (state.squadStance === 'HOLD' && ground) state.commands.push({ type: 'SET_HOLD_ANCHOR', x: ground.x, z: ground.z });
  if (ground) showClickPing(ground);
}

// Lưu game bất đồng bộ: kết quả báo lại qua state.events (saveCode / importFailed). Nạp save / ván mới thì tải lại trang.
function handleSaveCommand(cmd) {
  const fail = (type) => (err) => {
    console.warn(type, err);
    state.events.push({ type, reason: err?.reason ?? 'write' });
  };
  if (cmd.type === 'EXPORT_SAVE') {
    // Đang khôi phục thì state trong bộ nhớ là ván tạm / ván vừa lỗi, không phải tiến trình thật → không xuất
    if (recovery) return fail('exportFailed')({ reason: 'recovery' });
    exportCode(state).then((code) => state.events.push({ type: 'saveCode', code }), fail('exportFailed'));
  } else if (cmd.type === 'IMPORT_SAVE') {
    importCode(cmd.code).then(() => location.reload(), fail('importFailed'));
  } else if (cmd.type === 'NEW_GAME') {
    deleteSave().then(() => location.reload(), fail('newGameFailed'));
  } else if (cmd.type === 'RESTORE_BACKUP') {
    restoreBackup().then(() => location.reload(), fail('restoreFailed'));
  } else if (cmd.type === 'BACKUP_INFO') {
    getBackupInfo().then((backup) => state.events.push({ type: 'backupInfo', backup }), fail('restoreFailed'));
  } else if (cmd.type === 'QUIT_TO_MENU') {
    // Lưu lần cuối rồi tải lại trang không kèm ô đang chơi → màn hình chính. Save lỗi / tab chỉ xem: không ghi gì.
    saveAndClose(state).then(
      () => {
        forgetActiveSlot();
        location.reload();
      },
      (err) => {
        quitFailed();
        state.events.push({ type: 'saveFailed', reason: err?.reason ?? 'write', detail: err?.message });
      },
    );
  }
}
const SAVE_COMMANDS = new Set(['EXPORT_SAVE', 'IMPORT_SAVE', 'NEW_GAME', 'RESTORE_BACKUP', 'BACKUP_INFO', 'QUIT_TO_MENU']);

// Bấm / kéo trên radar (minimap.js): camera lướt tới điểm đó, giữ ở đó tới khi Trưởng làng đi (WASD)
function handleRadarFocus(cmd) {
  if (!Number.isFinite(cmd.x) || !Number.isFinite(cmd.z)) return;
  const lim = MAP.halfSize;
  state.cameraFocus = { x: THREE.MathUtils.clamp(cmd.x, -lim, lim), z: THREE.MathUtils.clamp(cmd.z, -lim, lim) };
}

// Bấm tên trong ngăn kéo Nhân lực (ui.js): camera xem xa bám theo người đó + mở thẻ; đi WASD thì về Trưởng làng
function handleFocusUnit(cmd) {
  const e = findEntity(state, cmd.id);
  if (!e || !hasUnitName(e)) return;
  state.cameraFocus = { x: e.x, z: e.z, followId: e.id };
  state.selectedEntityId = e.id;
}

// Xem xa đang bám theo một người (FOCUS_UNIT): cập nhật điểm nhìn theo vị trí của họ; mất người đó thì đứng yên tại chỗ
function updateFocusFollow() {
  const f = state.cameraFocus;
  if (!f?.followId) return;
  const e = findEntity(state, f.followId);
  if (!e) {
    f.followId = null;
    return;
  }
  f.x = e.x;
  f.z = e.z;
}

// ---------- Nhãn tên trên đầu dân / lính (rê chuột, hoặc luôn hiện — phím N / Cài đặt) ----------
let hoverTimer = 0;
let hoverId = null;
const labelPos = new THREE.Vector3();

// Dò con trỏ UNIT_NAMES.label.hoverHz lần/giây (raycast như khi bấm chọn, bỏ pixel trong suốt)
function updateHover(rawDt) {
  hoverTimer -= rawDt;
  if (hoverTimer > 0) return;
  hoverTimer = 1 / UNIT_NAMES.label.hoverHz;
  const ptr = getPointer();
  if (!ptr.inside || state.buildMode) {
    hoverId = null;
    return;
  }
  const id = pick(ptr.ndcX, ptr.ndcY)?.entityId;
  hoverId = hasUnitName(findEntity(state, id)) ? id : null;
}

// Vị trí màn hình (px) của các nhãn cần hiện → ui.js vẽ (ui.js không giữ camera)
function nameLabels() {
  const always = getAlwaysShowNames();
  const out = [];
  if (!always && !hoverId) return out;
  const w = window.innerWidth;
  const h = window.innerHeight;
  for (const e of state.entities) {
    if (!e.name || e.status === 'DEAD') continue;
    const hovered = e.id === hoverId;
    if (!always && !hovered) continue;
    const above = e.carryAmount > 0 ? UNIT_NAMES.label.carryHeight : UNIT_NAMES.label.height;
    labelPos.set(e.x, above, e.z).project(camera);
    if (labelPos.z > 1 || Math.abs(labelPos.x) > 1.05 || Math.abs(labelPos.y) > 1.05) continue; // ngoài khung hình
    out.push({ id: e.id, name: e.name, x: ((labelPos.x + 1) / 2) * w, y: ((1 - labelPos.y) / 2) * h, hovered });
  }
  return out;
}

function processCommands() {
  for (const cmd of state.commands) {
    if (cmd.type === 'MOVE_PRESS') handleMovePress(cmd);
    else if (cmd.type === 'SELECT') handleSelect(cmd);
    else if (cmd.type === 'RADAR_FOCUS') handleRadarFocus(cmd);
    else if (cmd.type === 'FOCUS_UNIT') handleFocusUnit(cmd);
    else if (cmd.type === 'TARGET') handleTarget(cmd);
    else if (SAVE_COMMANDS.has(cmd.type)) handleSaveCommand(cmd);
    else {
      if (cmd.type === 'DASH' && Number.isFinite(cmd.ndcX)) {
        const p = groundPointAt(cmd.ndcX, cmd.ndcY); // hướng chuột trên mặt đất (combat.js chỉ dùng khi không giữ WASD)
        if (p) Object.assign(cmd, { aimX: p.x, aimZ: p.z });
      }
      combatCommand(state, cmd); // HORN, REVIVE, SET_SQUAD_STANCE, SET_HOLD_ANCHOR, DASH, TOTEM
      handleEconomyCommand(state, cmd); // HARVEST, BUILD_TOWER, OPEN_CAGE, OPEN_CHEST, RESTORE_RUIN, COLLECT_PRODUCE, ASSIGN/UNASSIGN_WORKER, BUILD_MODE, BUILD, BUILD_CANCEL, FORGE_WEAPON, FORGE_CLOAK, FORGE_RELIC, CRAFT, RECRUIT, UPGRADE_STAR, SET_SQUAD
    }
  }
  state.commands.length = 0;
}

// Bước mô phỏng gameplay (không render) — dùng cho cả vòng lặp lẫn kiểm thử.
function simulate(gameDt, axis) {
  state.time += gameDt;
  updateCombat(state, gameDt, axis);
  updateEconomy(state, gameDt);
  updateRaid(state, gameDt);
  updateWorld(state, gameDt);
}

function updateCameraRig(dt) {
  const follow = 1 - Math.exp(-CAMERA.followLerp * dt);
  updateFocusFollow();
  const target = state.cameraFocus ?? state.chief; // đang xem xa bằng radar thì lướt tới chỗ đó
  rig.position.x += (target.x - rig.position.x) * follow;
  rig.position.z += (target.z - rig.position.z) * follow;
  rig.rotation.y = state.camera.yaw;

  viewDistance += (state.camera.distance - viewDistance) * (1 - Math.exp(-CAMERA.zoomLerp * dt));
  placeCamera(viewDistance);
  updateCameraView();
}

// Tâm rig + 4 góc màn hình chiếu xuống mặt đất y = 0 → state.cameraView (radar vẽ khung nhìn, world.js đặt nắng)
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const viewHit = new THREE.Vector3();
const VIEW_CORNERS = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
function updateCameraView() {
  rig.updateMatrixWorld(true);
  const view = (state.cameraView ??= { cx: 0, cz: 0, corners: VIEW_CORNERS.map(() => ({ x: 0, z: 0 })) });
  view.cx = rig.position.x;
  view.cz = rig.position.z;
  VIEW_CORNERS.forEach(([nx, ny], i) => {
    ndc.set(nx, ny);
    raycaster.setFromCamera(ndc, camera);
    if (raycaster.ray.intersectPlane(groundPlane, viewHit)) {
      view.corners[i].x = viewHit.x;
      view.corners[i].z = viewHit.z;
    }
  });
}

// Chế độ khôi phục: không mô phỏng, không render, không tự lưu — chỉ lệnh lưu và thông báo
function safeFrame(rawDt) {
  for (const cmd of state.commands) if (SAVE_COMMANDS.has(cmd.type)) handleSaveCommand(cmd);
  state.commands.length = 0;
  updateSafeUI(state, rawDt);
  state.events.length = 0;
  endInputFrame();
}

let last = performance.now();
let healthyTime = 0; // giây chạy liền không lỗi → đủ SAVE.backupHealthySeconds thì chép bản dự phòng
let backupRotated = false;
function frame(now) {
  requestAnimationFrame(frame); // đặt trước: một lỗi trong frame không làm dừng vòng lặp
  // Mốc rAF của frame đầu có thể sớm hơn performance.now() lúc khởi tạo `last` → kẹp ≥ 0 (không lùi giờ game / đồng hồ tự lưu)
  const rawDt = Math.max(0, (now - last) / 1000);
  last = now;
  if (recovery) {
    safeFrame(rawDt);
    return;
  }
  try {
    runFrame(rawDt);
  } catch (err) {
    enterRecovery('crashed', err);
    return;
  }
  healthyTime += rawDt;
  if (!backupRotated && healthyTime >= SAVE.backupHealthySeconds) {
    backupRotated = true;
    rotateBackup().catch((err) => console.warn('Không chép được bản dự phòng', err));
  }
}

// Debug (F4): tua giờ game tới buổi kế tiếp của chu kỳ ngày đêm
function skipToNextPhase() {
  const prev = state.time;
  state.time += secondsToNextPhase(state.time);
  const ev = dayNightEvent(prev, state.time);
  if (ev) state.events.push(ev);
}

// Esc: đóng bảng lưu đang mở → đóng bảng phím tắt [?] → hủy xây → mở / lùi menu tạm dừng
function handleEscape() {
  if (isSavePanelOpen()) closeSavePanel();
  else if (isHelpOpen() && !isPaused()) closeHelp();
  else if (isPaused()) pauseBack();
  else if (state.buildMode || isBuildMenuOpen()) {
    state.commands.push({ type: 'BUILD_CANCEL' });
    closeBuildMenu();
  } else openPause();
}

// Mức đồ họa đổi (nút trong Cài đặt): áp ngay, cả lúc đang tạm dừng. Shader có đèn biên dịch lại 1 lần ở frame sau.
function syncQuality() {
  const q = getQuality();
  if (q === appliedQuality) return;
  appliedQuality = q;
  renderer.setPixelRatio(pixelRatioFor(q, window.devicePixelRatio));
  renderer.setSize(window.innerWidth, window.innerHeight);
  resizePostFx();
  applyGraphicsQuality(isLightQuality(q));
}

// Kiểu hậu kỳ / tilt-shift đổi (nút trong Cài đặt, hoặc mức Nhẹ tắt hậu kỳ)
function syncPostFx() {
  const mode = activePostFx(appliedQuality);
  const tilt = getTiltShiftChoice();
  const key = `${mode}|${tilt}`;
  if (key === appliedPost) return;
  appliedPost = key;
  setPostFx(mode, tilt);
}

// Tạm dừng: không mô phỏng, không nhận lệnh gameplay (Space, chuột lên canvas); vẫn render, UI, nhạc và lệnh lưu.
// Tự lưu định kỳ không chạy (ván không đổi); sự kiện cột mốc vẫn được lưu.
function pausedFrame(rawDt) {
  for (const cmd of state.commands) if (SAVE_COMMANDS.has(cmd.type)) handleSaveCommand(cmd);
  state.commands.length = 0;
  consumeWheel(); // không dồn lăn chuột / kéo xoay tới lúc chơi tiếp
  consumeDragX();
  updateMusic(state, rawDt);
  resetRenderInfo();
  renderFrame(rawDt);
  updateUI(state, rawDt, renderer.info);
  autoSave(state, 0);
  state.events.length = 0;
  endInputFrame();
}

function runFrame(rawDt) {
  if (wasPressed('cancel')) handleEscape();
  if (wasPressed('debug')) toggleDebug();
  if (wasPressed('hud')) toggleHud();
  if (wasPressed('names')) state.events.push({ type: 'namesMode', always: toggleAlwaysShowNames() }); // ui.js báo
  setHelpHeld(isHeld('help') && !isPaused()); // giữ Tab: bảng phím tắt
  if (wasPressed('audio')) state.events.push({ type: 'audioMode', mode: cycleAudioMode() }); // ui.js báo chế độ mới
  syncQuality();
  syncPostFx();
  if (isPaused()) {
    pausedFrame(rawDt);
    return;
  }
  const dt = Math.min(rawDt, LOOP.maxDt);
  const gameDt = dt * getTimeScale(); // hit-stop: gameplay đứng yên, render/UI vẫn chạy

  if (wasPressed('skipTime')) skipToNextPhase();
  if (wasPressed('build')) toggleBuildMenu(state);
  processCommands(); // raycast theo đúng khung hình người chơi vừa nhìn thấy
  updatePointerFollow();
  if (state.buildMode) {
    const ptr = getPointer();
    const p = ptr.inside ? groundPointAt(ptr.ndcX, ptr.ndcY) : null;
    updateBuildPreview(state, p ? p.x : null, p ? p.z : null);
  }
  updateCameraControls(dt);
  if (stressScene) updateStress(state);

  const axis = getMoveAxis();
  if (axis.x !== 0 || axis.y !== 0) state.cameraFocus = null; // Trưởng làng đi → camera về bám theo
  simulate(gameDt, axis);

  handleFxEvents(state);
  syncUnitMeshes(state, gameDt, dt);
  updateFx(state, gameDt, dt);
  updateMusic(state, rawDt); // giữ nhạc chiến đấu theo giờ thật
  updateCameraRig(dt);
  camera.position.add(getShakeOffset());
  updateBillboards(state.camera.yaw);
  resetRenderInfo();
  renderFrame(dt);
  updateHover(rawDt);
  updateNameLabels(nameLabels());

  updateUI(state, rawDt, renderer.info);
  autoSave(state, rawDt); // cột mốc trong state.events → lưu ngay; không thì mỗi 60 giây (giờ thật, không kẹp)
  state.events.length = 0; // xả sự kiện sau khi mọi module (combat anim, fx, ui) đã đọc
  endInputFrame();
}
requestAnimationFrame(frame);

// Ẩn tab / đóng trang: lưu thêm 1 lần
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') saveGame(state);
});

window.addEventListener('resize', () => {
  if (window.innerWidth === 0 || window.innerHeight === 0) return; // cửa sổ bị ẩn/thu nhỏ — giữ kích thước cũ
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  resizePostFx();
});

// Chỉ để kiểm thử/debug trong console.
// step(n): chạy n bước mô phỏng 1/60 s ngay lập tức, trả về các sự kiện phát sinh.
function step(frames = 1, { dt = 1 / 60, axis = { x: 0, y: 0 } } = {}) {
  const collected = [];
  for (let i = 0; i < frames; i++) {
    processCommands();
    simulate(dt, axis);
    collected.push(...state.events);
    state.events.length = 0;
  }
  return collected;
}
window.__game = {
  state, renderer, camera, step, getTimeScale, getFogClear, saveGame: () => saveGame(state), getRecovery: () => recovery,
  slot, isPaused,
};
