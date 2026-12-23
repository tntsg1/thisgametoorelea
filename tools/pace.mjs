// 图鉴打开一件要多久：node tools/pace.mjs tianting f_deathclaw …   [--offline=dist/某文件夹/废土地球.html] [--shot]
// 真的页面、真的后台线程和浏览器本地存储。每件报：点开到看见进度文字、看见外形、换成成品、灯光算完；然后回到地图再打开一次。云端没有显卡，只看先后和计算耗时，不能当真机的数字。
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
const a = process.argv.slice(2), opt = k => { const q = a.find(x => x === '--' + k || x.startsWith('--' + k + '=')); return q && (q.split('=')[1] ?? true); }, ids = a.filter(x => !x.startsWith('--')), off = opt('offline'), port = 5191, dir = mkdtempSync(join(tmpdir(), 'pace-'));
const exe = [process.env.CHROME_PATH, '/opt/pw-browsers/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => p && existsSync(p)), srv = off ? undefined : spawn(process.execPath, ['build/build.mjs', '--serve', '--port=' + port], { stdio: ['ignore', 'pipe', 'inherit'] }); if (srv) await new Promise(ok => srv.stdout.once('data', ok));
const url = off ? pathToFileURL(resolve(off)).href : `http://localhost:${port}/`, c = await chromium.launchPersistentContext(dir, { executablePath: exe, headless: true, viewport: { width: 640, height: 400 }, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  for (const turn of ['第一次', '关掉浏览器页再开']) {
    const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200))); p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 200)));
    await p.goto(url); await p.waitForFunction(() => window.world, null, { timeout: 120000 }); await p.waitForTimeout(turn === '第一次' ? 20000 : 12000);
    for (const id of ids) { const r = await p.evaluate(async id => { const T = [], t0 = performance.now(); let was = null; window.world.emit('open', { panel: 'gallery', arg: id }); while (performance.now() - t0 < 90000) { const w = document.querySelector('.stage .wait'), h = document.querySelector('.sheet h2'), s = document.querySelector('.stage') ? (w ? (w.classList.contains('low') ? '已显示，' : '') + w.textContent : document.querySelector('.stage .fold') ? '全部完成' : '') : ''; if (h && s && s !== was) { T.push(Math.round(performance.now() - t0) + ' ' + s); was = s; if (s === '全部完成') break; } await new Promise(q => setTimeout(q, 8)); } document.querySelector('.sheet .x')?.click(); while (document.querySelector('.stage')) await new Promise(q => setTimeout(q, 20)); const C = window.world.jobs.cost ?? {}; T.push('后台 ' + Object.entries(C).filter(([k]) => k.startsWith('gallery:')).map(([k, v]) => { const m = v.ms - (v.was ?? 0); v.was = v.ms; return m ? k.slice(8) + ' ' + Math.round(m) : ''; }).filter(Boolean).join('、') + ' 毫秒'); return T; }, id); console.log(turn, id, r.join(' → ')); await p.waitForTimeout(600); }
    if (errs.length) console.log('错误', errs.slice(0, 5)); await p.close();
  }
} finally { await c.close(); srv?.kill(); rmSync(dir, { recursive: true, force: true }); }
