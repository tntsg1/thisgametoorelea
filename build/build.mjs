// 构建：开发服务器 / 普通构建 / 单 HTML 离线包
//   node build/build.mjs --serve [--port=5180]        开发服务器，改完刷新即可
//   node build/build.mjs --offline [--private]        单 HTML，双击可开；--private 才会带上小说正文和引文库
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { existsSync, statSync } from 'node:fs';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = name => { const a = process.argv.find(x => x === '--' + name || x.startsWith('--' + name + '=')); return a ? (a.includes('=') ? a.slice(a.indexOf('=') + 1) : true) : undefined; };
const OFFLINE = !!arg('offline'), SERVE = !!arg('serve'), PRIVATE = !!arg('private');
const VERSION = JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8')).version;

const base = { bundle: true, format: 'iife', target: 'chrome120', charset: 'utf8', loader: { '.glsl': 'text', '.css': 'text' }, logLevel: 'silent' };

/** Worker 先单独打包成文本，再以 import workerText from 'virtual:worker' 的方式内联进主程序，file:// 下也能启动。 */
async function bundle({ minify = false, sourcemap = false } = {}) {
  const worker = await build({ ...base, entryPoints: [join(ROOT, 'src/app/worker.ts')], write: false, minify, define: { __WORKER__: 'true', __VERSION__: JSON.stringify(VERSION) } });
  const main = await build({
    ...base, entryPoints: [join(ROOT, 'src/app/main.ts')], write: false, minify, sourcemap: sourcemap ? 'inline' : false,
    define: { __WORKER__: 'false', __VERSION__: JSON.stringify(VERSION) },
    plugins: [{ name: 'worker', setup(b) {
      b.onResolve({ filter: /^virtual:worker$/ }, a => ({ path: a.path, namespace: 'w' }));
      b.onLoad({ filter: /.*/, namespace: 'w' }, () => ({ contents: worker.outputFiles[0].text, loader: 'text' }));
    } }],
  });
  return main.outputFiles[0].text;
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
      if (url === '/bundle.js') { const s = await stamp(); if (!cache || cache.s !== s) cache = { s, js: await bundle({ sourcemap: true }) }; return send(200, MIME['.js'], cache.js); }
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
  const js = await bundle({ minify: true });
  let html = await page(); const dist = join(ROOT, 'dist'); await mkdir(dist, { recursive: true });
  const parts = [];
  if (OFFLINE) {
    // 资源以 base64 放在惰性脚本块里，运行时按名字取。
    for (const f of await walk(join(ROOT, 'assets'))) parts.push(`<script type="application/octet-stream" data-asset="${relative(ROOT, f).split(sep).join('/')}">${(await readFile(f)).toString('base64')}</script>`);
    if (PRIVATE) for (const n of ['data.json', 'novel.txt.gz']) { const f = join(ROOT, 'private', n); if (existsSync(f)) parts.push(`<script type="application/octet-stream" data-asset="private/${n}">${(await readFile(f)).toString('base64')}</script>`); else console.warn('缺少私有资料', n); }
  }
  html = html.replace('<!--BUNDLE-->', () => parts.join('\n') + `<script>${js.replace(/<\/script/gi, '<\\/script')}</script>`);
  const out = join(dist, OFFLINE ? `废土地球·全书地图${VERSION.split('.')[0]}${PRIVATE ? '' : '·公开版'}.html` : 'index.html');
  await writeFile(out, html);
  console.log(out, (Buffer.byteLength(html) / 1e6).toFixed(1) + 'MB', 'sha256 ' + createHash('sha256').update(html).digest('hex').slice(0, 16));
}
