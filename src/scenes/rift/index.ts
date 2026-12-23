// 大裂谷：巨门、起源城、深渊、天然岩壁、合金大厅、能源储备剖面、圣盾。镜头进到一百七十公里内才开始加载，离开二十秒后全部释放。
import type { World, WorldModule } from '../../../contracts/world.ts';
import { BOX } from './energy.ts';
import { Panel } from './panel.ts';
import { SITE, WALL } from './plan.ts';
import { DOME, Shield } from './shield.ts';
import { Store } from './store.ts';
import { RiftStream } from './stream.ts';
import { KINDS, Wrecks } from './wrecks.ts';

let wrecks: Wrecks[] = [], s: RiftStream | undefined, store: Store | undefined, shield: Shield | undefined, panel: Panel | undefined, world: World, came = false; const ms: number[] = [];
/** 打开或关上剖面、圣盾；fly 为真时飞过去看 */
export function show(k: 'store' | 'shield' | 'off', on = true, fly = true) {
  if (!s || !store || !shield) return; if (k === 'off') { want = shield.want = false; return; }
  if (k === 'store') { want = on; if (on) shield.want = false; } else { shield.want = on; if (on) want = false; } came = false; if (!on || !fly) return;
  // 飞行目标的高度从地面算起，这里按海拔换算
  const go = (x: number, z: number, y: number, distance: number, tilt: number, heading: number) => world.flyTo({ siteKey: SITE, x, z, y: y - world.groundAt(SITE, x, z), distance, tilt, heading });
  void (k === 'store' ? go((BOX[0] + BOX[3]) / 2, -800, 560, 900, 72, 0) : go(DOME.x, WALL + 260, 900, 7600, 68, 20));
}
let want = false;
const mod: WorldModule & { stream?: RiftStream; show: typeof show } = {
  id: 'rift', show,
  init(w) { world = w; s = mod.stream = new RiftStream(w); store = new Store(w, s); shield = new Shield(w); wrecks = KINDS.map(k => new Wrecks(w, k)); panel = new Panel(w, k => show(k, k === 'store' ? !want : !shield!.want)); w.on('open', o => { if (o.panel === 'rift') show(o.arg === 'store' || o.arg === 'shield' ? o.arg : 'off'); }); },
  update(_w, dt) {
    if (!s || !store || !shield) return; const t = performance.now(); s.update(dt); for (const q of wrecks) q.update(dt); const [x, y, z] = s.eye, d = Number.isNaN(x) ? Infinity : Math.hypot(x - 2600, y - 600, z);
    // 飞近过一次以后再离开，就自动关上
    if (d < 9000) came = true; else if (came && d > 16000) { came = false; want = shield.want = false; } store.set(want && s.open && d < 24000); shield.update(dt, s.open); panel?.update(d < 9000 || want || shield.want, want, shield.want); ms.push(performance.now() - t); if (ms.length > 600) ms.shift();
  },
  trim(l) { if (l) { want = shield!.want = false; store?.set(false); } s?.trim(l); for (const q of wrecks) q.trim(l); },
  stats() { const q = [...ms].sort((a, b) => a - b); return { ...(s?.stats() ?? {}), ...Object.assign({}, ...wrecks.map(q => q.stats())), 裂谷主线程p99: +(q[q.length * .99 | 0] ?? 0).toFixed(2) }; },
  dispose() { panel?.dispose(); store?.dispose(); shield?.dispose(); for (const q of wrecks) q.dispose(); wrecks = []; s?.dispose(); s = mod.stream = undefined; },
};
export default mod;
