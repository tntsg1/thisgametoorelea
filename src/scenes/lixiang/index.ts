// 理想城的空中部分：楼面全息屏、飞行器和无人机、楼间列车、虎鲸运输机、第 500 章的全息烟花。楼本身在 src/scenes/city/sites/lixiang/。
// 整个时间轴都在。离城 90 公里以外不加载，走远 20 秒后全部释放。
import type { World, WorldModule } from '../../../contracts/world.ts';
import { LU } from '../../engine/lighting.ts';
import { DECK, edge } from '../city/sites/lixiang/plan.ts';
import type { Craft } from './craft.ts';
import { Fireworks } from './fireworks.ts';
import { LIGHT, Traffic } from './fleet.ts';
import { KEY, type Holo } from './holo.ts';
import type { Pad } from './orca.ts';
import { Orcas } from './orcas.ts';
import { PARTS, type Fleet, type Route } from './routes.ts';
import { Rails } from './rails.ts';
import { Screens } from './screens.ts';
import { festive } from './shows.ts';

const SEE = 90000, REST = 20;
/** 全城都是白楼：阴影里有楼面反光。盖住整座城的圆，城中心坐标 */ const GLOW = [1500, -2800, 15500] as const; let heart: readonly number[] | undefined;
interface Part { visible: boolean; readonly bytes: number; dispose(): void }
let w: World, idle = 0, asked = false, gen = 0, screens: Screens | undefined, traffic: Traffic | undefined, rails: Rails | undefined, orcas: Orcas | undefined, works: Fireworks | undefined;
const parts = (): Part[] => [screens, traffic, rails, orcas, works].filter(q => !!q);
function shut() { gen++; asked = false; for (const p of parts()) p.dispose(); screens = traffic = rails = orcas = works = undefined; }
/** 各部分分头加载，先好的先出现 */
function open() {
  asked = true; const g = gen, load = async (name: string, f: () => Promise<() => void>) => { try { const done = await f(); if (g === gen) w.jobs.upload(() => { if (g === gen) done(); }, 6); } catch (e) { console.error('理想城：' + name, e); } };
  void load('全息屏', async () => { const [h, t, a] = await Promise.all([w.jobs.run<Holo>('scenes:lixiangholo', 0, { priority: 6 }), w.jobs.run<Uint8Array>('scenes:lixiangtype', 0, { priority: 6 }), w.assets.image('assets/tex/lixiang_ads.webp')]); return () => { screens = new Screens(w, h, t, a); }; });
  void load('飞行器', async () => { const r = await Promise.all(Array.from({ length: PARTS + 1 }, (_, k) => w.jobs.run<Route[]>('scenes:lixiangroutes', k, { priority: 5 }))), q = await w.jobs.run<{ F: Fleet; crafts: Craft[] }>('scenes:lixiangfleet', r, { priority: 5 }); return () => { traffic = new Traffic(w, q.F, q.crafts); rails = new Rails(w, q.F, traffic.path); }; });
  void load('虎鲸', async () => { const q = await w.jobs.run<{ pads: Pad[]; craft: Craft }>('scenes:lixiangorca', 0, { priority: 4 }); return () => { orcas = new Orcas(w, q.pads, q.craft, LIGHT); }; });
}
const mod: WorldModule = {
  id: 'lixiang', init(q) { w = q; },
  update(_w, dt) {
    const c = heart ??= w.site(KEY).toWorld(GLOW[0], 0, GLOW[1]), g = w.camera.pos; LU.uBnc.value.set(c[0] - g[0], c[1] - g[1], c[2] - g[2], GLOW[2]);
    const p = w.site(KEY).toLocal(g), far = Number.isNaN(p[0]) ? Infinity : Math.hypot(p[0], p[1], p[2]); if (far > SEE) { if (!asked) return; idle += dt; for (const q of parts()) q.visible = false; if (idle > REST) shut(); return; }
    idle = 0; if (!asked) open(); const near = Math.hypot(Math.max(0, edge(p[0], p[2])), Math.max(0, p[1] - DECK - 1250)); for (const q of parts()) q.visible = true; screens?.update(near); traffic?.update(p, near); rails?.update(p); orcas?.update(p); if (!works && festive(w.chapter)) works = new Fireworks(w); works?.update(near);
  },
  trim(l) { if (l > 1) shut(); },
  stats: (): Record<string, number> => ({ ...screens && { 理想城屏: screens.total, 理想城屏画: screens.shown }, ...traffic && { 理想城飞行器: traffic.total, 理想城近处: traffic.shown }, ...rails && { 理想城轨道: rails.shown }, ...orcas && { 理想城虎鲸: orcas.shown }, ...works?.shown && { 理想城烟花: works.shown }, ...asked && { 理想城空中MB: Math.round(parts().reduce((s, q) => s + q.bytes, 0) / 1e5) / 10 } }), dispose: shut,
};
export default mod;
