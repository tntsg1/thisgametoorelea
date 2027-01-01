// 落叶城换装大厅（618 起）：一座长 620 米、跨度 100 米、高 60 米的拱棚，罩住车站南边的整个货场。
// 依据：556 工业品和粮食在这里换车；618 最重要的设施是火车站和物流仓库；986 东西南北物资交换的枢纽。
// 大厅本身、尺寸和吊运的办法原文没写，是推测：列车开进棚里不解编，顶上的行车把货箱和粮斗直接从一列搬到另一列；棚里按去向分成东、南、西、北四段。
import { hanzi } from '../../hanzi.ts';
import { place, type Place } from '../../kit.ts';
import { STA, T as C, fr } from './plan.ts';
import { HUE, MC, Site, T, TINS, face, jig, lampBox, mx, rng, slim, type Era, type P, type Pen, type RGB } from './lib.ts';

/** 大厅的范围：s 从西到东，t 是中线，R 是半跨 */
export const HALL = { s0: -48, s1: 572, t: 104.5, R: 50, leg: 15, top: 60 } as const;
const N = 31, B = (HALL.s1 - HALL.s0) / N, RISE = HALL.top - HALL.leg, FRAME: RGB = mx(MC.ceramic, MC.alloy, .18, .98), HOIST: RGB = mx(HUE.warn, MC.rust, .1), FLOOR: RGB = mx(MC.concrete, MC.graphite, .16, .86), BOX: RGB[] = [HUE.union, HUE.rust, HUE.white, T.olive, HUE.warn];
/** 拱线上的点：u 从 0 到 1，o 是往里收多少 */
const arc = (u: number, o = 0): [number, number] => { const a = Math.PI * u; return [-Math.cos(a) * (HALL.R - o), HALL.leg + Math.sin(a) * (RISE - o)]; };

