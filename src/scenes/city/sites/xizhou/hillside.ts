// 两座退台山：一级一级的住宅、斜行电梯、翻新的工地。位置、尺寸、样子都是推测；依据是西洲楼矮、丘陵多、地基完好，618 起新房盖在旧地基上（265、618）。
import { rng } from '../../../../shared/noise.ts';
import { place, type Place } from '../../kit.ts';
import { tree } from '../../roads.ts';
import { RoadCls } from '../../site.ts';
import { person } from './folk.ts';
import { K, MC, Pen, Site, crane, jig, mx, shine, type Era, type Mesh, type P, type RGB } from './lib.ts';
import { base } from './terrain.ts';
import { MOUNDS, STEP, around, renewed, rings, type Mound } from './terraces.ts';

const { rise: UP, run: IN } = STEP, GROUP = 4, BAND = 5;
const WHITE: RGB = mx(MC.ceramic, MC.concrete, .1, 1.02), TILE: RGB = mx(MC.vaultBlue, MC.graphite, .6, .7), SOIL: RGB = mx(MC.soil, MC.olive, .45), LAWN: RGB = mx(MC.olive, MC.straw, .2, .95), OLDW: RGB[] = [mx(MC.concrete, MC.canvas, .3, .92), mx(MC.concrete, MC.graphite, .2, .95), mx(MC.concrete, MC.olive, .16, .9)], PAD: RGB = mx(MC.concrete, MC.ceramic, .3), ORANGE: RGB = mx(MC.hazard, MC.rust, .25), WARM: RGB = [1, .82, .56], DARK: RGB = mx(MC.graphite, MC.asphalt, .4, .7);
const hash = (a: number, b: number, c: number): number => { const t = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return t - Math.floor(t); };
type V = [number, number, number];
/** 两座山共用的排布。g 是第几组（四格一组），b 是第几段（五级一段） */
function hillside(q: Mound, ch: number, e: Era): void {
  const R = rings(q), N = R[0].length, Y = (k: number): number => q.y0 + k * UP, w = q.id === 'hillW' ? 3 : 7, S = new Site(e, [q.x, q.z], 0);
  const neu = (i: number): boolean => { const p = R[3][(i % N + N) % N]; return renewed(q, p[0], p[1], ch); };
  /** 塌掉的格子：几格连成一片 */
  const gone = (i: number, k: number): boolean => hash(Math.floor((i + k * .6) / 3), Math.floor(k / 2), w) < .13 || hash(i, k, w + 1) < .05;
  /** 埋在原来的山坡里的不画 */
  const under = R.slice(0, 8).map((r, k) => r.map(p => base(p[0], p[1]) > Y(k + 1) - .4)), hid = (i: number, k: number): boolean => k < 8 && under[k][i % N] && under[k][(i + 1) % N];
  for (let g = 0; g < N / GROUP; g++) for (let b = 0; b * BAND < q.n - 1; b++) {
    const k0 = b * BAND, k1 = k0 + BAND >= q.n - 1 ? q.n : k0 + BAND, i0 = g * GROUP, km = (k0 + k1) >> 1, c = R[km][i0 + 2], cy = Y(km); let rad = 4; for (const k of [k0, k1]) for (let i = i0; i <= i0 + GROUP; i++) { const p = R[k][i % N]; rad = Math.max(rad, Math.hypot(p[0] - c[0], p[1] - c[1]) + 4); };
    e.items.push({ x: c[0], z: c[1], r: rad, min: 0, hi: (k1 - km) * UP + 6, build(m, _y, lod, _gy, lf) {
      const V3 = (p: P, y: number): V => [p[0] - c[0], y - cy, p[1] - c[1]], F = () => m.frame(c[0], cy, c[1], 1, 0); F();
      const st = lod > 1 ? 1 : lod > 0 ? 2 : GROUP, kk = lod > 0 ? 1 : 2;
      for (let k = k0; k < k1; k += kk) for (let i = i0; i < i0 + GROUP; i += st) {
        if (hid(i, k) && hid(i + st - 1, k)) continue; const j = (i + st) % N, K2 = Math.min(q.n, k + kk), A = R[k][i], B = R[k][j], A2 = R[K2][i], B2 = R[K2][j], L = Math.hypot(B[0] - A[0], B[1] - A[1]), n = [(B[1] - A[1]) / L, 0, -(B[0] - A[0]) / L], on = neu(i), sd = (i * 7 + k * 13) % 251, y = Y(k), y1 = Y(K2), old = jig(OLDW[(i >> 2) % 3], .92 + hash(i, k, 5) * .16), u0 = i * 11.2, V = (p: P, yy: number, t: number): V => [p[0] - c[0] - n[0] * t, yy - cy, p[1] - c[1] - n[2] * t];
        if (k === 0) { const lo = Math.min(base(A[0], A[1]), base(B[0], B[1])) - 3; if (lo < y) { m.mat('panelwall', 'concrete_worn', on ? PAD : old, { seed: 3, wear: on ? .3 : .8, green: on ? 0 : .5 }); m.quad([V3(A, lo), V3(B, lo), V3(B, y), V3(A, y)], n, [[u0, lo], [u0 + L, lo], [u0 + L, y], [u0, y]]); } }
        if (!on && gone(i, k) && lod > 0) { // 塌了：碎块堆成斜坡，长着草
          m.mat('plain', 'grass', jig(mx(LAWN, MC.concrete, .25), .8 + hash(i, k, 9) * .3), { seed: sd, wear: .7, green: .7 }); m.quad([V3(A, y), V3(B, y), V3(B2, y1), V3(A2, y1)], [n[0] * .45, .89, n[2] * .45], [[0, 0], [L, 0], [L, 8], [0, 8]]); continue;
        }
        const back = lod > 1 ? 1.5 : 0, gl = y1 - .6, top = y1 + (lod ? .75 : .3), vv = 4.2 * 3;
        // 玻璃，一级正好占花纹的一层
        const home = on && hash(i >> 1, k, 8) < .8; m.mat(home ? 'grid' : on ? 'pane' : 'curtain', 'concrete', on ? WHITE : old, { seed: (i >> 1) * 5 + k, lit: on ? .85 : 0, wear: on ? .1 : .85, green: on ? 0 : .5, soot: on ? 0 : .3 }); m.quad([V(A, y, back), V(B, y, back), V(B, gl, back), V(A, gl, back)], n, [[u0, vv], [u0 + L, vv], [u0 + L, vv + 4.2], [u0, vv + 4.2]], lod > 1 ? [.55, .55, .42, .42] : .75);
        // 栏板：一圈一圈的白带子
        m.mat('plain', on ? 'concrete_panel' : 'concrete_worn', on ? jig(WHITE, .97 + hash(i, k, 2) * .05) : old, { seed: sd, wear: on ? .12 : .9, green: on ? .03 : .34, soot: on ? 0 : .25 }); m.quad([V3(A, gl), V3(B, gl), V3(B, top), V3(A, top)], n, [[u0, 0], [u0 + L, 0], [u0 + L, 1.3], [u0, 1.3]]);
        if (on && lod > 0 && hash(i, k, 6) < .7) { const th = lod > 1 ? .12 : .3; m.mat('seam', 'concrete', WARM, { lit: lod > 1 ? .5 : .3, seed: sd }); m.quad([V(A, gl, -.02), V(B, gl, -.02), V(B, gl + th, -.02), V(A, gl + th, -.02)], n, [[0, 0], [L, 0], [L, th], [0, th]]); m.mat('plain', 'concrete_panel', WHITE, { seed: sd, wear: .12 }); }
        if (lod > 1) { m.quad([V3(A, gl), V3(B, gl), V(B, gl, 1.5), V(A, gl, 1.5)], [0, -1, 0], [[0, 0], [L, 0], [L, 1.5], [0, 1.5]], .5); /* 两户之间的隔墙 */ m.quad([V3(A, y), V(A, y, 1.5), V(A, gl, 1.5), V3(A, gl)], [n[2], 0, -n[0]], [[0, 0], [1.5, 0], [1.5, 3], [0, 3]], .7); if (lod > 2) m.quad([V(A, y, .22), V(A, y, 1.5), V(A, gl, 1.5), V(A, gl, .22)].map(p => [p[0] - n[2] * .22, p[1], p[2] + n[0] * .22]), [-n[2], 0, n[0]], [[0, 0], [1.5, 0], [1.5, 3], [0, 3]], .7); }
        if (lod > 2) { m.quad([V(A, top, .28), V(B, top, .28), V(B, y1, .28), V(A, y1, .28)], [-n[0], 0, -n[2]], [[0, 0], [L, 0], [L, .7], [0, .7]], .8); m.quad([V3(A, top), V3(B, top), V(B, top, .28), V(A, top, .28)], [0, 1, 0], [[0, 0], [L, 0], [L, .3], [0, .3]]); }
        // 屋顶就是上一级的院子：前排发电瓦，后面是菜地、草地或铺地
        const C = (p: P, o: P, f: number): V => [p[0] + (o[0] - p[0]) * f - c[0], y1 - cy, p[1] + (o[1] - p[1]) * f - c[1]], kind = hash(i >> (lod > 1 ? 0 : 1), k, 3), fl = (f0: number, f1: number): void => { m.quad([C(A, A2, f0), C(B, B2, f0), C(B, B2, f1), C(A, A2, f1)], [0, 1, 0], [[u0, f0 * 7], [u0 + L, f0 * 7], [u0 + L, f1 * 7], [u0, f1 * 7]], lod > 1 ? [1, 1, .8, .8] : 1); }, yard = (): void => { if (!on) m.mat('plain', 'grass', jig(LAWN, .72 + kind * .4), { seed: sd, green: .6, wear: .6 }); else if (kind < .36) m.mat('plain', 'grass', jig(LAWN, .9 + kind * .5), { seed: sd }); else if (kind < .62) m.mat('plain', 'grass', jig(SOIL, .95), { seed: sd }); else m.mat('plain', 'concrete_panel', jig(PAD, 1 + (kind - .8) * .2), { seed: sd, wear: .2 }); };
        if (on && lod > 1) { m.mat('metal', 'concrete', TILE, { seed: sd, wear: .1 }); fl(.03, .36); yard(); fl(.36, 1); } else { yard(); fl(0, 1); }
      }
      if (lod < 2) return;
      // 院子里的树。翻新过的一户一棵小树，没翻新的是两百年里自己长出来的大树
      const r = rng(g * 97 + b * 13 + w * 1009); for (let t = 0; t < (lod > 2 ? 5 : 4); t++) { const i = i0 + Math.floor(r() * GROUP), k = k0 + Math.floor(r() * (k1 - k0)), on = neu(i), f = .5 + r() * .3, h = on ? 2.6 + r() * 1.8 : 4.5 + r() * 6.5; if (hid(i, k)) continue; const A = R[k][i], B = R[k][(i + 1) % N], A2 = R[k + 1][i], v = .15 + r() * .7; tree(m, lf, A[0] + (B[0] - A[0]) * v + (A2[0] - A[0]) * f, Y(k + 1) - (on || !gone(i, k) ? 0 : 1.6), A[1] + (B[1] - A[1]) * v + (A2[1] - A[1]) * f, h, r, lod); }
      F();
    } });
  }
  // ───────── 斜行电梯：轨道架在屋顶上空，从山脚直达山顶 ─────────
  const E = 6, lifts = Array.from({ length: E }, (_, t) => Math.round((t + .35) * N / E) % N);
  lifts.forEach((i, t) => {
    const on = neu(i), p0 = R[0][i], pn = R[q.n][i], l = Math.hypot(pn[0] - p0[0], pn[1] - p0[1]), ux = (pn[0] - p0[0]) / l, uz = (pn[1] - p0[1]) / l, a0 = -20, a1 = l + 9, ya = Math.max(Y(0), base(p0[0] - ux * 20, p0[1] - uz * 20)) + 4.5, s0 = (Y(q.n) + 3.5 - ya) / (a1 - a0); let lift = 0; for (let k = 0; k < q.n; k++) { const s = Math.hypot(R[k][i][0] - p0[0], R[k][i][1] - p0[1]); lift = Math.max(lift, Y(k + 1) + 4.2 - ya - s0 * (s - a0)); }
    const yy = (s: number): number => ya + s0 * (s - a0) + lift * Math.min(1, (s - a0) / 40, (a1 - s) / 30), at = (s: number): P => [p0[0] + ux * s, p0[1] + uz * s], M = Math.ceil((a1 - a0) / 28), steel: RGB = on ? mx(MC.alloy, MC.graphite, .45) : mx(MC.rust, MC.graphite, .45);
    for (let j = 0; j < M; j++) { const sa = a0 + (a1 - a0) * j / M, sb = a0 + (a1 - a0) * (j + 1) / M, c = at((sa + sb) / 2), cy = (yy(sa) + yy(sb)) / 2; if (!on && hash(t, j, w) < .24) continue; // 断了的一跨
      e.items.push({ x: c[0], z: c[1], r: 18, min: 0, hi: 18, build(m, _y, lod) { m.frame(c[0], cy, c[1], ux, uz); const ha = (sa - sb) / 2, hb = -ha, A = yy(sa) - cy, B = yy(sb) - cy, W = lod > 1 ? .5 : .9; m.mat('metal', on ? 'concrete' : 'rust', steel, { wear: on ? .2 : .95 }); for (const o of [-1.5, 1.5]) m.bar([ha, A, o], [hb, B, o], W); if (lod > 1) for (let v = 0; v <= 4; v++) { const f = v / 4, s = ha + (hb - ha) * f, h = A + (B - A) * f; m.bar([s, h, -1.5], [s, h, 1.5], .22); if (v < 4) { const s2 = ha + (hb - ha) * (v + 1) / 4, h2 = A + (B - A) * (v + 1) / 4; m.bar([s, h, v % 2 ? 1.5 : -1.5], [s2, h2, v % 2 ? -1.5 : 1.5], .16); } }
        // 支腿落在下面那一级的屋顶上
        const s = (sa + sb) / 2; let gy = Y(0); for (let k = 0; k < q.n; k++) if (Math.hypot(R[k][i][0] - p0[0], R[k][i][1] - p0[1]) < s) gy = Y(k + 1); if (s < 0) gy = base(c[0], c[1]); m.mat('plain', 'concrete_worn', on ? PAD : OLDW[1], { wear: on ? .2 : .8, green: on ? 0 : .5 }); for (const o of lod ? [-1.5, 1.5] : [0]) m.bar([0, gy - cy - .6, o * 1.5], [0, 0, o], lod > 1 ? .6 : 1); } }); }
    // 车厢：白壳子，一排大窗，地板是平的
    for (const [f, k] of on ? [[.22, 1], [.74, -1]] : hash(t, 2, w) < .6 ? [[.3 + hash(t, 4, w) * .4, 1]] : []) { const s = a0 + (a1 - a0) * f, c = at(s), cy = yy(s); if (!on && hash(t, Math.floor(f * M), w) < .24) continue; e.items.push({ x: c[0], z: c[1], r: 7, min: 0, hi: 8, build(m, _y, lod) { m.frame(c[0], cy, c[1], ux, uz); m.mat('metal', 'concrete', on ? WHITE : mx(MC.ceramic, MC.rust, .35, .8), { wear: on ? .1 : .9, green: on ? 0 : .3 }); m.box(0, .5, k * .01, 4, 1.5, 1.6, { bottom: true }); m.box(0, 3.5, 0, 4.1, 4, 1.7, { bottom: true }); for (const o of [-3.9, 3.9]) m.box(o, 1.5, 0, .14, 3.5, 1.5); m.mat(on ? 'seam' : 'plain', 'concrete', on ? WARM : DARK, { lit: on ? .4 : 0 }); m.box(0, 1.5, 0, 3.78, 3.5, 1.48); if (lod < 2) return; m.mat('plain', 'concrete', ORANGE, { wear: on ? .15 : .8 }); for (const o of [-1, 1]) m.box(0, .75, o * 1.62, 4, 1.05, .03); m.mat('metal', 'rust', MC.graphite, {}); for (const o of [-2.6, 2.6]) m.box(o, -.2, 0, .5, .5, 1.7); } }); }
    // 山脚的车站：雨棚、闸机、下到地下商业街的楼梯口
    { const c = at(-24), gy = base(c[0], c[1]); e.items.push({ x: c[0], z: c[1], r: 14, min: 0, build(m, y, lod) { const Y0 = Math.max(y, gy); m.frame(c[0], Y0, c[1], ux, uz); m.mat('plain', on ? 'concrete_panel' : 'concrete_worn', on ? PAD : OLDW[0], { wear: on ? .2 : .85, green: on ? 0 : .5 }); m.box(0, -2.5, 0, 9, .25, 6); m.mat('plain', 'concrete_panel', on ? WHITE : OLDW[1], { wear: on ? .1 : .9, green: on ? 0 : .5 }); m.box(0, 4.6, 0, 10, 5.1, 6.6, { bottom: true }); if (lod < 1) return; for (const a of [-8, 8]) for (const o of [-5, 5]) m.tube(a, .25, o, .32, 4.6, .32, 6); m.mat('plain', 'concrete', DARK, {}); m.box(-5.5, .26, 0, 2.6, .3, 2.2); if (lod < 2) return; m.mat('metal', 'concrete', mx(MC.alloy, MC.graphite, .3), { wear: on ? .2 : .9 }); for (const o of [-2.3, 2.3]) m.box(-5.5, .25, o, 2.8, 1.3, .08); for (let v = -2; v <= 2; v++) m.box(3, .25, v * 1.7, .7, 1.25, .16); if (on) { m.mat('lamp', 'concrete', WARM, { lit: .8 }); for (const o of [-3, 3]) m.box(0, 4.5, o, 2.4, 4.6, .14, { bottom: true }); } } }); if (on) shine(S, 4, .9); }
  });
  // ───────── 山脚的环路 ─────────
  { const loop = around(q, 9), renew = ch >= 618 && q.id === 'hillW'; for (let i = 0; i < 120; i += 15) e.streets.push({ p: Array.from({ length: 16 }, (_, t) => loop[(i + t) % 120]), hw: 3.4, h0: 0, h1: 0, cls: RoadCls.New, seed: 77 + i, ruin: renew ? .05 : .5 } as Era['streets'][number]); }
  if (q.id !== 'hillW' || ch < 618) return;
  // ───────── 翻新：新旧交界处的塔吊和沿着台地走的打印机 ─────────
  const AT = (p: Pen, x: number, y: number, z: number, a: number): Pen => new Pen(p.m, p.lf, p.lod, p.gy, x, z, a, y);
  if (ch < 913) for (let i = 0; i < N; i++) { if (neu(i) === neu(i + 1)) continue; const dir = neu(i) ? 1 : -1, face = (k: number, o: number, f: number): { p: P; a: number } => { const s = ((i + o) % N + N) % N, A = R[k][s], B = R[k + 1][s], C = R[k][(s + 1) % N]; return { p: [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f], a: Math.atan2(C[1] - A[1], C[0] - A[0]) }; };
    for (const k of [5, 15]) { const f = face(k, dir * 2, .6); S.put(f.p[0] - q.x, f.p[1] - q.z, 0, 46, 0, p => crane(AT(p, f.p[0], Y(k + 1), f.p[1], 0), 34, 38, f.a + k, i + k)); }
    for (const k of [3, 9, 13, 19]) { const f = face(k, dir * (1 + k % 3), .45); S.put(f.p[0] - q.x, f.p[1] - q.z, 0, 9, 1, p => printer(AT(p, f.p[0], Y(k + 1), f.p[1], f.a), k)); for (const [o, v] of [[2, .75], [-1, .3]]) { const h = face(k, dir * (1 + k % 3) + o, v); S.put(h.p[0] - q.x, h.p[1] - q.z, 0, 1, 2, p => person(AT(p, h.p[0], Y(k + 1), h.p[1], k + o), { seed: k * 31 + o + i, kit: 'worker', pose: o > 0 ? 'stand' : 'carry' })); } }
  }
  // 住进来的人
  const r = rng(618); for (let t = 0; t < 26; t++) { const i = Math.floor(r() * N), k = 1 + Math.floor(r() * (q.n - 3)); if (!neu(i) || !neu(i + 1)) continue; const A = R[k][i], B = R[k + 1][(i + 1) % N], f = .5 + r() * .3, x = A[0] + (B[0] - A[0]) * f, z = A[1] + (B[1] - A[1]) * f, a = r() * 6.28; S.put(x - q.x, z - q.z, 0, 1, 2, p => person(AT(p, x, Y(k + 1), z, a), { seed: 900 + t, kit: 'civ', pose: (['stand', 'walk', 'talk'] as const)[t % 3] })); }
}
/** 打印机：骑在一级台地上的门架，料罐把再生水泥浆送进喷头，一层一层往上打墙（推测） */
function printer(p: Pen, seed: number): void {
  const m = p.f(), lod = p.lod; m.mat('metal', 'concrete', ORANGE, { wear: .35, seed }); for (const s of [-5, 5]) for (const t of [-2.6, 2.6]) m.bar([s, 0, t], [s, 6.4, t], .34); for (const s of [-5, 5]) m.bar([s, 6.4, -2.9], [s, 6.4, 2.9], .4); for (const t of [-2.6, 2.6]) m.bar([-5.2, 6.4, t], [5.2, 6.4, t], .4);
  m.mat('metal', 'concrete', mx(MC.alloy, MC.ceramic, .35), { wear: .25 }); m.limb([[-4.4, 7.9, 0], [-.4, 7.9, 0]], [1.15, 1.15], lod > 1 ? 12 : 7, true); m.mat('metal', 'concrete', MC.graphite, {}); m.box(1.4, 6.5, 0, .8, 7.3, .8, { bottom: true }); m.bar([1.4, 6.5, 0], [1.4, 3.2, 0], .3); m.limb([[-.4, 7.9, 0], [.6, 8.1, 0], [1.4, 7.3, 0]], [.16, .16, .16], 6);
  m.mat('plain', 'concrete_panel', jig(PAD, 1.04), { wear: .1, seed }); m.box(0, 0, 0, 4.6, 2.9, .16); m.box(-4.4, 0, 1.1, .16, 2.9, 1.2); m.box(2.2, 2.9, 0, 2.4, 3.15, .16); if (lod < 2) return; m.mat('plain', 'bark', K.dark, {}); for (const s of [-5, 5]) m.box(s, -.02, 0, .5, .3, 3);
}
const CHS = [618, 800, 913];
export const hills2: Place[] = MOUNDS.map(q => place('xz:' + q.id, around(q, 34), q.id === 'hillW' ? CHS : [], (ch, e) => hillside(q, ch, e)));
