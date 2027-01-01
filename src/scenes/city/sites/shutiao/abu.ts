// 阿布航天（962 起名，972 已经在薯条港开张）。书里只写了公司的名字和开在哪座城；总装厂房、火箭的大小和样子、在工业区西头的位置都是推测。没有写发射场，所以不画。
import { place, type Place } from '../../kit.ts';
import { RoadCls } from '../../site.ts';
import type { Era } from '../../kit.ts';
import { MC, Pen, Site, jig, mx, truck, type RGB } from '../haiya1/lib.ts';
import { person } from '../xizhou/folk.ts';
import { shine } from '../xizhou/lib.ts';
import { PAVE } from './homes.ts';
import { ABU, shape } from './plan.ts';

const WHITE: RGB = mx(MC.ceramic, MC.concrete, .08, 1.02), ORANGE: RGB = mx(MC.hazard, MC.rust, .25), STEEL: RGB = mx(MC.alloy, MC.graphite, .45), DARK: RGB = mx(MC.graphite, MC.asphalt, .4, .7), WARM: RGB = [1, .82, .56];
type V = [number, number, number];
/** 一枚小火箭，横放着：一级带九个喷口，二级，尖头罩。y 是轴线的高度 */
function rocket(p: Pen, y: number, parts: 1 | 2 | 3, seed: number): void {
  const m = p.f(), lod = p.lod, n = lod > 2 ? 24 : lod > 1 ? 14 : 8, R = 1.9; m.mat('metal', 'concrete', jig(WHITE, .99), { seed, wear: .08 }); m.limb([[-16, y, 0], [5.6, y, 0]], [R, R], n, true); m.mat('metal', 'concrete', DARK, {}); m.limb([[5.6, y, 0], [7.6, y, 0]], [R - .05, R - .05], n, true); m.mat('metal', 'concrete', ORANGE, { wear: .1 }); m.limb([[-13.4, y, 0], [-12.6, y, 0]], [R + .03, R + .03], n); if (parts > 1) { m.mat('metal', 'concrete', WHITE, { seed, wear: .08 }); m.limb([[7.6, y, 0], [13, y, 0]], [R, R], n, true); } if (parts > 2) { m.mat('metal', 'concrete', mx(WHITE, MC.alloy, .12), { seed, wear: .05 }); m.limb([[13, y, 0], [14, y, 0], [18, y, 0], [20, y, 0], [21, y, 0]], [R, R + .25, R + .25, 1.2, .15], n, true); }
  if (lod < 1) return; m.mat('metal', 'concrete', STEEL, { wear: .2 }); for (let i = 0; i < 9; i++) { const a = i / 8 * 6.283, r = i < 8 ? 1.25 : 0, k = lod > 2 ? 10 : 6; m.limb([[-16, y + Math.sin(a) * r, Math.cos(a) * r], [-16.5, y + Math.sin(a) * r, Math.cos(a) * r], [-17.3, y + Math.sin(a) * r, Math.cos(a) * r]], [.14, .26, .46], k, true); } for (const s of [-11, 2, ...(parts > 1 ? [10] : [])]) { m.mat('metal', 'concrete', ORANGE, { wear: .3 }); m.box(s, .9, 0, .35, y - R + .5, 1.9, { bottom: true }); for (const g of [-1, 1]) m.bar([s, y - R + .2, g * 1.9], [s, y - .5, g * 2.2], .3); }
}
const hall: Place = place('st:abu', [[ABU.x - 110, ABU.z - 90], [ABU.x + 110, ABU.z - 90], [ABU.x + 110, ABU.z + 170], [ABU.x - 110, ABU.z + 170]], [972], (ch, e) => {
  if (ch < 972) return; const S = new Site(e, [ABU.x, ABU.z], ABU.a), A = 42, B = 19, H = 17; S.area([[-60, -34], [78, -34], [78, 40], [-60, 40]], PAVE, 1);
  // 厂房：一条弯的白壳，朝东的一头整面敞开
  S.put(0, 0, 0, 48, 0, p => { const m = p.f(), lod = p.lod, n = lod > 1 ? 14 : 8, q = (i: number, d: number): V => { const u = i / n * Math.PI; return [0, Math.max(0, Math.sin(u)) ** .62 * (H - d), -Math.cos(u) * (B - d)]; }; for (let i = 0; i < n; i++) { const a = q(i, 0), b = q(i + 1, 0), c = q(i, .5), d = q(i + 1, .5), ny = b[2] - a[2], nz = -(b[1] - a[1]), l = Math.hypot(ny, nz) || 1; m.mat('metal', 'concrete', i % 5 === 2 ? mx(MC.vaultBlue, MC.graphite, .6, .7) : WHITE, { seed: i, wear: .1 }); m.quad([[-A, a[1], a[2]], [A, a[1], a[2]], [A, b[1], b[2]], [-A, b[1], b[2]]], [0, ny / l, nz / l], [[0, i * 3], [84, i * 3], [84, i * 3 + 3], [0, i * 3 + 3]]); m.mat('plain', 'concrete_panel', WHITE, { wear: .05 }); m.quad([[-A, c[1], c[2]], [A, c[1], c[2]], [A, d[1], d[2]], [-A, d[1], d[2]]], [0, -ny / l, -nz / l], [[0, i * 3], [84, i * 3], [84, i * 3 + 3], [0, i * 3 + 3]], .8); m.mat('metal', 'concrete', ORANGE, { wear: .1 }); m.quad([[A, a[1], a[2]], [A, b[1], b[2]], [A, d[1], d[2]], [A, c[1], c[2]]], [1, 0, 0], [[0, 0], [1, 0], [1, .5], [0, .5]]); m.mat('plain', 'concrete_panel', WHITE, { wear: .1 }); m.quad([[-A, a[1], a[2]], [-A, b[1], b[2]], [-A, 0, b[2]], [-A, 0, a[2]]], [-1, 0, 0], [[a[2], a[1]], [b[2], b[1]], [b[2], 0], [a[2], 0]]); m.quad([[.4 - A, c[1], c[2]], [.4 - A, d[1], d[2]], [.4 - A, 0, d[2]], [.4 - A, 0, c[2]]], [1, 0, 0], [[c[2], c[1]], [d[2], d[1]], [d[2], 0], [c[2], 0]], .8); }
    m.mat('plain', 'concrete', mx(MC.concrete, MC.ceramic, .45), { wear: .15 }); m.box(0, -.4, 0, A, .12, B); if (lod < 1) return; m.mat('lamp', 'concrete', WARM, { lit: .35 }); for (const t of [-7, 0, 7]) for (let i = 0; i < 5; i++) m.box(-32 + i * 16, H - 3.1 - Math.abs(t) * .22, t, 2.2, H - 2.95 - Math.abs(t) * .22, .16, { bottom: true }); m.mat('metal', 'concrete', ORANGE, { wear: .25 }); m.box(14, H - 5.2, 0, .9, H - 4, B - 4.5, { bottom: true }); m.bar([14, H - 5.2, 3], [14, 8, 3], .12); });
  S.put(-14, -8, 0, 20, 0, p => rocket(p, 3.9, 1, 1)); S.put(8, 7, 0, 22, 0, p => rocket(p, 3.9, 2, 2));
  // 门外：一枚装好的，躺在多轮平板车上
  S.put(50, 24, .12, 24, 0, p => { rocket(p, 4.6, 3, 3); const m = p.f(); m.mat('metal', 'concrete', ORANGE, { wear: .25 }); m.box(-1, 1, 0, 18, 1.7, 1.6, { bottom: true }); m.mat('plain', 'bark', DARK, {}); for (let i = 0; i < 12; i++) for (const g of [-1, 1]) m.box(-17 + i * 2.9, 0, g * 1.35, .52, 1.04, .3); });
  // 办公和测试的舱，架在柱子上
  S.put(-8, -28, 0, 20, 0, p => { const m = p.f(); m.mat('plain', 'concrete_panel', WHITE, { wear: .15 }); for (const s of [-13, 0, 13]) for (const t of [-3.4, 3.4]) { const q = p.w(s, t); m.bar([s, shape(q[0], q[1], 3) - p.y - 1, t], [s, 4, t], .7); } m.mat('metal', 'concrete', WHITE, { wear: .1 }); m.box(0, 4, 0, 17, 5.2, 5, { bottom: true }); m.box(0, 7.4, 0, 17, 8.4, 5.4, { bottom: true }); m.mat('ribbon', 'concrete', WHITE, { lit: .8 }); m.box(0, 5.2, 0, 16.6, 7.4, 4.7); });
  e.streets.push({ p: [S.w(70, 10), S.w(74, 60), S.w(60, 110), [-6080, 1900]], hw: 3.6, h0: 0, h1: 0, cls: RoadCls.New, seed: 972, ruin: .02 } as Era['streets'][number]);
  S.put(68, -14, .2, 5, 1, p => truck(p, { seed: 4, load: 'crates' })); ([[24, 1, 1.5], [26, 3, 4], [-2, 2, 0], [44, 18, 2.4], [36, 29, .6], [58, 30, 3.4], [47, -4, 1]] as const).forEach(([s, t, a], i) => S.put(s, t, a, 1, 2, p => person(new Pen(p.m, p.lf, p.lod, p.gy, p.x, p.z, a, p.y + (s < A ? .12 : 0)), { seed: 9720 + i, kit: i % 3 ? 'worker' : 'civ', pose: (['stand', 'talk', 'carry'] as const)[i % 3] }))); shine(new Site(e, S.w(30, 0), 0), 9, .3); shine(new Site(e, S.w(54, 24), 0), 6, .35);
});
export const abu: Place[] = [hall];
