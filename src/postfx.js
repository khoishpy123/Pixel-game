// Hậu kỳ (sau 1.2): EffectComposer → RenderPass → bloom → tilt-shift (2 lượt) → OutputPass.
// Chỉ main.js gọi. Không đọc / ghi state — chỉ đổi cách vẽ khung hình. Kiểu hậu kỳ do quality.js giữ ('off' | 'smooth' |
// 'pixel', mức Nhẹ luôn tắt); tắt thì main.js vẽ thẳng renderer.render như trước, không tốn gì thêm.
//  - smooth: UnrealBloomPass nguyên bản (quầng mượt kiểu HD-2D).
//  - pixel: cùng các mức mờ của UnrealBloomPass nhưng lúc cộng vào ảnh thì lấy mẫu theo ô cellPx, lượng tử thành vài bậc
//    và ghép mép bằng lốm đốm Bayer 4×4 — cùng kiểu vũng sáng mặt đất / quầng pixelfx, không có dải màu mượt.
// Ngưỡng bloom ≥ 1: chỉ màu "vượt trắng" tỏa quầng — điểm ảnh tinh thể (sprites.js setSpriteGlowBoost), đạn phép,
// đom đóm, lớp đèn lồng / lửa lò ban đêm.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GRAPHICS } from './config.js';
import { setSpriteGlowBoost } from './sprites.js';

const POST = GRAPHICS.postProcessing;

// Bloom tính ở độ phân giải thấp hơn màn hình (resolutionScale) — quầng vốn đã mờ, máy yếu đỡ tốn
class ScaledBloomPass extends UnrealBloomPass {
  setSize(width, height) {
    super.setSize(Math.max(2, Math.round(width * POST.bloom.resolutionScale)), Math.max(2, Math.round(height * POST.bloom.resolutionScale)));
  }
}

const HIGH_PASS_FRAGMENT = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform vec3 defaultColor;
  uniform float defaultOpacity;
  uniform float luminosityThreshold;
  uniform float smoothWidth;
  varying vec2 vUv;
  void main() {
    vec4 texel = texture2D(tDiffuse, vUv);
    float v = max(texel.r, max(texel.g, texel.b));
    float alpha = smoothstep(luminosityThreshold, luminosityThreshold + smoothWidth, v);
    gl_FragColor = mix(vec4(defaultColor, defaultOpacity), texel, alpha);
  }
`;

const PIXEL_BLEND_FRAGMENT = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform float opacity;
  uniform float uCell;
  uniform float uBands;
  uniform vec2 uScreen;
  uniform float uFull;
  uniform float uPeak;
  uniform float uEdge;
  uniform float uCut;
  varying vec2 vUv;
  const float BAYER[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
  void main() {
    vec2 cell = floor(gl_FragCoord.xy / uCell);
    vec3 b = texture2D(tDiffuse, (cell + 0.5) * uCell / uScreen).rgb * opacity; // cả ô cùng một màu
    float m = max(b.r, max(b.g, b.b));
    float x = min(m / uFull, 1.0) * uBands; // bậc 1..uBands
    if (x < uCut) discard; // đuôi quầng quá mỏng: bỏ hẳn, không rải chấm lưa thưa
    float th = (BAYER[int(mod(cell.x, 4.0)) + int(mod(cell.y, 4.0)) * 4] + 0.5) / 16.0;
    // như vũng sáng mặt đất: mỗi bậc đặc, dải mép dưới (rộng uEdge) lốm đốm rơi xuống bậc thấp hơn
    float f = clamp((uEdge - fract(x)) / uEdge, 0.0, 1.0);
    float level = min(floor(x) + 1.0 - step(th, f), uBands);
    if (level <= 0.0) discard;
    gl_FragColor = vec4(b / m * level / uBands * uPeak, 1.0);
  }
`;

