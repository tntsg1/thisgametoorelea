// 大裂谷对地面的改动。主线程和 Worker 都会执行，必须是纯函数。
import { Surf, type TerrainPatch } from '../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../shared/noise.ts';
import type { GroundX } from '../../shared/terrain.ts';
import { canyon } from './canyon.ts';
import * as P from './plan.ts';

// ───────── 支谷、岩柱、门前台地、深渊 ─────────
const core: TerrainPatch = {
  id: 'rift:core', siteKey: P.SITE, order: 6, bounds: P.BOUNDS, deck: P.deck,
  apply(x, z, _c, g) {
    const q = g as GroundX & { detail?: number }, dt = q.detail ?? 4, e = Math.min(160, 4 + dt * 2.4), base = g.h, wet = g.water > g.h, h = P.height(x, z, base, e); P.toAxis(x, z); const a = Math.abs(P.AX.d), s = P.AX.s; let H = h;
    // 河心西移：原来的河道填成台地，新河道接上两端
    const wy = P.yardW(x, z), [rx, hw] = P.riverAt(z), lv = P.riverLv(z), d = Math.abs(x - rx) - hw; let water = g.water;
    if (wy > 0 && (x < -60 || s < 0)) {
      /* 沙滩和草跟着新河岸走，不留老河道的轮廓 */ { const q = d < 0 ? 0 : .9 * (1 - smooth(10 + 14 * Math.sin(z / 170), 62, d)); if (d < 62) { g.surf = Surf.Sand; g.surfW = mix(g.surfW, q, wy); } else if (x > rx) g.surfW *= 1 - .45 * wy; } g.veg = mix(g.veg, .26 * smooth(14, 80, d), wy);
      if (d < 0) { H = mix(H, Math.min(H, lv - .5 - Math.min(9, -d / 12)), wy); water = lv; } else { const bank = lv + .6 + Math.min(1, d / 170) * (P.YARD - lv - .6); if (x > rx) H = Math.max(Math.min(H, mix(base, Math.max(bank, H > P.YARD + 1 ? H : bank), wy)), mix(H, bank, wy)); else H = mix(H, Math.max(lv + .6 + d * .05, Math.min(base, lv + 1 + d * .3 + d * d * .004)), wy); if (wet) water = -Infinity; }
    } else if (H !== base && H > water) water = -Infinity;
    if (H > water && water > -1e8) { if (!wet || H > lv + .3) water = -Infinity; }
    // 谷底、阶地都由网格铺出来，同样高会互相穿插：地形沉到网格下面，格子越粗沉得越多
    if (s > 60 && s < P.END) { const k = smooth(60, 90, s) * (1 - smooth(P.END - 400, P.END, s)), w = s < P.CITY ? P.WALL - 4 : P.footA(s, P.AX.d < 0 ? -1 : 1) - 4; if (a < w) H -= Math.min(24, 1.6 + dt * .5) * k; }
    if (P.pit(x, z, e)) { H = P.DEEP - 30; q.sea = -1e5; water = -Infinity; }
    const inner = s > -120 && s < P.END && a < 1000, on = H !== base; g.h = H; g.water = water;
    if (!on) return; q.ridge = (q.ridge ?? 0) * .5; // 越往谷里切得深，越没有草；塬面上不变，免得留下直边
    const cut = s < P.CITY ? smooth(-420, -40, s) * (1 - smooth(930, 1400, a)) : smooth(3, 45, P.RIM - H) * (1 - smooth(900, 1500, a)); g.veg *= mix(mix(1, .35, 1 - smooth(1500, 3200, Math.max(a, s < 0 ? Math.abs(z) : 0))), .04, cut);
    // 崖脚的碎石坡
    if (x < 0 && s < 200) { const d = P.frontX(z) - P.frontW(z) - x; if (d > -30 && d < 130 && Math.abs(z) > 620 && Math.abs(z) < 2700) { const t = P.talus(Math.abs(z), Math.max(0, d), z < 0 ? -3 : 3); if (t > .6) { g.surf = Surf.Rubble; g.surfW = .75 * smooth(.6, 4, t); g.veg *= .3; return; } } }
    // 门两侧的岩柱：顶上和朝里的坡都是岩层，不是街面
    if (s > -120 && s < 112 && a > P.GATE.long - 10 && a < 1000) { const lo = smooth(4, 40, P.RIM - H); g.surf = Surf.Strata; g.surfW = mix(.28, 1, lo); q.wet = .5 + .22 * clamp((P.RIM - H) / 480); g.veg *= mix(.8, .1, lo); q.ridge = 0; }
    else if (inner && s < P.CITY + 200 && a < P.WALL) { g.surf = s < 40 ? Surf.Gravel : Surf.Concrete; g.surfW = .85; } else if (s < 0 && a < 900 && x > -1000) { g.surf = Surf.Gravel; g.surfW = .55 * (1 - smooth(420, 880, a)) * smooth(-1000, -600, x); } else if (cut > .02) { g.surf = Surf.Rock; g.surfW = .5 * cut; }
  },
};
import { craterPatch } from './crater.ts';
import { fortPatch } from './fort.ts';
import { roadPatch } from './track.ts';
export const patches: TerrainPatch[] = [canyon, core, fortPatch, roadPatch, craterPatch];
