// 避难所模块。地下的设施（避难所、母巢、地铁、地下室）在地图上从外面拉近就能看进去：镜头对准入口并靠近时自动打开剖面，也可以从地点卡、搜索或楼层面板打开，同一时间只开一个。
// 地面上的楼不在地图上剖开，它们的内部在图鉴里看，见 gallery/hall.ts。
import type { World, WorldModule } from '../../contracts/world.ts';
import { atlas } from '../atlas/index.ts';
import { Panel } from './panel.ts';
import { open, SPECS, type Mode, type Shelter, prime } from './view.ts';
import views from './outside.json';

/** 地面上的楼（和船、桥）。避难所、母巢、地铁、希望镇、温室遗址这些在地下的不算 */ export const building = (id: string) => !!SPECS.find(q => q.id === id)?.tower;
/** 飞到外面看它的外观。没有位置时返回 false */
export function outside(w: World, id: string): boolean {
  if (!SPECS.some(q => q.id === id)) return false; const n = open(w, id); n.locate(); if (!n.site) return false; const [x, z] = n.spec.entry, v = (views as Record<string, number[]>)[id]; /* 离地多高、多远、俯角、朝向：tools/outside.mjs 挑的，前面没有别的楼挡着 */
  void w.flyTo(v ? { siteKey: n.site.key, x: n.cx, z: n.cz, y: v[0], distance: v[1], tilt: v[2], heading: v[3] } : { siteKey: n.site.key, x: n.cx + x, z: n.cz + z, distance: 420, tilt: 55 }); return true;
}

