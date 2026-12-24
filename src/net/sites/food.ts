// 外卖站：页面里放一台手机，手机里是“饱了么”
import type { Site } from '../core.ts';
import { Takeout } from '../takeout/app.ts';
export const food: Site = { id: 'food', name: '外卖', alias: ['饱了么', '点餐', '吃饭'], desc: '饱了么，无人机送到窗台', group: '生活', page: (p, c) => { const a = new Takeout(c, p); return { title: '饱了么', el: a.el, scene: [a.hero, a.look], stick: true, frame: () => a.frame(), tick: () => a.tick() }; } };
