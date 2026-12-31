// 大荒漠里立着的东西怎么分块：废城的楼、掉下来的主缆。位置全部由 src/shared/waste.ts 的公式定，和地面上画的街道、楼顶、沟对得上。
// 主线程用它决定加载哪几块，Worker 用它生成网格，两边算出来必须一样。
import { SiteFrame } from '../../shared/geo.ts';
import { EDGE, fromBase, LEVEL, own } from '../../shared/anchor.ts';
import { fromZone, ZN, zoneOut } from '../../shared/zone.ts';
import { BASE_LV, bound } from './base.ts';
import { smooth } from '../../shared/noise.ts';
import { CELL, TURN } from '../../shared/cable.ts';
import { BASE, BLOCK, CB, cableAt, faceLL, held, kindOf, rot, SCRAP, scrapAt, SEC, splitOf, standing, STRANDS, turnOf, unrot, wasteAt, wh } from '../../shared/waste.ts';

/** 一块要做的东西。city：k 是街道朝向，i、j 是第几个街区，n 是边长几个街区；cable：k 是第几圈，a、b 是里程 */
export type WasteJob = { kind: 'city'; k: number; i: number; j: number; n: number; lod: number } | { kind: 'cable'; k: number; a: number; b: number; lod: number } | { kind: 'way'; k: number; n: number; a: number; b: number; lod: number } | { kind: 'base'; /** 0 电梯基座，1–4 四个工业区的核心 */ s: number; /** 第几级、第几格 */ lv: number; i: number; j: number; lod: number; /** 繁荣纪元，电梯还完好 */ whole: boolean } | { kind: 'scrap'; i: number; j: number; lod: number } | { kind: 'mast'; /** 离基座地面多高 */ a: number; b: number; lod: number } | { kind: 'climb'; lod: number };
/** 完好的主缆往天上接：[每段长, 细节, 多近换下一级]；看得见细节的距离 */ export const MAST: readonly (readonly [number, number, number])[] = [[2048, 0, 3600], [512, 1, 900], [128, 3, 0]], MAST_SEE = 15000, MAST_FAR = [4096, 16384, 65536, 262144, 1048576];
/** 街区一块块地分级：[边长几个街区, 细节, 多近换下一级]。最后两级大小一样，只是更细 */
export const CITY: readonly (readonly [number, number, number])[] = [[8, 0, 3000], [2, 1, 760], [1, 2, 230], [1, 3, 0]];
/** 废城看得见的距离（米） */ export const CITY_SEE = 12500;
/** 主缆：[每段长, 细节, 多近换下一级] */
export const CABLE_LV: readonly (readonly [number, number, number])[] = [[TURN / 4, 0, 15000], [TURN / 8, 1, 4200], [TURN / 48, 2, 900], [TURN / 240, 3, 0]];
export const CABLE_SEE = 260000;

const frames = new Map<string, SiteFrame>();
/** 一块的坐标系：中心的经纬度。编号和引擎的 ll: 一样，两边用同一个 */
export const keyAt = (x: number, y: number): string => { const [lon, lat] = faceLL(x, y); return `ll:${lon.toFixed(5)},${lat.toFixed(5)}`; };
export function frameOf(key: string): SiteFrame { let f = frames.get(key); if (!f) { if (frames.size > 400) frames.clear(); const [lon, lat] = key.slice(3).split(',').map(Number); frames.set(key, f = new SiteFrame(key, lon, lat)); } return f; }
/** 面内坐标 → 这个坐标系里的东、南 */
export const local = (f: SiteFrame, x: number, y: number): [number, number] => f.fromLL(...faceLL(x, y));

/** 一块地的中心（面内坐标） */
export const cityMid = (k: number, i: number, j: number, n: number): [number, number] => unrot(k, (i + n / 2) * BLOCK, (j + n / 2) * BLOCK);
/** 废城的一块用哪个坐标系：最大那一级的中心，小块跟着大块用同一个 */
export const cityKey = (k: number, i: number, j: number): string => { const n = CITY[0][0]; return keyAt(...cityMid(k, Math.floor(i / n) * n, Math.floor(j / n) * n, n)); };
/** 这个街区归不归朝向 k 的街网管 */
const mine = (k: number, x: number, y: number) => turnOf(Math.floor(x / SEC), Math.floor(y / SEC)) === k;
/** 一大块里有没有楼：角上和中间取九个点看 */
export function cityHas(k: number, i: number, j: number): boolean {
  const n = CITY[0][0]; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { const [x, y] = unrot(k, (i + (a + .5) * n / 3) * BLOCK, (j + (b + .5) * n / 3) * BLOCK); if (mine(k, x, y) && wasteAt(...faceLL(x, y))[2] > .1) return true; } return false;
}
/** 镜头附近该有哪些大块：朝向 k、起头的街区 i、j */
export function cityRoots(x: number, y: number, see: number): [number, number, number][] {
  const o: [number, number, number][] = [], n = CITY[0][0], W = n * BLOCK, r = see + W; for (let k = 0; k < 3; k++) { const [u, v] = rot(k, x, y); for (let i = Math.floor((u - r) / W); i <= (u + r) / W; i++) for (let j = Math.floor((v - r) / W); j <= (v + r) / W; j++) if (Math.hypot((i + .5) * W - u, (j + .5) * W - v) < r && cityHas(k, i * n, j * n)) o.push([k, i * n, j * n]); } return o;
}

