// Bảng hiệu ứng pixel dùng trong game: tên (PIXEL_FX.kinds[*].module ở config.js) → module theo chuẩn pixelfx.
// Thuần JS (không Three.js) để test chạy trong Node được.
import * as hitSpark from '../vendor/pixelfx/fx/impacts/hit-spark.js';
import * as critHit from '../vendor/pixelfx/fx/impacts/crit-hit.js';
import * as poof from '../vendor/pixelfx/fx/spawn/poof.js';
import * as holyPillar from '../vendor/pixelfx/fx/holy/holy-pillar.js';
import * as fireflies from './night-fireflies.js';

export const MODULES = { hitSpark, critHit, poof, holyPillar, fireflies };
