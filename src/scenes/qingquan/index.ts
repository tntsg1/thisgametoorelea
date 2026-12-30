// 清泉市市中心样板会动的部分：外墙一百二十条车道上的磁悬浮汽车。只有战前（第 −1 章以前）有。楼和轨道在 src/scenes/city/sites/qingquan/core/。
import type { World, WorldModule } from '../../../contracts/world.ts';
import { LU } from '../../engine/lighting.ts';
import { O } from '../city/sites/qingquan/core/form.ts';
import type { Craft } from '../lixiang/craft.ts';
import { Traffic } from '../lixiang/fleet.ts';
import type { Fleet } from '../lixiang/routes.ts';

const KEY = 'qingquan:', SEE = 30000, REST = 20; let w: World, asked = false, idle = 0, gen = 0, cars: Traffic | undefined;
function shut() { gen++; asked = false; cars?.dispose(); cars = undefined; }
async function open() { asked = true; const g = gen; try { const y = w.groundAt(KEY, O[0], O[1]), q = await w.jobs.run<{ F: Fleet; crafts: Craft[] }>('scenes:corefleet', y, { priority: 4 }); if (g === gen) w.jobs.upload(() => { if (g === gen) cars = new Traffic(w, q.F, q.crafts, { key: KEY, deck: y, back: '1.,.38,.07', cap: [8, 20, 60, 8, 320], min: 70 }); }, 6); } catch (e) { console.error('清泉市车流', e); } }
const mod: WorldModule = {
  id: 'qingquan', init(q) { w = q; },
  update(_w, dt) {
    const p = w.site(KEY).toLocal(w.camera.pos), d = Number.isNaN(p[0]) ? Infinity : Math.hypot(p[0] - O[0], p[1], p[2] - O[1]); const on = d < SEE && w.chapter < -1; LU.uAmb.value.setScalar(0); if (on) { const c = w.site(KEY).toWorld(0, 0, 17000), g = w.camera.pos; LU.uBnc.value.set(c[0] - g[0], c[1] - g[1], c[2] - g[2], 24000); LU.uAmb.value.set(.017, .0158, .0178); } if (!on) { if (!asked) return; idle += dt; if (cars) cars.visible = false; if (idle > REST) shut(); return; }
    idle = 0; if (!asked) void open(); if (cars) { cars.visible = true; cars.update(p, Math.max(0, d - 900)); }
  },
  trim(l) { if (l > 1) shut(); }, stats: (): Record<string, number> => cars ? { 清泉市车流: cars.total, 清泉市近处的车: cars.shown } : {}, dispose: shut,
};
export default mod;
