// 普通街坊沿街的零碎：人走时撂下的摊子、桌椅、自行车、晾衣绳，候车亭里等车的“人”，井盖口爬出来的菌丝（260、363）。
// 只在 850 米以内按街坊现画（site.ts 的 fringe），不存成楼的记录；越靠市中心和母巢越多，到城边就稀了。
import { smooth } from '../../../../shared/noise.ts';
import { Use, type Block } from '../../city.ts';
import { Z } from '../../site.ts';
import { hiveAt, outAt } from './plan.ts';
import { COL, HV, MC, Pen, T, flesh, jig, laundry, lumps, manhole, mimic, mx, mycel, parasol, rng, seat, shelter, stall, table, trash, type Mesh } from './lib.ts';
const { cos, sin, PI, hypot, floor, min, atan2 } = Math, TAU = PI * 2;

/** 自行车：靠墙或者倒在地上，锈透了 */
function bike(p: Pen, seed: number, down: boolean) {
  const m = p.f(), r = rng(seed * 31 + 3), c = jig([COL.green, COL.red, COL.blue, T.iron][seed % 4], .6), at = (s: number, y: number, t = 0): number[] => down ? [s, .06 + t * .3, y - .4] : [s, y, t + y * .12]; m.mat('metal', 'rust', mx(T.iron, MC.rust, .5), { seed, wear: 1 });
  for (const s of [-.52, .52]) for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, b = (i + 1) / 10 * TAU; m.bar(at(s + cos(a) * .33, .34 + sin(a) * .33), at(s + cos(b) * .33, .34 + sin(b) * .33), .032); } m.mat('metal', 'rust', c, { seed, wear: 1 }); const L = (a: [number, number], b: [number, number], w = .03) => m.bar(at(...a), at(...b), w); L([-.52, .34], [-.12, .3]); L([-.52, .34], [-.2, .78]); L([-.12, .3], [-.24, .9]); L([-.2, .78], [.36, .8]); L([-.12, .3], [.38, .68]); L([.52, .34], [.34, .98]); m.mat('metal', 'rust', T.steel, { wear: .9 }); m.bar(at(.32, .98, -.26), at(.32, .98, .26), .026); m.mat('plain', 'plaster', T.dark); m.bar(at(-.36, .94), at(-.13, .95), .12, .06); if (r() < .5) { m.mat('metal', 'rust', T.steel, { wear: 1 }); m.bar(at(-.75, .7, -.1), at(-.3, .7, -.1), .02); m.bar(at(-.75, .7, .1), at(-.3, .7, .1), .02); }
}
/** 掉在地上的行李 */
function bags(p: Pen, seed: number) { const m = p.f(), r = rng(seed * 7 + 2); for (let i = 0; i < 2 + seed % 3; i++) { m.mat('plain', 'bark', jig([COL.red, COL.blue, T.bag, COL.brick, T.olive][floor(r() * 5)], .75), { seed: seed + i, wear: .9 }); m.box((r() - .5) * 1.6, -.02, (r() - .5) * .9, .2 + r() * .14, .32 + r() * .3, .13 + r() * .06); } }
/** 楼道口、墙根冒出来的一丛菌丝 */
function sprout(p: Pen, seed: number, k: number) { mycel(p, 1.4 + 3 * k, 8 + floor(6 * k), seed, { w: .05 + .04 * k }); lumps(p, .5 + .7 * k, 3 + floor(4 * k), seed); if (p.lod > 2 && k > .5) { const m = p.f(); flesh(m, HV.rope, seed); m.limb([[0, -.1, .3], [.1, .5, .55], [0, 1.3, .75], [.15, 2.4, .8]], [.14, .1, .07, .03], 7); } }

