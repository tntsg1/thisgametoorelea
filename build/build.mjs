// 构建：开发服务器 / 普通构建 / 离线文件夹
//   node build/build.mjs --serve [--port=5180]        开发服务器，改完刷新即可
//   node build/build.mjs --web=<版本号>               网站用：dist/web/<版本号>/ 里是压平的文件名，dist/web/play.html 是打开页；不带任何私有资料
//   node build/build.mjs --offline [--private]        离线文件夹，双击里面的 HTML 可开；--private 才会带上小说正文、引文库和录音
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { existsSync, statSync } from 'node:fs';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = name => { const a = process.argv.find(x => x === '--' + name || x.startsWith('--' + name + '=')); return a ? (a.includes('=') ? a.slice(a.indexOf('=') + 1) : true) : undefined; };
/** 要打包的资源。没做完的精细样板（bake/fine，约 230 MB）不带 */ const assets = async () => (await walk(join(ROOT, 'assets'))).filter(f => !relative(ROOT, f).split(sep).join('/').startsWith('assets/bake/fine/'));
const OFFLINE = !!arg('offline'), SERVE = !!arg('serve'), PRIVATE = !!arg('private'), WEB = arg('web');
const VERSION = JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8')).version;

const base = { bundle: true, format: 'iife', target: 'chrome120', charset: 'ascii', /* 纯 ASCII 的脚本在浏览器里按单字节存，内存减半 */ loader: { '.glsl': 'text', '.css': 'text' }, logLevel: 'silent' };

/** 打包工具不转义正则和注释里的汉字。整份脚本只要有一个汉字，浏览器就按双字节存：每个 Worker 各留一份源码，六个线程要多占一百多兆。这里把剩下的也写成 \\uXXXX */
const ascii = t => t.replace(/[^\x00-\x7f]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
/** Worker 先单独打包成文本，再以 import workerText from 'virtual:worker' 的方式内联进主程序，file:// 下也能启动。 */
async function bundle({ minify = false, sourcemap = false } = {}) {
  // 图鉴模型的版本：把它们连同用到的文件打包取摘要。本地存着的成品按这个版本认，改了模型自动作废
  const models = await build({ ...base, entryPoints: [join(ROOT, 'src/gallery/models/tasks.ts')], write: false, minify: true }), MODELS = createHash('sha256').update(models.outputFiles[0].text).digest('hex').slice(0, 16);
  const worker = await build({ ...base, entryPoints: [join(ROOT, 'src/app/worker.ts')], write: false, minify, define: { __WORKER__: 'true', __VERSION__: JSON.stringify(VERSION), __MODELS__: JSON.stringify(MODELS) } });
  const main = await build({
    ...base, entryPoints: [join(ROOT, 'src/app/main.ts')], write: false, minify, sourcemap: sourcemap ? 'external' : false, outfile: 'bundle.js',
    define: { __WORKER__: 'false', __VERSION__: JSON.stringify(VERSION) },
    plugins: [{ name: 'worker', setup(b) {
      b.onResolve({ filter: /^virtual:worker$/ }, a => ({ path: a.path, namespace: 'w' }));
      b.onLoad({ filter: /.*/, namespace: 'w' }, () => ({ contents: ascii(worker.outputFiles[0].text), loader: 'text' }));
    } }],
  });
  const f = e => main.outputFiles.find(x => x.path.endsWith(e))?.text; return sourcemap ? { js: ascii(f('.js')) + '\n//# sourceMappingURL=/bundle.js.map', map: f('.map') } : ascii(f('.js'));
}

async function walk(dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) { const p = join(dir, e.name); e.isDirectory() ? out.push(...await walk(p)) : out.push(p); }
  return out;
}
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.bin': 'application/octet-stream', '.gz': 'application/octet-stream' };
const page = async () => readFile(join(ROOT, 'src/app/index.html'), 'utf8');

