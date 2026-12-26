// 比斯特镇的地面：要塞和机场各自找平，铁路压出路基；新镇是推平的硬土，盖到哪里踩到哪里。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { AIR, BANDS, BOX, CORE, CROSS, FORT, HWY, OLDE, PLAZA, HUB, QUARTERS, RAIL, SITE, SLABS, STREETS, T, WEST, WORKS, abs, boxD, clamp, distLine, fortD, grade, hypot, max, min, mix, plain, railD, rect, sdPoly, smooth, wn, type P } from './plan.ts';

export const weight = (x: number, z: number): number => { const m = min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); return smooth(0, 360, m + 70 * wn(x, z, 420, 21) * clamp(m / 200)); };
/** 长途铁路终点的路基标高 */ const END = 829.5;
let RL: [number, number, number][] | undefined;
/** 站外线路的中线和路基标高 */
export const railLine = (): [number, number, number][] => RL ??= (() => { const g = grade(RAIL); let s = 0; return g.map((q, i): [number, number, number] => { if (i) s += hypot(q[0] - g[i - 1][0], q[1] - g[i - 1][1]); const k = smooth(80, 620, s); return [q[0], q[1], mix(END, q[2], k)]; }); })();
export const railY = (x: number, z: number): number => { const L = railLine(); let b = 1e9, y = 0; for (let i = 0; i + 1 < L.length; i++) { const A = L[i], B = L[i + 1], ex = B[0] - A[0], ez = B[1] - A[1], t = clamp(((x - A[0]) * ex + (z - A[1]) * ez) / (ex * ex + ez * ez)), d = hypot(x - A[0] - ex * t, z - A[1] - ez * t); if (d < b) { b = d; y = mix(A[2], B[2], t); } } return y; };
/** 高度，路基算在内 */
export function base(x: number, z: number): number { let h = plain(x, z); if (z < 1010 || x > 4100) { const q = railD(x, z); if (q < 60) { const y = railY(x, z), w = 6 + abs(y - h) * 2.2; h = mix(h, y - .28, smooth(w + 5, 4.2, q)); } const c = hypot(x - CROSS[0], z - CROSS[1]); /* 平交道口两边的缓坡 */ if (c < 170 && distLine(HWY, x, z) < 40) h = mix(h, railY(...CROSS) - .28, smooth(170, 12, c) * smooth(40, 14, distLine(HWY, x, z))); } return h; }
export const dry = (): number => 999;

const near = (p: P[], x: number, z: number, w: number, r: number): number => smooth(w + r, w, distLine(p, x, z));
/** 炮兵阵地、战俘营 */ const GUNS = rect(-2700, -2560, -2360, 2560), CAMP = rect(-2270, -720, -1330, 720), FIELD = rect(1390, -1100, 1960, 800);
export function ground(x: number, z: number, g: Ground, ch: number = T.full): void {
  g.h = base(x, z); g.water = -Infinity; g.veg = 0; g.surf = Surf.Sand; g.surfW = 1; const n = wn(x, z, 150, 61), f = wn(x, z, 34, 62), t = wn(x, z, 11, 63), d = fortD(x, z); let k = 0, s: Surf = Surf.Dirt;
  /* 要塞里外：越靠近墙踩得越秃 */ if (d < BANDS[2].d + 160) { k = d < 0 ? 1 : smooth(BANDS[2].d + 150, 30, d + 60 * n); s = Surf.Dirt; }
  k = max(k, near(OLDE, x, z, 4, 9) * (ch < T.base ? 1 : .55), near(WEST, x, z, 5, 10), ch >= T.base ? near(HWY, x, z, 9, 9) : 0);
  /* 外面的哨卡：泥泞地（486） */ if (ch < T.base) { const q = smooth(70, 20, hypot((x - 1235) * .8, z - 82) + 16 * f); if (q > .25 && f > -.35) { s = Surf.Mud; k = max(k, q); } }
  if (ch >= T.base) { const q = smooth(60, 0, sdPoly(FIELD, x, z) + 24 * n); if (q > k) { k = q; s = Surf.Dirt; } if (ch < T.full) { const u = smooth(40, 0, sdPoly(GUNS, x, z) + 30 * n) * .8; k = max(k, u); } if (ch >= T.pow && ch < T.full) k = max(k, smooth(50, 0, sdPoly(CAMP, x, z) + 24 * n)); }
  if (ch >= T.town) { let q = 0; for (const u of QUARTERS) if (ch >= u.from) q = max(q, smooth(38, 0, boxD(rect(...u.b), x, z) + 14 * n)); for (const u of STREETS) if (ch >= u.from) q = max(q, near(u.p, x, z, u.hw + 14, 20)); q = max(q, smooth(40, 0, boxD(rect(2040, 640, 3740, 880), x, z) + 10 * n), smooth(44, 0, sdPoly(WORKS, x, z) + 16 * n)); if (q > k) { k = q; s = Surf.Dirt; } const r = railD(x, z); if (ch >= T.water && r < 16) { k = max(k, smooth(16, 5, r)); } }
  /* 外面这一带是沙地，和周围的底色一致；踩秃的地方按噪声一块块露出来 */ if (k + .3 * f + .22 * t + .12 * n > .5) g.surf = s;
}
/** 开战以前只有要塞；机场、公路、新镇各自到了那一章才有。平时按停战以后算 */
export const eras: TerrainPatch = { id: 'scenes:bisite-eras', siteKey: SITE, bounds: [...BOX], order: 1, changesAt: [T.base, T.pow, T.town, T.water, T.full, T.rail, T.boom], apply(x, z, ch, g) { if (ch >= T.full && ch < T.rail) return; const w = weight(x, z); if (w <= 0) return; const h0 = g.h; ground(x, z, g, ch); if (w < 1) g.h = mix(h0, g.h, w); } };
void AIR; void CORE; void FORT; void HUB; void PLAZA; void SLABS;