export function fringe(m: Mesh, bl: Block, y: (x: number, z: number) => number, lod: number, here: (q: { x: number; z: number }) => boolean): void {
  if (bl.use >= Use.Field || bl.z === Z.Place || bl.z === Z.Field || bl.z === Z.Wild) return; const [cx, cz] = bl.c, o = outAt(cx, cz); if (o > 260) return; const hv = hiveAt(cx, cz), town = smooth(150, -1100, o), old = bl.z === Z.OldRes, home = old || bl.z === Z.Estate, works = bl.z === Z.Industry || bl.z === Z.Village, q = (works ? .3 : 1) * (.3 + .7 * town), r = rng(bl.seed ^ 0x2f6d), c = bl.curb, n = c.length;
  let A = 0; for (let i = 0; i < n; i++) { const a = c[i], b = c[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1]; } const side = A > 0 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const a = c[i], b = c[(i + 1) % n], L = hypot(b[0] - a[0], b[1] - a[1]); if (L < 16) continue; const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz * side, nz = ux * side, along = atan2(uz * side, ux * side); let stop = L > 70 && bl.z === Z.Urban && r() < .4 ? floor((.25 + r() * .5) * L / 7) : -1;
    for (let j = 0, d = 7; d < L - 7; d += 7, j++) {
      const k = r(), u = r(), v = r(), sd = floor(r() * 65535); /** w：往街坊里多少米；正的在人行道上，负的在路面上 */ const pen = (w: number, da = 0, e = 0) => { const x = a[0] + ux * (d + e) + nx * w, z = a[1] + uz * (d + e) + nz * w; return here({ x, z }) ? new Pen(m, undefined, lod > 2.8 ? 3 : lod > 2.4 ? 2 : 1, (X, Z) => y(X, Z) + (w > 0 ? .16 : .07), x, z, along + da) : undefined; };
      if (j === stop) { const p = pen(1.5); if (!p) continue; shelter(p, 6, sd, ['中山路', '东门', '电影院', '新街口', '钟楼'][sd % 5]); if (lod > 2.4) for (let g = 0; g < 1 + sd % 4; g++) mimic(p.at(-2 + g * 1.3 + u * .5, -.35 - (g % 2) * .4, -PI / 2 + (v - .5) * .8, true), sd + g, { show: .3 + .5 * v }); continue; }
      if (lod < 2.4 || r() > q) continue; const h = min(1, hv * 3);
      if (k < .1) { const p = pen(1 + u * 2.6, v * TAU); if (p) mimic(p, sd, { show: .25 + .45 * u + .3 * h }); }
      else if (k < .13) { const p = pen(2 + u, v * 6); if (p) for (const e of [0, PI]) mimic(p.at(e ? .55 : -.55, 0, e, true), sd + (e ? 7 : 0), { show: .3 + .4 * u }); }
      else if (k < (home ? .18 : .16)) { const p = pen(2.2); if (p) stall(p, sd); }
      else if (k < .21) { const p = pen(2.3, u); if (p) { table(p, sd, 4, .42, .42); if (v < .5) parasol(p, sd, v < .2); if (v > .62) mimic(p.at(.95, 0, PI, true), sd, { sit: .45, show: .5 }); } }
      else if (k < .26) { if (lod < 2.8) continue; for (let g = 0; g < 1 + sd % 5; g++) { const p = pen(3.5, PI / 2 + .1 * (g % 3), g * .55); if (p) bike(p, sd + g, (sd >> g) % 4 === 0); } }
      else if (k < .3) { const p = pen(1.2, u < .5 ? 0 : PI); if (p) v < .5 ? seat(p, sd) : trash(p, sd); }
      else if (k < .33) { const p = pen(1 + 2 * u, v * 6); if (p) bags(p, sd); }
      else if (k < (home ? .4 : .335)) { const p = pen(4.1 + u); if (p) laundry(p, 5 + 2 * u, sd & 1023); }
      else if (k < .37 + .1 * h) { const p = pen(-2.2 - u * 2); if (p) manhole(p, sd & 255, .25 + .4 * u + .5 * h); }
      else if (k < .4 + .3 * h) { const p = pen(4 - .6 * u); if (p) sprout(p, sd & 1023, .2 + .4 * u + .5 * h); }
    }
  }
}

