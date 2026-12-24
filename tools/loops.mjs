// 量理想城地标四周的断头路，打印环广场路的表，贴进 src/scenes/city/sites/lixiang/marks/ring.ts。路网或地块变了重新跑：node tools/loops.mjs
import { build } from 'esbuild';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
const d = mkdtempSync(join(tmpdir(), 'loops-')), out = join(d, 'loops.mjs');
await build({ entryPoints: ['tools/loops.ts'], bundle: true, outfile: out, format: 'esm', platform: 'node', target: 'node22', loader: { '.glsl': 'text' }, logLevel: 'error' });
process.exitCode = spawnSync(process.execPath, [out, ...process.argv.slice(2)], { stdio: 'inherit' }).status ?? 1;