// Tilt-shift dọc màn hình: giữa sắc nét, mờ dần về mép trên (top) / dưới (bottom). Tách 2 lượt ngang / dọc, 9 mẫu.
const TILT_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uDir: { value: new THREE.Vector2(1, 0) },
    uTexel: { value: new THREE.Vector2(1, 1) },
    uTop: { value: POST.tiltShift.top },
    uBottom: { value: POST.tiltShift.bottom },
    uRadius: { value: POST.tiltShift.maxRadiusPx },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uDir;
    uniform vec2 uTexel;
    uniform float uTop;
    uniform float uBottom;
    uniform float uRadius;
    varying vec2 vUv;
    void main() {
      float f = max(clamp((vUv.y - (1.0 - uTop)) / uTop, 0.0, 1.0), clamp((uBottom - vUv.y) / uBottom, 0.0, 1.0));
      if (f <= 0.0) {
        gl_FragColor = texture2D(tDiffuse, vUv);
        return;
      }
      vec2 step = uDir * uTexel * uRadius * f * f / 4.0;
      vec4 c = texture2D(tDiffuse, vUv) * 0.2270270;
      c += (texture2D(tDiffuse, vUv + step) + texture2D(tDiffuse, vUv - step)) * 0.1945946;
      c += (texture2D(tDiffuse, vUv + 2.0 * step) + texture2D(tDiffuse, vUv - 2.0 * step)) * 0.1216216;
      c += (texture2D(tDiffuse, vUv + 3.0 * step) + texture2D(tDiffuse, vUv - 3.0 * step)) * 0.0540540;
      c += (texture2D(tDiffuse, vUv + 4.0 * step) + texture2D(tDiffuse, vUv - 4.0 * step)) * 0.0162162;
      gl_FragColor = c;
    }
  `,
};

let renderer = null;
let scene = null;
let camera = null;
let composer = null;
let bloom = null;
let smoothBlend = null;
let pixelBlend = null;
let tiltH = null;
let tiltV = null;
let mode = 'off';
let tilt = false;

export function initPostFx(r, s, c) {
  renderer = r;
  scene = s;
  camera = c;
  // Đếm draw call cho F3: composer gọi render nhiều lần mỗi frame → main.js tự reset đầu frame (resetRenderInfo)
  renderer.info.autoReset = false;
  composer = new EffectComposer(renderer); // render target HalfFloat: không vỡ dải màu tối trong sương
  composer.addPass(new RenderPass(scene, camera));
  const size = renderer.getSize(new THREE.Vector2());
  bloom = new ScaledBloomPass(size, POST.bloom.strength, POST.bloom.radius, POST.bloom.threshold);
  // Lọc sáng theo kênh mạnh nhất thay vì độ chói: tinh thể lam / ngọc tím có độ chói thấp vẫn vượt ngưỡng như tinh thể vàng.
  // Sprite thường bị kẹp dưới trắng (sprites.js) nên chỉ màu được đẩy sáng có chủ đích mới qua.
  bloom.materialHighPassFilter.fragmentShader = HIGH_PASS_FRAGMENT;
  bloom.materialHighPassFilter.needsUpdate = true;
  smoothBlend = bloom.blendMaterial;
  pixelBlend = new THREE.ShaderMaterial({
    // dùng chung object uniform tDiffuse / opacity của UnrealBloomPass (nó gán tDiffuse trước khi cộng vào ảnh)
    uniforms: Object.assign(bloom.copyUniforms, {
      uCell: { value: POST.pixelBloom.cellPx },
      uBands: { value: POST.pixelBloom.bands },
      uFull: { value: POST.pixelBloom.full },
      uPeak: { value: POST.pixelBloom.peak },
      uEdge: { value: POST.pixelBloom.edge },
      uCut: { value: POST.pixelBloom.cut },
      uScreen: { value: new THREE.Vector2(1, 1) },
    }),
    vertexShader: smoothBlend.vertexShader,
    fragmentShader: PIXEL_BLEND_FRAGMENT,
    blending: THREE.AdditiveBlending,
    depthTest: false,
    depthWrite: false,
    transparent: true,
  });
  composer.addPass(bloom);
  tiltH = new ShaderPass(TILT_SHADER);
  tiltV = new ShaderPass(TILT_SHADER);
  tiltV.uniforms.uDir.value.set(0, 1);
  composer.addPass(tiltH);
  composer.addPass(tiltV);
  composer.addPass(new OutputPass()); // tuyến tính → sRGB (như vẽ thẳng ra màn hình)
  resizePostFx();
}

// Đổi kiểu hậu kỳ (main.js gọi khi lựa chọn / mức đồ họa đổi). Shader của mọi material biên dịch lại 1 lần cho render
// target tuyến tính — chỉ xảy ra khi bấm nút trong menu.
export function setPostFx(nextMode, tiltOn) {
  mode = nextMode;
  tilt = tiltOn;
  setSpriteGlowBoost(mode === 'off' ? 0 : POST.glow.sprite);
  if (!composer) return;
  const pixel = mode === 'pixel';
  bloom.blendMaterial = pixel ? pixelBlend : smoothBlend;
  bloom.strength = pixel ? POST.pixelBloom.strength : POST.bloom.strength;
  tiltH.enabled = tilt;
  tiltV.enabled = tilt;
}

export function resizePostFx() {
  if (!composer) return;
  const pr = renderer.getPixelRatio();
  const size = renderer.getSize(new THREE.Vector2());
  composer.setPixelRatio(pr);
  composer.setSize(size.x, size.y);
  pixelBlend.uniforms.uScreen.value.set(size.x * pr, size.y * pr);
  pixelBlend.uniforms.uCell.value = Math.max(1, Math.round(POST.pixelBloom.cellPx * pr));
  for (const p of [tiltH, tiltV]) {
    p.uniforms.uTexel.value.set(1 / (size.x * pr), 1 / (size.y * pr));
    p.uniforms.uRadius.value = POST.tiltShift.maxRadiusPx * pr;
  }
}

// Biên dịch sẵn shader của cảnh cho render target tuyến tính (khác chương trình vẽ thẳng ra màn hình)
export function compilePostFx() {
  if (!composer) return;
  renderer.setRenderTarget(composer.readBuffer);
  renderer.compile(scene, camera);
  renderer.setRenderTarget(null);
}

export function resetRenderInfo() {
  renderer?.info.reset();
}

export function renderFrame(dt) {
  if (mode === 'off' || !composer) renderer.render(scene, camera);
  else composer.render(dt);
}
