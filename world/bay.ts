// 银月湾的细层：三十来米一格，画得出零碎小岛和一百米宽的水道。底子是驼峰一带的省级高程（tuofeng.bin），所以要先跑 province.ts --p=tuofeng。
//   npx esbuild world/bay.ts --bundle --platform=node --format=esm --outfile=assets_src/bay.mjs && node assets_src/bay.mjs [--png=shots]
// 写 assets/earth/yinyue.bin，格式和 isles.bin 一样，引擎启动时接在它后面一起读。
import { readFileSync, writeFileSync } from 'node:fs';
import { D2R } from '../src/shared/geo.ts';
import { clamp, smooth } from '../src/shared/noise.ts';
import { decodePlanes, sampleGrid } from '../src/shared/terrain.ts';
import { coastOf, pack } from './islefile.ts';
import { png } from './kit.ts';
import { noise } from './shape.ts';
import { FINE, ground, shoreKind, toLL, YY } from './yinyue.ts';

const PNG = process.argv.find(a => a.startsWith('--png='))?.slice(6), b = readFileSync('assets/earth/tuofeng.bin'), pv = (await decodePlanes(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer))[0];
const { at, half, cell } = FINE, w = Math.round(half[0] * 2000 / cell / 2) * 2, h = Math.round(half[1] * 2000 / cell / 2) * 2, N = w * h, z = new Float32Array(N), land = new Uint8Array(N), rock = new Float32Array(N), [lon, lat] = toLL(at[0], at[1]);
// 网格按自己中心的纬度铺，和 toKm 的纬度差几百分之一度，东西向差不到一格
const ck = Math.cos(YY[1] * D2R) / Math.cos(lat * D2R), X = (c: number) => at[0] + ((c % w) + .5 - w / 2) * cell / 1000 * ck, Y = (c: number) => at[1] + (h / 2 - (c / w | 0) - .5) * cell / 1000;
for (let c = 0; c < N; c++) { const x = X(c), y = Y(c), m = Math.min(x - at[0] + half[0], at[0] + half[0] - x, y - at[1] + half[1], at[1] + half[1] - y), k = smooth(.8, 3, m), [a, d] = toLL(x + k * (.16 * noise(x / 1.1, y / 1.1, 81) + .06 * noise(x / .37, y / .37, 82)), y + k * (.16 * noise(x / 1.1, y / 1.1, 83) + .06 * noise(x / .37, y / .37, 84))); z[c] = ground(x, y, sampleGrid(pv, a, d), true); land[c] = z[c] > 0 ? 1 : 0; }
// 碎成一两格的小点去掉；陆地里的小水坑填平
{ const seen = new Uint8Array(N); let a1 = 0, b1 = 0; for (let c0 = 0; c0 < N; c0++) { if (seen[c0]) continue; const v = land[c0], q = [c0]; seen[c0] = 1; let edge = false; for (let i = 0; i < q.length; i++) { const c = q[i], x = c % w, y = c / w | 0; if (!x || !y || x === w - 1 || y === h - 1) { edge = true; continue; } for (const e of [c - 1, c + 1, c - w, c + w]) if (!seen[e] && land[e] === v) { seen[e] = 1; q.push(e); } } if (edge) continue; const A = q.length * cell * cell; if (v && A < 12000) { a1++; for (const c of q) { land[c] = 0; z[c] = -1.2; } } else if (!v && A < 3e5) { b1++; for (const c of q) { land[c] = 1; z[c] = 1.1; } } } console.log('去掉小点', a1, '填平水坑', b1); }
for (let c = 0; c < N; c++) { if (land[c]) z[c] = Math.max(z[c], .7); else z[c] = Math.min(z[c], -.3); }
const { shore, op, rel, hard } = coastOf(w, h, z, land, cell); for (let c = 0; c < N; c++) op[c] = shoreKind(X(c), Y(c), op[c]);
const q = pack({ s: { id: 'yinyue', name: '银月湾', lon, lat, cell, beach: .5 }, w, h, z, shore: Float32Array.from(shore, v => v * cell), op, rock, rel, hard, lines: [] }), out = Buffer.concat([Buffer.from('ISL1'), ...q]); writeFileSync('assets/earth/yinyue.bin', out);
{ const id = new Int32Array(N), S: number[] = []; for (let c0 = 0; c0 < N; c0++) { if (!land[c0] || id[c0]) continue; const p = [c0]; id[c0] = 1; for (let i = 0; i < p.length; i++) { const c = p[i], x = c % w; for (const e of [x ? c - 1 : -1, x < w - 1 ? c + 1 : -1, c - w, c + w]) if (e >= 0 && e < N && land[e] && !id[e]) { id[e] = 1; p.push(e); } } S.push(p.length * cell * cell / 1e6); } S.sort((a, b) => b - a); console.log(`${w}×${h}`, (out.length / 1024).toFixed(0), 'KB，陆地', S.length, '块，最大', S[0].toFixed(0), '平方公里；岛', S.length - 1, '座，面积', S.slice(1, 30).map(v => v.toFixed(2)).join(' ')); }
if (PNG) { const st = 1, W = w / st | 0, Hh = h / st | 0, o = Buffer.alloc(Hh * (W * 3 + 1)); for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { const c = Math.min(h - 2, Math.max(1, y * st)) * w + Math.min(w - 2, Math.max(1, x * st)), e = (z[c + 1] - z[c - 1]) / 2 / cell, n = (z[c - w] - z[c + w]) / 2 / cell, l = clamp((.707 + (e * .5 - n * .5) * 3) / Math.sqrt(1 + (e * e + n * n) * 9)) * 1.3, i = y * (W * 3 + 1) + 1 + x * 3, v = z[c]; if (v > 0) { const t = clamp(v / 200); o[i] = Math.min(255, l * (115 + 110 * t)); o[i + 1] = Math.min(255, l * (150 + 60 * t)); o[i + 2] = Math.min(255, l * (95 + 90 * t)); } else { const t = clamp(-v / 17); o[i] = 120 - 100 * t; o[i + 1] = 185 - 120 * t; o[i + 2] = 200 - 70 * t; } } writeFileSync(`${PNG}/yinyue_fine.png`, png(W, Hh, o)); }
