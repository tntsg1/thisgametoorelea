// 云上市的脚本入口：node tools/yunshang/cli.mjs <命令> …
//   map 输出.jpg [章] [x0,z0,x1,z1]  规划图：地面、水系、道路、楼的占地和手工地点都从 plan.ts 和城市引擎直接取
//   check                          各片的楼数、楼高，路网和地面的统计
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const cmd = process.argv[2], out = mkdtempSync(join(tmpdir(), 'yunshang-')), f = join(out, 'x.mjs');
await build({ entryPoints: ['tools/yunshang/map.ts'], outfile: f, bundle: true, platform: 'node', format: 'esm', target: 'node22', external: ['node:*'], loader: { '.glsl': 'text' }, logLevel: 'error' });
const r = spawnSync(process.execPath, [f, ...process.argv.slice(2)], { stdio: 'inherit' });
if (cmd === 'map' && !r.status) { const { chromium } = await import('playwright-core'), o = process.argv[3], svg = readFileSync(o + '.svg', 'utf8'), [, w, h] = svg.match(/width="(\d+)" height="(\d+)"/).map(Number), b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium', args: ['--no-sandbox'] }), big = () => readFileSync(o).length > 25e4; for (const k of [1, .8, .66]) { const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: k }); await p.setContent(`<body style="margin:0">${svg}</body>`); for (let q = 82; q > 50; q -= 10) { await p.screenshot({ path: o, type: 'jpeg', quality: q }); if (!big()) break; } if (!big()) break; } await b.close(); rmSync(o + '.svg'); }
rmSync(out, { recursive: true, force: true }); process.exit(r.status ?? 1);
