// 曙光城北郊变电站：黎明城过来的输电线在这里落地（推测）。围墙、进线门架、母线、两台主变、控制楼，靠着通往北郊的土路。
import { clamp, mix, smooth } from '../../shared/noise.ts';
import { site } from '../../shared/geo.ts';
import type { TerrainPatch } from '../../../contracts/world.ts';
import type { GroundX } from '../../shared/terrain.ts';
import { Mesh } from '../city/mesh.ts';
import { lattice } from '../city/north/kit.ts';
import { C as MC, mx } from '../city/pal.ts';
import { link, nz, type Local } from './links.ts';

/** 中心、朝向（长边顺着门口那条路，t 轴朝路）、半长半宽；gate 是大门在长边上的位置 */
export const YARD = { key: 'qingquan:', x: 3730.4, z: -14678.2, a: .402, W: 54, D: 46, gate: -31, road: 15 } as const;
const DIRT = 5, GRAVEL = 8, CONCRETE = 13; const C = Math.cos(YARD.a), S = Math.sin(YARD.a); export const yardTop = (): number => { const l = link('power_n'); return l.y[l.n - 1]; };
export const yardPatch: TerrainPatch = {
  id: 'land:power_yard', siteKey: YARD.key, bounds: [YARD.x - 95, YARD.z - 95, YARD.x + 95, YARD.z + 95], order: 26, changesAt: [link('power_n').from],
  apply(x, z, ch, g: GroundX) {
    if (ch < link('power_n').from) return; const dx = x - YARD.x, dz = z - YARD.z, s = dx * C + dz * S, t = -dx * S + dz * C, d = Math.hypot(Math.max(0, Math.abs(s) - YARD.W - 2), Math.max(0, Math.abs(t) - YARD.D - 2)), way = Math.abs(s - YARD.gate) - 3.4, lane = t > YARD.D && t < YARD.D + YARD.road && way < 4;
    if (d > 22 && !lane) return; const Y = yardTop(), w = 1 - smooth(0, 20, d); g.h = mix(g.h, Y, w); const r = d + 2.2 * (nz(x / 6, z / 6, 131) - .5);
    g.veg *= smooth(3, 12, d); if (r < 1.2 || lane && way + 1.2 * (nz(x / 3, z / 3, 132) - .5) < 0) { g.surf = d > 1 ? GRAVEL : CONCRETE; /* 碎石地上会冒出野外的石块，院子里用混凝土地面 */ g.surfW = clamp(1.1 - r * .3) * (d > 1 ? .8 : .7 + .3 * nz(x / 9, z / 9, 133)); } else if (r < 6) { const v = .75 * (1 - smooth(1.2, 6, r)); if (g.surfW < v) { g.surf = DIRT; g.surfW = v; } }
  },
};

