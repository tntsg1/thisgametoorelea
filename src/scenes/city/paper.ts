// 往地面贴图上画的小工具和常用颜色。画布已变换到局部坐标：1 单位 = 1 米，x 向东，y 向南（即局部 z）
import { clamp } from '../../shared/noise.ts';
import type { RGB } from './city.ts';
import { C as MC, mx as blend } from './pal.ts';
import type { P } from './poly.ts';

export type Pic = OffscreenCanvasRenderingContext2D; type Ctx = Pic;
export interface View { minX: number; minZ: number; maxX: number; maxZ: number; pxPerM: number; chapter: number }
export const css = (c: RGB | number[], a = 1) => `rgba(${c.slice(0, 3).map(v => Math.round(clamp(v) * 255)).join(',')},${a})`;
/** 按颜色归并的填充批次。颜色量化到 5 位，肉眼看不出差别，填充次数降到几十次 */
export class Batch { private m = new Map<number, { p: Path2D; c: RGB; a: number }>();
  poly(p: P[], c: RGB, a = 1) { const k = Math.round(c[0] * 40) << 16 | Math.round(c[1] * 40) << 9 | Math.round(c[2] * 40) << 2 | Math.round(a * 6); let q = this.m.get(k); if (!q) this.m.set(k, q = { p: new Path2D(), c, a }); q.p.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) q.p.lineTo(p[i][0], p[i][1]); q.p.closePath(); }
  rect(x: number, z: number, ux: number, uz: number, a: number, b: number, c: RGB, al = 1) { this.poly([[x - ux * a + uz * b, z - uz * a - ux * b], [x + ux * a + uz * b, z + uz * a - ux * b], [x + ux * a - uz * b, z + uz * a + ux * b], [x - ux * a - uz * b, z - uz * a + ux * b]], c, al); }
  flush(g: Ctx) { for (const q of this.m.values()) { g.fillStyle = css(q.c, q.a); g.fill(q.p); } this.m.clear(); } }
export const line = (g: Ctx, p: P[]) => { g.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]); };
export const strokes = (g: Ctx, ps: P[][], w: number, c: string, dash?: number[], off = 0) => { if (!ps.length) return; g.beginPath(); for (const p of ps) line(g, p); g.lineWidth = w; g.strokeStyle = c; g.setLineDash(dash ?? []); g.lineDashOffset = off; g.stroke(); if (dash) g.setLineDash([]); };

const { asphalt, concrete, olive, straw, graphite, soil, flesh, fleshDark } = MC;
export const GREEN: RGB = blend(olive, graphite, .12, .82), DRY: RGB = blend(olive, straw, .3, .9), PAVE: RGB = blend(concrete, asphalt, .5), RUB: RGB = blend(concrete, soil, .35, .8), HIVE: RGB = blend(fleshDark, flesh, .22), WATER: RGB = blend(MC.vaultBlue, MC.ceramic, .3, .72);
