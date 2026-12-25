// 石墙外面（558–616）：三四万人住的窝棚，和长纳果的卡姆树林。614 起铲树、烧地，窝棚换成工地上的板房，最后都搬进方块里。
// 写到的：墙外住着三四万人，墙外有果园和卡姆树林，纳果长在卡姆树上（558–590）；614 铲掉树林、烧地。
// 推测：窝棚怎么排、城门外的集市、纳果挂在枝上的样子、树根周围的菌丝。
import { M } from '../../city.ts';
import type { Era, Place } from '../../kit.ts';
import type { Box } from '../../poly.ts';
import { tree } from '../../roads.ts';
import { stall } from '../../life.ts';
import { cart } from '../../life.ts';
import { crate, laundry, oil, stump, trees, well, woodpile } from '../../north/kit.ts';
import { tractor } from '../../farm.ts';
import { celled } from '../cells.ts';
import { slim, wagon } from '../luoye/lib.ts';
import { people } from '../xizhou/folk.ts';
import { HUE, MC, Site, T as TT, jig, mx, neat, noise2, rng, type Mesh, type P, type Pen, type RGB } from '../haiya1/lib.ts';
import { ANG, BOX, GATE, INN, T, WALL, at, dustD, hwyD, line, rect, sdPoly } from './plan.ts';
import { taken } from './build.ts';
import { grove, slumD } from './terrain.ts';

