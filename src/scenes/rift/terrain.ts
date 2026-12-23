// 大裂谷对地面的改动。主线程和 Worker 都会执行，必须是纯函数。
import { Surf, type Ground, type GroundOverlay, type TerrainPatch } from '../../../contracts/world.ts';
import line from '../../../world/rift.json';
import { site } from '../../shared/geo.ts';
import { MAT } from '../../shared/style.ts';
import { G, clamp, gnoise3, mix, rng, smooth } from '../../shared/noise.ts';
import type { GroundX } from '../../shared/terrain.ts';
import * as P from './plan.ts';

// ───────── 全程四百公里：岩层软硬相间，坡面成一级级的陡坎 ─────────
const WIDE = 15000, CELL = 1500; let pts: [number, number][] | undefined, box: [number, number, number, number] | undefined, field: Float32Array | undefined, fw = 0;
function setup() { const f = site(P.SITE); pts = (line as [number, number][]).map(q => f.fromLL(q[0], q[1])); const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]); box = [Math.min(...xs) - WIDE, Math.min(...zs) - WIDE, Math.max(...xs) + WIDE, Math.max(...zs) + WIDE]; }
/** 到谷底线的距离：粗格子里预先算好，再双线性插值 */
function off(x: number, z: number): number {
  const b = box!, p = pts!; if (!field) { fw = Math.ceil((b[2] - b[0]) / CELL) + 2; const fh = Math.ceil((b[3] - b[1]) / CELL) + 2; field = new Float32Array(fw * fh); for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) { const X = b[0] + i * CELL, Z = b[1] + j * CELL; let m = 1e18; for (let k = 0; k + 1 < p.length; k++) { const a = p[k], c = p[k + 1], u = c[0] - a[0], v = c[1] - a[1], t = clamp(((X - a[0]) * u + (Z - a[1]) * v) / (u * u + v * v)), e = X - a[0] - u * t, g = Z - a[1] - v * t; m = Math.min(m, e * e + g * g); } field[j * fw + i] = Math.sqrt(m); } }
  const X = (x - b[0]) / CELL, Z = (z - b[1]) / CELL, i = Math.floor(X), j = Math.floor(Z), u = X - i, v = Z - j, k = j * fw + i, F = field; return mix(mix(F[k], F[k + 1], u), mix(F[k + fw], F[k + fw + 1], u), v);
}
setup();
/** 黄河沿途的水位（z 公里，米），由 world/rivers.json 和高程算出 */
const LV: [number, number][] = [[-110, 985], [-92, 950], [-79, 801], [-65, 567], [-58, 364], [-53, 274], [-40, 254], [-25, 240], [-14, 209], [0, 190], [12, 178], [42, 178], [50, 167], [62, 121], [97, 118], [110, 112], [124, 87], [151, 74], [184, 70], [227, 64], [257, 65], [272, 130], [286, 275], [300, 360]];
const level = (z: number) => { const k = z / 1000; let i = 1; while (i < LV.length - 1 && LV[i][0] < k) i++; const a = LV[i - 1], b = LV[i]; return mix(a[1], b[1], clamp((k - a[0]) / (b[0] - a[0]))); };
const LAYER = 74;
const strata: TerrainPatch = {
  id: 'rift:strata', siteKey: P.SITE, order: 1, bounds: box!,
  apply(x, z, _c, g) {
    const q = g as GroundX, near = off(x, z); if (near > WIDE - 1500 || g.water > -1e8) return; g.veg *= .26 + .74 * smooth(4500, WIDE - 1500, near); // 裂谷两边是荒芜的黄土地（652 章，转述），草木很少
    // 谷坡收陡：河面以上几十米内直接立起来，往上接到原来的塬面，谷就从平缓的河谷变成峡谷
    const rd = q.rd ?? 1e9, rel0 = g.h - level(z), /* 支流两岸从岸边慢慢抬起来，不是八十米的直壁 */ rel = rd < 520 ? Math.min(rel0, mix(g.h - (q.rl ?? 0), rel0, smooth(0, 520, rd))) : rel0, dip0 = near / 900; gnoise3(x / 2600, dip0, z / 2600); const lift = (150 + 90 * G.v) * smooth(10, 74, rel) * (1 - smooth(380, 900, rel)) * (1 - smooth(6500, 12500, near)); g.h += lift;
    const w = (1 - smooth(8500, WIDE - 1500, near)) * smooth(14, 60, (q.relief ?? 0) + lift * .3) * smooth(0, 220, rd); if (w <= 0) return;
    // 层面略有起伏；每层下半是缓坡，上半是陡坎，高差不变
    gnoise3(x / 5200, z / 5200, 3.7); const dip = G.v * 40; gnoise3(x / 700, z / 700, 9.1); const y = (g.h + dip + G.v * 9) / LAYER, i = Math.floor(y), f = y - i, s = f < .58 ? .30 * f / .58 : f < .80 ? .30 + .62 * (f - .58) / .22 : .92 + .08 * (f - .80) / .20;
    g.h += (i + s - y) * LAYER * w; g.veg *= 1 - .7 * w * smooth(.5, .6, f);
  },
};

