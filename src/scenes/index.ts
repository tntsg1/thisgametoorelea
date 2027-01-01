import type { WorldModule } from '../../contracts/world.ts';
import { MAT, lin } from '../shared/style.ts';
import { Fx, sporeTree } from './city/fx.ts';
import { CENTER, SITE } from './city/plan.ts';
import { STACKS } from './city/places.ts';
import { SITES } from './city/sites/index.ts';
import { CityStream } from './city/stream.ts';
import { LandStream } from './land/stream.ts';
import { Shanhu } from './shanhu/index.ts';
import { Deep } from './deep.ts';
import { WasteStream } from './waste/stream.ts';
import { Fine } from './fine/index.ts';
import { SAMPLE } from './city/sites/qingquan/east/plan.ts';
const blend = (a: string, b: string, t: number, k = 1) => { const p = lin(a), q = lin(b); return p.map((v, i) => (v + (q[i] - v) * t) * k) as [number, number, number]; }, smoke = blend(MAT.concrete, MAT.graphite, .15, 1.2), soot = blend(MAT.concrete, MAT.graphite, .75, .8);
let city: CityStream | undefined, land: LandStream | undefined, fx: Fx | undefined, shanhu: Shanhu | undefined, deep: Deep | undefined, waste: WasteStream | undefined, fine: Fine | undefined;
const mod: WorldModule = {
  id: 'scenes',
  init(w) {
    city = new CityStream(w); land = new LandStream(w, city.mat); shanhu = new Shanhu(w, city.mat); waste = new WasteStream(w, city.mat); fx = new Fx(w); deep = new Deep(w, fx); fine = SAMPLE ? new Fine(w) : undefined; const g = (x: number, z: number) => w.groundAt(SITE, x, z);
    fx.cloud(sporeTree(), CENTER[0], g(CENTER[0], CENTER[1]), CENTER[1], 11500, blend(MAT.concrete, MAT.olive, .6, 1.25), blend(MAT.concrete, MAT.olive, .4, 1.8), 1, 640); // 灰绿色（629）；第 640 章母巢被消灭，云散去
    fx.plumes(STACKS.filter(q => q[3]).map(([x, z, h], i) => [x, z, h, 130 + i * 47 % 110]).map(([x, z, h, H]) => ({ x, y: g(x, z) + h, z, r: 6, h: H, c: smoke, k: .5 })), -10200, g(-10200, 9400), 9400, 1900);
    fx.plumes([[4, 26], [-24, -2], [26, 4]].map(([x, z], i) => ({ x: 32 + x, y: g(32, 5530) + 152, z: 5530 + z, r: 5, h: 150 + i * 40, c: blend(MAT.graphite, MAT.soil, .2, .9), k: .75 })), 32, g(32, 5530) + 150, 5530, 260, 265, 266); // 第 265 章新时代数据中心 41 层炸开以后的浓烟
    fx.burn(SITES, w.chapter, [smoke, soot]);
  },
  update(_w, dt) { city?.update(dt); land?.update(dt); shanhu?.update(dt); fx?.update(dt); deep?.update(dt); waste?.update(dt); fine?.update(dt); }, setChapter(ch) { fine?.setChapter(ch); city?.setChapter(ch); land?.setChapter(ch); shanhu?.setChapter(ch); fx?.burn(SITES, ch, [smoke, soot]); deep?.setChapter(ch); }, trim(l) { city?.trim(l); land?.trim(l); waste?.trim(l); }, stats: () => ({ ...city?.stats(), ...land?.stats(), ...shanhu?.stats(), ...fine?.stats(), ...waste?.stats() }), dispose() { shanhu?.dispose(); city?.dispose(); land?.dispose(); fx?.dispose(); deep?.dispose(); waste?.dispose(); waste = undefined; city = land = fx = shanhu = deep = undefined; },
};
/** 城市那一套材质：天上的升降舱和空间站也用它，贴图不再占一份 */
export const cityMat = () => city?.mat;
/** 烟和云雾，飞艇的烟囱也用它 */
export const cityFx = () => fx;
export default mod;
