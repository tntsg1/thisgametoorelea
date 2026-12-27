// 资料与标注模块。界面和避难所模块从这里取 atlas 对象。
import type { World, WorldModule } from '../../contracts/world.ts';
import { Areas, Borders } from './borders.ts';
import { attach, primary } from './data.ts';
import { Labels } from './labels.ts';
import { spot } from './places.ts';
import { Traffic } from './traffic.ts';

export const atlas = { labels: new Labels(), borders: new Borders(), areas: new Areas(), /** 铁路、公路、地铁、航线 */ traffic: new Traffic(), selected: undefined as string | undefined, private: false };
const pct = (a: number[], q: number) => { const s = [...a].sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, s.length * q | 0)].toFixed(3) : 0; };
let world: World;
const mod: WorldModule & { canvas: HTMLCanvasElement; atlas: typeof atlas } = {
  id: 'atlas', atlas, canvas: atlas.labels.canvas,
  async init(w) {
    world = w;
    const ui = document.getElementById('ui')!; ui.prepend(atlas.labels.canvas); atlas.labels.rebuild(w); atlas.labels.hidden = id => atlas.areas.shown(id); atlas.labels.traffic = atlas.traffic; atlas.traffic.init(w);
    w.jobs.upload(() => atlas.areas.init(w), -5); atlas.borders.init(w).catch(e => console.error('行省边界生成失败', e));
    w.on('select', id => { atlas.selected = id; atlas.labels.select(id); }); w.on('terrain', b => atlas.labels.settle(b));
    // 点标注选中，拖动不算
    const v = w.renderer.domElement; let down: [number, number] | undefined;
    v.addEventListener('pointerdown', e => { down = e.button === 0 ? [e.offsetX, e.offsetY] : undefined; });
    v.addEventListener('pointermove', e => { if (e.buttons) return; const h = atlas.labels.hit(e.offsetX, e.offsetY); if (h !== atlas.labels.hover) { atlas.labels.hover = h; v.style.cursor = h ? 'pointer' : ''; w.emit('hover', h); } });
    v.addEventListener('pointerup', e => { if (!down || Math.hypot(e.offsetX - down[0], e.offsetY - down[1]) > 4) return; const h = atlas.labels.hit(e.offsetX, e.offsetY) ?? w.pick(e.offsetX, e.offsetY)?.id; if (h && (spot(primary(h), w.chapter) || w.skyBody(primary(h)))) w.emit('select', primary(h)); else if (atlas.selected) w.emit('select', undefined); });
    // 有私有资料就换成完整版
    const p = await w.assets.json<Parameters<typeof attach>[0]>('private/data.json'); atlas.private = attach(p); if (atlas.private) w.emit('open', { panel: 'private' });
  },
  setChapter(ch) { atlas.labels.rebuild(world, ch); },
  update(w, dt) { atlas.areas.update(w, dt); atlas.borders.update(w, dt); if (atlas.traffic.update(w, dt)) atlas.labels.touch(); atlas.labels.grid = atlas.borders.grid; atlas.labels.update(w, dt); },
  stats() { const m = atlas.labels.ms; return { 标注候选: atlas.labels.items.length, 标注显示: atlas.labels.drawn, 标注p50: pct(m, .5), 标注p99: pct(m, .99), 边界点: atlas.borders.info.points, 边界生成毫秒: atlas.borders.info.ms }; },
};
export default mod;
