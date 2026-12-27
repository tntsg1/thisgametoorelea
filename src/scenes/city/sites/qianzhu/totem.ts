// 一根根图腾柱和拉在柱子之间的铁索（706、708、711）。柱身分节：素面的鼓石、刻纹的箍、朝四面的兽面；柱头蹲着一整只。铁索一圈圈缠在柱身中段，香客往上面系布条。样子是推测。
import { place, type Place } from '../../kit.ts';
import { head, seated, type Skin } from './beasts.ts';
import { CLOTHS, IRON, MARIGOLD, MC, PAINT, PI, Pen, RUSTY, STONES, Site, TAU, WARM, abs, cos, floor, hypot, jig, max, min, mix, mx, near2, rng, round, sin, type Mesh, type P, type RGB } from './kit.ts';
import { BOX, chains, pillars, plain, type Chain, type Pillar } from './plan.ts';

/** 一段铁索：近处一环横一环竖，远处是一条细杆 */
export function links(m: Mesh, L: number, pts: number[][], w: number, fine: boolean): void {
  m.mat('metal', 'rust', w > .25 ? IRON : RUSTY, { wear: .7, seed: 5 }); if (!fine) { for (let i = 0; i + 1 < pts.length; i++) m.bar(pts[i], pts[i + 1], w * (L > 1 ? .62 : .8)); return; }
  const step = w * 2.5; let odd = 0; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], D = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = max(1, round(D / step)); for (let j = 0; j < n; j++, odd ^= 1) { const u = j / n - .12 / n, v = (j + 1.12) / n, p = [0, 1, 2].map(c => mix(a[c], b[c], u)), q = [0, 1, 2].map(c => mix(a[c], b[c], v)); m.bar(p, q, odd ? w : w * .3, odd ? w * .3 : w); } }
}
const sagging = (a: number[], b: number[], sag: number, n: number): number[][] => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [mix(a[0], b[0], t), mix(a[1], b[1], t) - sag * 4 * t * (1 - t), mix(a[2], b[2], t)]; });

export function totem(p: Pen, q: Pillar): void {
  const m = p.f(), L = p.lod, r = rng(q.seed * 53 + 7), H = q.H, R = q.r, n = L > 2 ? (q.make === 2 ? 10 : 8) : L > 1 ? 6 : 4, c = jig(STONES[q.make], .9 + r() * .2), mat = (['concrete_worn', 'rock_mossy', 'bark', 'plaster'] as const)[q.make], dye = q.make === 2 || q.rank < 2 || r() < .3 ? PAINT[floor(r() * 5)] : undefined, S: Skin = { mat, c, dye, seed: q.seed }, st = { seed: q.seed, wear: .5 + r() * .3 }, top = (y: number): number => R * mix(1, .74, y / H);
  if (L < 1) { m.mat('plain', mat, c, st); m.tube(0, -1, 0, R, H, R * .74, 4, false); const k = top(H) * 1.05; m.box(0, H, 0, k, H + k * 3.4, k); return; }
  // 柱础：两级八角石
  m.mat('plain', 'rock_mossy', jig(STONES[q.make === 2 ? 1 : q.make], .8), { wear: .8, seed: q.seed }); m.tube(0, -1.6, 0, R * 2.3, .35, R * 2.25, L > 1 ? 8 : 5); m.tube(0, .35, 0, R * 1.7, .8, R * 1.6, L > 1 ? 8 : 5);
  // 柱身分节
  const y0 = .8, faces: number[] = []; if (L < 2) { m.mat('plain', mat, c, st); m.tube(0, y0, 0, R, H, R * .74, n, false); } else {
    let y = y0, i = 0; const hk = R * 1.02; while (y < H - .01) { const carved = i % 3 === 1 && H - y > hk * 4.2 && y > 2.4, h = carved ? hk * 1.9 : min(H - y, 1.5 + r() * 1.9 + H * .03), y1 = H - y - h < .7 ? H : y + h; m.mat('plain', mat, jig(c, .93 + (i * 7 % 5) * .035), st); m.tube(0, y, 0, top(y), y1, top(y1), n, false); if (carved) faces.push(y + hk * .1); /* 箍 */ if (y1 < H) { m.mat('plain', i % 2 && dye ? 'plaster' : mat, i % 2 && dye ? dye : jig(c, .78), st); m.tube(0, y1 - .16, 0, top(y1) * 1.13, y1 + .12, top(y1) * 1.13, n); } y = y1; i++; }
    // 兽面：丘上和大族的柱子两面都有，别的只有正面
    faces.slice(0, L > 2 ? 4 : 2).forEach((fy, j) => { const k = top(fy) * .82, kind = j === 0 ? q.kind : (['wolf', 'bear', 'ox', 'monkey', 'eagle', 'leopard', q.kind] as const)[floor(r() * 7)], both = q.rank < 3 ? 2 : 1; for (let e = 0; e < both; e++) { const a = e * PI, f = m.sub(cos(a) * top(fy) * .42, 0, sin(a) * top(fy) * .42, cos(a), sin(a)); head(m, L, fy, k, kind, { ...S, seed: q.seed + j }); f(); } });
    // 柱头：一块方板，边上刻一圈牙
    const hr = top(H); m.mat('plain', mat, jig(c, .85), st); m.box(0, H - .1, 0, hr * 1.35, H + .35, hr * 1.35, { bottom: true }); if (L > 2) { m.mat('plain', dye ? 'plaster' : mat, dye ?? jig(c, .65), st); for (const e of [-1, 1]) for (let j = -2; j < 3; j++) { m.box(j * hr * .52, H + .04, e * hr * 1.36, hr * .15, H + .22, .04, { bottom: true }); m.box(e * hr * 1.36, H + .04, j * hr * .52, .04, H + .22, hr * .15, { bottom: true }); } }
  }
  seated(m, L, H + (L > 1 ? .35 : 0), top(H) * (q.rank === 0 ? 1.28 : 1.08), q.kind, S, q.rank === 0);
  if (L < 2 || q.kind === 'moon' && q.H < 8) return;
  // 缠在柱身上的铁索
  const w = q.rank === 0 ? .42 : q.rank === 1 ? .3 : .15, turns = q.rank < 2 ? 5 : 2 + q.seed % 3, h0 = q.rank < 2 ? H * .16 : 2.1 + r() * 1.4, h1 = min(H * .8, h0 + turns * (q.rank < 2 ? 2.6 : 1.15)), seg = turns * (L > 2 ? 9 : 5), a0 = r() * TAU; links(m, L, Array.from({ length: seg + 1 }, (_, i) => { const t = i / seg, a = a0 + t * turns * TAU, y = mix(h0, h1, t), k = top(y) * 1.06 + w * .6; return [cos(a) * k, y, sin(a) * k]; }), w, L > 2);
  if (L < 3) return;
  // 香客系的布条、花环、供在脚下的碗和灯
  const cloth = q.rank < 2 ? 26 : q.rank === 2 ? 9 : 6; for (let i = 0; i < cloth; i++) { const a = r() * TAU, y = 1.3 + r() * 1.5, k = top(y) + .09, d = m.sub(cos(a) * k, 0, sin(a) * k, -sin(a), cos(a)); m.mat('plain', 'plaster', jig(CLOTHS[floor(r() * 5)], .85 + r() * .25), { wear: .5 }); m.box(0, y - .3 - r() * .5, 0, .05 + r() * .05, y, .012, { bottom: true }); d(); }
  if (r() < (q.rank === 3 ? .6 : .85)) { m.mat('plain', 'foliage', jig(MARIGOLD, 1), { wear: .2 }); const k = top(1.2) + .07, N = 10; m.limb(Array.from({ length: N + 1 }, (_, i) => [cos(i / N * TAU) * k, 1.25 + sin(i * 2.1) * .06, sin(i / N * TAU) * k]), Array(N + 1).fill(.075), 4); }
  const D = R * 2.3 + .35; for (let i = 0; i < (q.rank < 2 ? 14 : 5); i++) { const a = r() * TAU, s = cos(a) * (D + r() * .4), t = sin(a) * (D + r() * .4), gy = p.h(s, t); if (i % 3 === 0) { m.mat('plain', 'plaster', jig(STONES[0], .8)); m.tube(s, gy, t, .09, gy + .07, .13, 6); m.mat('lamp', 'concrete', WARM, { lit: .7 }); m.tube(s, gy + .07, t, .03, gy + .15, .012, 4); } else { m.mat('metal', 'concrete', mx(MC.hazard, MC.rust, .5, .8), { wear: .4 }); m.tube(s, gy, t, .1, gy + .1, .17, 7, false); m.mat('plain', 'foliage', i % 2 ? MARIGOLD : jig(PAINT[1], 1)); m.tube(s, gy + .06, t, .13, gy + .11, .05, 5); } }
}

