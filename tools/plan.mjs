// 设计图纸快速检查：不载入地球，把一座楼的图一张张存下来。
//   node tools/plan.mjs uni aa bb front      只出这几张；不写就全出
//   选项：--size=1400x800 --dpr=1 --out=shots/plan
import { build } from 'esbuild';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
const arg = (n, d) => { const a = process.argv.find(x => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; }, [W, H] = arg('size', '1400x800').split('x').map(Number), out = arg('out', 'shots/plan'), [id, ...want] = process.argv.slice(2).filter(a => !a.startsWith('--')), cr = '/opt/pw-browsers/chromium';
const js = (await build({ entryPoints: ['tools/plan.ts'], write: false, bundle: true, format: 'iife', target: 'chrome120', loader: { '.glsl': 'text' }, logLevel: 'error', define: { __WORKER__: 'false' } })).outputFiles[0].text, html = readFileSync('src/app/index.html', 'utf8').replace(/<div id="boot">.*?<\/div>/, '');
const b = await chromium.launch({ headless: true, executablePath: existsSync(cr) ? cr : undefined, channel: existsSync(cr) ? undefined : 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu-watchdog'] }); let bad = 0;
try {
  await mkdir(out, { recursive: true }); const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: +arg('dpr', 1) }); p.setDefaultTimeout(600000); p.on('pageerror', e => { bad++; console.log('错误', String(e.stack ?? e).slice(0, 800)); }); p.on('console', m => { if (m.type() === 'error') { bad++; console.log('错误', m.text().slice(0, 1500)); } });
  await p.route('**/*', r => { const u = new URL(r.request().url()).pathname; return u === '/' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }) : u === '/app.js' ? r.fulfill({ contentType: 'text/javascript; charset=utf-8', body: js }) : r.fulfill({ status: 204, body: '' }); });
  await p.goto('http://localhost/'); await p.addScriptTag({ url: '/app.js' }); const first = await p.evaluate(([a, s]) => window.plan(a, s), [id, want[0] ?? 'aa']); if (first.err) throw new Error(first.err); console.log(id, '共', first.sheets.length, '张：', first.sheets.join(' '));
  for (const s of want.length ? want : first.sheets) { const r = await p.evaluate(([a, s]) => window.plan(a, s), [id, s]); await writeFile(`${out}/${id}_${s}.png`, await p.screenshot()); console.log(s, r.calls, '次绘制', r.tri.toFixed(1), '万三角'); }
} finally { await b.close(); } process.exitCode = bad ? 1 : 0;
