// 端点城。原文只有一句玩家的话（479）：大裂谷有起源城和端点城，能找到收钱办事的雇佣兵。样子、大小、位置都没有写。
// 推测的：位置放在裂谷最南端，黄河出峡谷的口上；和起源城一样是旧混凝土房子，小得多，外面一圈混凝土墙，正中是集市和佣兵揽活的楼。
import { Surf } from '../../../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { M } from '../../city.ts';
import { place, stuff, type Era } from '../../kit.ts';
import { container, crate, fence, lampPost, truck, walk, type Pen, type Site as S0 } from '../../north/kit.ts';
import { plaque } from '../../north/sign.ts';
import type { P } from '../../poly.ts';
import { RoadCls, Z, road, within, wn, type Site, type SiteDef } from '../../site.ts';
import { MC, Occ, Site as Lay, T, awning, banner, crowd, jig, mast, merc, mx, rng, type Ware } from '../honghe/lib.ts';
import { dem } from './dem.ts';

const TAU = Math.PI * 2, CONC = mx(MC.concrete, MC.sand, .3, .92), SQ: P[] = [[-78, -62], [84, -62], [84, 62], [-78, 62]];
/** 城墙离中心多远；三座门开在干道上 */
const rad = (a: number) => 640 * (1 + .17 * Math.sin(a * 2 + .6) + .1 * Math.sin(a * 3 + 2.2) + .05 * Math.sin(a * 7 + 1)), RING: P[] = Array.from({ length: 33 }, (_, i) => { const a = i / 32 * TAU; return [Math.cos(a) * rad(a), Math.sin(a) * rad(a)]; });
const GATES: [number, number][] = [[Math.PI / 2, 0], [-Math.PI / 2, 1], [0, 2]];
const out = (x: number, z: number) => Math.hypot(x, z) / rad(Math.atan2(z, x));

/** 一段城墙：混凝土板、扶壁、墙顶走道和铁丝网 */
function wall(p: Pen, L: number, seed: number) { const m = p.f(), H = 6.4, y = p.h(0, 0) - 1.5; m.mat('plain', 'concrete_worn', jig(CONC, .88 + seed % 5 * .04), { seed, wear: .85, soot: .1 }); m.box(0, y, 0, L, H, .5); m.box(-L, y, 0, .5, H + .5, .8); if (p.lod < 1) return; m.box(0, 4.8, 1.2, L, 5, .8, { bottom: true }); if (p.lod < 2) return; m.mat('metal', 'rust', T.rust, { seed, wear: 1 }); for (const s of [-L, 0]) m.bar([s, H, 0], [s, H + 1, -.4], .07); for (const k of [.4, .7, 1]) m.bar([-L, H + k, -.4 * k], [L, H + k, -.4 * k], .03); }
/** 城门：两座方墩夹一道横梁，铁门开着，南门挂城名 */
function gate(p: Pen, i: number) { const m = p.f(); m.mat('plain', 'concrete_worn', CONC, { seed: i, wear: .8, soot: .15 }); for (const e of [-1, 1]) { m.box(e * 11.5, -1.5, 0, 3.6, 12, 3.2); m.box(e * 11.5, 12, 0, 4, 12.6, 3.6, { bottom: true }); } m.box(0, 8.4, 0, 8, 10.6, 1.4, { bottom: true }); m.mat('metal', 'rust', mx(MC.graphite, MC.rust, .4), { seed: 3, wear: .9 }); for (const e of [-1, 1]) m.box(e * 7.6, .1, 4, .18, 7.6, 3.8); if (p.lod < 1) return; m.mat('plain', 'concrete', T.dark); for (const e of [-1, 1]) for (const y of [4, 8.6]) m.box(e * 11.5, y, 3.22, .8, y + 1.2, .05, { bottom: true }); if (i !== 1) plaque(p.at(0, 1.5, 0, true), '端点城', 8.7, 1.6, { bare: true, ink: mx(MC.ceramic, MC.sand, .3), seed: 5, wear: .9 }); lampPost(p.at(-17, 6), 6, true); }

