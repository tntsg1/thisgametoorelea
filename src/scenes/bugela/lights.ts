// 布格拉夜里远处看得见哪些灯（在 Worker 里算）：路灯、霓虹招牌、亮着的窗。位置都取自场地的同一份布局，远近对得上。
// 近处的灯怎么照亮街道，由引擎按发光构件统一算（engine/lampmap.ts），这里不画光斑。
import type { Tasks } from '../../../contracts/world.ts';
import { heads } from '../../engine/lamps.ts';
import { EMIT } from '../../shared/style.ts';
import type { Bld, Street } from '../city/city.ts';
import { town } from '../city/town.ts';
import { link } from './link.ts';
import { haze, type Haze } from './haze.ts';
import { lin3, type Neon } from './signs.ts';
link.town = town;

/** 每个光点八个数：x、y（海拔）、z、强度、红、绿、蓝、类别（0 路灯；1 窗光，只在很远处画；2 招牌，离开两三百米才画，近处构件自己会亮） */
export const STRIDE = 8;
export interface Lights { pts: Float32Array; y: number; haze: Haze }
export const SITE = 'bugela', LAMP = { I: 5, H: 7 };
export function lights(ch: number): Lights {
  const T = town(SITE), s = T.s, [x0, z0, x1, z1] = T.def.bounds, box = { x0, z0, x1, z1 }, pts: number[] = [], y0 = T.y(...s.center), on = (q: { from?: number; to?: number }) => ch >= (q.from ?? 0) && ch < (q.to ?? Infinity), warm = EMIT.life.map(v => v ** 1.35);
  const road = (st: Street) => { if (!on(st)) return; for (const [x, z] of heads(st)) { const y = T.y(x, z), k = .7 + .6 * (Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1); if (s.weight(x, z) < .5) continue; pts.push(x, y + LAMP.H - y0, z, LAMP.I * k, warm[0], warm[1], warm[2], 0); } };
  const win = (b: Bld) => { if (!on(b) || b.pre || b.fallen || b.lit < .08 || b.sty === 'glow') return; const H = b.h * b.keep, I = Math.min(b.lit * (b.a + b.b) * H * .006, 26) * (.4 + 1.2 * ((b.seed >>> 1) % 97 / 97)), c = b.sty === 'curtain' || b.sty === 'curtainG' || b.sty === 'ribbon' ? EMIT.tech : warm; if (I > .5) pts.push(b.x, T.y(b.x, b.z) + H * .55 - y0, b.z, I, c[0], c[1], c[2], 1); };
  for (const st of T.mainRoads(box)) road(st); for (const c of T.cellsIn(box)) { for (const st of T.streets(c)) road(st); for (const b of T.buildings(c)) { win(b); if (b.sty === 'glow') { const y = T.y(b.x, b.z), g = lin3(b.tint); pts.push(b.x, y + b.h * .5 - y0, b.z, b.a * b.h * b.lit * 7, ...g, 2); } } }
  for (const p of s.places) { const e = p.era(ch); for (const st of e.streets) road(st); for (const b of p.blds(ch)) win(b); for (const it of e.items) { const g = (it as Neon).glow; if (!g) continue; for (let i = 0; i < g.length; i += 7) { const y = T.y(g[i], g[i + 2]); pts.push(g[i], y + g[i + 1] - y0, g[i + 2], g[i + 3], g[i + 4], g[i + 5], g[i + 6], 2); } } }
  return { pts: new Float32Array(pts), y: y0, haze: haze(pts, s.center[0], s.center[1], (x, z) => T.y(x, z) - y0) };
}
export const bugelaTasks: Tasks = { 'scenes:bugelalights': ({ ch }: { ch: number }) => { const q = lights(ch); return [q, [q.pts.buffer as ArrayBuffer, q.haze.rgb.buffer as ArrayBuffer, q.haze.y.buffer as ArrayBuffer]]; } };
