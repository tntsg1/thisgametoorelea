// 展台连续切换 20 件，每件都要在画面中心真的画出模型；中途还插入没等完就换下一件的情况。没有浏览器的机器跳过。
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
const exe = [process.env.CHROME_PATH, '/opt/pw-browsers/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => p && existsSync(p));
const IDS = ['r_eva', 'tianting', 'w_gauss', 'f_crab', 'a_light', 'g_vm', 'w_lmg', 'f_deathclaw', 'v_kv2', 'r_pegasus', 'm_chips', 'w_rpg', 'f_slug', 'a_heavy', 'g_c2', 'i_blackbox'];
test('连续切换 20 件都画得出来', { skip: exe ? false : '没有找到浏览器', timeout: 280000 }, async () => {
  const need = createRequire(process.cwd() + '/package.json'), { build } = need('esbuild') as typeof import('esbuild'), { chromium } = need('playwright-core') as typeof import('playwright-core'); // 测试打包在临时目录里，从仓库根目录找依赖
  const js = (await build({ entryPoints: ['tools/stage.ts'], write: false, bundle: true, format: 'iife', target: 'chrome120', loader: { '.glsl': 'text' }, logLevel: 'error' })).outputFiles[0].text;
  const b = await chromium.launch({ headless: true, executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const p = await b.newPage({ viewport: { width: 320, height: 240 } }), errs: string[] = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); }); await p.setContent('<body style="margin:0"></body>'); await p.addScriptTag({ content: js });
    const all = await p.evaluate(() => (window as unknown as { ids: string[] }).ids), want = [...IDS.filter(i => all.includes(i)), ...all.filter(i => !IDS.includes(i))].slice(0, 17), seq = [...want, ...want.slice(0, 3)];
    const r = await p.evaluate(s => (window as unknown as { flip(s: string[], W: number, H: number): Promise<{ id: string; seen: number; fault: string; made: number }[]> }).flip(s, 320, 240), seq);
    assert.equal(r.length, 20); for (const q of r) { assert.equal(q.fault, '', `${q.id}：${q.fault}`); assert.ok(q.seen > .02, `${q.id} 画面中心只有 ${(q.seen * 100).toFixed(1)}% 的像素是模型`); } assert.deepEqual(errs, []);
    assert.equal(r.at(-1)!.made, r[16].made, '换回看过的展品时又重新编译了着色程序');
  } finally { await b.close(); }
});
test('先出粗版再换成品：镜头不动，不报错，不重新编译', { skip: exe ? false : '没有找到浏览器', timeout: 200000 }, async () => {
  const need = createRequire(process.cwd() + '/package.json'), { build } = need('esbuild') as typeof import('esbuild'), { chromium } = need('playwright-core') as typeof import('playwright-core');
  const js = (await build({ entryPoints: ['tools/stage.ts'], write: false, bundle: true, format: 'iife', target: 'chrome120', loader: { '.glsl': 'text' }, logLevel: 'error' })).outputFiles[0].text, b = await chromium.launch({ headless: true, executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const p = await b.newPage({ viewport: { width: 320, height: 240 } }), errs: string[] = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); }); await p.setContent('<body style="margin:0"></body>'); await p.addScriptTag({ content: js });
    for (const [id, steps, more] of [['f_deathclaw', 2, 0], /* 内部有成排的实例件，外形里没有 */ ['v_fk1', 3, 2]] as const) { const r = await p.evaluate(q => (window as unknown as { swap(q: string, W: number, H: number): Promise<{ rough: boolean; a: number; b: number; more: number; held: boolean; fault: string; said: string[] }> }).swap(q, 320, 240), id); assert.ok(r.rough, id + ' 没有先出粗版'); assert.ok(r.a > 500 && r.b > 500, `${id} 画了 ${r.a} 和 ${r.b} 个三角`); assert.equal(r.fault, ''); assert.ok(r.more <= more, `${id} 换几何时多编译了 ${r.more} 个着色程序`); assert.ok(r.held, id + ' 换几何时镜头动了'); assert.match(r.said[0], /生成外形/); assert.equal(r.said.at(-1), ''); assert.equal(r.said.filter(Boolean).length, steps); }
    assert.deepEqual(errs, []);
  } finally { await b.close(); }
});