const square = place('dd:square', SQ, [], (_ch: number, e: Era) => {
  const S = new Lay(e, [0, 0], 0), Q = S as unknown as S0, r = rng(479); S.area(SQ, mx(MC.concrete, MC.soil, .35, .86), .9); S.street([[0, -62], [2, 0], [0, 62]], 6, RoadCls.St, { ruin: .1 }); S.street([[2, 0], [40, 2], [84, 0]], 6, RoadCls.St, { ruin: .1 });
  // 佣兵揽活的楼，和旁边一座旧仓库
  S.bld(-44, -34, 24, 13, 17, M.Box, 'flat', 'concrete_worn', CONC, { lit: .5, wear: .6, seed: 4 }); S.bld(-44, -34, 11, 8, 23, M.Box, 'flat', 'concrete', jig(CONC, .92), { lit: .5, wear: .6, seed: 5 }); S.put(-44, -20.7, 0, 12, 0, p => { const m = p.f(); m.mat('plain', 'concrete_worn', jig(CONC, .9), { wear: .7 }); m.box(0, 4.2, 2, 6, 4.6, 2.2, { bottom: true }); for (const s of [-5.4, 5.4]) m.box(s, -.4, 3.8, .25, 4.2, .25); plaque(p, '佣兵', 5.2, 2.2, { c: mx(MC.rust, MC.graphite, .3), ink: T.white, seed: 8, wear: .8 }); });
  S.bld(52, -38, 22, 12, 9, M.Shed, 'shed', 'corrugated', jig(T.tin, .85), { roof: 'corrugated', rtint: T.rust, seed: 6, wear: .8 }); S.put(-66, 30, 0, 6, 0, p => mast(p, 34, 3));
  const W: Ware[] = ['gun', 'ammo', 'scrap', 'food', 'cloth', 'tool', 'water', 'jar']; for (let i = 0; i < 26; i++) { const row = i % 13, n = i > 12, s = -58 + row * 5 + (row > 9 ? 16 : 0), t = n ? 42 : 24; S.put(s, t, n ? Math.PI : 0, 3, 1, p => awning(p, { seed: i * 7 + 1, ware: W[i * 5 % 8], lit: .8, man: true })); }
  for (const [i, [s, t, a]] of ([[34, -18, .1], [46, -17, 0], [60, -18, -.1], [70, 26, 1.5], [70, 44, 1.6]] as const).entries()) S.put(s, t, a, 6, 1, p => truck(p, { kind: i % 2 ? 'pickup' : 'cargo', c: [T.olive, T.rust, T.khaki][i % 3], load: i % 2 ? 'crates' : 'canvas', seed: i })); for (let i = 0; i < 3; i++) S.put(30 + i * 7, -56, 1.57, 7, 1, p => container(p, { c: [MC.vaultBlue, MC.rust, MC.olive][i], seed: i })); for (let i = 0; i < 12; i++) S.put(74 + i % 3 * 1.8, -14 + (i / 3 | 0) * 1.7, r(), 1, 2, p => crate(p.f(), 0, 0, .7, .8 + i % 2 * .4, .6, T.plank, 0, i));
  for (const s of [-62, -26]) S.put(s, -17, 0, 3, 1, p => banner(p, 8, mx(MC.rust, MC.canvas, .3), .7, 3.4)); for (const [s, t] of [[-10, -30], [12, 16], [-12, 52], [30, 54], [-72, -8]]) S.put(s, t, 0, 3, 1, p => lampPost(p, 6.5, true)); crowd(S, [[-30, 33, 34, 26], [-40, -10, 14, 12], [44, 30, 10, 14]], 479); for (let i = 0; i < 6; i++) S.put(-50 + i * 2.6, -15, i, 1, 1, p => merc(p, i + 3)); fence(Q, [[28, -60], [80, -60], [80, -24]], { h: 2.2, wire: true, seed: 2 });
});
const ring = place('dd:ring', RING, [], (_ch: number, e: Era) => {
  const S = new Lay(e, [0, 0], 0), occ = new Occ(); for (const [a, i] of GATES) { const x = Math.cos(a) * rad(a), z = Math.sin(a) * rad(a); S.put(x, z, a - Math.PI / 2, 17, 0, p => gate(p, i)); occ.add(x, z, 15.5); for (const d of [-6, 6]) S.put(x * 1.012 + (i === 2 ? 0 : d), z * 1.012 + (i === 2 ? d : 0), a, 1, 1, p => merc(p, i * 2 + (d > 0 ? 1 : 0))); }
  walk(RING, 8, (s, t, a, i) => { if (occ.free(s, t, 3.4)) S.put(s, t, a + Math.PI, 5, 0, p => wall(p, 4.1, i)); }); for (let i = 0; i < 9; i++) { const a = .5 + i / 9 * TAU, R = rad(a) - 5; if (GATES.some(g => Math.abs(Math.sin((a - g[0]) / 2)) < .06)) continue; S.put(Math.cos(a) * R, Math.sin(a) * R, a, 5, 0, p => { const m = p.f(); m.mat('plain', 'concrete_worn', jig(CONC, .95), { seed: i, wear: .8 }); m.box(0, -1.5, 0, 2.6, 11, 2.6); m.box(0, 11, 0, 3.2, 11.5, 3.2, { bottom: true }); m.mat('plain', 'corrugated', T.rust, { seed: i, wear: .9 }); m.box(0, 14, 0, 3.3, 14.2, 3.3, { bottom: true }); m.mat('metal', 'rust', T.iron); for (const u of [-2.8, 2.8]) for (const v of [-2.8, 2.8]) m.box(u, 11.5, v, .12, 14, .12); if (p.lod > 0) merc(p.at(0, 0, 0, true, 11.5), i); }); }
});

