// 说明见 quick.ts
import { build } from 'esbuild';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
const d = mkdtempSync(join(tmpdir(), 'quick-')), out = join(d, 'quick.mjs');
await build({ entryPoints: ['tools/quick.ts'], bundle: true, outfile: out, format: 'esm', platform: 'node', target: 'node22', loader: { '.glsl': 'text' }, logLevel: 'error' });
process.exitCode = spawnSync(process.execPath, [out, ...process.argv.slice(2)], { stdio: 'inherit' }).status ?? 1;
