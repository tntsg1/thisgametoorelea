// 卡顿来源：飞到一个地方，记录每一次超过阈值的停顿，并用 CPU 采样找出主线程当时在做什么。
//   node tools/stall.mjs --js="modules.vaults.show(4)" [--sec=40] [--min=60]
import { chromium } from 'playwright-core';
const arg = (n, d) => { const a = process.argv.find(x => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const b = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const E = []; const p = await b.newPage({ viewport: { width: 2000, height: 712 }, reducedMotion: 'reduce' }), c = await p.context().newCDPSession(p); p.on('console', m => { if (/LOST|OUT_OF|Shader Error/.test(m.text()) && E.length < 4) { E.push(1); console.log('页面：', m.text().slice(0, 160)); } }); await p.goto(arg('url', 'http://localhost:5180/')); await p.waitForFunction(() => window.world && window.dbg && !document.getElementById('boot'), null, { timeout: 90000 }); await p.waitForTimeout(+arg('warm', 2) * 1000);
  await p.evaluate(() => { window.S = []; let l = performance.now(); const f = t => { const n = performance.now(); if (n - l > 40) S.push([l, n - l]); l = n; requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 1000 }); await c.send('Profiler.start'); const t0 = await p.evaluate(() => performance.now()); await p.evaluate(s => (0, eval)(s), arg('js', '')); await p.waitForTimeout(+arg('sec', 40) * 1000);
  const { profile: P } = await c.send('Profiler.stop'), S = await p.evaluate(() => S), N = new Map(P.nodes.map(n => [n.id, n])), par = new Map(); for (const n of P.nodes) for (const k of n.children ?? []) par.set(k, n.id);
  const name = n => { const f = n.callFrame; return (f.functionName || '匿名') + ':' + f.lineNumber; }, path = id => { const a = []; for (let i = id; i && a.length < 9; i = par.get(i)) { const n = N.get(i); if (n) a.push(name(n)); } return a.join(' < '); };
  let t = P.startTime; const T = P.samples.map((s, i) => [(t += P.timeDeltas[i]) / 1000, s, P.timeDeltas[i] / 1000]), base = P.startTime / 1000 - t0; const big = S.filter(s => s[1] > +arg('min', 60)).sort((a, b) => a[0] - b[0]);
  const G = await p.evaluate(() => dbg.gate ? { log: dbg.gate.log, wait: dbg.gate.waiting, skip: dbg.gate.skipped } : undefined); if (G) console.log(`跳过绘制 ${G.skip} 次，还在编译 ${G.wait} 个；编译耗时 ${G.log.sort((a, b) => b.ms - a.ms).slice(0, 24).map(l => l.name + ' ' + l.ms).join('，')}`);
  console.log(`超过 40 毫秒的停顿 ${S.length} 次，共 ${(S.reduce((a, s) => a + s[1], 0) / 1000).toFixed(1)} 秒；超过 ${arg('min', 60)} 毫秒的 ${big.length} 次`);
  for (const [s, d] of big.slice(0, +arg('top', 40))) { const m = new Map(); for (const [q, id, dt] of T) if (q - base >= s && q - base <= s + d) m.set(id, (m.get(id) ?? 0) + dt); const g = [...m].sort((a, b) => b[1] - a[1]).slice(0, 3); console.log(`${((s - t0) / 1000).toFixed(1)} 秒 停 ${d.toFixed(0)} 毫秒`); for (const [id, v] of g) console.log(`     ${v.toFixed(0)}  ${path(id).slice(0, 330)}`); }
} finally { await b.close(); }
