// 瑞谷市规划图：真实地形打底，分区、道路、楼的占地、水系、手工场地都从 plan.ts 和城市引擎直接取，图和地图不会对不上。
import { writeFileSync } from 'node:fs';
import { site } from '../../src/shared/geo.ts';
import { waterTop, type GroundX } from '../../src/shared/terrain.ts';
import { M } from '../../src/scenes/city/city.ts';
import type { P } from '../../src/scenes/city/poly.ts';
import { RoadCls } from '../../src/scenes/city/site.ts';
import { town } from '../../src/scenes/city/town.ts';
import { GUNS } from '../../src/scenes/city/sites/ruigu/dem.ts';
import { CITY_BOX, EAST_BOX, LOBES, SITE } from '../../src/scenes/city/sites/ruigu/lobes.ts';
import { LIFT, LINES, LINKS, LOTS, NAMES, OUT, ward, type Ward } from '../../src/scenes/city/sites/ruigu/plan.ts';
import { ground } from '../../src/scenes/city/sites/ruigu/terrain.ts';
import { png } from '../png.ts';
import { world } from './world.ts';
const [cmd, ...a] = process.argv.slice(2), f = site(SITE), ch = Number(a[1] ?? 630);
if (cmd === 'check') {
  const { t } = await world(), g: GroundX = { h: 0, water: 0, veg: 1, surf: 0, surfW: 0 }, T = town('ruigu'), q: GroundX = { ...g }; let n = 0, s = 0, m = 0, at: P = [0, 0]; const S = T.s;
  for (let x = -5300; x < 7400; x += 90) for (let z = -5400; z < 9300; z += 90) { const w = S.weight(x, z); if (w < 1) continue; t.sample(f.dir(x, z), 630, [], g, 4); ground(x, z, q); const d = q.h - g.h; n++; s += d * d; if (Math.abs(d) > Math.abs(m) && S.river(x, z) > 60 && S.creek(x, z) > 30) { m = d; at = [x, z]; } }
  console.log('规划地面和真实地形：', n, '点，均方根差', Math.sqrt(s / n).toFixed(2), '米，最大', m.toFixed(1), '在', at.join()); let blds = 0; const wards: Record<string, number> = {}, fl: Record<string, number[]> = {};
  for (const c of T.cells()) for (const b of T.buildings(c)) { if (b.to !== undefined) continue; blds++; const w = ward(b.x, b.z); wards[w] = (wards[w] ?? 0) + 1; if (b.m !== M.Chimney && b.m !== M.Rubble && b.m !== M.Tank) (fl[w] ??= []).push(b.h); } console.log('通用楼', blds, wards); for (const [k, v] of Object.entries(fl)) { v.sort((p, q) => p - q); console.log(NAMES[k as Ward] || '城外', '楼高 中位', v[v.length >> 1].toFixed(0), '九成', v[Math.floor(v.length * .9)].toFixed(0), '最高', v[v.length - 1].toFixed(0)); }
  for (const l of LINKS) for (const r of LINES) for (let i = 0; i + 1 < l.p.length; i++) for (let j = 0; j + 1 < r.pts.length; j++) { const [p, o, u, v] = [l.p[i], l.p[i + 1], r.pts[j], r.pts[j + 1]], dx = o[0] - p[0], dz = o[1] - p[1], ex = v[0] - u[0], ez = v[1] - u[1], k = dx * ez - dz * ex; if (Math.abs(k) < 1e-6) continue; const s0 = ((u[0] - p[0]) * ez - (u[1] - p[1]) * ex) / k, s1 = ((u[0] - p[0]) * dz - (u[1] - p[1]) * dx) / k; if (s0 >= 0 && s0 <= 1 && s1 >= 0 && s1 <= 1) { const x = p[0] + dx * s0, z = p[1] + dz * s0; console.log('线路', l.id, '跨', r.id, Math.round(x), Math.round(z), '地面', T.y(x, z).toFixed(1)); } }
}
const esc = (s: string) => s; void esc;
if (cmd === 'map' || cmd === 'east') {
  const city = cmd === 'map', B = a[2] ? a[2].split(',').map(Number) : city ? [-7600, -6400, 7600, 9400] : EAST_BOX, W = city ? 1520 : 1300, s = (B[2] - B[0]) / W, H = Math.round((B[3] - B[1]) / s), { t } = await world(), h = new Float32Array(W * H), w = new Uint8Array(W * H), g: GroundX = { h: 0, water: 0, veg: 1, surf: 0, surfW: 0 };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { t.sample(f.dir(B[0] + (i + .5) * s, B[1] + (j + .5) * s), ch, [], g, s); const k = j * W + i; h[k] = g.h; w[k] = waterTop(g) > g.h ? 1 : 0; }
  const TINT: Partial<Record<Ward, number[]>> = { core: [214, 196, 184], east: [222, 204, 176], north: [205, 205, 188], west: [196, 206, 210], works: [198, 188, 200], south: [214, 210, 190], depot: [200, 190, 190] }, px = new Uint8Array(W * H * 3);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i, v = Math.min(1, Math.max(0, (h[k] - 450) / 500)), dx = (h[j * W + Math.min(W - 1, i + 1)] - h[j * W + Math.max(0, i - 1)]) / 2 / s, dz = (h[Math.min(H - 1, j + 1) * W + i] - h[Math.max(0, j - 1) * W + i]) / 2 / s, l = Math.min(1.12, Math.max(.55, 1 - (dx + dz) * 1.1)), d = city ? TINT[ward(B[0] + (i + .5) * s, B[1] + (j + .5) * s)] : undefined, c = w[k] ? [138, 170, 190] : d ?? [214 - 26 * v, 214 - 34 * v, 198 - 40 * v]; for (let n = 0; n < 3; n++) px[k * 3 + n] = Math.min(255, c[n] * (w[k] ? 1 : l)); }
  const X = (p: P) => `${((p[0] - B[0]) / s).toFixed(1)},${((p[1] - B[1]) / s).toFixed(1)}`, on = (q: { from?: number; to?: number }) => (q.from ?? 0) <= ch && (q.to ?? 1e9) > ch, poly = (p: P[], fill: string, st: string, k = 1.2, d = '') => `<polygon points="${p.map(X).join(' ')}" fill="${fill}" stroke="${st}" stroke-width="${k}" stroke-dasharray="${d}"/>`, line = (p: P[], c: string, k: number, d = '') => `<polyline points="${p.map(X).join(' ')}" fill="none" stroke="${c}" stroke-width="${k}" stroke-dasharray="${d}" stroke-linejoin="round"/>`;
  const tag = (p: P, n: string, o: { dx?: number; dy?: number; b?: number; c?: string; dot?: boolean } = {}) => { const [x, y] = X(p).split(',').map(Number); return `${o.dot === false ? '' : `<circle cx="${x}" cy="${y}" r="3" fill="${o.c ?? '#1c1d1e'}"/>`}<text x="${x + (o.dx ?? 7)}" y="${y + (o.dy ?? 5)}" font-size="${o.b ?? 14}" text-anchor="${(o.dx ?? 7) < 0 ? 'end' : 'start'}" paint-order="stroke" stroke="#f2efe8" stroke-width="3.4" fill="#1c1d1e">${n}</text>`; };
  const o: string[] = [], T = town('ruigu'); void CITY_BOX;
  if (city) {
    const box = { x0: B[0], z0: B[1], x1: B[2], z1: B[3] }, seen = new Set<string>(); const RD: Record<number, [string, number]> = { [RoadCls.Art]: ['#55534f', 2.6], [RoadCls.St]: ['#6d6a64', 1.9], [RoadCls.Lane]: ['#8a8578', .8], [RoadCls.Dirt]: ['#9a865f', 1], [RoadCls.New]: ['#ff5b1f', 2.2], [RoadCls.Hwy]: ['#55534f', 2.2] };
    for (const c of T.cellsIn(box)) { for (const r of T.streets(c)) o.push(line(r.p, RD[r.cls]?.[0] ?? '#8a8578', r.cls === RoadCls.St ? 1.1 : .7)); for (const b of T.buildings(c)) { if (!on(b) || seen.has(`${b.x},${b.z}`)) continue; const p = (u: number, v: number): P => [b.x + b.ux * u - b.uz * v, b.z + b.uz * u + b.ux * v], k = b.h > 38 ? '#3b2a24' : b.h > 20 ? '#6b4b3e' : b.m === M.Rubble ? '#b3a48e' : '#8d7365'; o.push(`<polygon points="${[p(-b.a, -b.b), p(b.a, -b.b), p(b.a, b.b), p(-b.a, b.b)].map(X).join(' ')}" fill="${k}"/>`); } }
    for (const r of T.mainRoads(box)) if (on(r)) o.push(line(r.p, RD[r.cls]?.[0] ?? '#55534f', r.id ? RD[r.cls]?.[1] ?? 2 : 1.3));
    o.push(poly(OUT, 'none', '#7a4a30', 1.1, '7 5')); for (const l of LINKS) o.push(line(l.p, l.kind === 'rail' ? '#1c1d1e' : l.kind === 'exp' ? '#7a4a30' : '#a3271f', l.kind === 'exp' ? 3 : 2.2, l.kind === 'rail' ? '6 3' : ''));
    for (const q of LOTS) o.push(poly(q.p, 'rgba(255,91,31,.22)', '#c2410c', 1.3)); const side: Record<string, [number, number]> = { library: [12, -16], hq: [-9, 4], ambush: [10, 20], comms: [-9, 16], swgate: [-10, 6], crash: [-9, -8], inn: [6, -12], mall: [-14, -14] }; for (const q of LOTS) o.push(tag([q.x, q.z], q.name, { dx: side[q.id]?.[0], dy: side[q.id]?.[1], c: '#c2410c' }));
    for (const [n, x, z] of [['城中', 350, -1700], ['东区', 3900, 900], ['北区', -900, -2950], ['西区', -3000, 700], ['西区工厂', -4500, -1900], ['南部城区', -2100, 2050], ['东南仓库', 3300, 3300]] as [string, number, number][]) o.push(tag([x, z], n, { b: 21, dot: false, dx: 0 }));
    o.push(tag(LIFT, '升降梯（79 号避难所入口）', { dx: 14, dy: 22, c: '#2f5478' }), tag([6452, -1158], '省道 1704（414 起）', { dx: -8, dy: -26 }), tag([1000, -3750], '绕城路（422 起）', { dx: 9, dy: -6 }), tag([-1500, -5720], '铁路（517 起）', { dy: -8 }), tag([2700, 6490], '417 号公路（战前高速）', { dy: 20 }), tag([-5320, -560], '接落叶城', { dx: -6 }), tag([-5320, 1190], '接落叶城', { dx: -6 }), tag([2800, 4700], '河（河网里的真实河道）', { b: 13 }));
  } else {
    o.push(...LOBES.map(q => { const [x, y] = X([q.x, q.z]).split(',').map(Number); return `<circle cx="${x}" cy="${y}" r="${q.r / s}" fill="rgba(255,91,31,.2)" stroke="#c2410c" stroke-width="1.3"/>`; }), ...LOBES.map(q => tag([q.x, q.z], q.name)), ...GUNS.map((p, i) => { const [x, y] = X(p).split(',').map(Number); return `<path d="M${x - 5},${y + 4}L${x},${y - 5}L${x + 5},${y + 4}Z" fill="${i < 30 ? '#a3271f' : '#2f5478'}"/>`; }), tag([14400, 3200], '炮兵阵地', { b: 21, dot: false, dy: 60 }));
    for (const l of LINKS) o.push(line(l.p, '#a3271f', 2));
  }
  const L = city ? 2000 : 2000, note = city ? '由 plan.ts 和城市引擎生成。橙框：手工场地；红线：绕城路和省道；黑虚线：铁路；褐线：战前高速；褐虚线：建成区外缘；楼的深浅是高度' : '由 lobes.ts 和真实地形生成。红三角：100 毫米炮位；蓝三角：火箭炮位；圆：手工场地的范围';
  o.push(`<g transform="translate(40,${H - 40})"><rect width="${L / s}" height="5" fill="#1c1d1e"/><text y="-7" font-size="15" fill="#1c1d1e">2 公里</text></g><text x="24" y="42" font-size="26" fill="#1c1d1e" paint-order="stroke" stroke="#f2efe8" stroke-width="4">瑞谷市${city ? '' : '东边山里'} · 第 ${ch} 章 · 上北下南</text><text x="24" y="64" font-size="13" fill="#1c1d1e" paint-order="stroke" stroke="#f2efe8" stroke-width="3">${note}</text>`);
  writeFileSync(a[0] + '.svg', `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" font-family="WenQuanYi Zen Hei,sans-serif"><image width="${W}" height="${H}" xlink:href="data:image/png;base64,${Buffer.from(png(px, W, H)).toString('base64')}"/>${o.join('')}</svg>`);
}
