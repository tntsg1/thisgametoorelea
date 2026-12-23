// 冒烟检查：用独立的隐藏浏览器打开页面或离线包，确认能启动、没有报错，并按机位截图到 shots/。
// 经资源守卫启动：python G:/CODE/tools/run_limited.py --report r.json --output r.log -- node tools/smoke.mjs --url="file:///…/废土地球.html" --name=offline
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
const arg = (n, d) => { const a = process.argv.find(x => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const [W, H] = arg('size', '1920x1080').split('x').map(Number), url = arg('url', 'http://localhost:5180/'), name = arg('name', 'smoke'), hour = +arg('hour', '15.5');
// 机位：名字:经度,纬度 或 名字:x/z（清泉市局部米）,距离,倾角,朝向
const V = arg('views', '太空:112,30,16000000,0,0;大陆:112.5,30.5,2100000,28,-8;清泉市:0/0,42000,62,20;天际线:-2500/12500,3600,74,160;街道:-2500/9000,160,80,170;巨石城:-9120/9920,7000,58,30').split(';').filter(Boolean).map(s => { const [n, r] = s.split(':'), p = r.split(','); return p[0].includes('/') ? { n, t: { siteKey: 'qingquan:', x: +p[0].split('/')[0], z: +p[0].split('/')[1], distance: +p[1], tilt: +p[2], heading: +p[3] } } : { n, t: { lon: +p[0], lat: +p[1], distance: +p[2], tilt: +p[3], heading: +p[4] } }; });
const b = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'] }); let bad = 0;
// 各类进程的私有内存：gpu 是显存和驱动，renderer 是页面和后台线程
const cdp = await b.newBrowserCDPSession(), mem = async () => { const { processInfo: P } = await cdp.send('SystemInfo.getProcessInfo'), o = JSON.parse(execFileSync('powershell', ['-NoProfile', '-Command', `ConvertTo-Json @(Get-Process -Id ${P.map(p => p.id).join(',')} | Select-Object Id,PrivateMemorySize64)`]).toString()), m = {}; for (const x of o) { const t = P.find(p => p.id === x.Id).type; m[t] = (m[t] ?? 0) + x.PrivateMemorySize64 / 1048576; } return Object.entries(m).filter(e => e[1] > 60).map(([k, v]) => `${k} ${v.toFixed(0)}`).join('，') + ' MB'; };
try {
  await mkdir('shots', { recursive: true }); const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1, reducedMotion: 'reduce' }), errs = [];
  p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text().slice(0, 300)); }); p.on('pageerror', e => errs.push(String(e).slice(0, 300)));
  const t0 = Date.now(); await p.goto(url); await p.waitForFunction(() => window.world && !document.getElementById('boot'), null, { timeout: 90000 }); console.log('启动', ((Date.now() - t0) / 1000).toFixed(1) + ' 秒', await mem());
  await p.evaluate(h => { window.world.set({ hour: h }); document.querySelector('.offer')?.remove(); }, hour);
  for (const v of V) {
    const t = Date.now(); await p.evaluate(async o => { await window.world.flyTo({ ...o, seconds: .01 }); const s = performance.now(); let calm = 0; while (performance.now() - s < 45000 && calm < 6) { await new Promise(r => setTimeout(r, 250)); const q = window.world.stats(), c = window.modules.scenes.stats?.() ?? {}; calm = (q.pending ?? 0) < 1 && window.world.jobs.pending < 1 ? calm + 1 : 0; void c; } await new Promise(r => setTimeout(r, 900)); }, v.t);
    await p.screenshot({ path: `shots/${name}_${v.n}.jpg`, type: 'jpeg', quality: 88 }); const s = await p.evaluate(() => { const s = window.world.stats(); return `${s.p50.toFixed(1)} 毫秒 P95 ${s.p95.toFixed(1)} 调用 ${s.calls} 三角 ${(s.tris / 1e4).toFixed(0)} 万，脚本堆 ${(performance.memory.usedJSHeapSize / 1e6).toFixed(0)} MB，地面显存 ${(s.bytes / 1e6).toFixed(0)} MB，几何 ${window.world.renderer.info.memory.geometries}，纹理 ${window.world.renderer.info.memory.textures}，缓冲 ${(() => { let n = 0; const seen = new Set(); window.world.scene.traverse(o => { const g = o.geometry; if (!g || seen.has(g)) return; seen.add(g); for (const a of [...Object.values(g.attributes), g.index]) if (a?.array) n += a.array.byteLength; }); return (n / 1e6).toFixed(0); })()} MB`; }); console.log(v.n, ((Date.now() - t) / 1000).toFixed(1) + ' 秒到齐', s, '进程', await mem());
  }
  console.log('错误 ' + errs.length); for (const e of errs.slice(0, 6)) console.log(' ', e); bad = errs.length;
} finally { await b.close(); }
process.exit(bad ? 1 : 0);
