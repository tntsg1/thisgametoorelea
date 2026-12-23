// 每个后台线程和主页面各占多少脚本内存。--gc=1 时先回收垃圾再量，得到真正被占住的部分。
import { chromium } from 'playwright-core';
const arg = (n, d) => { const a = process.argv.find(x => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const b = await chromium.launch({ headless: true, channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage({ viewport: { width: 2000, height: 712 }, reducedMotion: 'reduce' }), c = await p.context().newCDPSession(p), W = new Map(), wait = new Map(); let id = 0;
  c.on('Target.attachedToTarget', e => { if (e.targetInfo.type === 'worker') W.set(e.sessionId, W.size); }); c.on('Target.receivedMessageFromTarget', e => { const m = JSON.parse(e.message); wait.get(m.id)?.(m.result); });
  const ask = (s, method, params = {}) => new Promise(ok => { const i = ++id; wait.set(i, ok); void c.send('Target.sendMessageToTarget', { sessionId: s, message: JSON.stringify({ id: i, method, params }) }); setTimeout(() => ok(undefined), 8000); });
  await c.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: false });
  await p.goto(arg('url', 'http://localhost:5180/')); await p.waitForFunction(() => window.world && window.dbg && !document.getElementById('boot'), null, { timeout: 90000 });
  const show = async (n, gc) => { const mb = v => (v / 1048576).toFixed(0), h = r => r ? `${mb(r.usedSize)}+外部${mb(r.backingStorageSize ?? 0)}(占${mb(r.totalSize)})` : '忙'; if (gc) { await c.send('HeapProfiler.collectGarbage'); for (const s of W.keys()) await ask(s, 'HeapProfiler.collectGarbage'); } const o = []; for (const [s, i] of W) o.push(`线程${i} ` + h(await ask(s, 'Runtime.getHeapUsage'))); console.log(n, gc ? '回收后' : '', '主页面', h(await c.send('Runtime.getHeapUsage')), '|', o.join(' | ')); };
  await show('启动', false); await show('启动', true); await p.evaluate(s => (0, eval)(s), arg('js', '')); for (let i = 0; i < +arg('n', 5); i++) { await p.waitForTimeout(3000); await show(`${(i + 1) * 3} 秒`, false); } await show('结束', true);
  // --snap：给主页面拍内存快照，列出最大的二进制数据各被谁引用
  if (process.argv.includes('--snap')) {
    const o = []; c.on('HeapProfiler.addHeapSnapshotChunk', e => o.push(e.chunk)); await c.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false }); const S = JSON.parse(o.join('')), M = S.snapshot.meta, F = M.node_fields.length, N = S.nodes, E = S.edges, T = S.strings, cnt = N.length / F, sz = M.node_fields.indexOf('self_size'), ec = M.node_fields.indexOf('edge_count'), nm = M.node_fields.indexOf('name'), from = new Int32Array(cnt).fill(-1), via = new Int32Array(cnt), ty = M.edge_types[0]; o.length = 0;
    // 从根开始按层往外走，记下最短的引用路径
    const first = new Int32Array(cnt + 1); for (let i = 0, k = 0; i < cnt; i++) { first[i] = k; k += N[i * F + ec]; first[i + 1] = k; } const q = [0]; from[0] = 0; for (let h = 0; h < q.length; h++) { const i = q[h]; for (let k = first[i]; k < first[i + 1]; k++) { if (ty[E[k * 3]] === 'weak') continue; const j = E[k * 3 + 2] / F; if (from[j] < 0) { from[j] = i; via[j] = k; q.push(j); } } }
    const big = {}; for (let i = 0; i < cnt; i++) { const b = N[i * F + sz]; if (b < 3e4) continue; const w = []; for (let j = i, n = 0; j > 0 && n < 9; n++, j = from[j]) { if (from[j] < 0) { w.push('（无路径）'); break; } const k = via[j], t = ty[E[k * 3]], v = E[k * 3 + 1]; w.push(t === 'element' || t === 'hidden' ? '[]' : T[v]); } const key = T[N[i * F + nm]].slice(0, 24) + ' ← ' + w.join(' ← '); (big[key] ??= [0, 0])[0] += b; big[key][1]++; }
    console.log(Object.entries(big).sort((a, b) => b[1][0] - a[1][0]).slice(0, 30).map(([k, v]) => `${(v[0] / 1048576).toFixed(1)}MB ×${v[1]} ${k}`).join('\n'));
  }
  if (arg('held')) { await p.evaluate(await (await import('node:fs/promises')).readFile(arg('held'), 'utf8')); console.log(await p.evaluate(() => held())); }
  console.log(await p.evaluate(() => Object.entries(dbg.pool.cost).map(([k, v]) => `${k} ${v.n}次 平均${v.ms / v.n | 0}`).join('，')));
} finally { await b.close(); }