function rib(p: Pen, end: boolean) {
  const m = p.f(), lod = p.lod < 1.6 ? 0 : p.lod, K = lod && !m.far ? 16 : 8, D = 2.6; m.mat('metal', 'concrete', FRAME, { wear: .25, seed: 3 });
  for (const e of [-1, 1]) { const t = e * (HALL.R - .6); m.box(0, -1, t, 1.5, .9, 1.5); if (lod < 1) { m.bar([0, .6, t], [0, HALL.leg, e * (HALL.R - D / 2)], 1.6); continue; } for (const q of [-1, 1]) m.bar([q * 1.1, .8, t], [q * .3, HALL.leg, e * HALL.R], .62); m.bar([0, .8, t - e * .4], [0, HALL.leg, e * (HALL.R - D)], .55); }
  for (let k = 0; k < K; k++) { const a = arc(k / K), b = arc((k + 1) / K); m.bar([0, a[1], a[0]], [0, b[1], b[0]], lod < 1 ? 1.8 : end ? 1.1 : .8); if (lod < 1) continue; const c = arc(k / K, D), d = arc((k + 1) / K, D); m.bar([0, c[1], c[0]], [0, d[1], d[0]], .5); if (!m.far) { m.bar([0, a[1], a[0]], [0, d[1], d[0]], .24); m.bar([0, c[1], c[0]], [0, a[1], a[0]], .24); } }
}
/** 两道拱之间的屋面：铁皮和采光带相间，两边各敞开十几米，货车随便进出 */
function skin(p: Pen, i: number) {
  const m = p.f(), lod = p.lod, K = m.far ? 8 : 16, h = B / 2, step = 16 / K;
  for (let k = 0; k < K; k++) { const j = k * step, glass = j === 4 || j === 5 || j === 10 || j === 11, a = arc(k / K, -.5), b = arc((k + 1) / K, -.5), l = Math.hypot(b[0] - a[0], b[1] - a[1]), ny = (b[0] - a[0]) / l, nt = -(b[1] - a[1]) / l;
    for (const q of [1, -1]) { if (glass) m.mat('pane', 'concrete', mx(HUE.glass, MC.ceramic, .4), { lit: 0 }); else m.mat('plain', 'corrugated', jig(k < 2 || k > K - 3 ? TINS[3] : TINS[0], .97 + (i * 7 + k * 3) % 5 * .015), { seed: i + k, wear: .3, soot: q < 0 ? .1 : .03 }); const y = q * .06; face(m, [[-h, a[1] + y, a[0]], [h, a[1] + y, a[0]], [h, b[1] + y, b[0]], [-h, b[1] + y, b[0]]], [0, ny * q, nt * q]); } }
  if (lod < 1) return; m.mat('metal', 'concrete', FRAME, { wear: .3 }); for (const k of !m.far ? [0, 2, 4, 6, 8, 10, 12, 14, 16] : lod > 1.6 ? [0, 4, 8, 12, 16] : []) { const a = arc(k / 16, .3); m.bar([-h, a[1], a[0]], [h, a[1], a[0]], .34); }
  // 屋脊上的通风口；两侧的行车轨道梁，挂在拱脚上头
  m.mat('plain', 'corrugated', TINS[3], { wear: .4 }); m.box(0, HALL.top + .4, 0, h - 2, HALL.top + 2.6, 2.6, { bottom: false }); m.mat('metal', 'concrete', HOIST, { wear: .35 }); for (const [y, t] of RAILS) for (const e of [-1, 1]) m.box(0, y - 1.3, e * t, h, y, .45, { bottom: true });
}
/** 上下两层行车各走各的轨道：高 24 米的一层搬货箱，高 36 米的一层搬粮斗 */
const RAILS: [number, number][] = [[24, 47.4], [36, 43.2]];
function crane(p: Pen, tier: 0 | 1, seed: number) {
  const [y, w] = RAILS[tier], m = p.f(), lod = p.lod, r = rng(seed * 97 + 5); m.mat('metal', 'concrete', HOIST, { wear: .35, seed });
  for (const q of [-1, 1]) m.box(q * 2.6, y + .3, 0, .5, y + 2.3, w, { bottom: true }); for (const e of [-1, 1]) m.box(0, y, e * w, 4.2, y + 1.4, .9, { bottom: true });
  if (lod > 1.6) { m.mat('metal', 'rust', HUE.steel, { wear: .4 }); for (let t = -w + 4; t < w; t += 6) m.box(0, y + .5, t, 2.2, y + .8, .12); }
  const spots = tier ? [-24, 23] : [-38, -3, 26]; for (const t0 of spots) { const t = t0 + (r() - .5) * 5, low = tier ? 15 + r() * 10 : 12.5 + r() * 6; m.mat('plain', 'concrete', HUE.dark, { wear: .3 }); m.box(0, y + 2.3, t, 2.4, y + 4.1, 2, { bottom: true }); m.mat('metal', 'rust', HUE.steel); if (!m.far) for (const a of [-1, 1]) for (const b of [-1, 1]) m.bar([a * 1.9, low, t + b * .9], [a * 1.9, y + 2.4, t + b * .9], .09);
    if (tier) { m.mat('metal', 'concrete', HUE.zinc, { wear: .4 }); m.tube(0, low - 4.4, t, .7, low - 2, 2.1, lod > 2 ? 14 : 8); m.tube(0, low - 2, t, 2.1, low, 2.1, lod > 2 ? 14 : 8); } else { m.mat('metal', 'concrete', HOIST); m.box(0, low - .35, t, 3.1, low, 1.2, { bottom: true }); m.mat('plain', 'corrugated', BOX[Math.floor(r() * BOX.length)], { seed, wear: .5 }); m.box(0, low - 3, t, 3.05, low - .4, 1.22, { bottom: true }); } }
  for (const t of [-w * .55, 0, w * .55]) lampBox(m, 0, y + .1, t, 1.1, .3, 1);
}
/** 棚里按去向分四段，吊牌两面都有字 */
const WAYS: [string, RGB][] = [['西', HUE.rust], ['北', HUE.union], ['南', T.olive], ['东', HUE.warn]];

export function hall(S: Site, ch: number, hub: number) {
  S.area([[HALL.s0 - 4, 82.6], [HALL.s1 + 4, 82.6], [HALL.s1 + 4, 155.6], [HALL.s0 - 4, 155.6]], FLOOR, 1); const mid = (i: number) => HALL.s0 + i * B, r = rng(986); const c = HALL.t;
  for (let i = 0; i <= N; i++) S.put(mid(i), c, 0, HALL.R + 4, 0, p => rib(p, i === 0 || i === N)); for (let i = 0; i < N; i++) S.put(mid(i) + B / 2, c, 0, HALL.R + 4, 0, p => skin(p, i));
  const n = ch >= hub ? 9 : 6; for (let i = 0; i < n; i++) S.put(HALL.s0 + 40 + (i + .5 + (r() - .5) * .4) * 540 / n, c, 0, 48, 0, p => crane(p, 0, i)); for (let i = 0; i < 4; i++) S.put(HALL.s0 + 90 + i * 72, c, 0, 44, 0, p => crane(p, 1, i + 20));
  WAYS.forEach(([w, col], i) => { for (const k of [0, 1]) S.put(HALL.s0 + 52 + i * 155 + k * 62, c, 0, 9, 0, p => { const m = p.f(), y = 42; m.mat('metal', 'rust', HUE.steel); for (const t of [-5, 5]) m.bar([0, y + 10, t], [0, HALL.top - 4, t], .2); m.mat('plain', 'concrete', col, { wear: .25, seed: i }); m.box(0, y, 0, .35, y + 10, 6.5, { bottom: true }); for (const a of [Math.PI / 2, -Math.PI / 2]) { const q = p.at(0, 0, a, true), g = q.f(); g.mat('glow', 'concrete', [.95, .94, .88], { lit: .55 }); hanzi(g, w, -4, y + 1, .4, 8, { d: .1, flat: true }); } }); });
  for (const e of [-1, 1]) S.put(e < 0 ? HALL.s0 : HALL.s1, c, e < 0 ? Math.PI / 2 : -Math.PI / 2, HALL.R, 0, p => { const m = p.f(), y = 45; m.mat('plain', 'concrete', HUE.union, { wear: .25 }); const z = 1.6; m.box(0, y - 1.2, z, 30, y + 8.4, .4, { bottom: true }); m.mat('glow', 'concrete', [.96, .95, .9], { lit: .7 }); hanzi(m, '落叶城换装站', -25.5, y, z + .45, 7.2, { d: .12, flat: true }); });
}

