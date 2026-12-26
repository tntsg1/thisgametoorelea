// 开始和结束一局游戏。游戏占用整个画面，结束后把画面还给地图。
import type { World } from '../../../contracts/world.ts';
import { toast2 } from './note.ts';
import { GAME_CSS, type Game } from './eng.ts';

let now: { dispose(): void } | undefined, css: HTMLStyleElement | undefined; export const playing = () => !!now;
const root = () => document.getElementById('ui')!;
export async function play(w: World, id: string): Promise<void> {
  stop(w); css ??= Object.assign(document.createElement('style'), { textContent: GAME_CSS }); if (!css.isConnected) document.head.append(css); root().classList.add('playing'); const quit = () => stop(w), again = () => { void play(w, id); };
  try {
    if (id === 'island') { const { Island } = await import('./island.ts'), g = new Island(w, quit, again); hold(w, g); await g.setup(); return; }
    if (id === 'zone') { const { Zone } = await import('./zone.ts'), g = new Zone(w, quit, again); hold(w, g); await g.setup(); return; }
    if (id === 'ideal') { const { Ideal } = await import('./ideal.ts'), g = new Ideal(w, quit, again); hold(w, g); await g.setup(); return; }
    if (id === 'five') { const { Five } = await import('./five.ts'), g = new Five(w, quit, again); hold(w, g); await g.setup(); return; }
    if (id === 'link') { const { Link } = await import('./link.ts'); now = new Link(quit); w.setStage({ render() { } }); (window as unknown as { game: unknown }).game = now; return; }
    stop(w); toast2('这款游戏还在制作');
  } catch (e) { console.error('游戏', id, e); stop(w); toast2('游戏没有启动成功，请再试一次'); }
}
const hold = (w: World, g: Game) => { now = g; w.setStage(g); (window as unknown as { game: unknown }).game = g; };
export function stop(w: World) { if (!now) { root().classList.remove('playing'); return; } const g = now; now = undefined; g.dispose(); w.setStage(undefined); root().classList.remove('playing'); }
