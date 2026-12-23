// 布格拉夜里有哪些灯（在 Worker 里算）：路灯、霓虹招牌、亮着的窗。位置都取自场地的同一份布局，远近对得上；没有别的光源。
import type { Tasks } from '../../../contracts/world.ts';
import { heads } from '../../engine/lamps.ts';
import { EMIT } from '../../shared/style.ts';
import type { Bld, Street } from '../city/city.ts';
import { wn } from '../city/site.ts';
import { town } from '../city/town.ts';
import { link } from './link.ts';
import { lin3, type Neon } from './signs.ts';
link.town = town;

/** 每个光点八个数：x、y（海拔）、z、强度、红、绿、蓝、类别（0 路灯；1 窗光，只在很远处画；2 招牌，离开两三百米才画，近处构件自己会亮） */
export const STRIDE = 8, CELL = 1024;
/** 每块光斑八个数：x、y、z、半径、红、绿、蓝、留空 */
export interface Pools { x: number; z: number; data: Float32Array }
export interface Lights { pts: Float32Array; pools: Pools[]; y: number }
export const SITE = 'bugela', LAMP = { I: 5, R: 19, H: 7 };
export function lights(ch: number): Lights {
  const T = town(SITE), s = T.s, [x0, z0, x1, z1] = T.def.bounds, box = { x0, z0, x1, z1 }, pts: number[] = [], cells = new Map<string, number[]>(), y0 = T.y(...s.center), on = (q: { from?: number; to?: number }) => ch >= (q.from ?? 0) && ch < (q.to ?? Infinity), warm = EMIT.life.map(v => v ** 1.35);
  const pool = (x: number, y: number, z: number, R: number, c: number[], k: number) => { const id = Math.floor(x / CELL) + ',' + Math.floor(z / CELL); let q = cells.get(id); if (!q) cells.set(id, q = []); q.push(x, y - y0, z, R, c[0] * k, c[1] * k, c[2] * k, 0); };
  /* 停电的街段：主路偶尔断一截，小街成片地黑着 */ const cut = (st: Street, x: number, z: number) => wn(x, z, 300, 41) + .5 * wn(x, z, 90, 42) < (st.hw > 5 ? -.5 : -.04);
  const road = (st: Street) => { if (!on(st)) return; for (const [x, z] of heads(st)) { const y = T.y(x, z), k = .7 + .6 * (Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1); if (s.weight(x, z) < .5 || cut(st, x, z)) continue; pts.push(x, y + LAMP.H - y0, z, LAMP.I * k, warm[0], warm[1], warm[2], 0); pool(x, y, z, LAMP.R, warm, k); } };
  const win = (b: Bld) => { if (!on(b) || b.pre || b.fallen || b.lit < .08 || b.sty === 'glow') return; const H = b.h * b.keep, I = Math.min(b.lit * (b.a + b.b) * H * .006, 26) * (.4 + 1.2 * ((b.seed >>> 1) % 97 / 97)), c = b.sty === 'curtain' || b.sty === 'curtainG' || b.sty === 'ribbon' ? EMIT.tech : warm; if (I > .5) pts.push(b.x, T.y(b.x, b.z) + H * .55 - y0, b.z, I, c[0], c[1], c[2], 1); };
  for (const st of T.mainRoads(box)) road(st); for (const c of T.cellsIn(box)) { for (const st of T.streets(c)) road(st); for (const b of T.buildings(c)) { win(b); if (b.sty === 'glow') { const y = T.y(b.x, b.z), g = lin3(b.tint); pts.push(b.x, y + b.h * .5 - y0, b.z, b.a * b.h * b.lit * 7, ...g, 2); pool(b.x, y, b.z, 9 + b.h * .7, g, .3); } } }
  for (const p of s.places) { const e = p.era(ch); for (const st of e.streets) road(st); for (const b of p.blds(ch)) win(b); for (const it of e.items) { const g = (it as Neon).glow, fl = (it as Neon).floor; if (fl) for (let i = 0; i < fl.length; i += 4) pool(fl[i], T.y(it.x, it.z) + fl[i + 1], fl[i + 2], fl[i + 3], warm, .8); if (!g) continue; for (let i = 0; i < g.length; i += 7) { const y = T.y(g[i], g[i + 2]); pts.push(g[i], y + g[i + 1] - y0, g[i + 2], g[i + 3], g[i + 4], g[i + 5], g[i + 6], 2); if (g[i + 1] < 16) pool(g[i], y, g[i + 2], 9 + g[i + 1] * 1.3, g.slice(i + 4, i + 7), Math.min(.55, g[i + 3] / 16)); } } }
  return { pts: new Float32Array(pts), y: y0, pools: [...cells].map(([k, q]) => { const [i, j] = k.split(',').map(Number); return { x: (i + .5) * CELL, z: (j + .5) * CELL, data: new Float32Array(q) }; }) };
}
export const bugelaTasks: Tasks = { 'scenes:bugelalights': ({ ch }: { ch: number }) => { const q = lights(ch); return [q, [q.pts.buffer as ArrayBuffer, ...q.pools.map(p => p.data.buffer as ArrayBuffer)]]; } };