/** 空中吊运线：门架跨在街上，货箱吊着走，从大厅直接送进仓库，不占路面。门架每 40 米一座 */
export function flyway(S: Site, pts: P[], half: number, seed: number) {
  const H = 17, r = rng(seed * 131 + 7); let k = 0; slim(S.e, () => { for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], ds = b[0] - a[0], dt = b[1] - a[1], l = Math.hypot(ds, dt), n = Math.max(1, Math.round(l / 40)), L = l / n / 2, g = Math.atan2(dt, ds);
    for (let j = 0; j < n; j++, k++) { const q = (j + .5) / n, id = k, load = [r() < .72 ? r() * 1.5 - .75 : 9, r() < .72 ? r() * 1.5 - .75 : 9], tint = [Math.floor(r() * BOX.length), Math.floor(r() * BOX.length)];
      S.put(a[0] + ds * q, a[1] + dt * q, g, L + 4, 0, p => { const m = p.f(), lod = p.lod, y0 = p.h(-L, 0) + H, y1 = p.h(L, 0) + H; m.mat('metal', 'concrete', FRAME, { wear: .3, seed: id });
        for (const e of [-1, 1]) { const u = p.h(0, e * half); m.bar([0, u - .5, e * half], [0, H + 1.1, e * (half - 1.4)], lod < 1 ? 1 : .62); if (lod > 1) m.box(0, u - .4, e * half, .8, u + .5, .8); } m.bar([0, H + 1.1, -half + 1.2], [0, H + 1.1, half - 1.2], .8);
        m.mat('metal', 'concrete', HOIST, { wear: .35 }); for (const e of [-1, 1]) m.bar([-L, y0 + .2, e * 2.3], [L, y1 + .2, e * 2.3], .55, .9);
        for (const e of [0, 1]) { const x = load[e] * L; if (load[e] > 1) continue; const t = (e * 2 - 1) * 2.3, y = y0 + (y1 - y0) * (x + L) / (2 * L); m.mat('plain', 'concrete', HUE.dark, { wear: .3 }); m.box(x, y - 1.1, t, 2.4, y - .3, .7, { bottom: true }); if (lod > 1) { m.mat('metal', 'rust', HUE.steel); for (const c of [-2, 2]) m.bar([x + c, y - 2.2, t], [x + c, y - 1, t], .14); } m.mat('plain', 'corrugated', BOX[tint[e]], { seed: id + e, wear: .45 }); m.box(x, y - 4.8, t, 3.05, y - 2.2, 1.22, { bottom: true }); m.mat('glow', 'concrete', e ? [1, .9, .7] : [1, .25, .15], { lit: 1 }); if (lod > 1.6) m.box(x + (e ? 3.07 : -3.07), y - 2.7, t, .03, y - 2.5, .5); } }); } } });
}
/** 吊运线占的一条：沿货场南边的大街往两头，再沿仓库区中间那条街往南 */
const RUN: P[] = ([[-1150, 150], [1270, 150], [1270, 182], [348, 182], [340, 560], [350, 945], [312, 945], [300, 560], [312, 182], [-1150, 182]] as P[]).map(([s, t]) => fr(s, t));
export const flyways: Place[] = [place('ly:fly', RUN, [C.boom, C.hub], (ch: number, e: Era) => { if (ch < C.boom) return; const S = new Site(e, [STA.x, STA.z], STA.a); flyway(S, [[330, 176], [320, 560], [331, 920]], 6.6, 1); if (ch < C.hub) return; flyway(S, [[-1120, 165], [310, 165]], 8.6, 2); flyway(S, [[350, 165], [1240, 165]], 8.6, 3); })];
