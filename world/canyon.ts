// 大裂谷峡谷的“爬升里程”图，离线算好，写成 src/scenes/rift/canyon.data.ts。剖面和用法见 src/scenes/rift/canyon.ts。
//   npx esbuild world/canyon.ts --bundle --platform=node --format=esm --outfile=assets_src/canyon.mjs && node --max-old-space-size=6000 assets_src/canyon.mjs [--png=shots/x.png]
// 在 province.ts、rivers.json 或剖面的宽度改动以后重跑。写完再跑 tools/rift_road.mjs 和 world/routes.ts（穿过峡谷的路）。
// 1 河道和溪流所在的格子按水位定里程；2 其余地方从随机起伏开始，反复“淹没定流向、汇水、按汇水量定坡度”，长出树枝状的支沟；3 沟以外的坡面按到沟的真实距离重算，崖线才圆顺。
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { site } from '../src/shared/geo.ts';
import { G, clamp, gnoise3, ihash, mix, rng, smooth } from '../src/shared/noise.ts';
import { Terrain, decodeHeights, prominence, type GroundX } from '../src/shared/terrain.ts';
import { Rivers, buildRivers, decodeStreams } from '../src/shared/water.ts';
import { AX, CITY, END, WALL, riverAt, toAxis } from '../src/scenes/rift/plan.ts';
import { BOX, FAR, axis, climb, edge, level, off, rise, section, share, type Sec } from '../src/scenes/rift/canyon.ts';
import { png } from '../tools/png.ts';

