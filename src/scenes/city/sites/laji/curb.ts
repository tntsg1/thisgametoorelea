// 街边：每个街坊的路缘和房子之间那条两米多宽的空地。摆摊的、修车的、拣废件的、晾衣服的都挤在这里，人走在路中间（302 写到小贩；其余推测）。
// 只在 850 米以内按街坊现画（site.ts 的 fringe），不存成楼的记录；250 米外就是一条褪色的布篷。
import { rng } from '../../../../shared/noise.ts';
import { folk } from '../../folk.ts';
import type { Mesh } from '../../mesh.ts';
import { Pen, barrow, crate, laundry, log, oil, truck, wheel } from '../../north/kit.ts';
import { wok } from '../../home/shopkit.ts';
import { CLOTH, MC, T, awning, beast, jig, mx, type P, type RGB } from '../honghe/lib.ts';
import { heap } from '../honghe/scrap.ts';

const { canvas, graphite, olive, rust, soil, vaultBlue } = MC, HP = Math.PI / 2;
/** 背着麻袋的人 */
const sack = (p: Pen, seed: number, near: boolean) => { const m = p.f(); folk(m, 0, 0, 0, 0, seed, near, { step: .2, pack: false }); p.f(); m.mat('plain', 'plaster', jig(mx(canvas, soil, .3 + seed % 3 * .15), .9), { seed, wear: .8 }); m.limb([[-.2, .85, 0], [-.3, 1.15, .02], [-.22, 1.5, 0]], [.12, .27, .13], near ? 7 : 4, true); };
/** 翻过来修的板车：两只轮子朝天 */
const cart = (p: Pen, seed: number) => { const m = p.f(); m.mat('plain', 'bark', T.plank, { seed, wear: .9 }); m.box(0, .55, 0, .95, .62, .5, { bottom: true }); for (const e of [-1, 1]) { m.box(0, .62, e * .48, .95, .82, .025); m.bar([.9, .6, e * .4], [2.1, .78, e * .34], .06); wheel(m, -.1, e * .62, .4, .08, p.lod > 2 ? 12 : 7); } m.bar([2.1, .78, -.36], [2.1, .78, .36], .05); for (let i = 0; i < 4; i++) { m.mat('plain', i % 2 ? 'plaster' : 'rust', i % 2 ? jig(mx(canvas, soil, .4), .9) : jig(mx(rust, graphite, .3), .9), { seed: i, wear: .8 }); m.box(-.6 + i * .4, .62, (i % 2 - .5) * .3, .2, .95 + i % 3 * .14, .2); } };

