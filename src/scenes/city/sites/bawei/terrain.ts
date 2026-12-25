// 巴威岛场地里的地面：海堤、镇子铺平的地、树林退开的范围。岛的外形在 isle.ts。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import { sdPoly } from '../../poly.ts';
import { isle, patch } from './isle.ts';
import { BOX, FARMS, LIGHT, LOT, MILLS, QUAY_Y, SEG, SITE, T, cityD, groveD, woodD, roadD, siteD, townD, wallD } from './plan.ts';

const near0 = (d: number, u: number, v: number) => 1 - smooth(u, v, d), { shore, landH, bedH, beach, brook } = isle;
export const weightAt = (x: number, z: number): number => { const m = Math.min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); return smooth(20, 260, m + 50 * wn(x, z, 400, 21) * clamp(m / 200)); };
const HUB = [SEG[0], SEG[SEG.length - 1]];
/** 海堤这一段离两头多近：两头慢慢接回沙滩 */ const wallK = (x: number, z: number): number => { const w = wallD(x, z); return near0(w, 60, 190) * smooth(0, 90, Math.min(...HUB.map(q => Math.hypot(x - q.x, z - q.z))) + 20); };
/** 灯塔、风车脚下平一小块 */ let PAD: [number, number, number, number][] | undefined; const pads = () => PAD ??= [[...LIGHT, 34], ...MILLS.map(q => [...q, 14])].map(([x, z, r]) => [x, z, r, landH(x, z, shore(x, z))]);
export function plain(x: number, z: number): number {
  const d = shore(x, z), k = wallK(x, z); if (d < 0) return Math.max(-3, bedH(x, z, d)); let h = mix(landH(x, z, d), Math.max(QUAY_Y, landH(x, z, d)), k); if (k > 0 && d < 40) h = mix(h, QUAY_Y, k * near0(d, 26, 40)); if (Math.abs(x) < 700 && z < 0 && z > -800) { const c = sdPoly(LOT.camp, x, z); if (c < 60) h = mix(h, 9.2, near0(c, 0, 60)); } for (const [px, pz, r, y] of pads()) { const e = Math.hypot(x - px, z - pz); if (e < r * 2.6) h = mix(h, y, near0(e, r, r * 2.6)); } const b = brook(x, z); if (b && b.d < 90) h = Math.min(h, mix(b.y - .7, Math.max(b.y, h), smooth(3.5, 14 + Math.max(0, h - b.y) * 1.3, b.d))); return h;
}
export function cleared(x: number, z: number, ch: number): number { const n = 26 * wn(x, z, 160, 74) + 9 * wn(x, z, 50, 75); let k = near0(townD(x, z, ch) + n, FARMS * 1.1 - 20, FARMS * 1.1 + 70) * near0(cityD(x, z) + n, 10, 80); if (k > .999) return 1; k = Math.max(k, near0(siteD(x, z) + n * .3, 4, 30), near0(groveD(x, z) + n * .4, -6, 24)); return Math.max(k, near0(roadD(x, z) + n * .2, 6, 20)); }
function paint(x: number, z: number, ch: number, g: Ground): void {
  const d = shore(x, z), k = d < 60 && d > -200 ? wallK(x, z) : 0; g.water = -Infinity; let h = d < 0 ? bedH(x, z, d) : plain(x, z); if (k > 0) { if (d >= 0 && d < 7) h = mix(h, mix(-1.8, h, smooth(1, 6, d)), k); else if (d < 0) h = mix(h, Math.min(h, -1.8 - 1.6 * smooth(0, 60, -d)), k * near0(-d, 90, 200)); }
  g.h = h; if (h < -.4) { g.veg = 0; g.surf = Surf.Seabed; g.surfW = 1; return; } const b = brook(x, z); if (b && b.d < 5 && b.y > .3) { g.water = b.y; g.veg = 0; g.surf = Surf.Gravel; g.surfW = .9; return; }
  if (k < .5 && beach(x, z, d, g)) return; const n = wn(x, z, 160, 25), m = wn(x, z, 46, 27), town = near0(townD(x, z, ch), 0, 110), c = cleared(x, z, ch); if (c < .02) { g.veg = 1; g.surf = Surf.Auto; g.surfW = 0; return; }
  g.veg = mix(1, .05, smooth(0, .6, c)); g.surf = Surf.Dirt; g.surfW = clamp(c * (mix(.1, .3, town) + .08 * n + .05 * m)); if (Math.abs(x) > 900) { const W0 = woodD(x, z); if (W0 < 10) { const q = near0(W0, -10, 10); g.veg = Math.max(g.veg, .5 * q); g.surfW *= 1 - .8 * q; } }
}
export const ground = (x: number, z: number, g: Ground): void => paint(x, z, 1, g);
const TMP: Ground = { h: 0, water: 0, veg: 0, surf: 0, surfW: 0 };
/** 镇子变大以后树林退开 */
const eras: TerrainPatch = { id: 'scenes:bawei-eras', siteKey: SITE, bounds: [-1700, -2000, 1900, 600], order: 1, changesAt: [T.come, T.build, T.late], apply(x, z, ch, g) { if (ch < T.come || townD(x, z, ch) > FARMS * 1.1 + 130 || townD(x, z, 1) < FARMS * 1.1 - 60) return; paint(x, z, ch, TMP); Object.assign(g, TMP); } };
export const patches: TerrainPatch[] = [patch, eras];
