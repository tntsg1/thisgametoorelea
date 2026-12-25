// 滩头阵地（601–786）：变种人在海岸后面挖了几道战壕，铁丝网、钢板掩体、炮位，纵深五公里（787）。786 章打下来以后只剩破掩体、弹坑和烧毁的车，城长到哪儿就填到哪儿。
// 几道战壕离岸多远、炮位和窝棚的数量是推测。
import { noise2, rng, smooth } from '../../../../shared/noise.ts';
import { place, type Place } from '../../kit.ts';
import { crater, fire, junk, oil, razor } from '../../north/kit.ts';
import { brute } from '../laji/lab.ts';
import { wire } from '../luoye/lib.ts';
import { people } from '../xizhou/folk.ts';
import { dugout, gunPit, trench, wreck } from '../xizhou/war.ts';
import { K, MC, Pen, Site, T as TT, face, jig, mix, mx, reefs, truck, type P, type RGB } from './lib.ts';
import { ROWS, BOX, CAMP, COAST, T, beach, beiD, edge, grown, hengD, inlandAt, ordAt, railD, rect, riverAt } from './plan.ts';

const FOE: RGB = mx(K.khaki, MC.rust, .4, .8), PLATE: RGB = mx(MC.rust, MC.graphite, .4, .85);
/** 这块地方到这一章是不是已经被清掉或盖住了 */
const taken = (x: number, z: number, ch: number): boolean => ch >= T.dock && x > CAMP.x0 - 60 && x < CAMP.x1 + 60 && z > CAMP.z0 - 60 || ch >= T.box && (ordAt(x, z) < grown(ch) + 90 || beiD(x, z) < 30) || ch >= T.city && (hengD(x, z) < 34 || railD(x, z) < 40 || x > 1100 && x < 2700 && z > -1300 && z < 460) || ch >= T.weil && x > 2300 && x < 3800 && z < -700 && z > -1800 || ch >= T.space && x > 3300 && z < -950;
/** 焊起来的钢板掩体：倾斜的装甲板、射击缝，后面堆着土和沙袋（787） */
export function platebox(p: Pen, seed: number, old: number): void {
  const m = p.f(), r = rng(seed * 31 + 7), a = 3.4 + r() * 1.4, b = 2.6, h = 2.3 + r() * .5; m.mat('plain', 'dirt', jig(TT.mud, .9), { seed, wear: .9, green: old * .7 }); m.loft([[-a - 1.8, -b + .6], [a + 1.8, -b + .6], [a + 1.6, b + 2.6], [-a - 1.6, b + 2.6]], [[-a + .3, -b + 1.4], [a - .3, -b + 1.4], [a - .6, b + .4], [-a + .6, b + .4]], -.6, h * .82, { flat: true }); m.cap([[-a + .3, -b + 1.4], [a - .3, -b + 1.4], [a - .6, b + .4], [-a + .6, b + .4]], h * .82);
  const n = 3; for (let i = 0; i < n; i++) { const s0 = -a + 2 * a * i / n + .04, s1 = -a + 2 * a * (i + 1) / n - .04, c = jig(mx(PLATE, i % 2 ? MC.graphite : MC.rust, .25 * r()), .85 + r() * .3), z0 = -b - .55 - r() * .1, z1 = -b + .35; m.mat('metal', 'rust', c, { seed: seed + i, wear: 1 }); const q = (u: number, y: number): number[] => [mix(s0, s1, u), y, mix(z0, z1, y / h)]; face(m, [q(0, -.4), q(1, -.4), q(1, h * .52), q(0, h * .52)], [0, .3, -1]); face(m, [q(0, h * .66), q(1, h * .66), q(1, h), q(0, h)], [0, .3, -1]); if (p.lod > 1) for (const y of [h * .52, h * .66]) m.bar(q(0, y), q(1, y), .09); }
  m.mat('plain', 'concrete', TT.dark); m.box(0, h * .5, z(h * .6) + .22, a, h * .68, .05); m.mat('metal', 'rust', jig(PLATE, .8), { seed, wear: 1 }); m.box(0, h - .04, -b + 1.5, a + .15, h + .06, 1.35, { bottom: true }); function z(y: number) { return mix(-b - .55, -b + .35, y / h); } if (p.lod < 2) return;
  for (const e of [-1, 1]) m.bar([e * (a - .3), -.3, -b - .7], [e * (a - .3), h + .05, -b + .32], .16); if (old < .6) { m.mat('metal', 'rust', K.iron, { wear: .8 }); m.bar([.3, h * .59, -b + .2], [.3, h * .6, -b - 1.7], .1); }
}
/** 焊死的三根工字钢：滩头的登陆障碍 */
export const hedgehog = (p: Pen, seed: number) => { const m = p.f(), a = seed * 1.3; m.mat('metal', 'rust', jig(TT.rust, .8 + seed % 3 * .1), { seed, wear: 1 }); for (let i = 0; i < 3; i++) { const w = a + i * 2.094; m.bar([Math.cos(w) * 1.05, -.25, Math.sin(w) * 1.05], [-Math.cos(w) * .95, 1.6, -Math.sin(w) * .95], .19); } };
/** 变种人的窝棚：兽皮和废铁皮盖在骨架上（推测） */
export function lair(p: Pen, seed: number): void {
  const m = p.f(), r = rng(seed * 17 + 1), R = 2.6 + r() * 1.5, H = 2.6 + r() * .9, n = 7; const at = (i: number, k: number): number[] => { const w = i / n * 6.283 + seed, v = 1 - .82 * k; return [Math.cos(w) * R * v * (1 + .12 * Math.sin(i * 2.7 + seed)), H * k ** .8, Math.sin(w) * R * v]; };
  for (let i = 0; i < n; i++) { if (i === 0) continue; const c = r() < .4 ? mx(TT.tin, MC.rust, .7) : mx(MC.soil, MC.canvas, .2 + r() * .4, .85); for (const d of [1, -1]) { m.mat(r() < .4 ? 'metal' : 'plain', r() < .5 ? 'rust' : 'plaster', c, { seed: seed + i, wear: 1 }); face(m, [at(i, 0), at(i + 1, 0), at(i + 1, 1), at(i, 1)], [Math.cos((i + .5) / n * 6.283 + seed) * d, .5 * d, Math.sin((i + .5) / n * 6.283 + seed) * d]); } }
  m.mat('plain', 'bark', TT.old, { wear: 1 }); for (let i = 0; i < n; i++) { const a = at(i, 0), b = at(i, 1); m.limb([[a[0], -.2, a[2]], [b[0] * .2, H + .5 + r() * .5, b[2] * .2]], [.1, .05], p.lod > 1 ? 5 : 3); } if (p.lod > 2) { oil(m, R + .5, .6, TT.rust, seed, 10); m.mat('plain', 'concrete_worn', mx(MC.ceramic, MC.canvas, .4), { wear: 1 }); for (let i = 0; i < 5; i++) m.limb([[R + .6 + r() * .5, .06, -.8 + r()], [R + 1 + r() * .7, .1, -.9 + r()]], [.045, .03], 5, true); }
}
const zig = (d: number, x0: number, x1: number, step: number, k: number): P[] => { const o: P[] = []; for (let x = x0, i = 0; x <= x1; x += step, i++) o.push(inlandAt(x, d + (i % 2 ? 1 : -1) * 11 + 26 * noise2(x / 420, k, 40))); return o; };

