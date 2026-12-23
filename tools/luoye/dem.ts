// 生成 sites/luoye/dem.ts：一张 80 米格的真实高程表（河道处按两岸补平），和河网里从这里经过的河的中心线、水位、半宽。
import { writeFileSync } from 'node:fs';
import { G, gnoise3 } from '../../src/shared/noise.ts';
import { site } from '../../src/shared/geo.ts';
import { WARP_IN, type GroundX } from '../../src/shared/terrain.ts';
import { RV, ST } from '../../src/shared/water.ts';
import { BOX, LOBES, SITE } from '../../src/scenes/city/sites/luoye/lobes.ts';
import { world } from '../ruigu/world.ts';
const { t, q } = await world(), f = site(SITE), g: GroundX = { h: 0, water: 0, veg: 1, surf: 0, surfW: 0 };
/** 一点的真实地面。detail 是取样的粗细 */
const at = (x: number, z: number, detail: number) => { RV.d = 1e9; t.sample(f.dir(x, z), 1, [], g, detail); return g.h; };
/** 高程表压成 relief() 认的格式：四分之一米一级，高 14 位整米 */
const pack = (H: number[]) => { const b = Buffer.alloc(H.length * 2); H.forEach((h, i) => { const v = Math.round(h * 4), m = Math.floor(v / 4), k = (m << 2 | v - m * 4) & 0xffff; b.writeUInt16LE(k, i * 2); }); return b.toString('base64'); };
function table(x0: number, z0: number, x1: number, z1: number, step: number, dry: number) {
  const nx = Math.round((x1 - x0) / step) + 1, nz = Math.round((z1 - z0) / step) + 1, S = new Float64Array(nx * nz), W = new Float64Array(nx * nz), n = step > 60 ? 5 : 3, u = step / n;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const x = x0 + i * step + (a - (n - 1) / 2) * u, z = z0 + j * step + (b - (n - 1) / 2) * u, h = at(x, z, Math.min(12, u)); if (dry && RV.d < dry) continue; S[j * nx + i] += h; W[j * nx + i]++; }
  // 整格都在水边的，用四周的岸补平
  const H = Array.from(S, (s, i) => W[i] ? s / W[i] : NaN); for (let k = 0; k < 40 && H.some(Number.isNaN); k++) { const o = H.slice(); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (Number.isNaN(o[j * nx + i])) { let s = 0, w = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const v = o[(j + b) * nx + i + a]; if (i + a >= 0 && i + a < nx && j + b >= 0 && j + b < nz && v === v) { s += v; w++; } } if (w) H[j * nx + i] = s / w; } }
  return `relief({ x0: ${x0}, z0: ${z0}, step: ${step}, nx: ${nx}, data: '${pack(H)}' })`;
}
// ───────── 河 ─────────
/** 河道数据在扭曲过的坐标里；反推出地面上的位置，河弯才和引擎画的重合 */
const R = 6371000, L: [number, number, number] = [0, 0, 0];
function unwarp(V: ArrayLike<number>): [number, number] { let p = [V[0], V[1], V[2]]; for (let k = 0; k < 14; k++) { const w = [0, 0, 0]; for (let i = 0, wl = 5200, a = 520 * WARP_IN; i < 3; i++, wl *= .29, a *= .3) { const e = 1 / wl; gnoise3(p[0] * e + 31.7, p[1] * e + 11.3, p[2] * e - 7.9); w[0] += G.x * a; w[1] += G.y * a; w[2] += G.z * a; } p = [V[0] - w[0], V[1] - w[1], V[2] - w[2]]; const l = R / Math.hypot(p[0], p[1], p[2]); p = p.map(v => v * l); } f.toLocal(p as [number, number, number], L); return [L[0], L[2]]; }
type RP = [number, number, number, number];
function trace(id: number, box: number[]): RP[] {
  const o: RP[] = []; for (let i = q.off[id]; i + 1 < q.off[id + 1]; i++) { const a = i * ST, b = a + ST, len = Math.hypot(q.p[b] - q.p[a], q.p[b + 1] - q.p[a + 1], q.p[b + 2] - q.p[a + 2]), n = Math.max(1, Math.round(len / 25)); for (let k = 0; k < n; k++) { const u = k / n, v = (c: number) => q.p[a + c] + (q.p[b + c] - q.p[a + c]) * u, [x, z] = unwarp([v(0), v(1), v(2)]); if (x > box[0] && x < box[2] && z > box[1] && z < box[3]) o.push([x, z, v(3), v(4)]); } }
  // 抽稀：偏离不到 1.2 米的点不要
  const keep = new Set([0, o.length - 1]), dp = (a: number, b: number) => { let m = 1.2, k = -1; const [ax, az] = o[a], dx = o[b][0] - ax, dz = o[b][1] - az, l = Math.hypot(dx, dz) || 1; for (let i = a + 1; i < b; i++) { const d = Math.abs((o[i][0] - ax) * dz - (o[i][1] - az) * dx) / l; if (d > m) { m = d; k = i; } } if (k > 0) { keep.add(k); dp(a, k); dp(k, b); } }; dp(0, o.length - 1); return [...keep].sort((a, b) => a - b).map(i => o[i]);
}
const wide: number[] = []; for (let r = 0; r + 1 < q.off.length; r++) { let n = 0; for (let i = q.off[r]; i < q.off[r + 1]; i++) { const o = i * ST; f.toLocal([q.p[o], q.p[o + 1], q.p[o + 2]], L); if (L[0] > BOX[0] - 600 && L[0] < BOX[2] + 900 && L[2] > BOX[1] - 600 && L[2] < BOX[3] + 600 && L[1] > -2000) n++; } if (n > 2) wide.push(r); }
const box = [BOX[0] - 900, BOX[1] - 900, BOX[2] + 700, BOX[3] + 900], rv = wide.map(r => trace(r, box)).filter(p => p.length > 1).sort((a, b) => b[0][3] - a[0][3]), num = (p: RP[]) => p.map(([x, z, l, h]) => [x.toFixed(1), z.toFixed(1), l.toFixed(2), h.toFixed(1)].map(Number).join(',')).join(',');
for (const r of rv) console.log('河', r.length, '点，半宽', r[0][3].toFixed(1), '从', r[0].slice(0, 3).map(v => v.toFixed(0)).join(), '到', r[r.length - 1].slice(0, 3).map(v => v.toFixed(0)).join());
writeFileSync('src/scenes/city/sites/luoye/dem.ts', `// 由 node tools/luoye/cli.mjs dem 生成，不要手改。真实高程，和河网里经过这里的河（x, z, 水位, 半宽）。\nimport { relief } from '../../site.ts';\nexport const dem = ${table(BOX[0] - 400, BOX[1] - 400, BOX[2] + 160, BOX[3] + 400, 80, 30)};\nexport const RIVERS: number[][] = [${rv.map(r => `[${num(r)}]`).join(', ')}];\nexport const LOBE: Record<string, (x: number, z: number) => number> = {\n${LOBES.map(l => { const w = Math.ceil((l.r * 1.35 + l.step) / l.step) * l.step; return `  ${l.id}: ${table(l.x - w, l.z - w, l.x + w, l.z + w, l.step, 0)},`; }).join('\n')}\n};\n`);
