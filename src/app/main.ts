// 启动顺序：引擎 → 资料 → 场景 → 界面。各模块只通过 contracts/world.ts 打交道。
import type { WorldModule } from '../../contracts/world.ts';
import { createWorld } from '../engine/index.ts';
import scenes from '../scenes/index.ts';
import atlas from '../atlas/index.ts';
import ui from '../ui/index.ts';
import vaults from '../vaults/index.ts';
import gallery from '../gallery/index.ts';
import space from '../space/index.ts';
import { gearPath } from '../shared/emblem.ts';

const boot = document.getElementById('boot')!; boot.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 120 120"><g><path d="${gearPath(60, 60, 56, 12, 9)}"/><circle cx="60" cy="60" r="33"/><path d="M60 27v66M27 60h66M36.7 36.7l46.6 46.6M83.3 36.7 36.7 83.3"/><circle cx="60" cy="60" r="13" class="c"/></g></svg>`);
const modules: WorldModule[] = [scenes, atlas, vaults, gallery, space, ui];
(async () => { try {
  const world = await createWorld(document.getElementById('view') as HTMLCanvasElement, modules);
  (window as any).world = world; (window as any).modules = Object.fromEntries(modules.map(m => [m.id, m]));
  // 单个模块出错不影响其他模块
  for (const m of modules) try { await m.init(world); } catch (e) { console.error(`模块 ${m.id} 启动失败`, e); }
  world.emit('ready', undefined); boot.style.opacity = '0'; boot.classList.add('open'); setTimeout(() => boot.remove(), 900);
} catch (e: any) { boot.textContent = '启动失败：' + (e?.message ?? e); console.error(e); } })();
export {};
