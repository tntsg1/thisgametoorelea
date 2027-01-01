// 地图上的钢铁之心号。它比一格城市能放的面数大得多，所以不进城市的分块，单独挂在天上：按镜头远近换四档精度，桨和雷达会转，烟囱冒烟。
import * as THREE from 'three';
import type { Mount, World, WorldModule } from '../../../contracts/world.ts';
import { STACK } from '../city/hulk.ts';
import { SHOW } from '../city/sites/luoye/plan.ts';
import { cityFx, cityMat } from '../index.ts';
import { lampPoints } from '../rift/lamps.ts';
import { berth, type Berth } from './fleet.ts';
import { Rig, build } from './rig.ts';

/** 离艇身多少米以内用第 3、2、1 档 */ const NEAR = [330, 760, 2100], FAR = 9e4;
let w: World, rig: Rig | undefined, pts: THREE.Material | undefined, mount: Mount | undefined, at: Berth | undefined, ch = -9, busy = -1, turn = 0, stop: AbortController | undefined, idle = 0; const smoked = new Set<Berth>();
function leave() { stop?.abort(); stop = undefined; busy = -1; turn++; mount?.dispose(); mount = undefined; rig?.dispose(); rig = undefined; at = undefined; }
function place(b: Berth) {
  const mat = cityMat(); if (!mat) return; at = b; pts ??= lampPoints(); rig = new Rig(w, mat, pts); rig.o.rotation.y = -b.a; const root = new THREE.Group(); root.add(rig.o); mount = w.mount(root, b.key, b.x, b.y(ch), b.z, { radius: 290, castShadow: true, minPx: 3 }); dress();
  // 烟囱：反应堆冷却风带出来的热气和备用柴油机的烟
  if (!smoked.has(b)) { smoked.add(b); const c = Math.cos(b.a), d = Math.sin(b.a), y = b.y(ch); cityFx()?.plumes(STACK.map(([s, h, t], i) => ({ x: b.x + s * c - t * d, y: y + h, z: b.z + s * d + t * c, r: 3, h: 74 + i % 2 * 34, c: [.2, .2, .205] as [number, number, number], k: .34 })), b.x, y, b.z, 420, b.from, b.to, b.key, true); }
}
/** 断翼、修翼、炸过的炮舱 */
function dress() { if (!rig || !at) return; const g = at.wing?.(ch); rig.state(g === 'gone', !!at.burnt?.(ch), ch >= 405); rig.right.visible = g !== 'gone'; rig.right.matrix.makeTranslation(0, g === 'hung' ? -.6 : 0, g === 'hung' ? 6.5 : 0); rig.right.matrixWorldNeedsUpdate = true; }
const mod: WorldModule = {
  id: 'ship', init(W) { w = W; },
  update(_w, dt) {
    if (ch !== w.chapter) { const was = ch; ch = w.chapter; const b = ch === SHOW ? undefined : berth(ch); if (b !== at || b && was >= 0 && b.y(was) !== b.y(ch)) leave(); else dress(); }
    const b = ch === SHOW ? undefined : berth(ch); if (!b) return; const p = w.site(b.key).toLocal(w.camera.pos), y = b.y(ch), c = Math.cos(b.a), d = Math.sin(b.a), X = p[0] - b.x, Z = p[2] - b.z, s = X * c + Z * d, t = -X * d + Z * c, D = Math.hypot(Math.max(0, Math.abs(s) - 245), Math.max(0, Math.abs(p[1] - y) - 45), Math.max(0, Math.abs(t) - 60));
    if (D > FAR) { if (rig && (idle += dt) > 20) leave(); return; } idle = 0; if (!rig) place(b); if (!rig) return;
    const k = (i: number) => NEAR[i] * (rig!.q >= 3 - i ? 1.15 : 1), want = D < k(0) ? 3 : D < k(1) ? 2 : D < k(2) ? 1 : 0;
    if (rig.has(want)) { rig.use(want); if (busy < 0 && rig.q >= 0) rig.drop(); } else if (busy !== want) { stop?.abort(); stop = new AbortController(); busy = want; const me = ++turn, r = rig; build(w, want, stop.signal).then(m => { if (me !== turn || r !== rig) return; r.take(want, m); busy = -1; }, () => { if (me === turn) busy = -1; }); }
    if (rig.q > 0) { const T = w.time, v = b.still?.(ch) ? 0 : 5.5; rig.engine((g, i) => [0, v ? g * (T * v + i * 1.3) : i * .7]); rig.spin(v ? T * 4 : .4, T * .9); }
  },
  trim(l) { if (l === 2) leave(); ch = l === 2 ? -9 : ch; }, stats(): Record<string, number> { return rig ? { 飞艇精度: rig.q } : {}; }, dispose() { leave(); pts?.dispose(); },
};
export default mod;
