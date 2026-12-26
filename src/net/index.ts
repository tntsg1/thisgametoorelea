// 端点云：地图里的内置浏览器。emit('open', { panel: 'net', arg: '站名/路径' }) 打开。
import type { World, WorldModule } from '../../contracts/world.ts';
import { me, save, mail, setWorld } from './core.ts';
import { shell, type Shell } from './shell.ts';
import { SITES } from './sites/index.ts';
import { play, playing } from './games/index.ts';
import { went } from './mine.ts';

let S: Shell | undefined, seen = 0, prev = 0, clock = 0;
const step = (t: number, dt: number) => { if (!S?.on || playing()) return; S.tick(t); S.frame(dt); };
/** 展厅开着时主循环只更新图鉴，不会叫到这里；这时自己接着画，页面里的图表才不会停 */
const spare = (now: number) => { requestAnimationFrame(spare); const dt = Math.min(.05, (now - prev) / 1000); prev = now; if (S?.on && now - seen > 60) step(clock += dt, dt); };
const mod: WorldModule = {
  id: 'net',
  init(world: World) {
    setWorld(world); let ch = world.chapter;
    const get = () => { if (!S) { S = shell(world, SITES, id => void play(world, id)); requestAnimationFrame(spare); } return S; };
    world.on('open', e => { if (e.panel !== 'net') return; if (!me.seen) { me.seen = 1; mail({ from: '端点集团 用户服务', title: '欢迎连接端点云', ch: 1, body: ['您现在用的是访客身份，可以浏览所有公开站点，也可以在广场发言。', '账户里有 50,000 Cr 的体验额度，能用来买东西、玩游戏、交易股票。额度只存在这台设备上，用完可以到市民中心再领。', '如果打算长住，请到市民中心办一张访客证。'], go: ['去市民中心', '市民中心'] }); save(); } const s = get(); s.on && !e.arg ? s.hide() : s.open(e.arg); });
    world.on('select', id => went(id));
    world.on('chapter', c => { const d = Math.floor(c) !== Math.floor(ch); ch = c; if (d && S?.on && !playing()) S.redraw(); });
  },
  update(w, dt) { seen = performance.now(); step(clock = w.time, dt); },
};
export default mod;