/** 一段街边：中心、朝向、半长、种子。朝街的一面是 −t */
export interface Strip { x: number; z: number; ux: number; uz: number; a: number; seed: number; c: RGB }
export function curb(m: Mesh, b: Strip, y0: number, fine: number) {
  if (fine < 2.2) { m.frame(b.x, y0, b.z, b.ux, b.uz); m.mat('plain', 'plaster', b.c, { seed: b.seed, wear: .7 }); const h = 2.1, q = [[-b.a, h, -.95], [b.a, h, -.95], [b.a, h + .4, .95], [-b.a, h + .4, .95]]; m.quad(q, [0, 1, -.2], [[0, 0], [4, 0], [4, 2], [0, 2]]); if (b.seed % 3 === 0) m.box(0, 0, .3, b.a * .8, .8, .45); return; } const near = fine > 2.6, r = rng(b.seed * 31 + 7), a = Math.atan2(b.uz, b.ux), p = new Pen(m, undefined, near ? 3 : 2, () => y0, b.x, b.z, a), k = r(), at = (s: number, t: number, da = 0) => p.at(s, t, da, true, t < -1.35 ? -.16 : 0) /* 人行道比路面高 16 厘米 */, sd = b.seed % 9000, L = b.a;
  /** 走在路上和站在摊前的人 */
  const man = (s: number, t: number, w: number, i: number) => { const q = at(s, t, w); if ((sd + i) % 4 === 0) sack(q, sd + i, near); else folk(q.f(), 0, 0, 0, 0, sd + i, near, { step: t < -2 ? .24 : .04, h: (sd + i) % 7 === 0 ? 1.28 : undefined }); };
  if (k < .46) { // 棚摊
    const n = L > 4 ? 2 + (r() < .4 ? 1 : 0) : 1, w = L / n; for (let i = 0; i < n; i++) awning(at(-L + w * (2 * i + 1), 0, (r() - .5) * .12), { w: Math.min(w * .82, 1.35 + r() * .8), d: .95, seed: sd + i * 7, lit: r() < .6 ? .4 : 0, man: r() < .8 }); if (near) for (let i = 0; i < 2 + r() * 3; i++) man((r() * 2 - 1) * L, -1.7 - r() * .6, HP + (r() - .5), 20 + i);
  } else if (k < .62) { // 拣废件的：一小堆，两只桶，蹲着的人
    heap(at(-L * .45, 0), 1.35, .8, sd, { sq: .7, n: near ? 16 : 6 }); const q = p.f(); for (let i = 0; i < 3; i++) oil(q, L * .1 + i * .72, .25 - i % 2 * .3, [T.rust, T.blue, T.olive, T.red][(sd + i) % 4], i, near ? 10 : 6); if (near) { barrow(at(L * .75, -.3, r() * 3), sd); folk(at(-L * .45 + 1.7, -.2).f(), 0, 0, 0, Math.PI, sd + 3, true, { sit: .3 }); }
  } else if (k < .74) { // 小吃摊
    wok(at(-L * .5, 0), 0, 0, .55); const q = p.f(); for (let i = 0; i < 2; i++) { const s = L * .15 + i * 2; q.mat('plain', 'bark', jig(T.plank, .9), { seed: i, wear: .7 }); q.box(s, .6, 0, .62, .66, .4, { bottom: true }); for (const e of [-.5, .5]) q.box(s + e, 0, 0, .05, .6, .3); if (near) for (const e of [-1, 1]) if (r() < .75) { folk(at(s, e * .75).f(), 0, 0, 0, -e * HP, sd + 30 + i * 2 + e, true, { sit: .34 }); p.f(); } } q.mat('plain', 'plaster', jig(CLOTH[sd % 8], .95), { wear: .6 }); q.quad([[-L * .2, 2.15, -1], [L, 2.05, -1], [L, 2.5, 1], [-L * .2, 2.6, 1]], [0, 1, -.2], [[0, 0], [4, 0], [4, 2], [0, 2]]); for (const s of [-L * .2, L]) q.bar([s, 0, -1], [s, 2.1, -1], .05);
  } else if (k < .84) { // 停着的车或拴着的牲口，占半边路
    if (r() < .6) truck(at(0, -2.1, r() < .5 ? 0 : Math.PI), { kind: r() < .7 ? 'pickup' : 'cargo', c: [mx(rust, graphite, .3), T.khaki, mx(vaultBlue, graphite, .3), mx(olive, graphite, .2)][sd % 4], load: r() < .5 ? 'crates' : 'none', seed: sd }); else beast(at(0, -1, (r() - .5) * .4), { seed: sd % 97, load: true }); if (near) man(L * .7, -1.2, r() * 6, 5);
  } else { // 板车、木箱、柴、晾着的衣服
    cart(at(-L * .4, -.1, (r() - .5) * .5), sd); const q = p.f(); for (let i = 0; i < 4; i++) crate(q, L * .25 + i % 2 * .95, i > 1 ? .1 : 0, .4, .5, .34, T.plank, i > 1 ? .5 : 0, sd + i); if (near) { laundry(at(L * .2, .7), L * .6, sd); for (let i = 0; i < 5; i++) log(p.f(), [L * .8, .08 + (i >> 1) * .13, -.3 + i * .1], [L * .8 + 1.1, .08 + (i >> 1) * .13, -.3 + i * .1], .06, 5, T.old, i); }
  }
  if (near) for (let i = 0; i < 1 + r() * 2.6; i++) man((r() * 2 - 1) * (L + 3), -2.6 - r() * 3, r() < .5 ? (r() - .5) * .5 : Math.PI + (r() - .5) * .5, 50 + i);
}
/** 沿街坊边线一段段摆：每段半长 a，朝街的一面是 −t。odds 是每隔二十来米摆一段的概率 */
export function strips(lot: P[], r: () => number, odds: number, put: (f: Strip) => void) {
  const A = lot.reduce((s, p, i) => { const q = lot[(i + 1) % lot.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) > 0 ? 1 : -1; // A > 0 时，沿边前进方向的右手（+t）在里面
  for (let i = 0; i < lot.length; i++) { const p = lot[i], q = lot[(i + 1) % lot.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 14) continue; const ux = (q[0] - p[0]) / l * A, uz = (q[1] - p[1]) / l * A; for (let d = 6 + r() * 14; d < l - 7; d += 15 + r() * 22) { if (r() > odds) continue; const a = 2.6 + r() * 2.6, e = d / l; if (d < a + 1 || d > l - a - 1) continue; put({ x: p[0] + (q[0] - p[0]) * e + uz * 1.2, z: p[1] + (q[1] - p[1]) * e - ux * 1.2, ux, uz, a, c: CLOTH[Math.floor(r() * 8)], seed: Math.floor(r() * 65535) }); } }
}
