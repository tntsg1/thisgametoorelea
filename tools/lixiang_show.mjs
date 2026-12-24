// 理事会大厦银幕上按章节放的画面（第 500 章的战争胜利影像、第 514 章的炸鸡店开业广告、第 1061 章的首航）。
// 飞艇、坦克、动力装甲、猎户号都是图鉴里自己的模型，炸鸡用距离场现画，没有外部素材。
//   node tools/lixiang_show.mjs [画面名 …]      每幅 1024×2048 的 PNG 写到 shots/show/<名>.png，看过以后再压
//   node tools/lixiang_show.mjs --pack          把看过的 PNG 缩小一半，拼成 assets/tex/lixiang_show_<章>.webp。第 863 章的 hearing.png 是用 tools/vault.mjs 从理事会大厦的会场里拍的：mode 4、eye [-26,1229.5,-6]、look [2,1238.5,-52]、fov 54、21 点
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
/** 每个文件里从左到右放哪几幅 */
const PACK = { 500: ['fleet', 'stand'], 514: ['chicken'], 863: ['hearing'], 1061: ['cargo'] }, args = process.argv.slice(2), ids = args.filter(a => !a.startsWith('--')); mkdirSync('shots/show', { recursive: true });
if (args.includes('--pack')) {
  for (const [ch, l] of Object.entries(PACK)) { execFileSync('python3', ['-c', `import sys\nfrom PIL import Image\nL=[Image.open('shots/show/%s.png'%n).convert('RGB').resize((512,1024),Image.LANCZOS) for n in sys.argv[2:]]\no=Image.new('RGB',(512*len(L),1024))\nfor i,m in enumerate(L):o.paste(m,(512*i,0))\no.save(sys.argv[1],quality=84,method=6)`, `assets/tex/lixiang_show_${ch}.webp`, ...l]); console.log(ch, l.join(' ')); } process.exit(0);
}
const js = (await build({ entryPoints: ['tools/lixiang_show.ts'], write: false, bundle: true, format: 'iife', target: 'chrome120', loader: { '.glsl': 'text' }, logLevel: 'error' })).outputFiles[0].text, exe = '/opt/pw-browsers/chromium';
const b = await chromium.launch({ headless: true, executablePath: existsSync(exe) ? exe : undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-gpu-watchdog'] });
try {
  const p = await b.newPage(); p.setDefaultTimeout(900000); p.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 1200))); p.on('pageerror', e => console.log(String(e).slice(0, 600))); await p.goto('about:blank'); await p.addScriptTag({ content: js });
  for (const n of ids.length ? ids : await p.evaluate(() => window.names)) { const o = await p.evaluate(q => window.draw(q), n); writeFileSync(`shots/show/${n}.png`, Buffer.from(o.u.split(',')[1], 'base64')); console.log(n, o.ms, '毫秒', o.e ? '图形错误 ' + o.e : ''); }
} finally { await b.close(); }