/** 废城里的一栋：面内坐标、半长半宽、种类（1 大厂房 2 塔楼 3 仓库 4 瓦砾）、三个随机数 */
export interface Ruin { x: number; y: number; a: number; b: number; kind: number; h: [number, number, number]; seed: number; /** 这一带还立着几成 */ st: number }
const IN = BLOCK - 44;
/** 一个街区里的楼。和着色器里 wastes 的画法一条一条对应 */
export function ruins(k: number, i: number, j: number, out: Ruin[], whole = false): void {
  const [x, y] = cityMid(k, i, j, 1); if (!mine(k, x, y) || held(k, i, j, whole)) return; const e = Math.min(Math.abs(x - SEC * Math.round(x / SEC)), Math.abs(y - SEC * Math.round(y / SEC))); if (e < 150) return;
  if (under(x, y, 200) || zoned(x, y, 300)) return; const st = standing(x, y, wasteAt(...faceLL(x, y))[2], whole); if (wh(i, j, 40 + k) >= st * .94) return; const kind = kindOf(wh(i, j, 43)), [nx, ny] = splitOf(kind, wh(i, j, 44));
  for (let p = 0; p < nx; p++) for (let q = 0; q < ny; q++) {
    const I = i * 4 + p, J = j * 4 + q; if (wh(I, J, 50 + k) >= (kind === 4 ? .55 : .86)) continue; const h1 = wh(I, J, 53), h2 = wh(I, J, 54), h3 = wh(I, J, 55), w = kind === 1 ? [.40, .36] : kind === 2 ? [.24 + .12 * h1, .22 + .12 * h2] : kind === 3 ? [.40, .34] : [.25 + .16 * h2, .22 + .16 * h1];
    const [X, Y] = unrot(k, i * BLOCK + 22 + (p + .5) / nx * IN, j * BLOCK + 22 + (q + .5) / ny * IN); if (Math.min(Math.abs(X - SEC * Math.round(X / SEC)), Math.abs(Y - SEC * Math.round(Y / SEC))) < 262) continue;
    out.push({ x: X, y: Y, a: w[0] * IN / nx, b: w[1] * IN / ny, kind, h: [h1, h2, h3], seed: (wh(I, J, 56) * 1e6 | 0) + 1, st });
  }
}

// ───────── 电梯基座 ─────────
export const BASE_KEY = `ll:${BASE.lon.toFixed(5)},${BASE.lat.toFixed(5)}`;
/** 基座和四个核心厂区：坐标系、地面海拔 */ export const SITE: readonly { key: string; y: number }[] = [{ key: BASE_KEY, y: LEVEL }, ...ZN.map(o => ({ key: `ll:${o.lon.toFixed(5)},${o.lat.toFixed(5)}`, y: o.y }))];
/** 核心厂区里没有街区 */ const zoned = (x: number, y: number, r: number): boolean => { const p = fromZone(...faceLL(x, y)); return !!p && zoneOut(p.k, p.x, p.z) < r; };
/** 一块的中心（东、海拔、南）和半径；这一格什么都没有时返回 undefined */ export const baseMid = (q: Extract<WasteJob, { kind: 'base' }>): [number, number, number, number] | undefined => { const c = bound(q.s, q.lv, q.i, q.j, q.whole); return c && [c[0], c[1] + SITE[q.s].y, c[2], c[3]]; };
/** 基座围墙里没有街区 */ const under = (x: number, y: number, r: number): boolean => { const p = fromBase(...faceLL(x, y)); return !!p && Math.abs(p[0]) < EDGE + 900 && Math.abs(p[1]) < EDGE + 900 && own(p[0], p[1], r * .7); };
export { BASE_LV };

