import type { WorldModule } from '../../contracts/world.ts';
import { Fx, sporeTree } from './city/fx.ts';
import { CENTER, SITE } from './city/plan.ts';
import { CityStream } from './city/stream.ts';
let city: CityStream | undefined, fx: Fx | undefined;
const mod: WorldModule = {
  id: 'scenes',
  init(w) {
    city = new CityStream(w); fx = new Fx(w); const g = (x: number, z: number) => w.groundAt(SITE, x, z);
    fx.cloud(sporeTree(), CENTER[0], g(CENTER[0], CENTER[1]), CENTER[1], 7600, [.20, .215, .17], [.56, .55, .47], 1, 640); // 第 640 章母巢被消灭，云散去
    fx.plumes([[-10204, 9445, 57, 210], [-10160, 9400, 52, 170], [-10250, 9300, 48, 150]].map(([x, z, h, H]) => ({ x, y: g(x, z) + h, z, r: 6, h: H, c: [.34, .335, .33] as [number, number, number], k: .5 })), -10200, g(-10200, 9400), 9400, 620);
  },
  update(_w, dt) { city?.update(dt); fx?.update(dt); }, setChapter(ch) { city?.setChapter(ch); }, stats: () => city?.stats() ?? {}, dispose() { city?.dispose(); fx?.dispose(); city = fx = undefined; },
};
export default mod;
