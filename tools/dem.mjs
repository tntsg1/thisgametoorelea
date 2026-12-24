// 量一块地方的真实地形，给场地规划用：打印高程表，或者存成 sites/<id>/dem.ts，规划里用 relief() 读。所有省的精细高程和河网都装上。
//   node tools/dem.mjs --site=ll:111.2,33.1 --box=-6000,-6000,6000,6000 --step=1000            打印
//   node tools/dem.mjs --site=ll:111.2,33.1 --box=-6000,-6000,6000,6000 --step=250 --out=src/scenes/city/sites/xx/dem.ts
//   加 --dry=60：河道和离水边 60 米以内不算进高程，用两岸补平；加 --rivers=20：把半宽 20 米以上的河的中心线也存进去（RIVERS）
// step 越小文件越大，250 米一格、12 公里见方约 7 KB。
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
const dir = `dist/dem-${process.pid}`, f = dir + '/a.mjs'; mkdirSync(dir, { recursive: true });
try { await build({ entryPoints: ['tools/dem.ts'], outfile: f, bundle: true, platform: 'node', format: 'esm', target: 'node22', loader: { '.glsl': 'text' }, external: ['node:*'], logLevel: 'error' }); process.exitCode = spawnSync(process.execPath, [f, ...process.argv.slice(2)], { stdio: 'inherit' }).status ?? 1; }
finally { rmSync(dir, { recursive: true, force: true }); }
