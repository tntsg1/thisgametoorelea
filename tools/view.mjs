// 近景快速看图：真的城市着色器、贴图和地面贴图，但不加载地球、大气和后期，软件渲染一张十几秒。光照是近似的；最后仍要用 shot.mjs 看真实画面。
// node tools/view.mjs --x=20 --z=-10250 --dist=90 --tilt=58 --heading=0 --ch=630 --out=shots/v.jpg [--night=1] [--sun=方位,高度] [--far=画多远] [--lv=只用这一级] [--up=抬高] [--fov=42] [--site=城市] [--sea=1 海边的场地画出海面和沙滩] [--tex=0 贴图没到时的样子]
// 一次看多张：--file=机位.json，数组里每项写上面同名的参数和 out；共用一次启动，后面的更快。
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, normalize } from 'node:path';
const A = Object.fromEntries(process.argv.slice(2).map(a => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), '1'] : [a.slice(2, i), a.slice(i + 1)]; })), W = +(A.w ?? 1400), H = +(A.h ?? 800), list = A.file ? JSON.parse(readFileSync(A.file, 'utf8')) : [A];
const js = (await build({ entryPoints: ['tools/view.ts'], bundle: true, write: false, format: 'iife', target: 'es2023', loader: { '.glsl': 'text' }, logLevel: 'error' })).outputFiles[0].text;
let pw; try { pw = await import('playwright-core'); } catch { pw = createRequire('/opt/')('playwright'); } const exe = process.env.CHROME_PATH, soft = process.platform === 'linux' && !A.gpu, b = await pw.chromium.launch({ headless: true, ...(exe ? { executablePath: exe } : {}), args: soft ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-dev-shm-usage'] : ['--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage({ viewport: { width: W, height: H } }); p.setDefaultTimeout(600000); p.on('pageerror', e => { console.error('页面', String(e).slice(0, 600)); process.exitCode = 1; }); p.on('console', m => { if (m.type() === 'error') console.error('页面', m.text().slice(0, 900)); });
  await p.route('http://city.local/**', r => { const u = new URL(r.request().url()).pathname; if (u === '/') return r.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset=utf-8><style>body{margin:0;overflow:hidden}</style>' }); try { return r.fulfill({ body: readFileSync(join('.', normalize(decodeURIComponent(u)))) }); } catch { return r.fulfill({ status: 404, body: '' }); } });
  await p.goto('http://city.local/'); await p.addScriptTag({ content: js }); await p.evaluate(([w, h]) => cityView.boot(w, h), [W, H]);
  for (const q of list) { const n = (k, d) => q[k] === undefined ? d : +q[k], dist = n('dist', 200), sun = String(q.sun ?? '215,48').split(',').map(Number), s = { x: n('x', 0), z: n('z', 0), dist, tilt: n('tilt', 58), heading: n('heading', 0), ch: n('ch', 630), night: !!n('night', 0), sun, far: n('far', Math.max(900, dist * 9)), up: n('up', 0), fov: n('fov', 42), lv: n('lv', -1), tex: !!n('tex', 1), sea: !!n('sea', 0), site: q.site ?? 'qingquan', w: W, h: H }, r = await p.evaluate(s => cityView.shot(s), s), out = q.out ?? 'shots/view.jpg'; mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, await p.screenshot({ type: out.endsWith('.png') ? 'png' : 'jpeg', ...(out.endsWith('.png') ? {} : { quality: 88 }), timeout: 600000 })); console.log(out, JSON.stringify(r)); }
} finally { await b.close(); }
