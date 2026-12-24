// 生成 sites/yongdong/dem.ts：城区一张 125 米格的真实高程表（河道处按两岸补平）。
import { writeFileSync } from 'node:fs';
import { site } from '../../src/shared/geo.ts';
import type { GroundX } from '../../src/shared/terrain.ts';
import { RV } from '../../src/shared/water.ts';
import { SITE } from '../../src/scenes/city/sites/yongdong/river.ts';
import { world } from './world.ts';
const { t } = await world(), f = site(SITE), g: GroundX = { h: 0, water: 0, veg: 1, surf: 0, surfW: 0 };
const at = (x: number, z: number, detail: number) => { RV.d = 1e9; t.sample(f.dir(x, z), 1, [], g, detail); return g.h; };
/** 高程表压成 relief() 认的格式：四分之一米一级，高 14 位整米 */
const pack = (H: number[]) => { const b = Buffer.alloc(H.length * 2); H.forEach((h, i) => { const v = Math.round(h * 4), m = Math.floor(v / 4), k = (m << 2 | v - m * 4) & 0xffff; b.writeUInt16LE(k, i * 2); }); return b.toString('base64'); };
function table(x0: number, z0: number, x1: number, z1: number, step: number, dry: number) {
  const nx = Math.round((x1 - x0) / step) + 1, nz = Math.round((z1 - z0) / step) + 1, S = new Float64Array(nx * nz), W = new Float64Array(nx * nz), n = 5, u = step / n;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const x = x0 + i * step + (a - (n - 1) / 2) * u, z = z0 + j * step + (b - (n - 1) / 2) * u, h = at(x, z, 12); if (RV.d < dry) continue; S[j * nx + i] += h; W[j * nx + i]++; }
  const H = Array.from(S, (s, i) => W[i] ? s / W[i] : NaN); for (let k = 0; k < 40 && H.some(Number.isNaN); k++) { const o = H.slice(); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (Number.isNaN(o[j * nx + i])) { let s = 0, w = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const v = o[(j + b) * nx + i + a]; if (i + a >= 0 && i + a < nx && j + b >= 0 && j + b < nz && v === v) { s += v; w++; } } if (w) H[j * nx + i] = s / w; } }
  return `relief({ x0: ${x0}, z0: ${z0}, step: ${step}, nx: ${nx}, data: '${pack(H)}' })`;
}
writeFileSync('src/scenes/city/sites/yongdong/dem.ts', `// 由 node tools/yongdong/cli.mjs dem 生成，不要手改。城区的真实高程。\nimport { relief } from '../../site.ts';\nexport const dem = relief_city();\nfunction relief_city() { return ${table(-8400, -8000, 8400, 8000, 125, 40)}; }\n`);
console.log('写好 dem.ts');
