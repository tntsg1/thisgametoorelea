// 理想城的空中部分：楼面上的全息屏、按固定轨道巡航的飞行器、货运无人机、楼间列车（420、421）。楼房、道路和致远号由城市引擎画，见 src/scenes/city/sites/lixiang/。
// 镜头进到九十公里内才加载，离开二十秒后全部释放。
import type { World, WorldModule } from '../../../contracts/world.ts';
import { DECK, edge } from '../city/sites/lixiang/plan.ts';
import { KEY, type Holo } from './holo.ts';
import { Screens } from './screens.ts';

const SEE = 90000, REST = 20;
let w: World, idle = 0, busy = false, live = false, gen = 0, screens: Screens | undefined;
function shut() { gen++; live = busy = false; screens?.dispose(); screens = undefined; }
async function open() {
  const g = ++gen; busy = true; try {
    const [h, t, a] = await Promise.all([w.jobs.run<Holo>('scenes:lixiangholo', 0, { priority: 6 }), w.jobs.run<Uint8Array>('scenes:lixiangtype', 0, { priority: 6 }), w.assets.image('assets/tex/lixiang_ads.webp')]); if (g !== gen) return; w.jobs.upload(() => { if (g !== gen) return; screens = new Screens(w, h, t, a); live = true; busy = false; }, 6);
  } catch (e) { if (g === gen) { live = true; busy = false; } console.error('理想城全息屏', e); }
}
const mod: WorldModule = {
  id: 'lixiang', init(q) { w = q; },
  update(_w, dt) {
    const p = w.site(KEY).toLocal(w.camera.pos), far = Number.isNaN(p[0]) ? Infinity : Math.hypot(p[0], p[1], p[2]); if (far > SEE) { if (!live && !busy) return; idle += dt; if (screens) screens.visible = false; if (idle > REST) shut(); return; } idle = 0; if (!live && !busy) void open(); if (!screens) return;
    screens.visible = true; screens.update(Math.hypot(Math.max(0, edge(p[0], p[2])), Math.max(0, p[1] - DECK - 1250)));
  },
  trim(l) { if (l > 1) shut(); },
  stats: (): Record<string, number> => screens ? { 理想城屏: screens.total, 理想城屏画: screens.shown, 理想城屏MB: Math.round(screens.bytes / 1e5) / 10 } : {}, dispose: shut,
};
export default mod;
