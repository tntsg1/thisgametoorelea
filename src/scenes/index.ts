import type { WorldModule } from '../../contracts/world.ts';
import { MAT, lin } from '../shared/style.ts';
import { Fx, lowCloud, sporeTree } from './city/fx.ts';
import { CENTER, SITE } from './city/plan.ts';
import { STACKS } from './city/places.ts';
import { CityStream } from './city/stream.ts';
const blend = (a: string, b: string, t: number, k = 1) => { const p = lin(a), q = lin(b); return p.map((v, i) => (v + (q[i] - v) * t) * k) as [number, number, number]; }, smoke = blend(MAT.concrete, MAT.graphite, .15, 1.2);
let city: CityStream | undefined, fx: Fx | undefined;
const mod: WorldModule = {
  id: 'scenes',
  init(w) {
    city = new CityStream(w); fx = new Fx(w); const g = (x: number, z: number) => w.groundAt(SITE, x, z);
    fx.cloud(sporeTree(), CENTER[0], g(CENTER[0], CENTER[1]), CENTER[1], 7600, blend(MAT.graphite, MAT.fleshDark, .45, 1.3), blend(MAT.concrete, MAT.soil, .45, .8), 1, 640); // 第 640 章母巢被消灭，云散去
    fx.cloud(lowCloud(), CENTER[0], g(CENTER[0], CENTER[1]), CENTER[1], 19500, blend(MAT.alloy, MAT.ceramic, .5), blend(MAT.ceramic, MAT.ceramic, 0, 1.15), 1, 1e9, .17);
    fx.plumes(STACKS.filter(q => q[3]).map(([x, z, h], i) => [x, z, h, 130 + i * 47 % 110]).map(([x, z, h, H]) => ({ x, y: g(x, z) + h, z, r: 6, h: H, c: smoke, k: .5 })), -10200, g(-10200, 9400), 9400, 1900);
  },
  update(_w, dt) { city?.update(dt); fx?.update(dt); }, setChapter(ch) { city?.setChapter(ch); }, stats: () => city?.stats() ?? {}, dispose() { city?.dispose(); fx?.dispose(); city = fx = undefined; },
};
export default mod;