/** 从高空看，几百公里长的谷壁是一条深褐色的带子：越靠近谷底越深。拉近后淡掉，换成真的岩层 */
export const gorge: GroundOverlay = { id: 'rift:gorge', siteKey: P.SITE, bounds: box!, order: 28, draw(c, v) {
  const k = 1 - smooth(.012, .035, v.pxPerM); if (k <= 0) return; c.save(); c.lineJoin = c.lineCap = 'round'; const m = 9000, q = pts!, path = () => { let on = false; c.beginPath(); for (let i = 0; i + 1 < q.length; i++) { const [a, b] = q[i], [d, e] = q[i + 1]; if (Math.max(a, d) < v.minX - m || Math.min(a, d) > v.maxX + m || Math.max(b, e) < v.minZ - m || Math.min(b, e) > v.maxZ + m) { on = false; continue; } if (!on) c.moveTo(a, b); c.lineTo(d, e); on = true; } };
  for (const [w, col, al] of [[11000, MAT.soil, .06], [8600, MAT.soil, .08], [6600, MAT.rust, .08], [5000, MAT.soil, .12], [3600, MAT.graphite, .13], [2400, MAT.graphite, .15]] as const) { path(); c.lineWidth = w; c.strokeStyle = col; c.globalAlpha = al * k; c.stroke(); }
  for (const g of gullies ??= ravines()) { const [x, z] = g.p[0]; if (x < v.minX - 12000 || x > v.maxX + 12000 || z < v.minZ - 12000 || z > v.maxZ + 12000) continue; c.strokeStyle = MAT.soil; for (let i = 0; i + 1 < g.p.length; i++) { c.globalAlpha = .22 * k * (1 - i / g.p.length); c.lineWidth = g.w * (1 - .8 * i / g.p.length); c.beginPath(); c.moveTo(...g.p[i]); c.lineTo(...g.p[i + 1]); c.stroke(); } } c.restore(); } };
/** 谷壁两侧的支沟：从谷边往塬上爬，越远越细，隔一两公里一条，只在高空那一级画 */
let gullies: { w: number; p: [number, number][] }[] | undefined;
function ravines() { const r = rng('支沟'), q = pts!, o: { w: number; p: [number, number][] }[] = []; for (let i = 0; i + 1 < q.length; i++) { const [a, b] = q[i], [d, e] = q[i + 1], L = Math.hypot(d - a, e - b) || 1, u = (d - a) / L, v = (e - b) / L; for (let s = r() * 1500; s < L; s += 900 + r() * 1700) for (const f of [1, -1]) { if (r() < .25) continue; let x = a + u * s - v * f * 900, z = b + v * s + u * f * 900, h = Math.atan2(u * f, -v * f) + (r() - .5) * .9; const w = 260 + r() * 420, n = 5 + Math.floor(r() * 7), p: [number, number][] = [[x, z]]; for (let j = 0; j < n; j++) { h += (r() - .5) * .8; x += Math.cos(h) * 620; z += Math.sin(h) * 620; p.push([x, z]); } o.push({ w, p }); } } return o; }

// ───────── 支谷、岩柱、门前台地、深渊 ─────────
const core: TerrainPatch = {
  id: 'rift:core', siteKey: P.SITE, order: 6, bounds: P.BOUNDS,
  apply(x, z, _c, g) {
    const q = g as GroundX & { detail?: number }, dt = q.detail ?? 4, e = Math.min(160, 4 + dt * 2.4), base = g.h, wet = g.water > g.h, h = P.height(x, z, base, e); P.toAxis(x, z); const a = Math.abs(P.AX.d), s = P.AX.s; let H = h;
    // 河心西移：原来的河道填成台地，新河道接上两端
    const wy = P.yardW(x, z), [rx, hw] = P.riverAt(z), lv = P.riverLv(z), d = Math.abs(x - rx) - hw; let water = g.water;
    if (wy > 0 && (x < -60 || s < 0)) {
      /* 沙滩和草跟着新河岸走，不留老河道的轮廓 */ g.surf = Surf.Sand; g.surfW = mix(g.surfW, d < 0 ? 0 : .9 * (1 - smooth(10 + 14 * Math.sin(z / 170), 62, d)), wy); g.veg = mix(g.veg, .26 * smooth(14, 80, d), wy);
      if (d < 0) { H = mix(H, Math.min(H, lv - .5 - Math.min(9, -d / 12)), wy); water = lv; } else { const bank = lv + .6 + Math.min(1, d / 170) * (P.YARD - lv - .6); if (x > rx) H = Math.max(Math.min(H, mix(base, Math.max(bank, H > P.YARD + 1 ? H : bank), wy)), mix(H, bank, wy)); else H = mix(H, Math.max(lv + .6 + d * .05, Math.min(base, lv + 1 + d * .2 + d * d * .0009)), wy); if (wet) water = -Infinity; }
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
    if (inner && s < P.CITY + 200 && a < P.WALL) { g.surf = s < 40 ? Surf.Gravel : Surf.Concrete; g.surfW = .85; } else if (s < 0 && a < 900 && x > -1000) { g.surf = Surf.Gravel; g.surfW = .55 * (1 - smooth(420, 880, a)) * smooth(-1000, -600, x); } else if (cut > .02) { g.surf = Surf.Rock; g.surfW = .5 * cut; }
  },
};
import { craterPatch } from './crater.ts';
import { fortPatch } from './fort.ts';
import { roadPatch } from './track.ts';
export const patches: TerrainPatch[] = [strata, core, fortPatch, roadPatch, craterPatch];
