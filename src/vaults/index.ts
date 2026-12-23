// 避难所模块。镜头对准入口并靠近时自动打开剖面；也可以从地点卡、搜索或楼层面板打开。
import type { World, WorldModule } from '../../contracts/world.ts';
import { atlas } from '../atlas/index.ts';
import { Panel } from './panel.ts';
import { ENTRY } from './v404.ts';
import { Shelter, type Mode } from './view.ts';

let s: Shelter, panel: Panel, world: World, hold = 0, muted = false, dismissed = false, came = false; const ms: number[] = [];
/** 视线中心落在地面上的位置（相对避难所中心）和距离 */
function aim(): { off: number; dist: number } { const e = s.eye, f = world.camera.forward, b = s.site.basis(s.cx, s.cz), d = [0, 1, 2].map(i => f[0] * b[i * 3] + f[1] * b[i * 3 + 1] + f[2] * b[i * 3 + 2]); if (e.y <= 0 || d[1] > -.05) return { off: 1e9, dist: 1e9 }; const t = -e.y / d[1]; return { off: Math.hypot(e.x + d[0] * t - ENTRY[0], e.z + d[2] * t - ENTRY[1]), dist: t }; }
export function show(m: Mode, fly = true) { s.set(m); came = false; dismissed = m === 'off'; if (!fly) return; const f = s.frame(); void world.flyTo(m === 'off' ? { siteKey: f.siteKey, x: s.cx + ENTRY[0], z: s.cz + ENTRY[1], distance: 420, tilt: 55 } : f); }
const mod: WorldModule & { shelter?: Shelter; show: typeof show } = {
  id: 'vaults', show,
  init(w) {
    world = w; s = mod.shelter = new Shelter(w); panel = new Panel(s, m => show(m)); panel.attach(w);
    w.on('open', o => { if (o.panel === 'vault') show(o.arg === 'all' || !o.arg ? 'all' : o.arg === 'off' ? 'off' : Math.max(1, Math.min(7, +o.arg || 1))); });
  },
  setChapter() { s?.locate(); },
  update(w, dt) {
    if (!s) return; // 引擎的帧循环先于模块初始化开始
    const t0 = performance.now(), near = Math.hypot(s.eye.x, s.eye.y, s.eye.z), a = near < 2500 ? aim() : { off: 1e9, dist: 1e9 };
    if (s.mode === 'off') { if (a.off > 400 || a.dist > 1200) dismissed = false; hold = !dismissed && a.off < 60 && a.dist < 350 ? hold + dt : 0; if (hold > .4) { hold = 0; came = true; s.set('all'); } }
    else { if (near < 900) came = true; if (came && near > 1500) s.set('off'); }
    s.update(dt); const on = s.mode !== 'off' || !!s.inside; panel.update(on || near < 900); if (on !== muted) { muted = on; atlas.labels.mute = on ? 1 : 0; }
    ms.push(performance.now() - t0); if (ms.length > 600) ms.shift(); void w;
  },
  stats() { const q = [...ms].sort((x, y) => x - y), g = (k: number) => +(q[q.length * k | 0] ?? 0).toFixed(3); return { 避难所绘制: s?.info.绘制 ?? 0, 避难所三角: s?.info.三角 ?? 0, 避难所生成毫秒: s?.info.生成毫秒 ?? 0, 避难所p50: g(.5), 避难所p99: g(.99) }; },
  dispose() { s?.dispose(); },
};
export default mod;