const arg = (k: string, d: string) => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d, t0 = Date.now(), log = (...a: unknown[]) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(4) + 's', ...a);
const S = +arg('step', '180'), Q = 2, TS = 4000, nx = Math.ceil((BOX[2] - BOX[0]) / S) + 1, nz = Math.ceil((BOX[3] - BOX[1]) / S) + 1, N = nx * nz, X = (i: number) => BOX[0] + i * S, Z = (j: number) => BOX[1] + j * S;
const raw = (n: string) => { const b = readFileSync(`assets/earth/${n}.bin`); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer; };
const t = new Terrain(await decodeHeights(raw('height_lo')), await decodeHeights(raw('height_hi')), []); t.rivers = new Rivers(buildRivers(JSON.parse(readFileSync('world/rivers.json', 'utf8')), (a, b) => t.raw(a, b), await decodeStreams(raw('streams')))); t.pv = await decodeHeights(raw('province')); t.tp = prominence(t.pv);
const f = site('daliegu:'), noise = (x: number, z: number, wl: number, s: number) => { gnoise3(x / wl + s * 3.3, s * 1.7, z / wl - s * 2.1); return G.v; };
// ── 原地形、河 ──
const inn = new Uint8Array(N), R = new Float32Array(N), rd = new Float32Array(N).fill(1e9), lv = new Float32Array(N), g: GroundX = { h: 0, water: 0, veg: 1, surf: 0, surfW: 0 };
for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = X(i), z = Z(j), k = j * nx + i; if (off(x, z) > FAR + 2500) continue; inn[k] = 1; t.sample(f.dir(x, z), 630, [], g, 60); R[k] = g.h; if ((g.nd ?? 1e9) < 900) { rd[k] = g.nd!; lv[k] = g.nl!; } }
log('格子', nx, nz, inn.reduce((a, b) => a + b, 0));
// ── 塬面：周围十来公里里比较高的地方，抹平；靠近峡谷再抬一点 ──
const tnx = Math.ceil((BOX[2] - BOX[0]) / TS) + 2, tnz = Math.ceil((BOX[3] - BOX[1]) / TS) + 2; let top = new Float32Array(tnx * tnz);
for (let j = 0; j < tnz; j++) for (let i = 0; i < tnx; i++) { const v: number[] = [], r = Math.round(17000 / S), ci = Math.round(i * TS / S), cj = Math.round(j * TS / S); for (let b = -r; b <= r; b += 9) for (let a = -r; a <= r; a += 9) { const p = ci + a, q = cj + b; if (p < 0 || q < 0 || p >= nx || q >= nz || !inn[q * nx + p] || off(X(p), Z(q)) < 11000) continue; v.push(R[q * nx + p]); } v.sort((a, b) => a - b); top[j * tnx + i] = v.length > 20 ? v[Math.floor(v.length * .86)] : NaN; }
for (let n = 0; n < 60; n++) { const o = top.slice(); for (let j = 0; j < tnz; j++) for (let i = 0; i < tnx; i++) { let s = 0, c = 0; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= tnx || q >= tnz) continue; const v = o[q * tnx + p]; if (v === v) { s += v; c++; } } const k = j * tnx + i; if (o[k] !== o[k]) { if (c) top[k] = s / c; } else if (n > 54) top[k] = s / c; } }
for (let j = 0; j < tnz; j++) for (let i = 0; i < tnx; i++) { const x = BOX[0] + i * TS, z = BOX[1] + j * TS; top[j * tnx + i] = Math.round(top[j * tnx + i] + 430 * smooth(-95e3, -55e3, z) * (1 - smooth(255e3, 295e3, z)) * (1 - smooth(9000, 21000, Math.abs(x - axis(z))))); }
const topAt = (x: number, z: number) => { const a = clamp((x - BOX[0]) / TS, 0, tnx - 1.001), b = clamp((z - BOX[1]) / TS, 0, tnz - 1.001), i = Math.floor(a), j = Math.floor(b), u = smooth(0, 1, a - i), v = smooth(0, 1, b - j), k = j * tnx + i; return mix(mix(top[k], top[k + 1], u), mix(top[k + tnx], top[k + tnx + 1], u), v); };
const sec: Sec = { L: 0, B: 0, T: 0, F: 0, G: 0, s: 1 }, at = (x: number, z: number) => section(z, topAt(x, z), topAt(axis(z), z), sec);
for (const z of [-100, -80, -60, -40, -20, 0, 20, 60, 100, 150, 200, 250, 280]) { const c = at(axis(z * 1000), z * 1000); log(`z ${z}：河 ${c.L | 0} 台 ${c.B | 0} 塬 ${c.T | 0}，滩 ${c.F | 0} 内谷 ${c.G | 0} 系数 ${c.s.toFixed(2)}，到塬边 ${edge(c) | 0}`); }
// ── 种子 ──
const fix = new Float32Array(N).fill(-1); // 定死的里程
for (let k = 0; k < N; k++) { if (!inn[k]) continue; const x = X(k % nx), z = Z(k / nx | 0), c = at(x, z); let v = 1e9;
  if (rd[k] < S * .75) v = climb(lv[k], c) + Math.max(0, rd[k]);
  // 起源城门前：河往西挪了，照挪过的位置；老河道不算
  if (Math.abs(z) < 3500) { const [rx, hw] = riverAt(z), d = Math.abs(x - rx) - hw; if (Math.abs(x) < 3200) { v = 1e9; if (d < S * .75) v = Math.max(0, d); else if (x > rx && x < -60) v = Math.min(c.F, d); } }
  // 起源城的支谷：谷边一圈是台地
  toAxis(x, z); if (AX.s > 0 && AX.s < END - 1500 && Math.abs(AX.d) < 1050) { const w = 1050 * (1 - .4 * smooth(CITY + 5000, END, AX.s)); if (Math.abs(AX.d) < w) v = Math.min(v, c.F + c.G * .985); }
  // 南头：河汇进谷底的湖以后，峡谷还往南延伸，越来越浅
  if (z > 252e3 && Math.abs(x - axis(z)) < 260 * (1 - smooth(272e3, 299e3, z)) + S * .6) v = Math.min(v, edge(c) * smooth(268e3, 303e3, z));
  if (v < 1e8) fix[k] = Math.max(0, v); }
