// 西洲的脚本入口：node tools/xizhou/cli.mjs <命令> …
//   river                       用 sites/xizhou/river.ts 改写 world/rivers.json 里天水经过西洲的一段，并加上天水支流
//   map 输出.jpg [章]       俯视草图
//   relief x0 z0 x1 z1 宽 输出.png [章]   地形渲染图，附各处海拔
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const out = mkdtempSync(join(tmpdir(), 'xizhou-')), f = join(out, 'x.mjs');
await build({ entryPoints: ['tools/xizhou/cli.ts'], outfile: f, bundle: true, platform: 'node', format: 'esm', target: 'node22', external: ['node:*'], logLevel: 'error' });
const r = spawnSync(process.execPath, [f, ...process.argv.slice(2)], { stdio: 'inherit' });
if (process.argv[2] === 'map' && !r.status) { const { chromium } = await import('playwright-core'), { readFileSync } = await import('node:fs'), o = process.argv[3], b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium', args: ['--no-sandbox'] }), p = await b.newPage({ viewport: { width: 1400, height: 1460 } }); await p.setContent('<body style="margin:0">' + readFileSync(o + '.svg', 'utf8')); await p.screenshot({ path: o, type: /jpg$/.test(o) ? 'jpeg' : 'png', ...(/jpg$/.test(o) ? { quality: 74 } : {}) }); await b.close(); rmSync(o + '.svg'); }
rmSync(out, { recursive: true, force: true }); process.exit(r.status ?? 1);
