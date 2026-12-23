// 数一件模型在三个状态下各画多少三角、几次绘制：node tools/tris.mjs heart orion
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'tris-')), out = join(dir, 'tris.mjs'); try { await build({ entryPoints: ['tools/tris.ts'], outfile: out, bundle: true, format: 'esm', platform: 'node', loader: { '.glsl': 'text' }, logLevel: 'error' }); process.exitCode = spawnSync(process.execPath, [out, ...process.argv.slice(2)], { stdio: 'inherit' }).status ?? 1; } finally { rmSync(dir, { recursive: true, force: true }); }
