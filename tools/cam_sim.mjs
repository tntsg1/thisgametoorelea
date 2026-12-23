// 镜头手感模拟：不开浏览器，按 60 帧重放滚轮和拖动，量出每帧转角、突变次数和光标偏差。
//   node tools/cam_sim.mjs [镜头源文件]
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { writeFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const src = resolve(process.argv.slice(2).find(a => !a.startsWith('--')) ?? 'src/engine/camera.ts').replace(/\\/g, '/'), root = resolve('.').replace(/\\/g, '/');
const out = await build({ stdin: { contents: `export * from '${src}';export * from '${root}/src/shared/geo.ts';export * from '${root}/src/shared/vec.ts';`, resolveDir: root, loader: 'ts' }, bundle: true, format: 'esm', write: false, logLevel: 'error' });
const f = join(await mkdtemp(join(tmpdir(), 'cam-')), 'c.mjs'); await writeFile(f, out.outputFiles[0].text); const { Rig, R, D2R, llToDir, dirToLL, len, sub, dot, norm } = await import(pathToFileURL(f).href);
const W = 2000, H = 712, ground = d => 300 + 900 * Math.max(0, Math.sin(d[0] * 900) * Math.sin(d[2] * 1100)) + 60 * Math.sin(d[1] * 31000), deg = x => x / D2R;
const scr = (r, p) => { const d = sub(p, r.pos), z = dot(d, r.F), t = Math.tan(r.fovY / 2); return z > 0 ? [(dot(d, r.right) / z / t / (r.w / r.h) + 1) / 2 * r.w, (1 - dot(d, r.Up) / z / t) / 2 * r.h] : [NaN, NaN]; };
/** 一次缩放：每 dtWheel 秒滚一格，共 n 格；返回每帧的地心转角、视线转角、离地高度变化率 */
function zoom(name, v, x, y, n, dir) {
  const r = new Rig({ ground }); r.w = W; r.h = H; r.set({ h: ground(v.dir), ...v }); r.collide(); let z = 0, zv = 0, g, sent = 0, t = 0; const dt = 1 / 60, rows = []; let u = norm(r.pos), F = [...r.F], a = Math.log(r.agl), zt = -9;
  while (t < 14 && (sent < n || Math.abs(z) > 1e-3)) { if (sent < n && t >= sent * .07) { if (r.drag ? !sent : !g || t - zt > .4) g = r.cast(r.ray(x, y)); zt = t; z = Math.max(-3.2, Math.min(3.2, z + dir * .23)); sent++; } let q; if (r.drag) { const o = 10.5, c = -zv + o * z, e = Math.exp(-o * dt), z1 = (z + c * dt) * e; q = z - z1; zv = -(c - o * (z + c * dt)) * e; z = z1; } else { q = z * (1 - Math.exp(-dt * 9)); z -= q; } r.zoom(Math.exp(q), g, x, y); r.collide(); t += dt;
    const nu = norm(r.pos), s = g ? scr(r, g) : [NaN, NaN], ang = Math.acos(Math.min(1, dot(u, nu))), turn = Math.acos(Math.min(1, dot(F, r.F))), al = Math.log(Math.max(1, r.agl)); rows.push({ t, ang: deg(ang), turn: deg(turn), da: al - a, q, off: Math.hypot(s[0] - x, s[1] - y), agl: r.agl }); u = nu; F = [...r.F]; a = al; }
  if (process.argv.includes('--trace')) console.log(name, rows.filter((_, i) => i % 8 === 0).map(q => `${(q.agl / 1e3).toFixed(0)}km ${q.ang.toFixed(2)}° 偏${q.off.toFixed(0)}`).join(' | '));
  // 突变：一帧的变化量比前后平均大得多
  const jump = k => { let c = 0, m = 0; for (let i = 2; i < rows.length - 2; i++) { const e = (rows[i - 1][k] + rows[i + 1][k]) / 2, d = Math.abs(rows[i][k] - e); if (d > Math.max(.15, Math.abs(e) * .6)) c++; m = Math.max(m, d); } return `${c} 次 最大 ${m.toFixed(2)}`; }, back = rows.filter(q => Math.abs(q.q) > .004 && q.da * q.q < 0).length, l = dirToLL(norm(r.pos));
  console.log(`${name}\n   高度 ${(rows[0].agl / 1e3).toFixed(1)} → ${(rows.at(-1).agl / 1e3).toFixed(1)} 公里  地球共转 ${rows.reduce((s, q) => s + q.ang, 0).toFixed(1)}°  单帧最大 ${Math.max(...rows.map(q => q.ang)).toFixed(2)}°  转动突变 ${jump('ang')}  视线突变 ${jump('turn')}  方向反了 ${back} 帧  终点 ${l.lat.toFixed(1)},${l.lon.toFixed(1)}`);
}
const Q = llToDir(109.6, 32.7); console.log(src.split('/').slice(-3).join('/'));
for (const [n, x, y] of [['中心', 1000, 356], ['左下', 500, 600], ['右下角', 1850, 690], ['上方', 1000, 90]]) zoom(`从 10 公里拉远到太空，光标在${n}`, { dir: Q, dist: 12000, heading: .3, tilt: .8 }, x, y, 46, 1);
for (const [n, x, y] of [['中心', 1000, 356], ['地球下半部', 1000, 480], ['地球边缘', 1150, 420], ['星空', 1500, 600]]) zoom(`从太空放大，光标在${n}`, { dir: Q, dist: 2.2e7, heading: 0, tilt: 0 }, x, y, 40, -1);
for (const [n, x, y] of [['下半屏', 1000, 620], ['左下角', 200, 690], ['上半屏', 1000, 120]]) for (const d of [4e5, 3e4]) zoom(`从 ${d / 1e3} 公里斜看放大，光标在${n}`, { dir: Q, dist: d, heading: .3, tilt: 1.05 }, x, y, 22, -1);
// 拖动灵敏度：抓住地球中心附近拖 200 像素，以及拖出地球边缘
for (const [n, x0, x1] of [['地球中间', 1000, 1100], ['拖到地球外', 1100, 1500], ['从边缘往里', 1165, 1000]]) { const r = new Rig({ ground }); r.w = W; r.h = H; r.set({ dir: Q, h: 300, dist: 2.2e7, heading: 0, tilt: 0 }); r.collide(); const h0 = r.cast(r.ray(x0, 356)), g = r.grab ? r.grab(x0, 356, h0) : h0; let u = norm(r.pos), m = 0, s = 0; const N = 40; for (let i = 1; i <= N; i++) { const x = x0 + (x1 - x0) * i / N, dx = (x1 - x0) / N; if (r.drag) r.drag(g, x, 356, dx, 0); else if (!g || !r.hold(g, x, 356)) { const k = Math.max(3, r.agl) * 2 / r.h; r.slide(-dx * k, 0); } const nu = norm(r.pos), a = deg(Math.acos(Math.min(1, dot(u, nu)))); m = Math.max(m, a / Math.abs(dx)); s += a; u = nu; } console.log(`拖动：${n}  共转 ${s.toFixed(1)}°  每像素最多 ${m.toFixed(2)}°`); }
