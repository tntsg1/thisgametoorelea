// 启动顺序：引擎 → 资料 → 场景 → 界面。各模块只通过 contracts/world.ts 打交道。
import type { WorldModule } from '../../contracts/world.ts';
import { createWorld } from '../engine/index.ts';
import scenes from '../scenes/index.ts';
import atlas from '../atlas/index.ts';
import ui from '../ui/index.ts';
import vaults from '../vaults/index.ts';
import gallery from '../gallery/index.ts';
import space from '../space/index.ts';

const boot = document.getElementById('boot')!;
const modules: WorldModule[] = [scenes, atlas, vaults, gallery, space, ui];
(async () => { try {
  const world = await createWorld(document.getElementById('view') as HTMLCanvasElement, modules);
  (window as any).world = world; (window as any).modules = Object.fromEntries(modules.map(m => [m.id, m]));
  // 单个模块出错不影响其他模块
  for (const m of modules) try { await m.init(world); } catch (e) { console.error(`模块 ${m.id} 启动失败`, e); }
  world.emit('ready', undefined); boot.style.opacity = '0'; setTimeout(() => boot.remove(), 700);
} catch (e: any) { boot.textContent = '启动失败：' + (e?.message ?? e); console.error(e); } })();
export {};