export const war: Place = place('h1:war', rect(BOX[0] + 420, BOX[1] + 420, 3900, 1700), [T.war, T.land, T.dock, T.box, T.grow, T.city, T.weil, T.prefab, T.model, T.space], (ch, e) => {
  if (ch < T.war) return; const S = new Site(e, [0, 0], 0), live = ch < T.land, hot = ch >= T.land && ch < T.dock, old = live ? 0 : hot ? .15 : ch < T.box ? .4 : ch < T.city ? .75 : 1, r = rng(787), ok = (x: number, z: number) => !taken(x, z, ch), hit = (s: number, t: number) => beach(s, t) > 8;
  ROWS.forEach(([d, x0, x1, step], k) => {
    const L = zig(d, x0, x1, step, k); /* 中间留着缺口，城区长过来的地方不画 */ let run: P[] = []; const flush = () => { if (run.length > 1) for (let i = 0; i < run.length - 1; i += 6) trench(S, run.slice(i, i + 7), -1, k * 90 + i + 3, old); run = []; }; L.forEach((q, i) => { const gap = (i + k * 3) % 11 === 7 || hot && r() < .06; if (gap || !ok(q[0], q[1])) { flush(); return; } run.push(q); }); flush();
    L.forEach((q, i) => { const p = L[Math.min(L.length - 1, i + 1)], o = L[Math.max(0, i - 1)], g = Math.atan2(p[1] - o[1], p[0] - o[0]), n: P = [-Math.sin(g), Math.cos(g)], sd = k * 60 + i; if (!ok(q[0], q[1])) return;
      if (i % 3 === 1) S.put(q[0] + n[0] * 9, q[1] + n[1] * 9, g + Math.PI, 6, 1, w => platebox(w, sd, old)); else if (i % 6 === 3) dugout(S, q[0] - n[0] * 11, q[1] - n[1] * 11, g + Math.PI, sd, live && i % 2 > 0);
      if (i % 7 === 5 && k < 5 && !(old > .6)) gunPit(S, q[0] - n[0] * 26, q[1] - n[1] * 26, g + Math.PI / 2, sd, FOE);
      // 铁丝网：战壕前面两排
      if (old < .7 || i % 3 === 0) for (const o of k < 2 ? [24, 31] : [26]) { const m0: P = [(q[0] + p[0]) / 2, (q[1] + p[1]) / 2], w = Math.hypot(p[0] - q[0], p[1] - q[1]), c = Math.max(1, Math.round(w / 24)); for (let j = 0; j < c; j++) { if (r() < .12 + old * .4) continue; const u = ((j + .5) / c - .5) * w, x = m0[0] + Math.cos(g) * u + n[0] * o, z = m0[1] + Math.sin(g) * u + n[1] * o; if (ok(x, z)) S.put(x, z, g, w / c / 2, 2, v => wire(v, w / c - 1.5, sd * 5 + j)); } } });
  });
  // 滩头障碍、交通壕、窝棚和守军
  if (ch < T.box) for (let i = 0; i < 120; i++) { const q = inlandAt(-1500 + i * 30, 16 + (i % 3) * 9 + r() * 5); if (ok(q[0], q[1]) && !(hot && r() < .45)) S.put(q[0], q[1], i, 1.6, 2, p => hedgehog(p, i)); }
  if (live || hot) for (let k = 0; k < 16; k++) { const x = -1250 + k * 200 + r() * 90, a = inlandAt(x, 440), n = 3 + (k % 4) * 2; if (!ok(a[0], a[1] - 120)) continue; const o: P = [x, a[1] - 90 - r() * 260]; S.area(Array.from({ length: 14 }, (_, i) => { const w = i / 14 * 6.283; return [o[0] + Math.cos(w) * (22 + 8 * Math.sin(i * 3.1)), o[1] + Math.sin(w) * (17 + 6 * Math.cos(i * 2.3))] as P; }), TT.mud, .6); for (let i = 0; i < n; i++) { const w = i * 2.4 + k, d = 6 + i * 2.6; S.put(o[0] + Math.cos(w) * d, o[1] + Math.sin(w) * d, w, 4, 1, p => { if (hot && i % 2) junk(p, 2.6, i + k); else lair(p, i + k * 7); }); } if (live) for (let i = 0; i < 5; i++) S.put(o[0] + (r() - .5) * 40, o[1] + (r() - .5) * 32, r() * 6.28, 1.2, 2, p => brute(p, k * 9 + i)); }
  if (live) for (let i = 0; i < 90; i++) { const k = i % 3, q = inlandAt(-1500 + r() * 3600, ROWS[k][0] - 4 + r() * 7); S.put(q[0], q[1], Math.PI + (r() - .5), 1.2, 2, p => brute(p, i)); }
  // 登陆时的炮火：弹坑、烧毁的车（786）；以后一年年长平
  if (!live) { const n = hot ? 190 : ch < T.box ? 110 : 60; for (let i = 0; i < n; i++) { const x = -1500 + r() * 3700, d = 40 + 1500 * r() ** 1.8, q = inlandAt(x, d), R = 2 + r() * r() * 6; if (ok(q[0], q[1]) && hit(q[0], q[1]) && Math.abs(q[1] + 200) > 0) crater(S, q[0], q[1], R, i, hot ? .85 : .15); } for (let i = 0; i < (hot ? 16 : 8); i++) { const q = inlandAt(-1200 + i * 210 + r() * 90, 90 + r() * 800); if (ok(q[0], q[1])) wreck(S, q[0], q[1], r() * 6.28, i + 2); } if (hot) for (let i = 0; i < 26; i++) { const q = inlandAt(-1300 + r() * 3200, 60 + r() * 300); if (ok(q[0], q[1])) S.put(q[0], q[1], r() * 6, 4, 2, p => razor(p, 7, i)); } }
});
/** 五公里外的内陆，挖坑烧变种人的尸体（786–791）；以后只剩一片塌软的黑土，慢慢长草。具体位置是推测 */
export const pit: Place = place('h1:pit', rect(560, -4250, 860, -4000), [T.land, 791, T.box], (ch, e) => {
  if (ch < T.land) return; const S = new Site(e, [710, -4125], 0), hot = ch < 791, r = rng(791), k = ch < T.box ? 1 : .35; for (const [s, t, a, b] of [[-34, -8, 27, 12], [24, 16, 24, 11], [18, -34, 19, 9]] as const) {
    const ring = (q: number, w = 0): P[] => Array.from({ length: 18 }, (_, i) => { const u = i / 18 * 6.283, f = 1 + .12 * noise2(Math.cos(u) * 2 + s, Math.sin(u) * 2, 792); return [s + Math.cos(u) * (a * f + q + w), t + Math.sin(u) * (b * f + q)]; }); S.area(ring(9), TT.mud, .5 * k); S.area(ring(3), mx(MC.graphite, MC.soil, .4, .6), .7 * k); S.area(ring(-1), mx(MC.graphite, MC.soil, .15, .4), .9 * k);
    /* 挖出来的土堆在坑边一圈 */ for (let i = 0; i < 9; i++) { const u = i / 9 * 6.283 + .3; S.put(s + Math.cos(u) * (a + 4), t + Math.sin(u) * (b + 4), u, 5, 1, p => { const m = p.f(); m.mat('plain', 'dirt', TT.mud, { seed: i, green: hot ? 0 : .5 }); m.loft([[-4, -2.4], [4, -2.4], [4.4, 2.2], [-4.2, 2.6]], [[-2, -.5], [2.2, -.6], [2, .4], [-1.8, .5]], -.2, hot ? 1.5 : .7, { flat: true }); }); }
    if (!hot) continue; for (let i = 0; i < 22; i++) { const u = r() * 6.28, d = Math.sqrt(r()) * .75; S.put(s + Math.cos(u) * a * d, t + Math.sin(u) * b * d, r() * 6.28, 1.5, 2, p => { const m = p.f(); m.mat('plain', 'bark', mx(MC.graphite, MC.soil, .25, .42), { seed: i, soot: 1 }); m.limb([[-.9, .15, 0], [0, .35, .1], [.8, .2, 0]], [.2, .34, .22], 5, true); m.limb([[.7, .2, .1], [1.5, .15, .4]], [.13, .08], 4, true); }); } for (let i = 0; i < 4; i++) S.put(s + (i - 1.5) * a * .4, t + (i % 2 - .5) * b * .5, i, 2, 1, p => fire(p, true, true, i + s));
  }
  if (hot) { S.put(-4, 44, .2, 6, 1, p => truck(p, { c: K.olive, load: 'canvas', seed: 786 })); S.put(8, 52, .5, 6, 1, p => truck(p, { c: K.olive, load: 'crates', seed: 787 })); for (let i = 0; i < 7; i++) S.put(-16 + i * 1.5, 40, 0, 1, 2, p => oil(p.f(), 0, 0, K.olive, i)); people(S, [[0, 34, 9, 14, 'worker']], 791); }
});
/** 滩上和水边的黑礁石：一直都在，港口占掉的地方除外（787） */
export const rocks: Place = place('h1:rocks', rect(BOX[0] + 420, -60, BOX[2] - 420, BOX[3] - 420), [T.land, T.box, T.city], (ch, e) => {
  const S = new WetSite(e, [0, 0], 0), r = rng(7870); for (let i = 0; i < 190; i++) { const v = r(), west = i % 3 > 0, x = west ? -3300 + v * 2250 : 2000 + v * 2700, z = west ? 260 + (1 - v) * 900 : 420 + v * 2200; let q: P | undefined; for (let k = 0; k < 26; k++) { const z1 = z + (k - 13) * 34 * (west ? 1 : 1), d = beach(x, z1); if (Math.abs(d + 6) < 17) { q = [x, z1]; break; } } if (!q || Math.abs(noise2(q[0] / 420, q[1] / 420, 44)) < .1 || edge(q[0], q[1]) < 420 || (riverAt(q[0], q[1])?.d ?? 99) < 50) continue; if (ch >= T.land && beach(q[0], q[1]) > 4 && Math.abs(q[0]) < 900) continue; const big = 1.4 + 3.6 * r() ** 2.4; reefs(S, q[0], q[1], 9 + big * 5, big > 3 ? 18 : 12, big, i); }
  // 黑沙滩（787）：一段段沿岸线涂，水边湿的更黑
  const BLACK = mx(MC.graphite, MC.sand, .3, .62), WET = mx(MC.graphite, MC.vaultBlue, .15, .46), shore = strips(); /* 很多条薄的叠在一起，从水边往里慢慢变浅，看不出条带 */ for (const [a, b, c, k] of [...Array.from({ length: 26 }, (_, i) => [-9, 146 - i * 5.2, BLACK, .075] as const), [-9, 11, WET, .22], [-9, 8, WET, .25], [-9, 5, WET, .3]] as const) shore.forEach((l, i) => { const m = l.length; for (let j = 0; j + 1 < m; j += 8) { const q = l.slice(j, j + 9), at = (d: number, w: number) => q.map(([x, z, nx, nz], h): P => { const e = d + (w ? (2 + d * .2) * noise2(x / 60, z / 60, 45) + (1 + d * .03) * noise2(x / 23, z / 23, 46 + d) : 0); return [x + nx * e, z + nz * e]; }), mid = q[q.length >> 1]; if (ch >= T.box && mid[0] > (ch < T.city ? 400 : -800) && mid[0] < (ch < T.city ? 980 : 1780)) continue; S.area([...at(a, 0), ...at(b, 1).reverse()], c, k); } void i; });
  /* 滩头正面也有几丛，填海以后只剩码头两头的 */ for (const [x, d, R, b] of [[-1010, -14, 26, 2.8], [-960, -40, 20, 2.2], [980, -10, 30, 3], [1060, -34, 24, 2.4], [1880, -8, 32, 3.4], [-240, -22, 14, 1.6], [200, -26, 16, 1.8]] as const) if (ch < T.box || x < -900 || x > (ch < T.city ? 900 : 1840)) { const q = inlandAt(x, d); reefs(S, q[0], q[1], R, 18, b, Math.round(x)); }
});
class WetSite extends Site { override put(...a: Parameters<Site['put']>) { super.put(...a); (this.e.items[this.e.items.length - 1] as { wet?: boolean }).wet = true; } }
/** 岸线上一串点和朝陆地的法线：从 COAST 往里外找真正的水边 */
function strips(): [number, number, number, number][][] { const o: [number, number, number, number][] = []; for (let i = 1; i < COAST.length - 1; i++) { const a = COAST[i - 1], b = COAST[i + 1], c = COAST[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L; if (edge(c[0], c[1]) < 60 || (riverAt(c[0], c[1])?.d ?? 99) < 20) continue; let d = 0; for (let k = 0; k < 12; k++) d -= beach(c[0] + nx * d, c[1] + nz * d) * .8; o.push([c[0] + nx * d, c[1] + nz * d, nx, nz]); } return [o]; }
void smooth;