const TINT: RGB[] = [mx(MC.soil, MC.sand, .55, .95), mx(MC.rust, MC.concrete, .5, .85), mx(MC.canvas, MC.soil, .35), mx(MC.concrete, MC.soil, .4, .92), mx(MC.vaultBlue, MC.concrete, .6, .8)], TIN: RGB[] = [HUE.zinc, mx(MC.rust, MC.soil, .3, .85), mx(MC.rust, MC.concrete, .45, .8), mx(MC.graphite, MC.concrete, .5), mx(MC.vaultBlue, MC.concrete, .55, .8), mx(MC.canvas, MC.soil, .25, .92)], MUD: RGB = mx(MC.soil, MC.sand, .4, .9);
interface Hut { s: number; t: number; g: number; a: number; b: number; h: number; k: number }
let HUTS: WeakRef<Hut[]> | undefined;
/** 一条条弯巷子，两边挤着小屋。巷子顺着城墙走，离墙和大路留空 */
function huts(): Hut[] {
  const had = HUTS?.deref(); if (had) return had; const o: Hut[] = [], GT = Object.values(GATE); for (let j = -92; j < 108; j++) { const r = rng(j * 131 + 77); let s = -1250; while (s < 1400) { const a = 2.6 + r() * 2.6, t0 = j * 10.4 + (j & 1 ? 2.1 : -1.4), cs = s + a, t = t0 + 26 * noise2(cs / 210, t0 / 210, 91) + 5 * noise2(cs / 40, t0 / 40, 92); s += a * 2 + .5 + (r() < .13 ? 4 + r() * 5 : r() * .8); const d = sdPoly(WALL, cs, t); if (d < 26 || slumD(cs, t) > -6) continue; const [x, z] = at(cs, t); if (dustD(x, z) < 9 || hwyD(x, z) < 12 || grove(cs, t) > .05 || GT.some(q => Math.hypot(q[0] - cs, q[1] - t) < 62) || Math.abs(cs - INN[0]) < 42 && Math.abs(t - INN[1]) < 36 || r() < .1 + .2 * noise2(cs / 90, t / 90, 93)) continue; const g = Math.atan2(26 * (noise2((cs + 6) / 210, t0 / 210, 91) - noise2((cs - 6) / 210, t0 / 210, 91)), 12) + (r() - .5) * .3; o.push({ s: cs, t: t + (r() - .5) * 2.2, g, a, b: 2.2 + r() * 1, h: 2.4 + r() * .9 + (r() < .08 ? 2.4 : 0), k: Math.floor(r() * 60000) }); } } HUTS = new WeakRef(o); return o;
}
function shanty(ch: number, e: Era, sec?: Box): void {
  if (ch < T.farm || ch >= T.square) return; const S = new Site(e, [0, 0], ANG), few = ch >= T.build; let n = 0; for (const q of huts()) { if (few && (q.k % 5 > 1 || taken(q.s, q.t, ch))) continue; const c = at(q.s, q.t); if (sec && (c[0] < sec.x0 - 8 || c[0] > sec.x1 + 8 || c[1] < sec.z0 - 8 || c[1] > sec.z1 + 8)) continue; const k = q.k % 10, J = new Site(e, c, ANG + q.g);
    if (!sec) { if (!(++n & 127)) { neat(e, .75); e.pack(); } const mat = k < 4 ? 'bark' : k < 7 ? 'corrugated' : k < 9 ? 'plaster' : 'brick'; J.bld(0, 0, q.a, q.b, q.h, M.House, k > 6 ? 'house' : 'plain', mat, jig(k < 4 ? TT.plank : k < 7 ? TIN[q.k % 6] : TINT[q.k % 5], .85 + q.k % 7 * .04), { roof: k === 3 ? 'plaster' : 'corrugated', rtint: jig(TIN[(q.k >> 3) % 6], .85 + q.k % 5 * .05), lit: k > 6 ? .5 : 0, wear: .75, green: .04, soot: .1, seed: q.k }); continue; }
    /* 近处：门、烟囱、压屋顶的石头和轮胎、门口的杂物 */ J.put(0, 0, 0, q.a + 1.5, 2, p => door(p, q)); const w = q.k % 23; if (w === 1) J.put(0, q.b + 2, 0, 3, 2, p => laundry(p, 5, q.k & 255)); else if (w === 2) J.put(q.a + 1, q.b + 1, .3, 2, 2, p => cart(p, q.k & 255)); else if (w === 3) J.put(-q.a * .4, -q.b - .5, 0, 2, 2, p => woodpile(p, 2.4, 1, q.k & 255)); else if (w === 4) J.put(q.a * .6, q.b + .8, 0, 1, 2, p => { const m = p.f(); oil(m, 0, 0, TT.olive, q.k & 63); crate(m, .8, .1, .3, .4, .3, TT.plank, 0, q.k & 63); }); if (q.k % 7 === 0) people(J, [[0, q.b + 1.6, 2, 2.4, 'civ']], q.k & 1023); }
  if (sec) return; /* 水井、水箱、空地 */ for (const [i, [s, t]] of ([[-380, 660], [260, 690], [-760, 260], [820, 160], [420, -640], [-520, -640], [760, 520]] as P[]).entries()) if (slumD(s, t) < -10 && !taken(s, t, ch)) { S.put(s, t, 0, 2, 1, p => well(p)); trees(new Site(e, at(s + 4, t + 3), ANG), [[0, 0, 7]], i); }
  /* 四座城门外的集市 */ if (!few) for (const [i, [s, t]] of Object.values(GATE).entries()) { const J = new Site(e, at(s, t), ANG), out = Math.atan2(t, s), r = rng(560 + i); J.area(ring(Math.cos(out) * 38, Math.sin(out) * 38, 42), MUD, .9); for (let k = 0; k < 26; k++) { const a = out + (r() - .5) * 2.3, d = 32 + r() * 30, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(x * Math.sin(out) - z * Math.cos(out)) < 8) continue; J.put(x, z, a + Math.PI / 2, 2, 1, p => stall(p, { seed: 560 + i * 30 + k, lit: .3 })); } for (let k = 0; k < 5; k++) { const a = out + (r() - .5) * 2, d = 52 + r() * 16; J.put(Math.cos(a) * d, Math.sin(a) * d, r() * 6, 5, 1, p => wagon(p, 40 + i * 5 + k, r() < .5)); } slim(e, () => people(J, [[Math.cos(out) * 44, Math.sin(out) * 44, 30, 44, 'civ']], 561 + i)); }
}
const ring = (s: number, t: number, R: number): P[] => Array.from({ length: 18 }, (_, i) => { const a = i / 18 * 6.283, k = R * (1 + .16 * Math.sin(i * 2.1)); return [s + Math.cos(a) * k, t + Math.sin(a) * k]; });
function door(p: Pen, q: Hut): void {
  const m = p.f(), r = rng(q.k), s = (r() - .5) * q.a; m.mat('plain', 'bark', jig(TT.plank, .7 + r() * .4), { wear: .8, seed: q.k & 255 }); m.box(s, 0, q.b + .05, .42, 1.85, .05); if (p.lod > 2) m.box(s, 1.85, q.b + .3, .7, 1.93, .34, { bottom: true }); if (q.a > 3.4) { m.mat('lamp', 'concrete', [1, .8, .52], { lit: q.k % 3 ? .35 : 0 }); const w = s > 0 ? s - 1.7 : s + 1.7; m.box(w, 1, q.b + .03, .34, 1.6, .03); } if (q.k % 3 === 0) { m.mat('metal', 'rust', TT.dark, { wear: .8 }); m.limb([[q.a * .5, q.h * .8, 0], [q.a * .5, q.h + 1.3, 0]], [.1, .1], 6, true); }
  if (p.lod < 3) return; for (let i = 0; i < 3; i++) { const e = r() < .5 ? 1 : -1, x = (r() * 2 - 1) * q.a * .8, z = e * q.b * (.35 + r() * .4), y = p.h(x, z) + q.h * .86; m.mat('plain', 'concrete_worn', TT.stone, { seed: i }); m.box(x, y, z, .16, y + .2, .14); }
}

