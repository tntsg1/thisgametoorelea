// 海涯北边两处山头阵地：莱山山顶的炮兵阵地（752–772）、罗松山的战壕和防炮洞（801）。山是真实地形（tools/dem.mjs 量的），只在工事底下稍稍找平。
import { Surf, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import type { Place } from '../../kit.ts';
import { distLine, type P } from '../../poly.ts';
import { RoadCls, Z, road, within, wn, type Line, type Site, type SiteDef } from '../../site.ts';
import { dem as demL } from './dem.laishan.ts';
import { dem as demS } from './dem.luosong.ts';
import { GUNS, LOT as LOT_L, PAD, laishanTop } from './laishan.ts';
import { BACK, FRONT, LOT as LOT_S, luosongTop } from './luosong.ts';

/** 一处要找平的地方：点或折线，里圈多宽、外圈多宽 */ interface Level { p: P[]; r: number; R: number }
/** 工事底下的地面取中线上的高度，两边十几米内接回山坡：战壕开在坡沿上，不找平胸墙会悬空 */
function shelf(dem: (x: number, z: number) => number, L: Level[]) {
  const Q = L.map(l => { const p: P[] = []; l.p.forEach((a, i) => { const b = l.p[i + 1]; if (!b) { p.push(a); return; } const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6)); for (let k = 0; k < n; k++) p.push([mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)]); }); const h0 = p.map(q => dem(q[0], q[1])), h = h0.map((_, i) => { let s = 0, n = 0; for (let k = -2; k < 3; k++) if (h0[i + k] !== undefined) { s += h0[i + k]; n++; } return s / n; }); return { l, p, h, b: [Math.min(...p.map(q => q[0])) - l.R, Math.min(...p.map(q => q[1])) - l.R, Math.max(...p.map(q => q[0])) + l.R, Math.max(...p.map(q => q[1])) + l.R] }; });
  return (x: number, z: number): number => { let y = dem(x, z); for (const q of Q) { if (x < q.b[0] || z < q.b[1] || x > q.b[2] || z > q.b[3]) continue; let s = 0, w = 0, d = 1e9; for (let i = 0; i < q.p.length; i++) { const e = (x - q.p[i][0]) ** 2 + (z - q.p[i][1]) ** 2; if (e < q.l.R ** 2 * 2) { const k = 1 / (e + 9) ** 2; s += k * q.h[i]; w += k; } if (e < d) d = e; } if (w > 0) y = mix(s / w, y, smooth(q.l.r, q.l.R, Math.sqrt(d))); } return y; };
}
interface Hill { dem: (x: number, z: number) => number; lot: P[]; place: Place; id: string; levels: Level[]; /** 露出岩石的多少 */ rock: number; bare: number; size: number; lines?: Line[] }
const hill = (o: Hill) => (): Site => {
  const S = o.size, lay = shelf(o.dem, o.levels), place = within([[o.id, o.lot]]), out = (x: number, z: number) => Math.hypot(x, z) / S + .12 * wn(x, z, 160, 3), g0 = (x: number, z: number) => lay(x, z) + wn(x, z, 26, 8) * .22 + wn(x, z, 90, 9) * .5 * smooth(.3, .9, out(x, z));
  return {
    center: [0, 0], weight: (x, z) => 1 - smooth(.72, 1.02, out(x, z)), plain: g0,
    ground(x, z, g) {
      g.water = -Infinity; g.h = g0(x, z); const e = 4, st = Math.hypot(o.dem(x + e, z) - o.dem(x - e, z), o.dem(x, z + e) - o.dem(x, z - e)) / (2 * e), d = distLine(o.lot, x, z, true) * (place(x, z) ? -1 : 1), k = smooth(-20, 60, d + 24 * wn(x, z, 70, 5));
      const r = clamp(o.rock * (.35 + st * 1.6 + .9 * wn(x, z, 60, 21) + .5 * wn(x, z, 19, 22))); g.veg = clamp((o.bare + (.9 - o.bare) * k) * (1 - .85 * r)); g.surf = r > .42 ? Surf.Rock : Surf.Auto; g.surfW = r > .42 ? clamp((r - .42) * 3) : 0;
    },
    region: [[-S, -S], [S, -S], [S, S], [-S, S]], lines: o.lines ?? [], zone: (x, z) => place(x, z) ? Z.Place : Z.Wild, dense: () => 0, wild: () => .8, ruin: () => .9, places: [o.place], place, lit: (_id, ch) => ch < (o.id === 'hy:laishan' ? 773 : 802), /* 在“天国”里：601–830 章草木枯死 */ gloom: [601, 830],
  };
};
/** 罗松山整座是岩石山：四公里内的陡坡露出石头，树少一截 */
const stony: TerrainPatch = { id: 'hyhills:luosong', siteKey: 'll:115.6933,24.4043', bounds: [-4200, -4200, 4200, 4200], order: 24, apply(x, z, _ch, g) { const k = 1 - smooth(2300, 4100, Math.hypot(x, z) + 500 * wn(x, z, 900, 31)); if (k <= 0 || g.water > g.h) return; const n = .55 * wn(x, z, 420, 32) + .4 * wn(x, z, 120, 33) + .3 * wn(x, z, 37, 34), r = k * smooth(-.05, .42, n + .22 * smooth(230, 460, g.h)); g.veg *= 1 - .78 * r; if (r > .3 && g.surfW < r) { g.surf = Surf.Rock; g.surfW = clamp((r - .3) * 1.5); } } };

export const laishantop: SiteDef = { id: 'laishantop', siteKey: 'll:107.9763,23.6937', bounds: [-500, -500, 500, 500], top: 20, changesAt: [752, 773, 900], open: hill({ dem: demL, id: 'hy:laishan', lot: LOT_L, place: laishanTop, rock: .5, bare: .3, size: 440, levels: [...GUNS.map(([s, t]) => ({ p: [[s, t] as P], r: 9, R: 22 })), { p: [PAD], r: 20, R: 40 }, { p: [[-30, -6]], r: 9, R: 20 }] }) };
export const luosong: SiteDef = { id: 'luosong', siteKey: 'll:115.6933,24.4043', bounds: [-700, -700, 700, 700], top: 20, changesAt: [791, 801, 802, 900], patches: [stony], smoke: [{ at: [[-150, 60, 70, .6], [30, 150, 95, .7], [170, 140, 60, .5], [60, -60, 50, .5]], from: 801, to: 802, black: true, R: 60 }], open: hill({ dem: demS, id: 'hy:luosong', lot: LOT_S, place: luosongTop, rock: 1, bare: .3, size: 640, levels: [{ p: FRONT, r: 6, R: 20 }, ...BACK.map(p => ({ p, r: 4, R: 13 })), { p: [[20, -26]], r: 9, R: 22 }], lines: [road('path', [[-620, 640], [-420, 470], [-330, 250], [-250, 120], [-150, 20], [-40, -30]], 1.6, RoadCls.Dirt, { raw: true, from: 791 })] }) };
