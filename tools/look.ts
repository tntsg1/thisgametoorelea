// 不开浏览器看建模：直接生成城市区块，单线程光栅化成 PNG，几秒一张。只看形状、比例和底色，没有贴图、窗户和真实光照；最后要用 shot.mjs 看真实画面。
//   npx esbuild tools/look.ts --bundle --platform=node --format=esm --loader:.glsl=text --outfile=assets_src/look.mjs
//   node assets_src/look.mjs --site=qingquan --x=2150 --z=2060 --dist=300 --tilt=55 --heading=0 --ch=630 --out=shots/look.png [--lv=5 只用这一级] [--r=半径] [--up=抬高] [--w=1400 --h=700] [--sea=1 海面和岩石、沙滩也上色]
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { Surf, type Ground } from '../contracts/world.ts';
import { CUBE, expand } from '../src/scenes/city/boxes.ts';
import { NEAR, SIZE, chunk } from '../src/scenes/city/chunk.ts';
import { unpack, type Geo } from '../src/scenes/city/mesh.ts';
import { hitBox, inside, type Box, type P } from '../src/scenes/city/poly.ts';
import { RoadCls, Z as Zone } from '../src/scenes/city/site.ts';
import { town } from '../src/scenes/city/town.ts';

const txt = (n: string) => process.argv.find(x => x.startsWith('--' + n + '='))?.slice(n.length + 3), arg = (n: string, d: number) => { const a = txt(n); return a === undefined ? d : +a; }, out = txt('out') ?? 'shots/look.png', id = txt('site') ?? 'qingquan', t0 = performance.now();
const T = town(id), s = T.s, X = arg('x', s.center[0]), Z = arg('z', s.center[1]), D = arg('dist', 400), TI = arg('tilt', 55) * Math.PI / 180, H = arg('heading', 0) * Math.PI / 180, ch = arg('ch', 630), only = arg('lv', -1), W = arg('w', 1400), Q = arg('h', 700), R = arg('r', D * 1.7);
const Y = T.y(X, Z) + arg('up', 0), f = [Math.sin(H) * Math.sin(TI), -Math.cos(TI), -Math.cos(H) * Math.sin(TI)], E = [X - f[0] * D, Y - f[1] * D, Z - f[2] * D], rt = [Math.cos(H), 0, Math.sin(H)], up = [rt[1] * f[2] - rt[2] * f[1], rt[2] * f[0] - rt[0] * f[2], rt[0] * f[1] - rt[1] * f[0]], F = Q / 2 / Math.tan(.42);
const zb = new Float32Array(W * Q).fill(1e9), px = new Uint8Array(W * Q * 3), L = (v => v.map(q => q / Math.hypot(...v)))([.45, .75, -.35]); for (let i = 0; i < W * Q; i++) px.set([168, 182, 196], i * 3);
type V = [number, number, number];
const proj = (x: number, y: number, z: number): V => { const a = x - E[0], b = y - E[1], c = z - E[2], d = a * f[0] + b * f[1] + c * f[2]; return [W / 2 + (a * rt[0] + b * rt[1] + c * rt[2]) / d * F, Q / 2 - (a * up[0] + b * up[1] + c * up[2]) / d * F, d]; };
/** 三角形要整个在镜头前面。颜色按 0–255，远处蒙一层薄雾 */
function tri(a: V, b: V, c: V, r: number, g: number, bl: number) {
  if (a[2] < 1 || b[2] < 1 || c[2] < 1) return; const x0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]))), x1 = Math.min(W - 1, Math.floor(Math.max(a[0], b[0], c[0]))), y0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]))), y1 = Math.min(Q - 1, Math.floor(Math.max(a[1], b[1], c[1]))), A = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(A) < 1e-6 || x1 < x0 || y1 < y0) return;
  const h = Math.min(.5, a[2] / (D * 14 + 9000)), m = [r + (178 - r) * h, g + (190 - g) * h, bl + (202 - bl) * h];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const u = ((b[0] - x) * (c[1] - y) - (c[0] - x) * (b[1] - y)) / A, v = ((c[0] - x) * (a[1] - y) - (a[0] - x) * (c[1] - y)) / A, w = 1 - u - v; if (u < 0 || v < 0 || w < 0) continue; const d = 1 / (u / a[2] + v / b[2] + w / c[2]), i = y * W + x; if (d >= zb[i]) continue; zb[i] = d; px[i * 3] = m[0]; px[i * 3 + 1] = m[1]; px[i * 3 + 2] = m[2]; }
}
const lit = (n: number[]) => .42 + .62 * Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]);
function geo(g: Geo, cx: number, cy: number, cz: number) {
  const { pos } = unpack(g), n = pos.length / 3, v: V[] = new Array(n); for (let i = 0; i < n; i++) v[i] = proj(pos[i * 3] + cx, pos[i * 3 + 1] + cy, pos[i * 3 + 2] + cz);
  for (let k = 0; k < g.idx.length; k += 3) { const a = g.idx[k], b = g.idx[k + 1], c = g.idx[k + 2], q = lit([g.nor[a * 4] / 127, g.nor[a * 4 + 1] / 127, g.nor[a * 4 + 2] / 127]) * (.55 + .45 * g.a0[a * 4 + 3] / 255), w = g.a2[a * 4] / 255 * .5; tri(v[a], v[b], v[c], (g.a1[a * 4] * (1 - w) + 78 * w) * q, (g.a1[a * 4 + 1] * (1 - w) + 88 * w) * q, (g.a1[a * 4 + 2] * (1 - w) + 58 * w) * q); }
}
// 地面：一格一格画，颜色取自分区、色块、道路、水面
const box: Box = { x0: X - R * 2.2, z0: Z - R * 2.2, x1: X + R * 2.2, z1: Z + R * 2.2 }, eras = s.places.filter(p => hitBox(p.b, box)).map(p => ({ b: p.b, e: p.era(ch) })), segs = new Map<number, [P, P, number, number][]>(), GC = 64;
const road = (p: P[], hw: number, cls: number) => { for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; for (let u = Math.floor((Math.min(a[0], b[0]) - hw) / GC); u <= (Math.max(a[0], b[0]) + hw) / GC; u++) for (let v = Math.floor((Math.min(a[1], b[1]) - hw) / GC); v <= (Math.max(a[1], b[1]) + hw) / GC; v++) { const k = u * 65536 + v; let q = segs.get(k); if (!q) segs.set(k, q = []); q.push([a, b, hw, cls]); } } };
const on = (q: { from?: number; to?: number }) => ch >= (q.from ?? 0) && ch < (q.to ?? 1e9); for (const c of T.cellsIn(box)) for (const q of T.streets(c)) road(q.p, q.hw, q.cls); for (const q of [...T.mainRoads(box), ...eras.flatMap(e => e.e.streets)]) if (on(q)) road(q.p, q.hw, q.cls);
const sea = arg('sea', 0) > 0, g: Ground = { h: 0, water: 0, veg: 0, surf: 0, surfW: 0 }, ink = (x: number, z: number): [number, number, number] => {
  const w = s.weight(x, z); if (w > 0) { s.ground(x, z, g); if (g.water > g.h || sea && g.h < 0) return [70, 92, 98]; }
  for (const [a, b, hw, cls] of segs.get(Math.floor(x / GC) * 65536 + Math.floor(z / GC)) ?? []) { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < hw) return cls === RoadCls.Dirt ? [128, 108, 82] : cls === RoadCls.New ? [150, 148, 142] : [84, 84, 86]; }
  for (const { b, e } of eras) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) for (let k = e.paint.n - 1; k >= 0; k--) { const a = e.paint.at(k); if (inside(a.p, x, z)) return [a.c[0] * 255, a.c[1] * 255, a.c[2] * 255]; }
  if (sea && w > 0 && g.surfW > .35 && (g.surf === Surf.Rock || g.surf === Surf.Sand)) return g.surf === Surf.Rock ? [122, 114, 102] : [176, 160, 126];
  const k0 = w >= 1 ? s.zone(x, z) : Zone.Wild, k = sea && k0 === Zone.Place ? Zone.Wild : k0; return k === Zone.Field ? [132, 130, 78] : k === Zone.Wild ? [88, 98, 66] : k === Zone.Industry ? [120, 116, 108] : k === Zone.Village ? [116, 112, 84] : [112, 110, 102];
};
const gy = (x: number, z: number) => s.weight(x, z) > 0 ? (s.ground(x, z, g), Math.max(g.h, g.water, sea ? 0 : -1e9)) : s.plain(x, z);
for (const [a, G] of [[R * .5, Math.max(1.5, D / 160)], [R * 2.2, Math.max(6, D / 45)]]) { const n = Math.ceil(a / G), row = (j: number) => Array.from({ length: n * 2 + 1 }, (_, i) => { const x = X + (i - n) * G, z = Z + (j - n) * G; return [x, gy(x, z), z]; }); let A = row(0); for (let j = 1; j <= n * 2; j++) { const B = row(j); for (let i = 0; i < n * 2; i++) { const [p, q, r, t] = [A[i], A[i + 1], B[i + 1], B[i]], k = proj(p[0], p[1], p[2]); if (k[2] < 1 || k[0] < -200 || k[0] > W + 200 || k[1] < -200 || k[1] > Q + 400) continue; const c = ink(p[0] + G / 2, p[2] + G / 2), nx = p[1] - q[1], nz = p[1] - t[1], l = Math.hypot(nx, G, nz), e = lit([nx / l, G / l, nz / l]) * 1.02, v = [q, r, t].map(o => proj(o[0], o[1], o[2])); tri(k, v[0], v[1], c[0] * e, c[1] * e, c[2] * e); tri(k, v[1], v[2], c[0] * e, c[1] * e, c[2] * e); } A = B; } }
// 楼：与真实画面同样的规则，近处细、远处粗；给了 --lv 就只用这一级
let N = 0, B = 0, C = 0; const draw = (lv: number, i: number, j: number) => { const S = SIZE[lv], x0 = i * S, z0 = j * S; if (x0 > X + R || x0 + S < X - R || z0 > Z + R || z0 + S < Z - R) return;
  const d = Math.hypot(Math.max(x0 - E[0], E[0] - x0 - S, 0), Math.max(0, E[1] - gy(x0 + S / 2, z0 + S / 2) - 60), Math.max(z0 - E[2], E[2] - z0 - S, 0)); if (only >= 0 ? lv < only : lv < NEAR.length && d < NEAR[lv]) { for (let k = 0; k < 4; k++) draw(lv + 1, i * 2 + k % 2, j * 2 + (k >> 1)); return; }
  const r = chunk({ site: id, lv, i, j, ch }), cx = x0 + S / 2, cz = z0 + S / 2; C++; if (r.geo) { geo(r.geo, cx, r.y, cz); N += r.geo.idx.length / 3; } if (r.leaf) { geo(r.leaf, cx, r.y, cz); N += r.leaf.idx.length / 3; }
  if (r.box) { const X = expand(r.box), M = X.mat; B += M.length / 16; for (let o = 0; o < M.length; o += 16) { const b = o / 4, v = Array.from({ length: 20 }, (_, k) => { const [x, y, z] = [CUBE.pos[k * 3], CUBE.pos[k * 3 + 1], CUBE.pos[k * 3 + 2]]; return proj(M[o] * x + M[o + 8] * z + M[o + 12] + cx, M[o + 5] * y + M[o + 13] + r.y, M[o + 2] * x + M[o + 10] * z + M[o + 14] + cz); }); for (let k = 0; k < 30; k += 3) { const a = CUBE.idx[k], n = [CUBE.nor[a * 3], CUBE.nor[a * 3 + 1], CUBE.nor[a * 3 + 2]], l = Math.hypot(M[o], M[o + 2]), m = Math.hypot(M[o + 8], M[o + 10]), q = lit([n[0] * M[o] / l + n[2] * M[o + 8] / m, n[1], n[0] * M[o + 2] / l + n[2] * M[o + 10] / m]), c = n[1] ? X.d : X.b; tri(v[a], v[CUBE.idx[k + 1]], v[CUBE.idx[k + 2]], c[b] * q, c[b + 1] * q, c[b + 2] * q); } } } };