// ───────── 公路两边的轨道 ─────────
/** 一跨多长：大区边长的六百四十分之一。[每段长, 细节, 多近换下一级] */ export const SPAN = SEC / 640, WAY: readonly (readonly [number, number, number])[] = [[SEC / 8, 0, 2600], [SEC / 32, 1, 620], [SEC / 128, 3, 0]], WAY_SEE = 11000;
/** 第 n 条大路上里程 s、离中线 t 的地方。k = 0 南北向，1 东西向 */ export const wayAt = (k: number, n: number, s: number, t: number): [number, number] => k ? [s, n * SEC + t] : [n * SEC + t, s];
export const wayKey = (k: number, n: number, a: number): string => { const L = WAY[0][0]; return keyAt(...wayAt(k, n, (Math.floor(a / L + 1e-6) + .5) * L, 0)); };
/** 有没有这条路：和着色器一样，按大区的边定 */ export const wayOn = (k: number, n: number, a: number): boolean => { const j = Math.floor((a + 1) / SEC); return (k ? wh(j, n, 23) : wh(n, j, 22)) >= .1 && wasteAt(...faceLL(...wayAt(k, n, a + WAY[0][0] / 2, 0)))[2] > .1; };
/** 镜头附近该有哪些段：[方向, 第几条, 起点里程] */
export function wayRoots(x: number, y: number, see: number): [number, number, number][] { const o: [number, number, number][] = [], L = WAY[0][0]; for (const k of [0, 1]) { const u = k ? y : x, v = k ? x : y; for (let n = Math.ceil((u - see) / SEC); n * SEC <= u + see; n++) for (let i = Math.floor((v - see) / L); i * L <= v + see; i++) if (Math.hypot(n * SEC - u, (i + .5) * L - v) < see + L / 2 && wayOn(k, n, i * L)) o.push([k, n, i * L]); } return o; }

// ───────── 主缆 ─────────
/** 量地面高度的站点：每五百米一个。各级、相邻的段用同一批站点，接得上 */
export const STATION = 500;
/** 一段主缆中间断不断：返回这段里连着的几截里程 */
export function runs(k: number, a: number, b: number): [number, number][] {
  const s = STRANDS[k], G = CELL, o: [number, number][] = []; for (let i = Math.floor(a / G + 1e-6); i * G < b - 1; i++) { if (s.live((i + .5) * G) < .5) continue; const p = Math.max(a, i * G, s.x0), q = Math.min(b, (i + 1) * G, s.x1); if (q - p < 1) continue; const l = o.at(-1); if (l && Math.abs(l[1] - p) < 1) l[1] = q; else o.push([p, q]); } return o;
}
/** 这一头是不是断口（旁边那一截没了） */
export const torn = (k: number, x: number, dir: 1 | -1): boolean => { const s = STRANDS[k]; return k === 0 && (x + dir * 10 < s.x0 || x + dir * 10 > s.x1 || s.live((Math.floor((x + dir * 10) / CELL) + .5) * CELL) < .5); };
export const cableKey = (k: number, a: number): string => { const L = CABLE_LV[0][0]; return keyAt(...STRANDS[k].pos(Math.min(STRANDS[k].x1, (Math.floor(a / L + 1e-6) + .5) * L))); };
/** 一段要用到的站点序号，两头各多取三个，用来抹平 */
export const stations = (a: number, b: number): [number, number] => [Math.floor(a / STATION) - 3, Math.ceil(b / STATION) + 3];
/** 站点在哪里（面内坐标） */ export const stationAt = (k: number, i: number): [number, number] => { const s = STRANDS[k]; return s.pos(Math.max(s.x0, Math.min(s.x1, i * STATION))); };
/** 废城离主缆太近的楼都砸没了 */
export const crushed = (x: number, y: number, r: number): boolean => { if (under(x, y, r) || zoned(x, y, r)) return true; cableAt(x, y); return CB.live > .3 && CB.d < 420 + r; };
/** 离主缆近不近（0–1） */ export const nearCable = (x: number, y: number): number => { cableAt(x, y); return smooth(5000, 700, CB.d); };

// ───────── 零散的残段 ─────────
/** [细节, 多近换下一级] */ export const SCRAP_LV: readonly (readonly [number, number])[] = [[0, 2600], [1, 900], [3, 0]], SCRAP_SEE = 15000;
export const scrapHere = (i: number, j: number) => { const [lon, lat] = faceLL((i + .5) * SCRAP, (j + .5) * SCRAP), c = scrapAt(i, j, 1); if (!c) return undefined; const p = faceLL(c.x, c.y); return Math.abs(lon) < 44.8 && wasteAt(lon, lat)[0] > .93 && wasteAt(...p)[0] > .93 && !crushed(c.x, c.y, c.r) ? c : undefined; };
export function scrapRoots(x: number, y: number, see: number): [number, number][] { const o: [number, number][] = []; for (let i = Math.floor((x - see) / SCRAP); i * SCRAP < x + see; i++) for (let j = Math.floor((y - see) / SCRAP); j * SCRAP < y + see; j++) if (scrapHere(i, j)) o.push([i, j]); return o; }
/** 一个街区的边长 */ export const BLOCK_M = BLOCK;