function open(): Site {
  const flat = (x: number, z: number) => dem(x, z) + wn(x, z, 300, 8) * .6, where = within([['square', SQ]]), far = (x: number, z: number) => Math.hypot(x, z) / 1000 + .14 * wn(x, z, 900, 3);
  return {
    center: [0, 0], weight: (x, z) => 1 - smooth(1.05, 1.75, far(x, z)), plain: flat,
    ground(x, z, g) { const e = out(x, z); g.h = mix(dem(0, 0) + (dem(x, z) - dem(0, 0)) * .5, flat(x, z), smooth(.9, 1.6, e)); g.water = -Infinity; g.veg = clamp(.5 * smooth(1.02, 1.5, e) + .2 * wn(x, z, 200, 15) * smooth(1, 1.2, e)); g.surf = e < 1.06 ? Surf.Dirt : Surf.Auto; g.surfW = e < 1.06 ? .85 : .3; },
    region: [[-2400, -2400], [2400, -2400], [2400, 2400], [-2400, 2400]],
    lines: [road('main', [[-60, -2500], [-20, -1300], [0, -640], [0, -62], [2, 0], [0, 62], [0, 640], [40, 1400], [160, 2500]], 6.5, RoadCls.St, { ruin: .12 }), road('east', [[2, 0], [84, 0], [640, 0], [1400, 40], [2500, 120]], 6.5, RoadCls.St, { ruin: .12 }), road('west', [[-78, 10], [-330, 24], [-600, 10]], 5, RoadCls.St, { ruin: .12 })],
    zone: (x, z) => where(x, z) ? Z.Place : out(x, z) < .965 ? Z.OldRes : out(x, z) > 1.08 && far(x, z) < 1.1 && x > -900 && wn(x, z, 380, 14) > -.15 ? Z.Field : Z.Wild,
    keepOut: (x, z) => out(x, z) > .965, wild: () => .05, ruin: () => 0, worn: () => .1, farm: () => 'crop', sizes: { [Z.OldRes]: [36000, 6200] },
    build(c) { if (c.bl.z !== Z.OldRes) return false; const e = out(...c.bl.c); stuff(Object.assign(c, { kept: true, lit: .2 + .3 * c.r() }), 'dense', { t: 0, hw: 2, seed: 1, dens: .95, h: (_x, _z, q) => 6 + q() * q() * 24 * (1.25 - e) }); for (let i = c.out.length - 1; i >= 0; i--) { const b = c.out[i]; if (out(b.x, b.z) > .955) c.out.splice(i, 1); else b.wear *= .6; } return true; },
    places: [square, { ...ring, poly: [] }], place: where,
  };
}
export const duandian: SiteDef = { id: 'duandian', siteKey: 'll:110.5957,35.6335', bounds: [-3000, -3000, 3000, 3000], top: 34, changesAt: [], open };