const [bx0, bz0, bx1, bz1] = T.def.bounds; for (let i = Math.floor(bx0 / SIZE[0]); i * SIZE[0] < bx1; i++) for (let j = Math.floor(bz0 / SIZE[0]); j * SIZE[0] < bz1; j++) draw(0, i, j);
const raw = Buffer.alloc(Q * (W * 3 + 1)); for (let y = 0; y < Q; y++) Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (W * 3 + 1) + 1); const crc = (b: Buffer) => { let c = -1; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xEDB88320 : 0); } return (c ^ -1) >>> 0; }, part = (t: string, d: Buffer) => { const b = Buffer.concat([Buffer.from(t), d]), h = Buffer.alloc(4), e = Buffer.alloc(4); h.writeUInt32BE(d.length); e.writeUInt32BE(crc(b)); return Buffer.concat([h, b, e]); }, ih = Buffer.alloc(13); ih.writeUInt32BE(W); ih.writeUInt32BE(Q, 4); ih[8] = 8; ih[9] = 2;
mkdirSync('shots', { recursive: true }); writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', ih), part('IDAT', deflateSync(raw)), part('IEND', Buffer.alloc(0))])); console.log(out, `${C} 块，三角 ${N}，方块 ${B}，${((performance.now() - t0) / 1000).toFixed(1)} 秒`);
