// 红河镇、垃圾城的规划图：node tools/honghe/cli.mjs map 输出.jpg [x0,z0,x1,z1] [场地 honghe|laji]；node tools/honghe/cli.mjs dem 重写鹿头山几处的高程表
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const cmd = process.argv[2], out = mkdtempSync(join(tmpdir(), 'honghe-')), f = join(out, 'x.mjs');
await build({ entryPoints: [`tools/honghe/${cmd}.ts`], outfile: f, bundle: true, platform: 'node', format: 'esm', target: 'node22', external: ['node:*'], loader: { '.glsl': 'text' }, logLevel: 'error' });
const r = spawnSync(process.execPath, [f, ...process.argv.slice(3)], { stdio: 'inherit' });
if (cmd === 'map' && !r.status) { const { chromium } = await import('playwright-core'), o = process.argv[3], svg = readFileSync(o + '.svg', 'utf8'), [, w, h] = svg.match(/width="(\d+)" height="(\d+)"/).map(Number), b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium', args: ['--no-sandbox'] }), p = await b.newPage({ viewport: { width: w, height: h } }); await p.setContent('<body style="margin:0">' + svg); await p.screenshot({ path: o, type: 'jpeg', quality: 72 }); await b.close(); rmSync(o + '.svg'); }
rmSync(out, { recursive: true, force: true }); process.exit(r.status ?? 1);