if (SERVE) {
  const port = +(arg('port') || process.env.PORT || 5180);
  let cache = null;
  const stamp = async () => { let m = 0; for (const f of [...await walk(join(ROOT, 'src')), ...await walk(join(ROOT, 'contracts')), ...await walk(join(ROOT, 'reference')), ...await walk(join(ROOT, 'world')), ...await walk(join(ROOT, 'data'))]) m = Math.max(m, statSync(f).mtimeMs); return m; };
  createServer(async (req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const send = (code, type, body) => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'access-control-allow-origin': '*' }); res.end(body); };
    try {
      if (req.method === 'POST' && url === '/shot') { // 页面把截图发回来：/shot?name=xxx
        const name = (new URL(req.url, 'http://x').searchParams.get('name') || 'shot').replace(/[^\w.-]/g, '_'); const b = []; for await (const c of req) b.push(c);
        await mkdir(join(ROOT, 'shots'), { recursive: true }); await writeFile(join(ROOT, 'shots', name + '.jpg'), Buffer.from(Buffer.concat(b).toString().split(',')[1], 'base64')); return send(200, 'text/plain', 'ok');
      }
      if (url === '/' || url === '/index.html') return send(200, MIME['.html'], (await page()).replace('<!--BUNDLE-->', '<script src="/bundle.js"></script>'));
      if (url === '/bundle.js') { const s = await stamp(); if (!cache || cache.s !== s) cache = { s, ...await bundle({ sourcemap: true }) }; return send(200, MIME['.js'], cache.js); }
      if (url === '/bundle.js.map' && cache) return send(200, MIME['.json'], cache.map);
      const f = resolve(join(ROOT, url)); const ok = ['assets', 'private', 'reference', 'tests', 'bench', 'shots', 'dist'].some(d => f.startsWith(join(ROOT, d) + sep));
      if (ok && existsSync(f) && statSync(f).isFile()) return send(200, MIME[extname(f)] || 'application/octet-stream', await readFile(f));
      send(404, 'text/plain', 'not found');
    } catch (e) {
      const msg = e.errors ? e.errors.map(x => `${x.location?.file}:${x.location?.line} ${x.text}`).join('\n') : String(e.stack || e);
      if (url === '/bundle.js') return send(200, MIME['.js'], `document.body.innerHTML='<pre style="color:#f88;white-space:pre-wrap;padding:20px">'+${JSON.stringify(msg.replace(/</g, '&lt;'))}+'</pre>';console.error(${JSON.stringify(msg)})`);
      send(500, 'text/plain', msg);
    }
  }).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
} else {
  const js = await bundle({ minify: true }), dist = join(ROOT, 'dist'), html = await page();
  if (WEB) { // 网站版：每个版本一个目录，发出去以后不再改；主程序压成 gz，由打开页解压并显示下载进度
    if (!/^[\w.-]+$/.test(WEB)) throw new Error('版本号只能用字母、数字、点和横线'); const dir = join(dist, 'web', WEB), base = `/stellar/game/${WEB}/`, pack = {}, used = new Set(); await mkdir(dir, { recursive: true }); let total = 0;
    for (const f of await assets()) { const n = relative(ROOT, f).split(sep).join('/'), k = n.replace(/^assets\//, '').replace(/[^\w.-]/g, '_'); if (used.has(k)) throw new Error('压平以后重名 ' + k); used.add(k); pack[n] = k; const b = await readFile(f); total += b.length; await writeFile(join(dir, k), b); }
    const gz = gzipSync(js, { level: 9 }); await writeFile(join(dir, 'app.js.gz'), gz); total += gz.length;
    const shell = await readFile(join(ROOT, 'build/web.html'), 'utf8'), out = join(dist, 'web', 'play.html');
    await writeFile(out, html.replace('<!--BUNDLE-->', () => shell.replace('__WEB__', JSON.stringify({ base, size: gz.length, pack }))).replace('</title>', ' · 在线版</title>')); console.log(out, used.size + ' 个资源', (total / 1e6).toFixed(1) + 'MB，主程序', (gz.length / 1e6).toFixed(1) + 'MB'); process.exit(0);
  }
  if (!OFFLINE) { await mkdir(dist, { recursive: true }); const out = join(dist, 'index.html'); await writeFile(out, html.replace('<!--BUNDLE-->', () => `<script>${js.replace(/<\/script/gi, '<\\/script')}</script>`)); console.log(out); process.exit(0); }
  // 离线版是一个文件夹：HTML 双击即可打开，资源各自转成 data/*.js，用到时才读。同名旧文件直接覆盖。
  const dir = join(dist, `废土地球${VERSION.split('.')[0]}${PRIVATE ? '' : '·公开版'}`), names = (await assets()).map(f => relative(ROOT, f).split(sep).join('/')); await mkdir(join(dir, 'data'), { recursive: true });
  if (PRIVATE) { for (const n of ['data.json', 'novel.txt.gz']) if (existsSync(join(ROOT, 'private', n))) names.push('private/' + n); else console.warn('缺少私有资料', n); names.push(...(await walk(join(ROOT, 'private', 'audio'))).map(f => relative(ROOT, f).split(sep).join('/'))); }
  const pack = {}; let total = 0; const put = async (f, s) => { await writeFile(join(dir, f), s); total += Buffer.byteLength(s); };
  for (const n of names) { const f = `data/${n.replace(/^assets\//, '').replace(/[^\w.-]/g, '_')}.js`; pack[n] = f; await put(f, `__A(${JSON.stringify(n)},"${(await readFile(join(ROOT, n))).toString('base64')}")`); }
  await put('data/app.js', js); await put('data/pack.js', `__PACK=${JSON.stringify(pack)}`); const out = join(dir, '废土地球.html'); await put('废土地球.html', html.replace('<!--BUNDLE-->', '<script src="data/pack.js"></script><script src="data/app.js"></script>'));
  console.log(out, names.length + ' 个资源', (total / 1e6).toFixed(1) + 'MB', 'sha256 ' + createHash('sha256').update(js).digest('hex').slice(0, 16));
}
