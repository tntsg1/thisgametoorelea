// 不开浏览器、不用显卡看图鉴模型。打包 tools/model.ts 后在 Node 里直接跑，多件时按处理器核数分到几个进程。
//   node tools/model.mjs heart f_crab            正面、侧面、斜上方，第四格是剖面（没有剖切就画背面），写到 shots/model/<id>.png，并打印三角形数和绘制调用数
//   node tools/model.mjs --all --list            只数不画
//   可选：--views=0/5,90/5 自定义视角（水平角/俯角[/倍数]）  --cut 每格都剖开  --at=x,y,z --r=半径 只看一处  --px=620 每格边长  --by 列出各材质面数  --out=目录  --tag=后缀  --fast 不做抗锯齿  --jobs=进程数
import { build } from 'esbuild';
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { cpus } from 'node:os';
import { join, resolve } from 'node:path';
const dir = resolve('node_modules/.cache'), out = join(dir, `model-${process.pid}.mjs`); mkdirSync(dir, { recursive: true });
await build({ entryPoints: ['tools/model.ts'], outfile: out, bundle: true, platform: 'node', format: 'esm', target: 'node22', logLevel: 'error' });
const run = args => new Promise(done => { const p = spawn(process.execPath, [out, ...args]); let s = ''; p.stdout.on('data', d => { s += d; }); p.stderr.on('data', d => { s += d; }); p.on('close', code => done({ s, code })); });
let bad = 0; try {
  const a = process.argv.slice(2), opt = a.filter(x => x.startsWith('--') && x !== '--all'), all = a.includes('--all'), ids = all ? (await run(['--ids'])).s.trim().split('\n') : a.filter(x => !x.startsWith('--')), q = [...ids], n = Math.min(q.length, +(a.find(x => x.startsWith('--jobs='))?.slice(7) ?? cpus().length));
  await Promise.all(Array.from({ length: n }, async () => { while (q.length) { const { s, code } = await run([q.shift(), ...opt]); process.stdout.write(s); if (code) bad++; } }));
  if (ids.length > 1) console.log(`共 ${ids.length} 件，${bad} 件超限或出错`);
} finally { rmSync(out, { force: true }); }
process.exitCode = bad ? 1 : 0;