const hang = (p: Pen, c: Chain, D: number): void => { const m = p.f(), L = p.lod, a = [-D / 2, plain(c.a.x, c.a.z) - p.y + c.ya, 0], b = [D / 2, plain(c.b.x, c.b.z) - p.y + c.yb, 0], ra = c.a.r * .85, rb = c.b.r * .85; a[0] += ra; b[0] -= rb; const pts = sagging(a, b, c.sag, L > 2 ? 14 : L > 1 ? 8 : 5); links(m, L, pts, c.w, L > 2 && D < 70); if (L > 2) { /* 索上挂的布条和小铃 */ const r = rng(round(c.a.x + c.b.z)); for (let i = 1; i < pts.length - 1; i += 2) { const q = pts[i]; if (r() < .45) continue; m.mat('plain', 'plaster', jig(CLOTHS[floor(r() * 5)], .85 + r() * .2), { wear: .5 }); m.box(q[0], q[1] - .6 - r() * .7, 0, .13, q[1], .014, { bottom: true }); } } };

const CELL = 460, NX = Math.ceil((BOX[2] - BOX[0]) / CELL); export const cellPoly = (i: number, j: number): P[] => { const x = BOX[0] + i * CELL, z = BOX[1] + j * CELL; return [[x, z], [x + CELL, z], [x + CELL, z + CELL], [x, z + CELL]]; };
const cellOf = (x: number, z: number): number => floor((x - BOX[0]) / CELL) * NX + floor((z - BOX[1]) / CELL);
/** 柱子和铁索按四百六十米的格子分开，走到哪里装到哪里 */
export const totems = (): Place[] => { const has = new Set(pillars().map(q => cellOf(q.x, q.z))); return [...has].map(k => place('qz:zhu' + k, cellPoly(floor(k / NX), k % NX), [], (_, e) => { const S = new Site(e, [0, 0], 0); for (const q of pillars()) if (cellOf(q.x, q.z) === k) S.put(q.x, q.z, q.g, q.r * 3.2, 0, p => totem(p, q)); near2(e, () => { for (const c of chains()) { const x = (c.a.x + c.b.x) / 2, z = (c.a.z + c.b.z) / 2; if (cellOf(x, z) !== k) continue; const D = hypot(c.b.x - c.a.x, c.b.z - c.a.z), g = Math.atan2(c.b.z - c.a.z, c.b.x - c.a.x); S.put(x, z, g, D / 2 + 1, c.w > .25 ? 1 : 2, p => hang(p, c, D)); } }, 1); })); };
void abs; export type { RGB };
