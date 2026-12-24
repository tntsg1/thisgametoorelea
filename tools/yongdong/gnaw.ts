// 把图鉴里的啃食者（f_gnawer）减面成城里能摆几百只的简模，写成 sites/yongdong/gnawer.ts。图鉴模型改了以后重跑：node tools/yongdong/cli.mjs gnaw
import { writeFileSync } from 'node:fs';
import { MeshoptSimplifier as S } from 'meshoptimizer';
import { MODELS } from '../../src/gallery/models/list.ts';
import { make } from '../../src/gallery/models/tasks.ts';
import { lin } from '../../src/shared/style.ts';
await S.ready; const raw = await make('f_gnawer'), M = MODELS.f_gnawer.mats as Record<string, [string, { color: string }]>;
/** 五组颜色：皮、两件旧衣服、菌盖和爪子 */
const GROUP: Record<string, number> = { hide: 0, rag: 1, rag2: 2, cap: 3, nail: 3, stem: 0 }, SKIP = new Set(['eye', 'iris', 'cornea', 'tooth', 'gum', 'wbone']); const pos: number[] = [], idx: number[] = [], grp: number[] = [], red: number[] = [], key = new Map<string, number>(); const seen: Record<string, number> = {};
for (const c of raw.chunks) { if (c.inner) continue; seen[c.mat] = (seen[c.mat] ?? 0) + c.idx.length / 3; if (SKIP.has(c.mat)) continue; const g = GROUP[c.mat] ?? 0, at = new Int32Array(c.pos.length / 3); for (let i = 0; i < at.length; i++) { const p = [c.pos[i * 3], c.pos[i * 3 + 1], c.pos[i * 3 + 2]], k = g + ':' + p.map(v => Math.round(v * 500)).join(); let n = key.get(k); if (n === undefined) { n = pos.length / 3; key.set(k, n); pos.push(...p); grp.push(g); red.push(0); } at[i] = n; } for (let i = 0; i < c.idx.length; i += 3) { const [a, b, d] = [at[c.idx[i]], at[c.idx[i + 1]], at[c.idx[i + 2]]]; if (a !== b && b !== d && a !== d) idx.push(a, b, d); } }
console.log('原模', raw.tris, '三角，合并后', idx.length / 3, seen);
const P = new Float32Array(pos), G = new Float32Array(grp.map(g => g)), lod = (n: number) => { const [q, e] = S.simplifyWithAttributes(new Uint32Array(idx), P, 3, G, 1, [.08], null, n * 3, .6, ['Prune']); let I = q; if (I.length > n * 3 * 1.3) [I] = S.simplifySloppy(new Uint32Array(idx), P, 3, null, n * 3, .6); const used = new Map<number, number>(), V: number[] = [], K: number[] = [], T: number[] = []; const put = (i: number) => { let j = used.get(i); if (j === undefined) { j = K.length; used.set(i, j); V.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); K.push(grp[i]); } return j; }; for (const i of I) T.push(put(i)); console.log(n, '→', T.length / 3, '三角', K.length, '点，误差', e.toFixed(4)); return { V, K, T }; };
const b64 = (a: ArrayBufferView) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64'), out = (l: ReturnType<typeof lod>) => `{ v: '${b64(Int16Array.from(l.V, v => Math.round(v * 10000)))}', k: '${b64(Uint8Array.from(l.K))}', i: '${b64(Uint16Array.from(l.T))}' }`;
const near = lod(1100), far = lod(150), col = (n: string) => lin(M[n][1].color).map(v => Math.round(v ** (1 / 2.2) * 1000) / 1000), box = [0, 1, 2].map(a => [Math.min(...near.V.filter((_, i) => i % 3 === a)), Math.max(...near.V.filter((_, i) => i % 3 === a))].map(v => v.toFixed(2)).join('…')); console.log('外形', box.join('  '), '颜色', ['hide', 'rag', 'rag2', 'cap'].map(col).join(' | '));
writeFileSync('src/scenes/city/sites/yongdong/gnawer.ts', `// 啃食者的简模：由图鉴模型 f_gnawer 减面得来（tools/yongdong/gnaw.ts 生成，不要手改）。脚底在原点，正面朝 +z，单位米。
export interface Low { /** 坐标，万分之一米，Int16 */ v: string; /** 每个点的颜色组 */ k: string; /** 三角 */ i: string }
export const NEAR: Low = ${out(near)};
export const FAR: Low = ${out(far)};
/** 皮、上衣、裤子、菌盖和爪子的底色，2.2 次方编码，取自图鉴模型的材质 */
export const HUES: [number, number, number][] = ${JSON.stringify(['hide', 'rag', 'rag2', 'cap'].map(col))};
const bytes = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
export interface Body { v: Float32Array; n: Float32Array; k: Uint8Array; i: Uint16Array }
const memo = new Map<Low, Body>();
/** 解码，法线按面积平均 */
export function body(l: Low): Body {
  let b = memo.get(l); if (b) return b; const v = Float32Array.from(new Int16Array(bytes(l.v)), q => q / 10000), k = new Uint8Array(bytes(l.k)), i = new Uint16Array(bytes(l.i)), n = new Float32Array(v.length);
  for (let t = 0; t < i.length; t += 3) { const [a, c, d] = [i[t] * 3, i[t + 1] * 3, i[t + 2] * 3], e = [v[c] - v[a], v[c + 1] - v[a + 1], v[c + 2] - v[a + 2]], f = [v[d] - v[a], v[d + 1] - v[a + 1], v[d + 2] - v[a + 2]], g = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; for (const q of [a, c, d]) for (let j = 0; j < 3; j++) n[q + j] += g[j]; }
  for (let q = 0; q < n.length; q += 3) { const L = Math.hypot(n[q], n[q + 1], n[q + 2]) || 1; n[q] /= L; n[q + 1] /= L; n[q + 2] /= L; } b = { v, n, k, i }; memo.set(l, b); return b;
}
`);
