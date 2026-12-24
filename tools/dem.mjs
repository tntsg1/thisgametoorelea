// 量一块地方的真实地形，给场地规划用：打印高程表，或者存成 sites/<id>/dem.ts，规划里用 relief() 读。
//   node tools/dem.mjs --site=ll:111.2,33.1 --box=-6000,-6000,6000,6000 --step=1000            打印
//   node tools/dem.mjs --site=ll:111.2,33.1 --box=-6000,-6000,6000,6000 --step=250 --out=src/scenes/city/sites/xx/dem.ts
// 取的是没有任何场地改动时的地面（含山体起伏和真实河谷），与游戏里看到的一致；step 越小文件越大，250 米一格、12 公里见方约 7 KB。
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const arg = (n, d) => { const a = process.argv.find(x => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const key = arg('site'), [x0, z0, x1, z1] = (arg('box') ?? '-6000,-6000,6000,6000').split(',').map(Number), step = +arg('step', 1000), out = arg('out'); if (!key) { console.error('缺 --site='); process.exit(1); }
const dir = `dist/dem-${process.pid}`; mkdirSync(dir, { recursive: true });
try {
  await build({ stdin: { contents: `export { PROVINCES, Terrain, decodeHeights, decodePlanes, prominence, riverSpans } from './src/shared/terrain.ts'; export { dirToLL, site } from './src/shared/geo.ts'; export { Rivers, buildRivers, decodeStreams, fineRivers } from './src/shared/water.ts';`, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', outfile: dir + '/lib.mjs', logLevel: 'error' });
  const L = await import(pathToFileURL(dir + '/lib.mjs').href), raw = n => { const b = readFileSync(`assets/earth/${n}.bin`); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }, read = n => L.decodeHeights(raw(n));
  // 这一处在哪个省，就用那个省的精细高程和河网，和游戏里一致；省外只有粗高程
  const at = L.dirToLL(L.site(key).dir(0, 0)), P = L.PROVINCES.find(p => at.lon > p.lon0 && at.lon < p.lon1 && at.lat > p.lat0 && at.lat < p.lat1), t = new L.Terrain(...await Promise.all([read('height_lo'), read('height_hi')]), []), coarse = JSON.parse(readFileSync('world/rivers.json', 'utf8'));
  if (!P || P.keep) { t.rivers = new L.Rivers(L.buildRivers(coarse, (a, b) => t.raw(a, b), await L.decodeStreams(raw('streams')))); t.pv = await read('province'); t.tp = L.prominence(t.pv); }
  else { const [pv, lk] = await L.decodePlanes(raw(P.height)); t.fine = [{ pv, tp: L.prominence(pv), lk }]; t.rivers = new L.Rivers(L.buildRivers(coarse, (a, b) => t.raw(a, b), undefined, L.riverSpans())); t.rivers.set(P.id, L.fineRivers(await L.decodeStreams(raw(P.streams)))); }
  const f = L.site(key), nx = Math.round((x1 - x0) / step) + 1, nz = Math.round((z1 - z0) / step) + 1, h = new Int16Array(nx * nz), g = { h: 0, water: 0, veg: 0, surf: 0, surfW: 0 }; let lo = 1e9, hi = -1e9, wet = 0;
  // 每格取周围 9 点的平均，免得抽到沟底或石头尖
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { let s = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { t.sample(f.dir(x0 + (i + a / 3) * step, z0 + (j + b / 3) * step), 1, [], g, 60); s += g.h; } if (g.water > g.h) wet++; const v = h[j * nx + i] = Math.round(s / 9 * 4); lo = Math.min(lo, v / 4); hi = Math.max(hi, v / 4); }
  if (out) { writeFileSync(out, `// 真实地形，由 tools/dem.mjs 生成：--site=${key} --box=${x0},${z0},${x1},${z1} --step=${step}\nimport { relief } from '${'../'.repeat(out.split('sites/')[1]?.split('/').length ?? 2)}site.ts';\nexport const dem = relief({ x0: ${x0}, z0: ${z0}, step: ${step}, nx: ${nx}, data: '${Buffer.from(h.buffer).toString('base64')}' });\n`); console.log('写好', out); }
  else { const w = Math.max(...[lo, hi].map(v => v.toFixed(0).length)) + 1; console.log(`海拔（米），横向从西 ${x0} 到东 ${x1}，纵向从北 ${z0} 到南 ${z1}，每格 ${step} 米`); if (nx <= 60) for (let j = 0; j < nz; j++) console.log(Array.from({ length: nx }, (_, i) => (h[j * nx + i] / 4).toFixed(0).padStart(w)).join('')); }
  console.log(`${nx}×${nz} 格，最低 ${lo}，最高 ${hi}，有水的格 ${wet}`);
} finally { rmSync(dir, { recursive: true, force: true }); }