/** top 是终端塔六根导线的挂点（世界里相对 q 的坐标） */
export function yard(m: Mesh, q: Local, lod: number, top: number[][]): void {
  const at = site(YARD.key).toLL(YARD.x, YARD.z), c = q.f.fromLL(at.lon, at.lat), y0 = yardTop(), { W, D } = YARD, f = () => m.frame(c[0], y0, c[1], C, S), { gate } = YARD; f();
  const WALL = mx(MC.concrete, MC.ceramic, .25), steel = () => m.mat('metal', 'rust', mx(MC.alloy, MC.concrete, .35), { wear: .4, seed: 7 }), por = () => m.mat('plain', 'concrete', mx(MC.rust, MC.graphite, .35), { wear: .15 }), pale = () => m.mat('plain', 'concrete', mx(MC.graphite, MC.alloy, .35), { wear: .2 });
  // 围墙：六米一格的混凝土板，柱子高出一截，上面拉铁丝网
  const side: [number, number, number, number][] = [[-W, -D, W, -D], [W, -D, W, D], [W, D, gate + 4, D], [gate - 4, D, -W, D], [-W, D, -W, -D]];
  for (const [a, b, e, g] of side) { const L = Math.hypot(e - a, g - b), dx = (e - a) / L, dz = (g - b) / L, n = Math.round(L / 6); m.mat('plain', 'concrete_worn', WALL, { wear: .6, seed: 31 }); m.frameBox((a + e) / 2, -.8, (b + g) / 2, dx, dz, L / 2, 2.3, .09); if (lod > 1) for (let i = 0; i <= n; i++) m.box(mix(a, e, i / n), -.8, mix(b, g, i / n), .16, 2.55, .16); if (lod > 1) { steel(); for (let i = 0; i <= n; i++) m.bar([mix(a, e, i / n), 2.5, mix(b, g, i / n)], [mix(a, e, i / n) + dz * .35, 3.05, mix(b, g, i / n) - dx * .35], .05); for (const k of [.3, .65, 1]) m.bar([a + dz * .35 * k, 2.5 + .55 * k, b - dx * .35 * k], [e + dz * .35 * k, 2.5 + .55 * k, g - dx * .35 * k], .025); } }
  steel(); for (const e of [-1, 1]) { m.box(gate + e * 2, .15, D, 1.92, 2.1, .05, { bottom: true }); m.box(gate + e * 4.1, -.6, D, .3, 2.9, .3); }
  // 控制楼和门卫
  m.mat('ribbon', 'plaster', mx(MC.ceramic, MC.canvas, .25), { wear: .55, seed: 12, green: .1 }); m.box(-37, -.6, 14, 11, 7.6, 5.5); m.mat('roof', 'concrete_worn', WALL, { wear: .6, seed: 3 }); m.box(-37, 7.6, 14, 11.3, 8.3, 5.8, { bottom: true }); m.box(-31, 8.3, 14, 2.4, 10.6, 2.2);
  m.mat('shop', 'plaster', mx(MC.ceramic, MC.canvas, .25), { wear: .5, seed: 5 }); m.box(gate - 8.6, -.6, D - 4.4, 2.6, 2.9, 2); m.mat('roof', 'concrete_worn', WALL, { wear: .6 }); m.box(gate - 8.6, 2.9, D - 4.4, 3, 3.15, 2.5, { bottom: true });
  // 站内路和电缆沟盖板
  m.mat('plain', 'concrete_worn', mx(MC.concrete, MC.asphalt, .35), { wear: .5, seed: 9 }); m.box(gate, -.4, D - 14, 2.6, .07, 14); m.box(4, -.4, D - 25.4, 37.6, .07, 2.6); m.mat('plain', 'concrete', WALL, { wear: .6, seed: 10 }); for (const s of [-14, 18]) m.box(s, -.3, 8, .5, .13, 10); m.box(-9, -.3, 1.4, 27, .13, .5);
  // 主变：集油坑、箱体、两排散热片、油枕、瓷套管，中间隔一道防火墙
  const shed = (s: number, t: number, a: number, b: number, r: number) => { por(); if (lod > 1) { const n = Math.max(2, Math.round((b - a) / .22)); m.tube(s, a, t, r * .55, b, r * .5, 8); for (let i = 0; i < n; i++) { const y = a + (b - a) * (i + .3) / n; m.tube(s, y, t, r, y + .06, r * .62, 8); } } else m.bar([s, a, t], [s, b, t], r * 1.5); };
  for (const s of [-14, 18]) { const t = -6; m.mat('plain', 'concrete_worn', WALL, { wear: .7, seed: 14 }); m.box(s, -.4, t, 6, .22, 4.6); m.mat('metal', 'concrete', mx(MC.alloy, MC.vaultBlue, .18), { wear: .45, seed: s & 255 }); m.box(s, .35, t, 3.3, 3.7, 1.45, { bottom: true }); m.box(s, 3.7, t, 3.45, 3.85, 1.6, { bottom: true });
    if (lod > 1) for (const e of [-1, 1]) for (let i = 0; i < 14; i++) m.box(s - 2.9 + i * .446, .7, t + e * 2.05, .05, 3.3, .48, { bottom: true }); else if (lod) for (const e of [-1, 1]) m.box(s, .7, t + e * 2, 3, 3.3, .5); if (lod) { m.limb([[s - 2.6, 5, t + 1.1], [s + 1.2, 5, t + 1.1]], [.5, .5], 10, true); for (const x of [-2, .6]) m.bar([s + x, 3.8, t + 1.1], [s + x, 4.7, t + 1.1], .12); for (const x of [-2, 0, 2]) { shed(s + x, t - .7, 3.8, 5.9, .24); shed(s + x * .5 + 1.4, t + .3, 3.8, 4.7, .16); } } }
  m.mat('plain', 'concrete_worn', WALL, { wear: .6, seed: 18 }); m.box(2, -.5, -6, .2, 5.6, 5);
  if (!lod) return;
  // 门架：进线、母线两道；A 字柱、格构横梁
  const gantry = (t: number, H: number, ss: number[]) => { steel(); for (const s of ss) { for (const e of [-1, 1]) m.bar([s, -.4, t + e * 1.7], [s, H, t + e * .1], .28); m.bar([s, H * .45, t - .95], [s, H * .45, t + .95], .14); m.bar([s, H, t], [s, H + 3.2, t], .12); } lattice(m, lod, [ss[0], H, t], [1, 0, 0], [0, 1, 0], [0, 0, 1], ss[ss.length - 1] - ss[0], .42, 28, .09); };
  const X = [-37, -13, 11, 35]; gantry(-38, 13, X); gantry(-15, 10, X);
  const wire = (a: number[], b: number[], sag: number, w = lod > 1 ? .05 : .09) => { const n = lod > 1 ? 10 : 5, p = (k: number) => { const u = k / n; return [mix(a[0], b[0], u), mix(a[1], b[1], u) - sag * 4 * u * (1 - u), mix(a[2], b[2], u)]; }; for (let k = 0; k < n; k++) m.bar(p(k), p(k + 1), w); };
  // 母线：三根管母架在支柱绝缘子上
  const bus = [-30, -26.8, -23.6]; for (const t of bus) { for (const s of [-34, -20, -6, 8, 22, 34]) { steel(); m.bar([s, -.3, t], [s, 4.6, t], .22); shed(s, t, 4.6, 6.4, .2); } steel(); m.limb([[-36, 6.5, t], [36, 6.5, t]], [.09, .09], 6, true); }
  // 开关：每个间隔三相一组，落在进线侧和主变侧
  for (const t of [-34.4, -19.4]) for (const b of [-25, 23]) for (const p of [-1, 0, 1]) { const s = b + p * 3.2; steel(); m.box(s, -.3, t, .35, 2.1, .3); m.mat('metal', 'concrete', mx(MC.alloy, MC.concrete, .5), { wear: .4 }); m.box(s, 2.1, t, .5, 2.6, .35, { bottom: true }); shed(s - .35, t, 2.6, 4.5, .19); shed(s + .35, t, 2.6, 4.5, .19); }
  pale(); for (const [b, tr] of [[-25, -14], [23, 18]]) for (const p of [-1, 0, 1]) { const s = b + p * 3.2; wire([s, 12.3, -38], [s, 4.6, -34.4], .3); wire([s + .35, 4.6, -34.4], [s, 6.6, bus[p + 1]], .3); wire([s, 6.6, bus[p + 1]], [s, 4.6, -19.4], .4); wire([s + .35, 4.6, -19.4], [s, 9.4, -15], .3); wire([s, 9.4, -15], [tr + p * 2, 6, -6.7], .5); }
  // 终端塔到进线门架
  const T = top.map(([x, y, z]) => { const dx = x - c[0], dz = z - c[1]; return [dx * C + dz * S, y - y0, -dx * S + dz * C]; }), mid = T.reduce((a, p) => a + p[0], 0) / (T.length || 1); for (const e of [-1, 1]) T.filter(p => (p[0] - mid) * e > 0).sort((a, b) => a[1] - b[1]).forEach((p, i) => { const s = (e < 0 ? -25 : 23) + (i - 1) * 3.2; por(); m.bar([s, 13, -38], [s, 12.3, -39.6], .2); pale(); wire(p, [s, 12.3, -39.6], 1.6); });
}
