// 把 world/rivers.json 里照场地画的河，从“没有精细地形时的扭曲力度 1”换算到省里的力度（terrain.ts 的 WARP_IN，省界附近渐变）。
//   npx esbuild world/rewarp.ts --bundle --platform=node --format=esm --outfile=assets_src/rewarp.mjs && node assets_src/rewarp.mjs yunxia yunshang chuhe [--in=world/rivers.json] [--out=world/rivers.json]
// 只换一次：换过的条目带 "warp": 0.5，再跑会跳过。这些河后来又用力度 1 重新生成过（没有这个记号）的，要再跑一遍。
import { readFileSync, writeFileSync } from 'node:fs';
import { D2R, R } from '../src/shared/geo.ts';
import { smooth } from '../src/shared/noise.ts';
import { WARP_IN, warpLL } from '../src/shared/terrain.ts';
import { REGIONS } from './regions.ts';

const opt = (k: string, d: string) => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d, ids = process.argv.slice(2).filter(a => !a.startsWith('--')), file = opt('in', 'world/rivers.json'), all = JSON.parse(readFileSync(file, 'utf8'));
const dir = (lon: number, lat: number) => { const a = lon * D2R, b = lat * D2R, c = Math.cos(b); return [Math.sin(a) * c, Math.sin(b), Math.cos(a) * c]; };
const deep = (lon: number, lat: number) => { let d = 0; for (const r of Object.values(REGIONS)) { const [a, b, c, e] = r.box; d = Math.max(d, smooth(.03, .4, Math.min(lon - a, b - lon, lat - c, e - lat))); } return d; };
/** 解 warp1(x, y) = (lon, lat)，从 (x, y) 附近找起。返回解和残差（度） */
function solve(lon: number, lat: number, x: number, y: number): [number, number, number] {
  const F = (x: number, y: number) => { const [a, b] = warpLL(dir(x, y), 1); return [a - lon, b - lat]; }; let q = F(x, y), e = Math.hypot(q[0], q[1]);
  for (let i = 0; i < 60 && e > 2e-7; i++) { const h = 1e-5, u = F(x + h, y), v = F(x, y + h), a = (u[0] - q[0]) / h, b = (v[0] - q[0]) / h, c = (u[1] - q[1]) / h, d = (v[1] - q[1]) / h, D = a * d - b * c || 1e-9; let dx = -(d * q[0] - b * q[1]) / D, dy = -(a * q[1] - c * q[0]) / D; const l = Math.hypot(dx, dy); if (l > .0015) { dx *= .0015 / l; dy *= .0015 / l; } let t = 1; for (; t > .02; t /= 2) { const w = F(x + dx * t, y + dy * t); if (Math.hypot(w[0], w[1]) < e) { q = w; break; } } if (t <= .02) break; x += dx * t; y += dy * t; e = Math.hypot(q[0], q[1]); }
  return [x, y, e];
}
for (const id of ids) {
  const r = all.find((q: { id: string }) => q.id === id); if (!r) { console.log(id, '没有这条河'); continue; } if (r.warp) { console.log(id, '已经换算过'); continue; }
  // 力度 1 的扭曲有的地方会折起来，一个点对应几处真实位置：每点先找出全部候选，再挑连起来最顺的一条
  const P = r.pts as [number, number][], K = Math.cos(P[0][1] * D2R), M = D2R * R, cand = P.map(([lon, lat]) => { const o: [number, number][] = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const q = solve(lon, lat, lon + i * .003, lat + j * .0026); if (q[2] < 2e-5 && !o.some(p => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-5)) o.push([q[0], q[1]]); } return o; }), ok = P.map((_, i) => i).filter(i => cand[i].length); // 坐标只有五位小数，折痕上个别点反算不出来，用前后两点内插
  const cost: number[][] = [cand[ok[0]].map(() => 0)], from: number[][] = [[]]; for (let i = 1; i < ok.length; i++) { cost.push([]); from.push([]); for (const c of cand[ok[i]]) { let b = 1e99, f = 0; cand[ok[i - 1]].forEach((p, k) => { const d = Math.hypot((c[0] - p[0]) * K, c[1] - p[1]) * M, v = cost[i - 1][k] + d * d; if (v < b) { b = v; f = k; } }); cost[i].push(b); from[i].push(f); } }
  const got: [number, number][] = []; for (let i = ok.length - 1, k = cost[i].indexOf(Math.min(...cost[i])); i >= 0; i--) { got[i] = cand[ok[i]][k]; k = from[i][k]; }
  const real = P.map((_, i): [number, number] => { let k = 0; while (k + 2 < ok.length && ok[k + 1] < i) k++; const t = (i - ok[k]) / (ok[k + 1] - ok[k]), a = got[k], b = got[k + 1]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }); let move = 0, step = 0; for (let i = 1; i < real.length; i++) step = Math.max(step, Math.hypot((real[i][0] - real[i - 1][0]) * K, real[i][1] - real[i - 1][1]) * M);
  r.pts = real.map(([x, y], i) => { const [u, v] = warpLL(dir(x, y), 1 - (1 - WARP_IN) * deep(x, y)); move = Math.max(move, Math.hypot((u - P[i][0]) * K, v - P[i][1]) * M); return [Math.round(u * 1e5) / 1e5, Math.round(v * 1e5) / 1e5]; });
  r.warp = WARP_IN; console.log(id, P.length, '点，最多挪', move.toFixed(0), '米，找不到解的', P.length - ok.length, '点，真实位置相邻两点最远', step.toFixed(0), '米');
}
writeFileSync(opt('out', file), JSON.stringify(all));