// ───────── 卡姆树林 ─────────
/** 纳果：一兜兜垂在枝上的肉质果子，鼓鼓囊囊，暗红里带绿；树干上爬着墨绿的菌丝（样子是推测） */
function nafruit(m: Mesh, x: number, y: number, z: number, k: number, seed: number): void { m.mat('plain', 'mud', mx(mx(MC.rust, MC.scarlet, .25), MC.olive, .3 + (seed % 5) * .06, 1.05), { seed: seed & 255, wear: .1 }); m.limb([[x, y, z], [x + .02, y - k * .6, z], [x + k * .1, y - k * 1.3, z], [x - .02, y - k * 1.9, z]], [.03, k * .66, k * .8, .04], 5, false); }
const CELL = 30, ASH: RGB = mx(MC.graphite, MC.soil, .35, .85);
const kams = (): P[] => { const o: P[] = []; for (let s = -2300; s < 2100; s += CELL) for (let t = -2100; t < 1500; t += CELL) if (grove(s + CELL / 2, t + CELL / 2) > .3) o.push([s + CELL / 2, t + CELL / 2]); return o; };
function woods(ch: number, e: Era, sec?: Box): void {
  if (ch < T.farm || ch >= T.square) return; const cut = ch >= T.name, late = ch >= T.build; for (const [i, [s, t]] of kams().entries()) { const c = at(s, t); if (sec && (c[0] < sec.x0 || c[0] >= sec.x1 || c[1] < sec.z0 || c[1] >= sec.z1)) continue; const S = new Site(e, c, ANG); /* 614：从城边往外铲，远处还剩一半 */ const left = cut && !late && Math.hypot(s, t) > 1250 + 200 * noise2(s / 300, t / 300, 95), n = i;
    if (!sec) { if (!cut || left) S.put(0, 0, 0, CELL * .72, 1, p => { const r = rng(n * 17 + 3); for (let a = -12; a <= 12; a += 6) for (let b = -12; b <= 12; b += 6) { const v = p.w(a + (r() - .5) * 1.4, b + (r() - .5) * 1.4), k = r(), h = 4.2 + r() * 1.8; if (k < .05 || p.lod < 1.6 && k < .45) continue; tree(p.m, p.lf, v[0], p.gy(v[0], v[1]), v[1], h, rng(n * 31 + k * 999 | 0), Math.min(p.lod, 2)); if (p.lod < 3 || p.m.far) continue; const m = p.f(), x = a, z = b, y = p.h(x, z); m.mat('plain', 'rock_mossy', mx(MC.olive, MC.graphite, .5, .5), { seed: n & 63 }); for (let q = 0; q < 2; q++) { const w = r() * 6.28; m.limb([[x + Math.cos(w) * 1.2, y + .03, z + Math.sin(w) * 1.2], [x + Math.cos(w) * .3, y + .08, z + Math.sin(w) * .3], [x + Math.cos(w + .4) * .16, y + h * .3, z + Math.sin(w + .4) * .16]], [.03, .06, .02], 3); } if (ch >= T.fruit) for (let q = 0; q < 3; q++) { const w = r() * 6.28, d = h * (.16 + r() * .16); nafruit(m, x + Math.cos(w) * d, y + h * (.42 + r() * .16), z + Math.sin(w) * d, .16 + r() * .13, n + q); } } }); else { if (n % 3 === 0) S.area(ring(n % 5 - 2, n % 7 - 3, 12 + n % 6), ASH, late ? .3 : .6); if (n % 9 === 0) S.put(4, 3, n, 6, 1, p => woodpile(p, 7, 2.2, n & 255)); else if (n % 31 === 5) S.put(0, 0, n, 4, 1, p => tractor(p.f(), n & 3)); } continue; }
    if (cut && !left && !late) S.put(0, 0, 0, CELL * .7, 2, p => { const r = rng(n * 7); for (let a = -12; a <= 12; a += 6) for (let b = -12; b <= 12; b += 6) if (r() < .55) stump(p.at(a + (r() - .5) * 1.4, b + (r() - .5) * 1.4), .16 + r() * .08, n + a & 63); }); if (n % (cut ? 11 : 23) === 2) people(S, [[0, 0, 3, 12, 'worker']], n & 1023); }
}
const ALL = rect(BOX[0], BOX[1], BOX[2], BOX[3]);
export const outside: Place[] = [celled('qd:slum', line(rect(-1500, -1200, 1500, 1500)), [T.farm, T.build, T.square], T.farm, shanty, () => {}), celled('qd:kam', ALL, [T.farm, T.fruit, T.name, T.build, T.square], T.farm, woods, () => {})];
/** 614–616 烧地的烟，城的坐标 */ export const BURN: P[] = [[-1400, -300], [-1050, 40], [-300, -1150], [260, -1240], [1330, 460], [-1650, -620]];
