// 端点云首页那个地球的数据：每 0.25° 一格的高度和归属，再加海岸线和各片之间的界线。地形、行省范围或归属表改了以后重跑：node tools/net_globe.mjs
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
const dir = `dist/globe-${process.pid}`, f = dir + '/a.mjs'; mkdirSync(dir, { recursive: true });
try { await build({ entryPoints: ['tools/net_globe.ts'], outfile: f, bundle: true, platform: 'node', format: 'esm', target: 'node22', external: ['node:*'], logLevel: 'error' }); process.exitCode = spawnSync(process.execPath, [f], { stdio: 'inherit' }).status ?? 1; }
finally { rmSync(dir, { recursive: true, force: true }); }
