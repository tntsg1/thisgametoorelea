// 把主河（真实的汉江，改道见 corridor.ts）写进 world/rivers.json。改了 corridor.ts 的走向或 city/plan.ts 的 RIVER 以后：
//   npx esbuild world/han.ts --bundle --platform=node --format=esm --outfile=assets_src/han.mjs && node assets_src/han.mjs
// 然后重跑 world/province.ts、world/routes.ts。
import { readFileSync, writeFileSync } from 'node:fs';
import { RIVER, RIVER_V } from '../src/scenes/city/plan.ts';
import { LEVEL } from '../src/scenes/city/terrain.ts';
import { site } from '../src/shared/geo.ts';
import { G, gnoise3, smooth } from '../src/shared/noise.ts';
import { warpLL } from '../src/shared/terrain.ts';
import { decodeStreams } from '../src/shared/water.ts';
import { COURSE, COURSE_OUT, toKm, toLL } from './corridor.ts';

type Q = [number, number, number];
/** 过各点的平滑曲线，半公里一点，再加河曲：平原上摆幅大，峡谷里小；靠近两头收住 */
function winding(p: Q[], amp: number, seed: number): Q[] {
  const o: Q[] = []; for (let i = 0; i + 1 < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], n = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / .5)); for (let k = 0; k < n; k++) { const t = k / n, f = (j: 0 | 1) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); o.push([f(0), f(1), b[2] + (c[2] - b[2]) * t]); } } o.push(p[p.length - 1]);
  const s = [0]; for (let i = 1; i < o.length; i++) s.push(s[i - 1] + Math.hypot(o[i][0] - o[i - 1][0], o[i][1] - o[i - 1][1])); const L = s[s.length - 1];
  return o.map((q, i) => { const a = o[Math.max(0, i - 3)], b = o[Math.min(o.length - 1, i + 3)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; gnoise3(s[i] / 9.5, seed, 2.2); let v = G.v * 1.5; gnoise3(s[i] / 4.1, seed, 7.7); v += G.v * .55; const m = v * amp * smooth(0, 9, Math.min(s[i], L - s[i])); return [q[0] - (b[1] - a[1]) / l * m, q[1] + (b[0] - a[0]) / l * m, q[2]]; });
}
const f = site('qingquan:'), b = readFileSync('assets/earth/streams.bin'), st = await decodeStreams(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer), m = st.main.findIndex((q: { id: string }) => q.id === 'tianshui'), n0 = st.len.slice(0, st.main[m].line).reduce((a: number, v: number) => a + v, 0);
let end: Q = [0, 0, 0], bd = 1e9; for (let i = 0; i < st.len[st.main[m].line]; i++) { const [x, n] = toKm(st.lon[n0 + i], st.lat[n0 + i]), d = Math.hypot(x - 184, n + 34); if (d < bd) { bd = d; end = [x, n, st.lv[n0 + i]]; } }
const city: Q[] = []; RIVER.forEach((p, i) => { if (i % 2 && i < RIVER.length - 1) return; const k = toKm(...warpLL(f.dir(p[0], p[1]))); city.push([k[0], k[1], LEVEL + RIVER_V.lv[i]]); });
const west = winding([...COURSE.slice(0, -1), city[0]], 3.4, 1.1), out = winding([city[city.length - 1], ...COURSE_OUT.slice(1), [end[0], end[1], end[2] + 1]], 2, 5.3), all = [...west.slice(0, -1), ...city, ...out.slice(1)];
let run = 1e9; const r5 = (v: number) => Math.round(v * 1e5) / 1e5, pts = all.map(q => toLL(q[0], q[1]).map(r5)), lv = all.map(q => Math.round((run = Math.min(run, q[2])) * 10) / 10 + 1.5);
const file = 'world/rivers.json', rs = JSON.parse(readFileSync(file, 'utf8')).filter((r: { id: string }) => r.id !== 'hanjiang'); rs.push({ id: 'hanjiang', width: 2, hw: 130, even: true, inBook: false, pts, lv }); writeFileSync(file, JSON.stringify(rs));
console.log('主河', pts.length, '点，水位', lv[0], '→', lv.at(-1), '，汇入天水', end.map(v => Math.round(v)));