log('种子', fix.reduce((a, b) => a + (b >= 0 ? 1 : 0), 0));
// ── 到最近种子的距离（带起点里程）：沿八个方向传来源，再按直线距离算 ──
const DX = [-1, 0, 1, -1, 1, -1, 0, 1], DY = [-1, -1, -1, 0, 0, 1, 1, 1], px = new Float32Array(N), pz = new Float32Array(N); for (let k = 0; k < N; k++) { px[k] = k % nx; pz[k] = k / nx | 0; }
function spread(v0: Float32Array, stretch?: Float32Array): Float32Array { const v = new Float32Array(N).fill(1e9), src = new Int32Array(N).fill(-1); for (let k = 0; k < N; k++) if (v0[k] >= 0) { v[k] = v0[k]; src[k] = k; }
  for (let pass = 0; pass < 6; pass++) { const fw = !(pass & 1); let ch = 0; for (let n = 0; n < N; n++) { const k = fw ? n : N - 1 - n; if (!inn[k]) continue; const x = k % nx, y = k / nx | 0; for (let d = 0; d < 8; d++) { const a = x + DX[d], b = y + DY[d]; if (a < 0 || b < 0 || a >= nx || b >= nz) continue; const s = src[b * nx + a]; if (s < 0 || s === src[k]) continue; const e = v0[s] + Math.hypot(x - px[s], y - pz[s]) * S * (stretch ? stretch[s] : 1); if (e < v[k] - .01) { v[k] = e; src[k] = s; ch++; } } } if (!ch) break; } return v; }
// ── 支沟 ──
let P = spread(fix); for (let k = 0; k < N; k++) if (inn[k] && fix[k] < 0) { const x = X(k % nx), z = Z(k / nx | 0); P[k] = P[k] * .55 + 1500 * (noise(x, z, 5200, 1) + .55 * noise(x, z, 2300, 2) + .33 * noise(x, z, 1000, 3) + .2 * noise(x, z, 470, 4)) + 2200; }
const rec = new Int32Array(N), order = new Int32Array(N), A = new Float32Array(N), NB = 40000, head = new Int32Array(NB), tail = new Int32Array(NB), next = new Int32Array(N), seen = new Uint8Array(N), rank = new Int32Array(N); let cnt = 0;
function route() { head.fill(-1); seen.fill(0); rank.fill(-1); cnt = 0; const bk = (v: number) => Math.max(0, Math.min(NB - 1, v | 0)), push = (c: number, b: number) => { next[c] = -1; if (head[b] < 0) head[b] = c; else next[tail[b]] = c; tail[b] = c; };
  for (let c = 0; c < N; c++) if (inn[c] && fix[c] >= 0) { seen[c] = 1; rec[c] = c; push(c, bk(P[c])); }
  for (let b = 0; b < NB; b++) while (head[b] >= 0) { const c = head[b]; head[b] = next[c]; rank[c] = cnt; order[cnt++] = c; const x = c % nx, y = c / nx | 0; if (rec[c] !== c) { let bs = 0, br = rec[c]; for (let d = 0; d < 8; d++) { const e = c + DY[d] * nx + DX[d]; if (e < 0 || e >= N || !inn[e] || rank[e] < 0) continue; const sl = (P[c] - P[e]) / (DX[d] && DY[d] ? Math.SQRT2 : 1) * (.62 + .38 * ((ihash(x, y, 7) >>> d * 3 & 7) / 7)); if (sl > bs) { bs = sl; br = e; } } rec[c] = br; }
    for (let d = 0; d < 8; d++) { const a = x + DX[d], q = y + DY[d]; if (a < 0 || q < 0 || a >= nx || q >= nz) continue; const e = q * nx + a; if (!inn[e] || seen[e]) continue; seen[e] = 1; rec[e] = c; push(e, Math.max(b, bk(P[e]))); } } }
