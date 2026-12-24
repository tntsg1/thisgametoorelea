// 用法：node tools/outside.mjs
import { build } from 'esbuild'; import { spawnSync } from 'node:child_process'; import { mkdirSync } from 'node:fs';
mkdirSync('dist', { recursive: true }); await build({ entryPoints: ['tools/outside.ts'], bundle: true, platform: 'node', format: 'esm', outfile: 'dist/outside.mjs', logLevel: 'error', loader: { '.glsl': 'text' }, define: { __WORKER__: 'false' } }); process.exit(spawnSync(process.execPath, ['dist/outside.mjs'], { stdio: 'inherit' }).status ?? 1);
