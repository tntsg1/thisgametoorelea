// 生成 sites/ruigu/dem.ts：城区一张 125 米格的高程表（河道处按两岸补平），两条河的中心线、水位、半宽，山里每个手工场地一小张 25 米格的高程表。
import { writeFileSync } from 'node:fs';
import { G, gnoise3 } from '../../src/shared/noise.ts';
import { site } from '../../src/shared/geo.ts';
import { WARP_IN, type GroundX } from '../../src/shared/terrain.ts';
import { RV, ST } from '../../src/shared/water.ts';
import { EAST_BOX, GUN_BOX, LOBES, SITE } from '../../src/scenes/city/sites/ruigu/lobes.ts';
import { world } from './world.ts';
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
const wide: number[] = []; for (let r = 0; r + 1 < q.off.length; r++) { let n = 0; for (let i = q.off[r]; i < q.off[r + 1]; i++) { const o = i * ST; f.toLocal([q.p[o], q.p[o + 1], q.p[o + 2]], L); if (L[0] > -7000 && L[0] < 5000 && L[2] > -5000 && L[2] < 9000 && L[1] > -2000) n++; } if (n > 4) wide.push(r); }
const city = [-7200, -7200, 7600, 10400], rv = wide.map(r => trace(r, city)).sort((a, b) => b[0][3] - a[0][3]), num = (p: RP[]) => p.map(([x, z, l, h]) => [x.toFixed(1), z.toFixed(1), l.toFixed(2), h.toFixed(1)].map(Number).join(',')).join(',');
// ───────── 炮位 ─────────
/** 东边的山头：比四周高、坡不太陡的点，两两相隔 520 米以上（402） */
function peaks() {
  const [x0, z0, x1, z1] = GUN_BOX, s = 40, nx = Math.round((x1 - x0) / s), nz = Math.round((z1 - z0) / s), H = new Float64Array(nx * nz), get = (i: number, j: number) => H[Math.max(0, Math.min(nz - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))]; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) H[j * nx + i] = at(x0 + i * s, z0 + j * s, 24);
  const c: [number, number, number][] = []; for (let j = 6; j < nz - 6; j++) for (let i = 6; i < nx - 6; i++) { let m = 0, v = 0; for (let a = 0; a < 16; a++) { m += get(i + Math.round(Math.cos(a / 8 * Math.PI) * 6), j + Math.round(Math.sin(a / 8 * Math.PI) * 6)); } for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) v = Math.max(v, Math.abs(get(i + a, j + b) - get(i, j))); if (v / (s * 1.2) > .28) continue; c.push([x0 + i * s, z0 + j * s, get(i, j) - m / 16 - v * 1.1]); }
  c.sort((a, b) => b[2] - a[2]); const o: [number, number, number][] = []; for (const p of c) { if (o.length >= 52) break; if (p[2] > 1 && o.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > 520)) o.push(p); } return o;
}
const P = peaks(); console.log('炮位', P.length, '河', rv.map(r => r.length).join(' '));
const lob = [...LOBES.map(l => [l.id, l.x, l.z, l.r] as const), ...P.map((p, i) => ['g' + i, p[0], p[1], 130] as const)], tab = lob.map(([id, x, z, r]) => { const e = r > 400 ? 40 : 25, w = Math.ceil((r * 1.35 + e) / e) * e; return `  ${id}: ${table(x - w, z - w, x + w, z + w, e, 0)},`; });
writeFileSync('src/scenes/city/sites/ruigu/dem.ts', `// 由 node tools/ruigu/cli.mjs dem 生成，不要手改。城区和山里各处的真实高程、穿城两条河的中心线（x, z, 水位, 半宽）、东边山头上的炮位。\nimport { relief } from '../../site.ts';\nexport const city = relief_city();\nfunction relief_city() { return ${table(city[0] + 200, city[1] + 200, city[2] - 200, city[3] - 200, 125, 34)}; }\nexport const RIVER = [${num(rv[0])}];\nexport const CREEK = [${num(rv[1])}];\n/** x, z：第一批是山头最突出的 */\nexport const GUNS: [number, number][] = [${P.map(p => `[${p[0]}, ${p[1]}]`).join(', ')}];\nexport const LOBE: Record<string, (x: number, z: number) => number> = {\n${tab.join('\n')}\n};\n`);
void EAST_BOX;
