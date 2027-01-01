// 启动顺序：引擎 → 资料 → 场景 → 界面。各模块只通过 contracts/world.ts 打交道。
import type { WorldModule } from '../../contracts/world.ts';
import { createWorld } from '../engine/index.ts';
import scenes from '../scenes/index.ts';
import battle from '../scenes/battle/index.ts';
import ship from '../scenes/ship/index.ts';
import bugela from '../scenes/bugela/index.ts';
import lixiang from '../scenes/lixiang/index.ts';
import qingquan from '../scenes/qingquan/index.ts';
import yongdong from '../scenes/yongdong/index.ts';
import rift from '../scenes/rift/index.ts';
import atlas from '../atlas/index.ts';
import ui from '../ui/index.ts';
import audio from '../audio/index.ts';
import vaults from '../vaults/index.ts';
import gallery from '../gallery/index.ts';
import space from '../space/index.ts';
import net from '../net/index.ts';
import plans from '../plans/index.ts';
import { offer, play, prepare } from './intro.ts';

const boot = document.getElementById('boot')!; boot.insertAdjacentHTML('afterbegin', `<svg viewBox="-30 -30 60 60"><circle r="15" stroke-width="1.4"/>${Array.from({ length: 12 }, (_, i) => `<path d="M0 -17.5V-21.5" transform="rotate(${i * 30})" style="animation-delay:${(i * .1).toFixed(1)}s"/>`).join('')}</svg>`);
// 排查性能时可以关掉部分模块：地址末尾加 #off=scenes,atlas
const off = new URLSearchParams(location.hash.slice(1)).get('off')?.split(',') ?? [];
const modules: WorldModule[] = [scenes, rift, bugela, lixiang, qingquan, yongdong, ship, battle, atlas, vaults, gallery, space, ui, net, plans, audio].filter(m => !off.includes(m.id));
(async () => { try {
  const world = await createWorld(document.getElementById('view') as HTMLCanvasElement, modules);
  (window as any).world = world; (window as any).modules = Object.fromEntries(modules.map(m => [m.id, m]));
  // 单个模块出错不影响其他模块
  for (const m of modules) try { await m.init(world); performance.mark('模块 ' + m.id); } catch (e) { console.error(`模块 ${m.id} 启动失败`, e); }
  const first = await prepare(world); world.on('open', e => { if (e.panel === 'intro') void play(world); });
  world.emit('ready', undefined); if (first) void play(world, true); else offer(world); boot.style.opacity = '0'; boot.classList.add('open'); setTimeout(() => boot.remove(), 900);
} catch (e: any) { boot.textContent = '启动失败：' + (e?.message ?? e); console.error(e); } })();
export {};
