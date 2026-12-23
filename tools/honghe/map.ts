// 规划图：真实地形打底，据点、道路、垃圾山、荒村、城际线路都从 plan.ts 和引擎直接取，图和地图不会对不上。
import { writeFileSync } from 'node:fs';
import { site } from '../../src/shared/geo.ts';
import { waterTop, type GroundX } from '../../src/shared/terrain.ts';
import { M } from '../../src/scenes/city/city.ts';
import type { P } from '../../src/scenes/city/poly.ts';
import { RoadCls } from '../../src/scenes/city/site.ts';
import { town, patches } from '../../src/scenes/city/town.ts';
import { links } from '../../src/scenes/land/links.ts';
import * as hh from '../../src/scenes/city/sites/honghe/plan.ts';
import { png } from '../png.ts';
import { world } from '../ruigu/world.ts';
const [out, bx, id = 'honghe'] = process.argv.slice(2), ch = 630, T = town(id), f = site(T.def.siteKey), B = bx ? bx.split(',').map(Number) : T.def.bounds as number[], W = 1500, s = (B[2] - B[0]) / W, H = Math.round((B[3] - B[1]) / s);
const { t } = await world(patches.filter(p => p.siteKey === T.def.siteKey)), h = new Float32Array(W * H), w = new Uint8Array(W * H), v = new Float32Array(W * H), g: GroundX = { h: 0, water: 0, veg: 1, surf: 0, surfW: 0 };
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const d = f.dir(B[0] + (i + .5) * s, B[1] + (j + .5) * s); g.veg = 1; t.sample(d, ch, t.near(d, .0001), g, s); const k = j * W + i; h[k] = g.h; v[k] = g.veg; w[k] = waterTop(g) > g.h ? 1 : 0; }
const px = new Uint8Array(W * H * 3); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i, e = Math.min(1, v[k]), dx = (h[j * W + Math.min(W - 1, i + 1)] - h[j * W + Math.max(0, i - 1)]) / 2 / s, dz = (h[Math.min(H - 1, j + 1) * W + i] - h[Math.max(0, j - 1) * W + i]) / 2 / s, l = Math.min(1.14, Math.max(.5, 1 - (dx + dz) * 1.3)), c = w[k] ? [138, 170, 190] : [222 - 40 * e, 210 - 14 * e, 186 - 38 * e]; for (let n = 0; n < 3; n++) px[k * 3 + n] = Math.min(255, c[n] * (w[k] ? 1 : l)); }
const X = (p: P) => `${((p[0] - B[0]) / s).toFixed(1)},${((p[1] - B[1]) / s).toFixed(1)}`, line = (p: P[], c: string, k: number, d = '') => `<polyline points="${p.map(X).join(' ')}" fill="none" stroke="${c}" stroke-width="${k}" stroke-dasharray="${d}" stroke-linejoin="round"/>`, poly = (p: P[], fill: string, st: string, k = 1.2, d = '') => `<polygon points="${p.map(X).join(' ')}" fill="${fill}" stroke="${st}" stroke-width="${k}" stroke-dasharray="${d}"/>`;
const tag = (p: P, n: string, o: { dx?: number; dy?: number; b?: number; c?: string } = {}) => { const [x, y] = X(p).split(',').map(Number); return `<text x="${x + (o.dx ?? 0)}" y="${y + (o.dy ?? 0)}" font-size="${o.b ?? 15}" text-anchor="middle" paint-order="stroke" stroke="#f2efe8" stroke-width="3.4" fill="${o.c ?? '#1c1d1e'}">${n}</text>`; };
const o: string[] = [], box = { x0: B[0], z0: B[1], x1: B[2], z1: B[3] };
for (const l of links()) { const p: P[] = []; for (let i = 0; i < l.n; i++) { const [x, z] = f.fromLL(l.lon[i], l.lat[i]); if (Math.abs(x) < 4e4 && Math.abs(z) < 4e4) p.push([x, z]); } if (p.length > 1) o.push(line(p, l.kind === 'exp' ? '#7a4a30' : '#a3271f', l.kind === 'exp' ? 3.4 : 2)); }
for (const r of T.mainRoads(box)) o.push(line(r.p, r.cls === RoadCls.Dirt ? '#7d6a48' : '#55534f', r.cls === RoadCls.Dirt ? 1.6 : 2.4)); for (const c of T.cellsIn(box)) { for (const r of T.streets(c)) o.push(line(r.p, '#8a8578', .7)); }
const rect = (b: { x: number; z: number; ux: number; uz: number; a: number; b: number }, c: string) => { const p = (u: number, q: number): P => [b.x + b.ux * u - b.uz * q, b.z + b.uz * u + b.ux * q]; return `<polygon points="${[p(-b.a, -b.b), p(b.a, -b.b), p(b.a, b.b), p(-b.a, b.b)].map(X).join(' ')}" fill="${c}"/>`; };
for (const c of T.cellsIn(box)) for (const b of T.buildings(c)) if (!(b.from! > ch) && !(b.to! <= ch)) o.push(rect(b, b.m === M.Rubble ? '#b3a48e' : '#6b4b3e'));
for (const p of T.s.places) { const e = p.era(ch); for (const r of e.streets) o.push(line(r.p, '#8a7350', Math.max(.6, r.hw / s))); for (const b of e.blds) o.push(rect(b, '#4a342b')); }
if (id === 'honghe') { o.push(poly(hh.LAND, 'none', '#7a4a30', 1.1, '7 5')); for (const q of hh.LOTS) { o.push(poly(q.p, 'rgba(255,91,31,.13)', '#c2410c', 1.1)); o.push(tag([q.x, q.z], q.name, { dy: q.a > 600 ? 0 : -(Math.max(q.a, q.b) / s) - 6, b: q.a > 200 ? 17 : 14 })); } for (const [x, z] of hh.VILLAGES) o.push(tag([x, z], '荒村', { b: 13, c: '#5c4a38' })); }
const L = 2000; o.push(`<g transform="translate(40,${H - 40})"><rect width="${L / s}" height="5" fill="#1c1d1e"/><text y="-7" font-size="15" fill="#1c1d1e">2 公里</text></g><text x="24" y="42" font-size="26" fill="#1c1d1e" paint-order="stroke" stroke="#f2efe8" stroke-width="4">${id === 'honghe' ? '红河镇' : '垃圾城'} · 第 ${ch} 章 · 上北下南</text><text x="24" y="64" font-size="13" fill="#1c1d1e" paint-order="stroke" stroke="#f2efe8" stroke-width="3">由规划文件和引擎生成。橙框：手工场地；红线：城际土路；褐粗线：战前省际公路；褐虚线：沙化的范围；底色越黄草木越少</text>`);
writeFileSync(out + '.svg', `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" font-family="WenQuanYi Zen Hei,sans-serif"><image width="${W}" height="${H}" xlink:href="data:image/png;base64,${Buffer.from(png(px, W, H)).toString('base64')}"/>${o.join('')}</svg>`);
