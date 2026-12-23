// 跑 tests/**/*.test.ts：先用 esbuild 打包（JSON、const enum 都能用），再交给 node --test。可带路径过滤：node tools/test.mjs atlas
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
const walk = d => existsSync(d) ? readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : p.endsWith('.test.ts') ? [p] : []; }) : [];
const files = walk('tests').filter(f => !process.argv[2] || relative('tests', f).startsWith(process.argv[2]));
if (!files.length) { console.log('没有测试'); process.exit(0); }
// 不能放在 node_modules 里：Node 22 的 --test 会跳过这个目录，报“找不到文件”
const out = join('dist', 'tests-' + process.pid); mkdirSync(out, { recursive: true });
await build({ entryPoints: files, outdir: out, outbase: 'tests', bundle: true, platform: 'node', format: 'esm', target: 'node22', outExtension: { '.js': '.mjs' }, loader: { '.glsl': 'text' }, external: ['node:*'], logLevel: 'error' });
const r = spawnSync(process.execPath, ['--test', ...files.map(f => join(out, relative('tests', f)).replace(/\.ts$/, '.mjs'))], { stdio: 'inherit' });
rmSync(out, { recursive: true, force: true }); process.exit(r.status ?? 1);
