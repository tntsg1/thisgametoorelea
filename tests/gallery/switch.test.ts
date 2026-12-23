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