const AC = +arg('ac', '1.6'), TH = +arg('th', '.30'), MINS = +arg('min', '.26'), km2 = S * S / 1e6;
function drain() { A.fill(km2); for (let i = cnt - 1; i >= 0; i--) { const c = order[i], r = rec[c]; if (r !== c) A[r] += A[c]; } }
/** 沟里走一米加多少：汇水越大越平缓 */
const grade = (a: number) => a <= AC ? 1 : Math.max(MINS, Math.pow(a / AC, -TH));
const IT = +arg('it', '46'); for (let it = 0; it < IT; it++) { route(); drain(); const k0 = it < IT - 8 ? .62 : 1; for (let i = 0; i < cnt; i++) { const c = order[i], r = rec[c]; if (r === c) { P[c] = fix[c]; continue; } const dx = c % nx - r % nx, dy = (c / nx | 0) - (r / nx | 0), l = (dx && dy ? Math.SQRT2 : 1) * S, x = X(c % nx), z = Z(c / nx | 0), v = P[r] + l * grade(A[c]) * (1 + .5 * noise(x, z, 3600, 9)); P[c] += (v - P[c]) * k0; if (P[c] <= P[r]) P[c] = P[r] + .5; } if (it % 10 === 9) log('支沟第', it + 1, '轮'); }
// ── 沟以外按真实距离重算 ──
route(); drain(); const ch = new Float32Array(N).fill(-1); let nc = 0; for (let i = 0; i < cnt; i++) { const c = order[i]; if (fix[c] >= 0) ch[c] = fix[c]; else if (A[c] > AC * 1.6) { ch[c] = P[c]; nc++; } }
for (let n = 0; n < 3; n++) { const sx = new Float32Array(N), sz = new Float32Array(N), w = new Float32Array(N); for (let i = 0; i < cnt; i++) { const c = order[i], r = rec[c]; if (ch[c] < 0 || r === c || ch[r] < 0) continue; const q = Math.min(4, A[c]); sx[r] += px[c] * q; sz[r] += pz[c] * q; w[r] += q; } for (let i = cnt - 1; i >= 0; i--) { const c = order[i], r = rec[c]; if (ch[c] < 0 || fix[c] >= 0 || r === c || !w[c]) continue; px[c] = px[c] * .5 + (px[r] + sx[c] / w[c]) * .25; pz[c] = pz[c] * .5 + (pz[r] + sz[c] / w[c]) * .25; } }
P = spread(ch); log('沟的格数', nc);
for (let k = 0; k < N; k++) if (inn[k] && rd[k] < 700 && Math.abs(Z(k / nx | 0)) > 3500) { const c = at(X(k % nx), Z(k / nx | 0)); P[k] = Math.min(P[k], climb(lv[k], c) + Math.max(0, rd[k])); }
// ── 孤峰：台地上没被削掉的残丘，一层层收上去，有的只剩一道窄脊（推测） ──
{ const r = rng('孤峰'), at0: [number, number][] = []; let n = 0; for (let g = 0; g < 90000 && n < 330; g++) { const k = Math.floor(r() * N); if (!inn[k] || fix[k] >= 0) continue; const x = X(k % nx), z = Z(k / nx | 0), c = at(x, z), b = c.F + c.G, u = (P[k] - b) / c.s; if (u < 420 || u > 1900 || share(x, z, off(x, z)) < .95 || z < -70e3) continue; toAxis(x, z); if (AX.s > -3500 && AX.s < END + 1500 && Math.abs(AX.d) < 3400) continue; if (at0.some(q => Math.hypot(q[0] - x, q[1] - z) < 1900)) continue; at0.push([x, z]); n++;
    const len = r() < .55 ? 0 : 500 + r() * 1700, w = r() * 6.28, h = (560 + 1150 * r() ** 1.3) * c.s, R0 = h * .92; let y = w; const pts: [number, number, number][] = [[x, z, 1]]; for (let l = 0, a = x, d = z; l < len; l += 160) { y += (r() - .5) * .7; a += Math.cos(y) * 160; d += Math.sin(y) * 160; pts.push([a, d, 1 - .55 * (l / len) + .25 * (r() - .5)]); }
    const m = R0 + 300, i0 = Math.max(1, Math.floor((Math.min(...pts.map(p => p[0])) - m - BOX[0]) / S)), i1 = Math.min(nx - 2, Math.ceil((Math.max(...pts.map(p => p[0])) + m - BOX[0]) / S)), j0 = Math.max(1, Math.floor((Math.min(...pts.map(p => p[1])) - m - BOX[1]) / S)), j1 = Math.min(nz - 2, Math.ceil((Math.max(...pts.map(p => p[1])) + m - BOX[1]) / S));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = j * nx + i; if (!inn[q] || fix[q] >= 0) continue; const a = X(i), d = Z(j); let v = -1e9; for (const p of pts) v = Math.max(v, h * p[2] - Math.hypot(a - p[0], d - p[1]) / .92); if (v <= 0) continue; const top = b + 1000 * c.s + v + 90 * noise(a, d, 700, 5), base = P[q]; if (base > b + 200 && top > base) P[q] = top; } } log('孤峰', n); }
