// 永东市的脚本入口：node tools/yongdong/cli.mjs <命令> …
//   river                   按 sites/yongdong/river.ts 和真实谷底把滁河写进 world/rivers.json（改了河道以后跑）
//   gnaw                    图鉴里的啃食者减面成简模（图鉴模型改了以后跑）
//   dem                     按真实地形和河道重写 sites/yongdong/dem.ts（改了河道以后跑）
//   map 输出.jpg [章] [x0,z0,x1,z1]  规划图：真实地形打底，叠上 plan.ts 里的分区、道路、水系和场地
//   check                   规划地面和真实地形的高差、各片楼数和层数
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const cmd = process.argv[2], out = mkdtempSync(join(tmpdir(), 'yongdong-')), f = join(out, 'x.mjs');
await build({ entryPoints: [`tools/yongdong/${['dem', 'river', 'gnaw'].includes(cmd) ? cmd : 'map'}.ts`], outfile: f, bundle: true, platform: 'node', format: 'esm', target: 'node22', external: ['node:*'], loader: { '.glsl': 'text' }, logLevel: 'error' });
const r = spawnSync(process.execPath, [f, ...process.argv.slice(2)], { stdio: 'inherit' });
if ((cmd === 'map') && !r.status) { const { chromium } = await import('playwright-core'), o = process.argv[3], svg = readFileSync(o + '.svg', 'utf8'), [, w, h] = svg.match(/width="(\d+)" height="(\d+)"/).map(Number), b = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium', args: ['--no-sandbox'] }), p = await b.newPage({ viewport: { width: w, height: h } }); await p.setContent('<body style="margin:0">' + svg); await p.screenshot({ path: o, type: 'jpeg', quality: 60 }); await b.close(); rmSync(o + '.svg'); }
rmSync(out, { recursive: true, force: true }); process.exit(r.status ?? 1);
