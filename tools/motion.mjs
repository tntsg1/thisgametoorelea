// 真实浏览器里的手感检查：用真的滚轮和鼠标事件缩放、拖动、旋转，逐帧记录镜头和帧耗时。
//   node tools/motion.mjs --url=http://localhost:5180/ [--size=2000x712] [--shots=1]
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
const arg = (n, d) => { const a = process.argv.find(x => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const [W, H] = arg('size', '2000x712').split('x').map(Number), url = arg('url', 'http://localhost:5180/'), only = arg('only', '');
const b = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
try {
  await mkdir('shots', { recursive: true }); const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }), errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await p.goto(url); await p.waitForFunction(() => window.world && window.dbg && !document.getElementById('boot'), null, { timeout: 90000 }); await p.evaluate(() => document.querySelector('.offer')?.remove());
  await p.evaluate(() => { const { rig } = dbg; window.rec = { on: false, a: [] }; const f = t => { if (rec.on) rec.a.push([t, ...rig.pos, ...rig.F, rig.agl]); requestAnimationFrame(f); }; requestAnimationFrame(f); });
  const go = v => p.evaluate(async v => { dbg.set({ dir: undefined, ...v }); await new Promise(r => setTimeout(r, 2500)); }, v);
  const measure = async (name, act) => {
    await p.evaluate(() => { rec.a = []; rec.on = true; }); await act(); await p.waitForTimeout(1500); const a = await p.evaluate(() => { rec.on = false; return rec.a; }); const deg = 180 / Math.PI, n = v => Math.hypot(...v), rows = [];
    for (let i = 1; i < a.length; i++) { const u = a[i - 1].slice(1, 4), v = a[i].slice(1, 4), dt = a[i][0] - a[i - 1][0], c = Math.min(1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / n(u) / n(v)); rows.push({ dt, rate: Math.acos(c) * deg / dt * 1000, z: Math.log(Math.max(1, a[i][7]) / Math.max(1, a[i - 1][7])) / dt * 1000, agl: a[i][7] }); }
    const act2 = rows.filter(r => Math.abs(r.rate) + Math.abs(r.z) > 1e-4), d = rows.map(r => r.dt).sort((x, y) => x - y), q = k => d[Math.min(d.length - 1, d.length * k | 0)].toFixed(1); let back = 0; for (let i = 1; i < act2.length; i++) if (act2[i].z * act2[i - 1].z < -1e-3) back++;
    const jr = Math.max(0, ...act2.slice(1).map((r, i) => Math.abs(r.rate - act2[i].rate))); console.log(`${name}：高度 ${(a[0][7] / 1e3).toFixed(1)} → ${(a.at(-1)[7] / 1e3).toFixed(1)} 公里，转速最大 ${Math.max(0, ...act2.map(r => r.rate)).toFixed(1)}°/秒，相邻帧转速差最大 ${jr.toFixed(1)}，缩放来回反向 ${back} 次；帧耗时 P50 ${q(.5)} P95 ${q(.95)} P99 ${q(.99)} 最大 ${d.at(-1).toFixed(0)} 毫秒`);
    if (arg('shots')) await p.screenshot({ path: `shots/motion_${name.replace(/[^\p{L}\d]+/gu, '_')}.jpg`, type: 'jpeg', quality: 85 });
  };
  const wheel = async (x, y, n, dy) => { await p.mouse.move(x, y); for (let i = 0; i < n; i++) { await p.mouse.wheel(0, dy); await p.waitForTimeout(60); } }, drag = async (x0, y0, x1, y1, button = 'left', n = 30) => { await p.mouse.move(x0, y0); await p.mouse.down({ button }); for (let i = 1; i <= n; i++) { await p.mouse.move(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n); await p.waitForTimeout(12); } await p.mouse.up({ button }); };
  const T = {
    拉远_左下: async () => { await go({ dist: 60000, tilt: .8, h: 300 }); await measure('拉远 光标左下', () => wheel(W * .3, H * .8, 40, 100)); },
    拉远_中心: async () => { await go({ dist: 60000, tilt: .8, h: 300 }); await measure('拉远 光标中心', () => wheel(W / 2, H / 2, 40, 100)); },
    太空放大_下半部: async () => { await go({ dist: 2.2e7, tilt: 0, h: 0 }); await measure('太空放大 光标在地球下半部', () => wheel(W / 2, H * .65, 26, -100)); },
    太空放大_底部: async () => { await go({ dist: 9e6, tilt: 0, h: 0 }); await measure('太空放大 光标在屏幕底部', () => wheel(W * .55, H * .93, 24, -100)); },
    太空放大_时间轴上: async () => { await go({ dist: 9e6, tilt: 0, h: 0 }); await measure('太空放大 光标在时间轴上', () => wheel(W * .5, H * .955, 24, -100)); },
    太空放大_坐标上: async () => { await go({ dist: 9e6, tilt: 0, h: 0 }); await measure('太空放大 光标在坐标读数上', () => wheel(W * .09, H * .83, 24, -100)); },
    太空拖动: async () => { await go({ dist: 2.2e7, tilt: 0, h: 0 }); await measure('太空拖动', () => drag(W / 2, H / 2, W / 2 + 120, H / 2 + 30)); },
    太空旋转: async () => { await go({ dist: 2.2e7, tilt: 0, h: 0 }); await measure('太空右键旋转', () => drag(W / 2, H / 2, W / 2 + 200, H / 2 - 60, 'right')); },
    低空旋转: async () => { await go({ dist: 60000, tilt: .8, h: 300 }); await measure('低空右键旋转', () => drag(W / 2, H / 2, W / 2 + 200, H / 2 - 60, 'right')); },
  };
  const h0 = await p.evaluate(() => ({ ...dbg.rig.view() })); await p.evaluate(v => { window.home = v; const s = dbg.set; dbg.set = o => s({ ...home, ...Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) }); }, h0);
  for (const [k, f] of Object.entries(T)) if (!only || only.split(',').some(o => k.includes(o))) await f(); if (errs.length) console.log('错误', errs);
} finally { await b.close(); }
