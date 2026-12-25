// 北岛的地面。整座岛先由 isle.ts 给出外形（裂谷会话的正式地形到位以后撤掉 isle 那一层），这里再压平城区、码头、机场，挖出船坞，画出弹坑。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import { sdPoly } from '../../poly.ts';
import { BOX, CAMP, FARMS, SIZE, HEAVY, HQ, L, LOT, NAVY, SITE, STRIP, T, U, YARD, binD, townD, cityD, dockD, hitD, navyD, roadD, yardD, DOME, inF, yardF, navyF } from './plan.ts';
import { hills, isleH, landH, shore } from './isle.ts';

const near0 = (d: number, u: number, v: number) => 1 - smooth(u, v, d);
/** 场地里完全按 ground()，边上半公里接回岛本身的地面 */
export const weightAt = (x: number, z: number): number => { const m = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); return smooth(40, 460, m + 90 * wn(x, z, 700, 21) * clamp(m / 200)); };
/** 压平的几块：离边多远、标高 */
const squareY = 14.2, parkY = STRIP.y;
const heavyD = (x: number, z: number): number => x < 1800 || x > 4900 || z < -1300 || z > 2900 ? 1e3 : sdPoly(HEAVY, x, z), campD = (x: number, z: number): number => x < 2200 || x > 4000 || z < 2300 || z > 5700 ? 1e3 : sdPoly(CAMP, x, z);
export const industrial = heavyD, barracks = campD;
/** 没有码头、船坞坑洼的地面 */
export function plain(x: number, z: number): number {
  const d = shore(x, z); let h = d >= 0 ? landH(x, z, d) : Math.max(-3, isleH(x, z)); const c = cityD(x, z);
  if (c < 300) { /* 城前的海堤：岸边直接就是三米六高 */ const k = near0(c, 40, 300) * near0(binD(x, z), 60, 240); if (k > 0 && d > -2) h = mix(h, Math.max(3.7, h), k); }
  if (Math.abs(x) < 1500 && z > -1200 && z < 900) { const p = sdPoly(LOT.park, x, z), s = sdPoly(LOT.square, x, z), g = sdPoly(LOT.palace, x, z); h = mix(h, parkY, near0(p, 0, 130)); h = mix(h, squareY, near0(Math.min(s, g), 0, 90)); }
  const e = heavyD(x, z); if (e < 260) h = mix(h, 12.5 - 5.5 * smooth(-600, 2300, z), near0(e, -20, 240)); const q = campD(x, z); if (q < 160) h = mix(h, 5.4 + 3 * smooth(0, 1200, x - 2300 - (z - 2900) * .16), near0(q, 0, 150)); const n = navyD(x, z); if (n < 90) h = mix(h, NAVY.y, near0(n, 0, 80)); const y = yardD(x, z); if (y < 110) h = mix(h, YARD.y, near0(y, 0, 100)); return h;
}
/** 舰炮砸出来的坑（774）：每 74 米一格，挑一部分 */
export function pits(x: number, z: number): number {
  const k = near0(hitD(x, z), -60, 60); if (k <= 0) return 0; let h = 0; const G = 74, i = Math.floor(x / G), j = Math.floor(z / G); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const u = i + a, v = j + b, r = Math.abs(Math.sin(u * 127.1 + v * 311.7) * 43758.5453) % 1; if (r < .5) continue; const w = Math.abs(Math.sin(u * 269.5 + v * 183.3) * 24634.6345) % 1, X = (u + .2 + .6 * w) * G, Z = (v + .2 + .6 * (r * 7 % 1)) * G, R = 5 + 11 * (r - .5) * 2 * w + 3 * w, d = Math.hypot(x - X, z - Z) / R; if (d < 1.8) h += d < 1 ? -R * .26 * (1 - d * d) + R * .07 * d * d : R * .07 * (1 - smooth(1, 1.8, d)); } return h * k;
}
/** 清出来的程度：城区、厂区、码头、军营、路边是 1，再往外是丛林 */
export function cleared(x: number, z: number, ch: number): number {
  const n = 34 * wn(x, z, 210, 74) + 12 * wn(x, z, 60, 75); const e = ch < T.big ? Math.max(heavyD(x, z), -500 - L(x, z)[1]) : heavyD(x, z); let k = near0(townD(x, z, ch) + n, FARMS * 1.2 - 20, FARMS * 1.2 + 90) * near0(cityD(x, z) + n, 14, 110); if (k > .999) return 1; k = Math.max(k, near0(e + n, 20, 120)); if (k > .999) return 1; k = Math.max(k, near0(campD(x, z) + n, 20, 90), near0(navyD(x, z) + n * .3, 14, 60), near0(yardD(x, z) + n, 40, 130)); return Math.max(k, near0(roadD(x, z) + n * .3, 9, 34));
}
function paint(x: number, z: number, ch: number, g: Ground): void {
  const d = shore(x, z), Y = yardD(x, z), N = navyD(x, z), dock = dockD(x, z), port = Math.min(Y, N); g.water = -Infinity; (g as { sea?: number }).sea = 0; let h = d < 0 && port > 2 ? isleH(x, z) : plain(x, z);
  /* 岸壁前沿往里几米就开始往下掉，免得泥土从墙外面冒出来 */ if (port < 40) { const [, t] = Y < N ? inF(yardF, x, z) : [0, -N]; const e = port > -2 && d < 30 ? smooth(-7, -1, Y < N ? Math.max(t, port) : port) : 0; if (d < 40 && port > -60) h = mix(h, Math.min(isleH(x, z), -11), port < 0 ? e : Math.max(e, near0(port, 0, 60) * (d < 20 ? 1 : 0))); }
  /* 岸壁的面板底下让低一点，远处地块粗的时候泥地不会从面板里冒出来 */ if (port < 0 && port > -40) { const t = inF(Y < N ? yardF : navyF, x, z)[1]; h -= .7 * smooth(Y < N ? -31 : -39, Y < N ? -27 : -35, t) * smooth(0, -3, port); }
  if (dock < 6) { h = mix(-10.5, h, smooth(-5, 1, dock)); /* 船坞坑是干的：坞门里面没有海水 */ if (dock < 1 && inF(yardF, x, z)[1] < -3) (g as { sea?: number }).sea = -1e5; } const front = d >= 0 && d < 8 && cityD(x, z) < 200 && binD(x, z) < 110 && port > 60; if (front) h = mix(-2.4, h, smooth(1, 6, d));
  /* 海堤脚下就有两三米深，往外接回海湾本来的坡，沿岸两头也慢慢接回去 */ if (d < 0 && d > -180 && port > 60) { const k = near0(cityD(x, z), 120, 330) * smooth(60, 200, port); if (k > 0) h = Math.min(h, mix(h, -2.6 - 1.4 * smooth(0, 60, -d), k)); }
  g.h = h; if (h < -.4) { g.veg = 0; g.surf = Surf.Seabed; g.surfW = 1; return; } const n = wn(x, z, 160, 25), m = wn(x, z, 46, 27), T0 = townD(x, z, ch), town = near0(T0, 20, 160);
  if (d < 46 + 12 * n + 5 * m && port > 40 && !front && town < .5) { g.veg = 0; g.surf = Surf.Sand; g.surfW = .98; return; } const c = cleared(x, z, ch); if (d < 74 + 14 * n && port > 40 && town < .5) { g.veg = mix(.7, .05, c); g.surf = Surf.Sand; g.surfW = .12 + .6 * smooth(84 + 14 * n, 52, d + 10 * m); return; }
  if (c < .02) { g.veg = 1; g.surf = Surf.Auto; g.surfW = 0; return; } const raw = Math.max(near0(heavyD(x, z), -60, 40) * .8 * c, near0(port, 0, 40), near0(campD(x, z), -40, 30) * .7), park = Math.abs(x) < 1300 && z < 200 && z > -900 ? near0(sdPoly(LOT.park, x, z), -4, 4) : 0;
  let w = c * (mix(mix(.1, .34, town), .62, raw) + .08 * n + .05 * m); g.veg = mix(1, mix(.08, .02, Math.max(raw, park)), smooth(0, .6, c)); if (park > .5) { g.surf = Surf.Grass; g.surfW = .8; g.veg = 0; return; }
  if (ch >= T.war && ch < T.done) { const k = near0(hitD(x, z), -80, 70) * (ch < T.build ? 1 : .5); if (k > 0) { if (h > 1 && port > 20 || port < -50) g.h += pits(x, z) * (ch < T.build ? 1 : .35); w = mix(w, .85, k); g.veg *= 1 - k; } } g.surf = Surf.Dirt; g.surfW = clamp(w);
}
export const ground = (x: number, z: number, g: Ground): void => paint(x, z, 1, g);
const TMP: Ground = { h: 0, water: 0, veg: 0, surf: 0, surfW: 0 };
/** 整座岛：离岸一公里半以内按 isle.ts，再往外四五公里慢慢接回真实的海底 */
const isle: TerrainPatch = { id: 'scenes:beidao-isle', siteKey: SITE, bounds: [-27000, -20000, 23000, 20000], order: -1, apply(x, z, _ch, g) {
  const d = shore(x, z), k = 1 - smooth(1500, 6200, -d + 500 * wn(x, z, 2400, 23)); if (k <= 0) return; g.h = mix(g.h, isleH(x, z), k); g.water = -Infinity; if (d < 0) { g.veg = 0; if (d > -1400) { g.surf = Surf.Seabed; g.surfW = k; } return; }
  const n = wn(x, z, 260, 25); if (d < 44 + 16 * n) { g.veg = 0; g.surf = Surf.Sand; g.surfW = .98; return; } if (d < 78 + 20 * n) { g.veg = .6; g.surf = Surf.Sand; g.surfW = .1 + .6 * smooth(88 + 20 * n, 54, d); return; } g.veg = 1; g.surf = Surf.Auto; g.surfW = 0;
} };
/** 城一圈圈长出去，树林退开；登陆战的弹坑和焦土（774–803） */
const eras: TerrainPatch = { id: 'scenes:beidao-eras', siteKey: SITE, bounds: [-3500, -3100, 4900, 5700], order: 1, changesAt: [T.war, T.build, T.done, T.big, T.heavy], apply(x, z, ch, g) { if (ch < T.war) return; const hit = ch < T.done && hitD(x, z) < 130, wide = ch >= T.build && townD(x, z, ch) < FARMS * 1.2 + 160 && townD(x, z, 1) > FARMS * 1.2 - 80; const up = ch >= T.big && x > 2200 && z < 200 && heavyD(x, z) < 170; if (!hit && !wide && !up) return; paint(x, z, ch, TMP); Object.assign(g, TMP); } };
export const patches: TerrainPatch[] = [isle, eras];
void hills; void HQ; void L; void U; void DOME; void SIZE;
