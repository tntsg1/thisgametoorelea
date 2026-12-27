// 跑 tests/**/*.test.ts：先用 esbuild 打包（JSON、const enum 都能用），再交给 node --test。可带路径过滤：node tools/test.mjs atlas；再加 --name=佩特拉 只跑名字对得上的几条
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, statSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
const walk = d => existsSync(d) ? readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : p.endsWith('.test.ts') ? [p] : []; }) : [];
const files = walk('tests').filter(f => !process.argv[2] || relative('tests', f).replaceAll('\\', '/').startsWith(process.argv[2]));
if (!files.length) { console.log('没有测试'); process.exit(0); }
const out = mkdtempSync(join(tmpdir(), 'tests-')); // 不能放在 node_modules 里：有的 Node 版本会跳过那里的测试文件
await build({ entryPoints: files, outdir: out, outbase: 'tests', bundle: true, platform: 'node', format: 'esm', target: 'node22', outExtension: { '.js': '.mjs' }, loader: { '.glsl': 'text' }, external: ['node:*'], logLevel: 'error' });
const PARTS = 9, big = f => /[\\/]sites\.test\.ts$/.test(f), run = (list, env) => list.length ? spawnSync(process.execPath, ['--test', ...process.argv.filter(a => a.startsWith('--name=')).map(a => '--test-name-pattern=' + a.slice(7)), ...list.map(f => join(out, relative('tests', f)).replace(/\.ts$/, '.mjs'))], { stdio: 'inherit', env: { ...process.env, ...env } }).status ?? 1 : 0;
// 场地的检查分几份依次跑，免得一个进程把内存用光
const codes = [run(files.filter(f => !big(f)), {}), ...Array.from({ length: PARTS }, (_, i) => run(files.filter(big), { SITES_PART: `${i}/${PARTS}`, NODE_OPTIONS: '--max-old-space-size=7000' }))], bad = codes.find(c => c);
rmSync(out, { recursive: true, force: true }); process.exit(bad ?? 0);