let all: Shelter[] = [], s: Shelter | undefined, panel: Panel, world: World, hold = 0, muted = false, dismissed = false, came = false, spin = 0, away = 0, trip = 0; /* 正在飞过去的次数：飞行途中镜头不对着楼，不能当成离开 */ const ms: number[] = [];
/** 视线中心落在地面上的位置（off 离入口，mid 离避难所正中：大的避难所入口在边上，只看入口会把正常的取景当成离开）和距离 */
function aim(s: Shelter): { off: number; mid?: number; dist: number } { const e = s.eye, f = world.camera.forward, b = s.site.basis(s.cx, s.cz), d = [0, 1, 2].map(i => f[0] * b[i * 3] + f[1] * b[i * 3 + 1] + f[2] * b[i * 3 + 2]); if (s.spec.tower) { const h = d[0] * d[0] + d[2] * d[2], t = h > 1e-6 ? -(e.x * d[0] + e.z * d[2]) / h : 1, k = t > 0 ? t : 0; return { off: t > 0 || Math.hypot(e.x, e.z) < s.spec.tower.a * 2 ? Math.hypot(e.x + d[0] * k, e.z + d[2] * k) : 9e7, dist: k }; } if (e.y <= 0 || d[1] > -.05) return { off: 1e9, dist: 1e9 }; const t = -e.y / d[1], q = s.spec.door?.rect, [x, z] = q ? [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2] : s.spec.entry; return { off: Math.hypot(e.x + d[0] * t - x, e.z + d[2] * t - z), mid: Math.hypot(e.x + d[0] * t, e.z + d[2] * t), dist: t }; }
/** 换到另一个避难所：先把上一个关掉，坑和测光都是全局的 */
function turn(n: Shelter) { if (s === n) return; if (s) { s.set('off'); for (let i = 0; i < 40; i++) s.update(.1); } s = n; hold = 0; dismissed = came = false; panel.use(n); }
/** room：这一层里的第几间房，镜头停在它跟前 */
export function show(id: string, m: Mode, fly = true, room?: number) { const n = open(world, id); if (!n.site) return; turn(n); n.set(m); came = false; dismissed = m === 'off'; if (!fly) return; const f = n.frame(m === 'off' ? 0 : panel.cover()), e = n.spec.entry, r = typeof m === 'number' && room !== undefined ? n.spec.rooms[m]?.[room] : undefined; if (panel.card()) f.distance *= Math.max(1, Math.min(1.5, .68 * innerWidth / (innerWidth - 392 - panel.card()))); /* 两边都有文字列时退远一点 */ if (r) { const a = f.heading * Math.PI / 180 - (n.spec.turn ?? 0), d = Math.min(f.distance, Math.max(26, Math.min(70, f.distance * .4))), q = .5 * panel.cover() * Math.tan(world.camera.fovY / 2) * d, up = f.y + world.groundAt(f.siteKey, f.x, f.z); f.distance = d; f.x = n.cx + r[1] - Math.cos(a) * q; f.z = n.cz + r[2] - Math.sin(a) * q; f.y = up - world.groundAt(f.siteKey, f.x, f.z); } const n0 = ++trip; void Promise.resolve(world.flyTo(m === 'off' ? { siteKey: f.siteKey, x: n.cx + e[0], z: n.cz + e[1], distance: 420, tilt: 55 } : f)).finally(() => { if (trip === n0) trip = 0; }); }
const mod: WorldModule & { readonly shelter?: Shelter; readonly shelters: Shelter[]; show: typeof show } = {
  id: 'vaults', show, get shelter() { return s; }, get shelters() { return all; },
  init(w) {
    setTimeout(() => void prime(w), 9000); world = w; all = SPECS.filter(q => !building(q.id)).map(q => open(w, q.id)); panel = new Panel(m => { if (s) show(s.spec.id, m); }); panel.attach(w); turn(all[0]);
    // arg：第几层或楼层名（如 主管）、all 或 off；前面可以带避难所编号，例如 “117:2”，不带就是 404
    w.on('open', o => { if (o.panel !== 'vault') return; const [a, b, c] = (o.arg ?? '').split(':'), id = b === undefined ? '404' : a, q = b ?? a, n = SPECS.find(v => v.id === id); if (n && !building(id)) show(id, q === 'all' || !q ? 'all' : q === 'off' ? 'off' : n.levels.find(l => l.tag === q)?.k ?? Math.max(1, Math.min(n.levels.length, +q || 1)), true, c === undefined ? undefined : +c); });
  },
  setChapter() { for (const q of all) q.locate(); },
  update(w, dt) {
    if (!all.length) return; // 引擎的帧循环先于模块初始化开始
    const t0 = performance.now();
    // 没有打开剖面时，每帧看一个避难所离镜头多远：近的接手，很远的把显存还回去
    const q = all[spin++ % all.length], dq = q.look(); if (q !== s && dq > (q.spec.tower ? 3000 : 9000)) q.unload(); if (s && q !== s && !q.spec.tower && s.mode === 'off' && !s.inside && dq < 2500 && dq < s.look()) turn(q);
    if (s?.site) {
      const T = s.spec.tower, reach = T ? Math.max(1500, T.top * 2.6) : 1500 * s.big, near = s.look(), a = near < Math.max(2500, reach) ? aim(s) : { off: 1e9, dist: 1e9 };
      if (s.mode === 'off') { if (a.off > 400 || a.dist > 1200 * s.big) dismissed = false; const [r, d] = s.spec.auto ?? [60, 350]; hold = !T && !dismissed && world.chapter > -2 /* 战前地面上的街区和公园才是主角，要看地下从左边那一列点 */ && a.off < r && a.dist < d ? hold + dt : 0; if (hold > .4) { hold = 0; came = true; s.set('all'); } if (near > 9000) s.unload(); }
      else { if (near < (T ? reach * .85 : 900 * s.big)) came = true; away = came && !trip && !s.inside && Math.min(a.off, a.mid ?? 1e9) > (T ? Math.max(260, Math.hypot(T.a, T.b) + 80) /* 占地大的厂区，看边上的一座也不算看向别处 */ + near * .35 : 420 * s.big) && a.dist < 1e8 ? away + dt : 0; if (came && !trip && near > reach || away > .5) { away = 0; s.set('off'); } }
      s.update(dt); const on = s.mode !== 'off' || !!s.inside; panel.update(on || !T && (s.big > 1 && s.spec.auto ? /* 盖在整座广场底下的大避难所：只有凑近入口才提示，不然看广场时一直占着屏幕 */ near < 900 && a.off < 60 && a.dist < 420 : near < 900 * s.big && a.off < 300 * s.big)); if (on !== muted) { muted = on; atlas.labels.mute = on ? 1 : 0; }
    }
    ms.push(performance.now() - t0); if (ms.length > 600) ms.shift(); void w;
  },
  stats() { const q = [...ms].sort((x, y) => x - y), g = (k: number) => +(q[q.length * k | 0] ?? 0).toFixed(3), i = s?.info; return { 避难所绘制: i?.绘制 ?? 0, 避难所三角: i?.画出三角 ?? 0, 避难所生成毫秒: i?.生成毫秒 ?? 0, 避难所显存兆: Math.round(all.reduce((v, x) => v + x.info.显存兆, 0)), 避难所p50: g(.5), 避难所p99: g(.99) }; },
  dispose() { for (const q of all) q.dispose(); },
};
export default mod;
