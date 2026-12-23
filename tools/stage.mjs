// 用真正的展台给图鉴模型截图（软件渲染也能跑，不载入地球）。材质、喷字、剖切都和成品一样。
//   node tools/stage.mjs w_gauss f_crab [--cut] [--yaw=30 --pitch=12 --zoom=1] [--size=1200x800] [--out=shots/stage] [--tag=后缀]
//   --page=shut|cut|部件名 连左右两列和引线标签一起看，并检查标签有没有重叠、出界、压住模型
//   --at=x,y,z --r=10 对准模型里的一点，画面半高 10 米；--box=x,y,w,h 只量这一块的亮度（占白点的百分比，不算背景）
import { build } from 'esbuild';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
const arg = (n, d) => { const a = process.argv.find(x => x === '--' + n || x.startsWith('--' + n + '=')); return a === undefined ? d : a.slice(n.length + 3) || true; }, ids = process.argv.slice(2).filter(a => !a.startsWith('--')), [W, H] = arg('size', '1200x800').split('x').map(Number), out = arg('out', 'shots/stage'), tag = arg('tag', '');
const js = (await build({ entryPoints: ['tools/stage.ts'], write: false, bundle: true, format: 'iife', target: 'chrome120', loader: { '.glsl': 'text' }, logLevel: 'error' })).outputFiles[0].text;
const b = await chromium.launch({ headless: true, executablePath: existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined, channel: existsSync('/opt/pw-browsers/chromium') ? undefined : 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0; try {
  await mkdir(out, { recursive: true }); const p = await b.newPage({ viewport: { width: W, height: H } }); p.on('pageerror', e => { bad++; console.log('错误', String(e).slice(0, 400)); }); p.on('console', m => { if (m.type() === 'error') { bad++; console.log('错误', m.text().slice(0, 1500)); } }); await p.setContent('<body style="margin:0;background:#0e0f10"></body>'); await p.addScriptTag({ content: js });
  if (arg('page')) { for (const id of ids) { console.log(id, await p.evaluate(([id, W, H, m, y]) => window.page(id, W, H, m, y), [id, W, H, arg('page'), arg('yaw') === undefined ? undefined : +arg('yaw')])); await p.screenshot({ path: `${out}/${id}${tag ? '-' + tag : ''}.jpg`, type: 'jpeg', quality: 88, animations: 'disabled', timeout: 90000 }); break; } } else for (const id of ids.length ? ids : await p.evaluate(() => window.ids)) { const t = Date.now(), n = k => arg(k) === undefined ? undefined : +arg(k), r = await p.evaluate(([id, W, H, o]) => window.shot(id, W, H, o), [id, W, H, { cut: !!arg('cut'), draft: !!arg('draft'), yaw: n('yaw'), pitch: n('pitch'), zoom: n('zoom'), t: n('t'), at: arg('at')?.split(',').map(Number), r: n('r'), box: arg('box')?.split(',').map(Number) }]); await writeFile(`${out}/${id}${tag ? '-' + tag : ''}.jpg`, await p.locator('canvas').screenshot({ type: 'jpeg', quality: 88 })); console.log(id, r.calls, '次绘制', Math.round(r.tris), '三角', `亮度 平均${r.avg}% 5%位${r.p5}% 中位${r.p50}% 95%位${r.p95}%`, r.err ? 'GL 错误 ' + r.err : '', ((Date.now() - t) / 1000).toFixed(1) + ' 秒'); }
} finally { await b.close(); } process.exitCode = bad ? 1 : 0;
