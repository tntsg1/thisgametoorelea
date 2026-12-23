// 避难所快速预览：不载入地球，几秒一张。机位写成 JSON 数组，字段见 tools/vault.ts 的 View，n 是文件名。
//   node tools/vault.mjs --file=views.json [--size=1400x800] [--out=shots/vault] [--only=名字前缀] [--cost]
//   node tools/vault.mjs '{"n":"b1","mode":1,"hour":12}'        直接写一个机位
import { build } from 'esbuild';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
const arg = (n, d) => { const a = process.argv.find(x => x === '--' + n || x.startsWith('--' + n + '=')); return a === undefined ? d : a.slice(n.length + 3) || true; }, [W, H] = arg('size', '1400x800').split('x').map(Number), out = arg('out', 'shots/vault'), only = arg('only', '');
const V = [...process.argv.slice(2).filter(a => a.startsWith('{') || a.startsWith('[')).flatMap(a => JSON.parse(a)), ...(arg('file') ? JSON.parse(readFileSync(arg('file'), 'utf8')) : [])].filter(v => !only || v.n.startsWith(only));
const js = (await build({ entryPoints: ['tools/vault.ts'], write: false, bundle: true, format: 'iife', target: 'chrome120', loader: { '.glsl': 'text' }, logLevel: 'error', define: { __WORKER__: 'false' } })).outputFiles[0].text, cr = '/opt/pw-browsers/chromium';
const b = await chromium.launch({ headless: true, executablePath: existsSync(cr) ? cr : undefined, channel: existsSync(cr) ? undefined : 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu-watchdog'] }); let bad = 0;
try {
  await mkdir(out, { recursive: true }); const p = await b.newPage({ viewport: { width: W, height: H } }); p.setDefaultTimeout(600000); p.on('pageerror', e => { bad++; console.log('错误', String(e.stack ?? e).slice(0, 800)); }); p.on('console', m => { if (m.type() === 'error') { bad++; console.log('错误', m.text().slice(0, 2500)); } });
  await p.route('**/*', r => { const u = decodeURIComponent(new URL(r.request().url()).pathname).slice(1); if (!u) return r.fulfill({ contentType: 'text/html', body: '<!doctype html><body style="margin:0;background:#000"></body>' }); if (u === 'app.js') return r.fulfill({ contentType: 'text/javascript; charset=utf-8', body: js }); return existsSync(u) && u.startsWith('assets/') ? r.fulfill({ body: readFileSync(u), contentType: 'application/octet-stream' }) : r.fulfill({ status: 404, body: '' }); });
  await p.goto('http://localhost/'); await p.addScriptTag({ url: '/app.js' }); await p.evaluate(([w, h]) => window.init(w, h), [W, H]);
  for (const v of V) { const r = await p.evaluate(v => window.shot(v), v); await writeFile(`${out}/${v.n}.jpg`, await p.locator('canvas').screenshot({ type: 'jpeg', quality: 88 })); console.log(v.n, r.calls, '次绘制', (r.tris / 1e4).toFixed(1) + ' 万三角', `曝光 ${r.exp}`, `${(r.ms / 1000).toFixed(1)} 秒，每帧 ${r.frame} 毫秒`, r.err ? 'GL 错误 ' + r.err : ''); if (arg('cost')) console.log(JSON.stringify(r.info), JSON.stringify(r.cost)); }
} finally { await b.close(); } process.exitCode = bad ? 1 : 0;
