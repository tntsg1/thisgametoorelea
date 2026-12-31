// 清泉市战前新城里会动的部分：市中心样板外墙一百二十条车道上的磁悬浮汽车，和全城的车流、列车、无人机。只有战前（第 −1 章以前）有。楼和轨道在 src/scenes/city/sites/qingquan/ 的 core/ 和 new/。
import type { World, WorldModule } from '../../../contracts/world.ts';
import { LU } from '../../engine/lighting.ts';
import { CENTER } from '../city/plan.ts';
import { O } from '../city/sites/qingquan/core/form.ts';
import type { Craft } from '../lixiang/craft.ts';
import { Traffic, type Town } from '../lixiang/fleet.ts';
import type { Fleet } from '../lixiang/routes.ts';

const KEY = 'qingquan:', REST = 20; let w: World;
/** 一支车队：离得近了向 Worker 要，走远二十秒后收掉 */
class Convoy {
  cars?: Traffic; private asked = false; private idle = 0; private gen = 0;
  constructor(private job: string, private at: [number, number], private see: number, /** 从多远开始算“在城里” */ private hull: number, private arg: (y: number) => unknown, private town: Omit<Town, 'key' | 'deck' | 'back'>) {}
  private async open() { this.asked = true; const g = this.gen; try { const y = w.groundAt(KEY, ...this.at), q = await w.jobs.run<{ F: Fleet; crafts: Craft[] }>(this.job, this.arg(y), { priority: 4 }); if (g === this.gen) w.jobs.upload(() => { if (g === this.gen) this.cars = new Traffic(w, q.F, q.crafts, { key: KEY, deck: y, back: '1.,.38,.07', ...this.town }); }, 6); } catch (e) { console.error('清泉市车流', e); } }
  shut() { this.gen++; this.asked = false; this.cars?.dispose(); this.cars = undefined; }
  /** 返回这一带看不看得到 */
  update(p: number[], dt: number): boolean {
    const d = Number.isNaN(p[0]) ? Infinity : Math.hypot(p[0] - this.at[0], p[1], p[2] - this.at[1]), on = d < this.see && w.chapter < -1; if (!on) { if (!this.asked) return false; this.idle += dt; if (this.cars) this.cars.visible = false; if (this.idle > REST) this.shut(); return false; }
    this.idle = 0; if (!this.asked) void this.open(); if (this.cars) { this.cars.visible = true; this.cars.update(p, Math.max(0, d - this.hull)); } return true;
  }
}
const core = new Convoy('scenes:corefleet', [O[0], O[1]], 30000, 900, y => y, { cap: [8, 20, 60, 8, 320], min: 70 }), sky = new Convoy('scenes:skyfleet', [CENTER[0], CENTER[1]], 52000, 13500, () => w.chapter, { cap: [8, 30, 60, 48, 420], min: 120, reach: 34000 });
const mod: WorldModule = {
  id: 'qingquan', init(q) { w = q; },
  update(_w, dt) {
    const p = w.site(KEY).toLocal(w.camera.pos), on = core.update(p, dt); sky.update(p, dt); LU.uAmb.value.setScalar(0); if (on) { const c = w.site(KEY).toWorld(0, 0, 17000), g = w.camera.pos; LU.uBnc.value.set(c[0] - g[0], c[1] - g[1], c[2] - g[2], 24000); LU.uAmb.value.set(.017, .0158, .0178); }
  },
  trim(l) { if (l > 1) { core.shut(); sky.shut(); } }, stats(): Record<string, number> { const o: Record<string, number> = {}; if (core.cars) { o.清泉市车流 = core.cars.total; o.清泉市近处的车 = core.cars.shown; } if (sky.cars) { o.新城车流 = sky.cars.total; o.新城近处的车 = sky.cars.shown; } return o; }, dispose() { core.shut(); sky.shut(); },
};
export default mod;