// ── 写出 ──
const d = new Int16Array(N); for (let k = 0; k < N; k++) d[k] = inn[k] ? Math.min(16000, Math.round(P[k] / Q)) : k % nx ? d[k - 1] : k >= nx ? d[k - nx] : 0; const u = new Uint8Array(N * 2); for (let y = 0, i = 0; y < nz; y++) for (let x = 0; x < nx; x++, i++) { const e = d[i] - (!y ? x ? d[i - 1] : 0 : !x ? d[i - nx] : d[i - 1] + d[i - nx] - d[i - nx - 1]); u[i] = e & 255; u[i + N] = e >> 8 & 255; }
const z = deflateSync(u, { level: 9 }); writeFileSync('src/scenes/rift/canyon.data.ts', `// 由 world/canyon.ts 生成，不要手改。\nexport const GRID = { x0: ${BOX[0]}, z0: ${BOX[1]}, step: ${S}, nx: ${nx}, nz: ${nz}, q: ${Q}, ts: ${TS}, tnx: ${tnx}, tnz: ${tnz}, top: [${Array.from(top).join(',')}], data: '${z.toString('base64')}' };\n`); log('写好', (z.length / 1e6).toFixed(2), 'MB');
// ── 预览：晕渲加高度着色 ──
if (arg('png', '')) { const H = new Float32Array(N), K = new Float32Array(N); let W = 0, low = 0; for (let k = 0; k < N; k++) if (inn[k]) { const c = at(X(k % nx), Z(k / nx | 0)), o = rise(P[k], c, S * .5), w = share(X(k % nx), Z(k / nx | 0), off(X(k % nx), Z(k / nx | 0))); H[k] = R[k] + (o.h - R[k]) * w; if (w < .5) o.k = 2; K[k] = o.k; if (o.k < 1.97) low++; W++; } log('低于塬边的面积占', (low / W * 100).toFixed(0) + '%'); const im = Buffer.alloc(N * 3); for (let k = nx + 1; k < N - nx - 1; k++) { if (!inn[k]) continue; const a = (H[k + 1] - H[k - 1]) / (2 * S), b = (H[k + nx] - H[k - nx]) / (2 * S), s = clamp((.55 + .75 * (a + b) / 1.4) / Math.sqrt(1 + a * a + b * b) + .25), q = K[k], C = q < .02 ? [90, 130, 150] : q < 1 ? [140 + 30 * q, 100 + 30 * q, 75 + 20 * q] : q < 1.12 ? [186, 158, 116] : q < 1.75 ? [196, 118, 84] : q < 1.97 ? [222, 196, 156] : [172, 160, 118]; for (let n = 0; n < 3; n++) im[k * 3 + n] = C[n] * (.35 + .8 * s); } writeFileSync(arg('png', ''), png(im, nx, nz)); }
