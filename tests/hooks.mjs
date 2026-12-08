// Nạp trước khi chạy test (node --import ./tests/hooks.mjs --test tests/):
// thay src/sprites.js (cần Three.js, chỉ có trên trình duyệt) bằng bản giả để import được combat.js trong Node.
// Bản giả NÉM LỖI nếu bị gọi: mô phỏng (updateCombat / handleCommand) không được đụng tới mesh.
import { registerHooks } from 'node:module';

const SPRITES_STUB = `
const fail = (name) => () => { throw new Error('test: mô phỏng không được gọi ' + name + ' (mesh)'); };
export const createSpriteMesh = fail('createSpriteMesh');
export const releaseSpriteMesh = fail('releaseSpriteMesh');
export const getFrames = fail('getFrames');
`;

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.endsWith('/sprites.js')) {
      return { url: `data:text/javascript,${encodeURIComponent(SPRITES_STUB)}`, shortCircuit: true };
    }
    return next(specifier, context);
  },
});
