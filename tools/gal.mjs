// 图鉴截图：node tools/gal.mjs <前缀> id[:cut] …
import { chromium } from 'playwright-core';
const [pre, ...ids] = process.argv.slice(2), b = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1000 }, reducedMotion: 'reduce' }), errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200))); p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 200)));
await p.goto('http://localhost:5180/'); await p.waitForFunction(() => window.world && !document.getElementById('boot'), null, { timeout: 90000 }); await p.evaluate(() => document.querySelector('.offer')?.remove());
for (const s of ids) { const [id, cut] = s.split(':'), t = Date.now(); await p.evaluate(id => window.world.emit('open', { panel: 'gallery', arg: id }), id); await p.waitForTimeout(6000);
  if (cut) { const ok = await p.evaluate(() => { const q = [...document.querySelectorAll('button')].find(b => b.textContent === '剖开'); q?.click(); return !!q; }); if (!ok) console.log(id, '没有剖开按钮'); await p.waitForTimeout(6000); }
  await p.screenshot({ path: `shots/${pre}_${id}${cut ? '_c' : ''}.jpg`, type: 'jpeg', quality: 88 }); console.log(s, ((Date.now() - t) / 1000).toFixed(1)); }
console.log(errs.length ? errs.slice(0, 6) : '无错误'); await b.close();
