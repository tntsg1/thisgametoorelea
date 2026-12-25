// 南部海域各岛场地里的地面：在 isle.ts 的岛形上压平几块地、填出直岸壁的码头、砌海堤、让树林退开、打出弹坑。沙洲岛、安乐岛、环形岛共用。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import type { P } from '../../poly.ts';
import type { Isle } from './isle.ts';

export const near0 = (d: number, u: number, v: number): number => 1 - smooth(u, v, d);
/** 岸壁的局部坐标：s 沿前沿，+t 是水，−t 是陆地 */
export interface Front { x: number; z: number; a: number; len: number }
export const frontOf = (a: P, b: P): Front => ({ x: a[0], z: a[1], a: Math.atan2(b[1] - a[1], b[0] - a[0]), len: Math.hypot(b[0] - a[0], b[1] - a[1]) });
export const toF = (f: Front, x: number, z: number): P => { const c = Math.cos(f.a), d = Math.sin(f.a), u = x - f.x, v = z - f.z; return [c * u + d * v, -d * u + c * v]; }, fromF = (f: Front, s: number, t: number): P => { const c = Math.cos(f.a), d = Math.sin(f.a); return [f.x + c * s - d * t, f.z + d * s + c * t]; };
/** 填出来的码头：前沿、往里多深、面高、水深 */
export interface Quay { f: Front; back: number; y: number; deep: number }
export const quayD = (q: Quay, x: number, z: number): number => { const [s, t] = toF(q.f, x, z); return Math.max(-s, s - q.f.len, t, -t - q.back); };
/** 舰炮砸出来的坑：每 74 米一格，挑一部分 */
export function craters(x: number, z: number): number { let h = 0; const G = 74, i = Math.floor(x / G), j = Math.floor(z / G); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const u = i + a, v = j + b, r = Math.abs(Math.sin(u * 127.1 + v * 311.7) * 43758.5453) % 1; if (r < .5) continue; const w = Math.abs(Math.sin(u * 269.5 + v * 183.3) * 24634.6345) % 1, X = (u + .2 + .6 * w) * G, Z = (v + .2 + .6 * (r * 7 % 1)) * G, R = 5 + 11 * (r - .5) * 2 * w + 3 * w, d = Math.hypot(x - X, z - Z) / R; if (d < 1.8) h += d < 1 ? -R * .26 * (1 - d * d) + R * .07 * d * d : R * .07 * (1 - smooth(1, 1.8, d)); } return h; }
export interface LandSpec {
  id: string; site: string; isle: Isle; box: readonly [number, number, number, number]; /** 压平的地：离边多远（里面是负数）、标高、往外多少米接回去 */ flats: { d(x: number, z: number): number; y: number | ((x: number, z: number) => number); m: number }[]; quays: Quay[];
  /** 离这一章的城边多远；城外多宽的一圈是菜地 */ town(x: number, z: number, ch: number): number; farms: number; /** 城以外清出来的地：离边多远，按章节 */ open(x: number, z: number, ch: number): number; /** 种着树的园子：离边多远。里面留一半自然的树，远看才不是一块秃地 */ wood?(x: number, z: number): number; /** 压实的硬地：码头、厂区、军营 */ hard?(x: number, z: number, ch: number): number;
  /** 弹坑的程度 0–1；新炸开的地是焦土 */ hit?(x: number, z: number, ch: number): number; /** 海堤：离砌了海堤的岸线多远 */ wall?(x: number, z: number): number; wallY?: number;
  /** 会变的范围和章号 */ eras: { bounds: [number, number, number, number]; at: number[]; when(x: number, z: number, ch: number): boolean }[]; /** 别的改动：在最后调一次 */ also?(x: number, z: number, ch: number, g: Ground): void;
}
export function landOf(o: LandSpec) {
  const { isle, box } = o, { shore, landH, bedH, beach, brook } = isle, quay = (x: number, z: number): [number, Quay | undefined] => { let d = 1e3, k: Quay | undefined; for (const q of o.quays) { const e = quayD(q, x, z); if (e < d) { d = e; k = q; } } return [d, k]; };
  const weightAt = (x: number, z: number): number => { const m = Math.min(x - box[0], box[2] - x, z - box[1], box[3] - z); return smooth(20, 380, m + 70 * wn(x, z, 600, 21) * clamp(m / 200)); };
  const wallK = (x: number, z: number): number => o.wall ? near0(o.wall(x, z), 50, 170) : 0;
  /** 没有码头前沿那道坎、没有弹坑的地面 */
  const plain = (x: number, z: number): number => {
    const d = shore(x, z), [port, q] = quay(x, z); let h = d >= 0 ? landH(x, z, d) : Math.max(-3, bedH(x, z, d)); const k = d > -4 && d < 140 ? wallK(x, z) : 0; if (k > 0) h = mix(h, Math.max(o.wallY!, h), k * near0(d, 60, 140)); for (const f of o.flats) { const e = f.d(x, z); if (e < f.m) h = mix(h, typeof f.y === 'number' ? f.y : f.y(x, z), near0(e, 0, f.m)); }
    if (q && port < 80) h = mix(h, q.y, near0(port, 0, 70)); const b = brook(x, z); if (b && b.d < 90 && port > 20) h = Math.min(h, mix(b.y - .7, Math.max(b.y, h), smooth(isle.wide * .7, isle.wide * 2 + 4 + Math.max(0, h - b.y) * 1.3, b.d))); return h;
  };
  const paint = (x: number, z: number, ch: number, g: Ground): void => {
    const d = shore(x, z), [port, q] = quay(x, z), k = d < 60 && d > -200 ? wallK(x, z) : 0; g.water = -Infinity; (g as { sea?: number }).sea = 0; let h = d < 0 && port > 2 ? bedH(x, z, d) : plain(x, z);
    if (k > 0 && port > 30) { if (d >= 0 && d < 7) h = mix(h, mix(-2, h, smooth(1, 6, d)), k); else if (d < 0) h = mix(h, Math.min(h, -2 - 1.6 * smooth(0, 60, -d)), k * near0(-d, 90, 200)); }
    /* 码头外挖深的一片：前沿外五十米最深，再往外两百八十米慢慢接回原来的海底 */ if (q && port < 330 && d < 40 && port > -60) { const t = toF(q.f, x, z)[1], e = port < 0 ? port > -7 ? smooth(-7, -1, Math.max(t, port)) : 0 : near0(port, 50, 330) * (d < 0 ? smooth(-140, 0, t) : smooth(-30, 0, t) * (1 - smooth(8, 40, d)) * (1 - k)); h = mix(h, Math.min(d < 0 ? bedH(x, z, d) : 0, -q.deep), e); if (port < 0 && port > -40) h -= .7 * smooth(-39, -35, t) * smooth(0, -3, port); }
    g.h = h; if (h < -.4) { g.veg = 0; g.surf = Surf.Seabed; g.surfW = 1; o.also?.(x, z, ch, g); return; } const b = brook(x, z); if (b && b.d < isle.wide && b.y > .3 && port > 20) { g.water = b.y; g.veg = 0; g.surf = Surf.Gravel; g.surfW = .9; return; }
    const n = wn(x, z, 160, 25), m = wn(x, z, 46, 27), T0 = o.town(x, z, ch); if (k < .5 && port > 170 && T0 > -20 && beach(x, z, d, g)) { hit(x, z, ch, g, port); return; }
    const w = 26 * wn(x, z, 180, 74) + 9 * wn(x, z, 55, 75), op = o.open(x, z, ch); let c = Math.max(near0(T0 + w, o.farms - 20, o.farms + 80), near0(op + w * .4, 0, 40), near0(port, 10, 50)); if (c < .02) { g.veg = 1; g.surf = Surf.Auto; g.surfW = 0; o.also?.(x, z, ch, g); return; }
    const town = near0(T0, 0, 130), hard = Math.max(near0(port, 0, 30), o.hard ? near0(o.hard(x, z, ch), -30, 20) : 0); c = Math.min(1, c); g.veg = mix(1, .05 * (1 - hard), smooth(0, .6, c)); g.surf = Surf.Dirt; g.surfW = clamp(c * (mix(mix(.1, .32, town), .6, hard) + .08 * n + .05 * m)); { const W0 = o.wood?.(x, z) ?? 1e3; if (W0 < 10) { const k = near0(W0, -10, 10); g.veg = Math.max(g.veg, .5 * k); g.surfW *= 1 - .8 * k; } } hit(x, z, ch, g, port); o.also?.(x, z, ch, g);
  };
  const hit = (x: number, z: number, ch: number, g: Ground, port: number): void => { const k = o.hit?.(x, z, ch) ?? 0; if (k <= .01) return; if (g.h > .8 && (port > 20 || port < -50)) g.h += craters(x, z) * k; if (g.surf === Surf.Sand) return; g.surf = Surf.Dirt; g.surfW = mix(g.surfW, .85, k); g.veg *= 1 - k; };
  const TMP: Ground = { h: 0, water: 0, veg: 0, surf: 0, surfW: 0 }, eras = o.eras.map((q, i): TerrainPatch => ({ id: 'scenes:' + o.id + '-era' + i, siteKey: o.site, bounds: q.bounds, order: 1, changesAt: q.at, apply(x, z, ch, g) { if (!q.when(x, z, ch)) return; paint(x, z, ch, TMP); Object.assign(g, TMP); } }));
  return { weightAt, plain, paint, ground: (x: number, z: number, g: Ground): void => paint(x, z, 1, g), patches: [isle.patch, ...eras], quay: (x: number, z: number): number => quay(x, z)[0], dry: (x: number, z: number): number => Math.max(shore(x, z), -quay(x, z)[0]) };
}
