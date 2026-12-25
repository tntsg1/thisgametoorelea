// 水下和海上的几处要在主线程做的东西：登记水下的大灯，重力井开机时天上掉下来的火流和落水的水汽。灯摆在哪里写在各自场地里。
import type { SeaGroup, SeaLamp, World } from '../../contracts/world.ts';
import type { Fx } from './city/fx.ts';
import * as kaocha from './city/sites/kaocha/index.ts';
import * as leiqu from './city/sites/leiqu/index.ts';
import * as zhongli from './city/sites/zhongli/index.ts';
import { SPLASHES, Starfall } from './starfall.ts';

interface Set1 { key: string; y: number; lamps: SeaLamp[]; from?: number; to?: number }
const { REAC, R, N } = zhongli, SETS: Set1[] = [
  { key: kaocha.SITE, y: kaocha.LAMP_Y, lamps: kaocha.LAMPS },
  // 铺管道的焊接无人艇：焊枪的弧光和艇头灯。热液口底下透出来的暗红
  { key: leiqu.SITE, y: 0, from: leiqu.T.pipe, to: leiqu.T.flow, lamps: leiqu.WELDS.map(([x, z]) => ({ x, y: leiqu.bed(x, z) + 2.4, z, r: .35, I: 60, c: [.62, .82, 1] })) },
  { key: leiqu.SITE, y: 0, lamps: leiqu.VENTS.map(([x, z, h]) => ({ x: x + 1.5, y: leiqu.bed(x, z) + h * .3, z: z + 3, r: 2.6, I: 9, c: [1, .34, .1] })) },
  // 重力井：开机时底座环在水面上发亮，海底的阵列也亮
  { key: zhongli.SITE, y: 0, from: zhongli.T.on, to: zhongli.T.off, lamps: [{ x: 0, y: zhongli.bed(0, 0) + 10, z: 0, r: 20, I: 2600, c: [.36, .72, 1] }, ...Array.from({ length: 5 }, (_, i): SeaLamp => ({ x: Math.cos(i * 1.2566) * 96, y: 2, z: Math.sin(i * 1.2566) * 96, r: 14, I: 900, c: [.4, .78, 1] }))] },
  { key: zhongli.SITE, y: 0, from: zhongli.T.done, lamps: [{ x: REAC[0], y: -20, z: REAC[1], r: 10, I: 260, c: [1, .86, .62] }, ...[1, 4, 7].map((i): SeaLamp => ({ x: Math.cos((i + .5) / N * 6.28318) * R, y: -20, z: Math.sin((i + .5) / N * 6.28318) * R, r: 6, I: 160, c: [.8, .92, 1] }))] },
];
export class Deep {
  private g: [Set1, SeaGroup][]; private fall: Starfall;
  constructor(w: World, fx: Fx) {
    this.g = SETS.map(s => [s, w.seaLights(s.lamps, s.key, 0, s.y, 0)]); this.fall = new Starfall(w, zhongli.SITE, zhongli.T.on, zhongli.T.off);
    fx.plumes(SPLASHES.map(([x, z, h, k]) => ({ x, y: -(x * x + z * z) / 12742e3, z, r: 1, h, c: [.93, .95, .97], k })), 0, 0, 0, 2.2e4, zhongli.T.on, zhongli.T.off, zhongli.SITE); this.setChapter(w.chapter);
  }
  setChapter(ch: number) { for (const [s, g] of this.g) g.on = ch >= (s.from ?? 0) && ch < (s.to ?? 1e9); }
  update(dt: number) { this.fall.update(dt); }
  dispose() { for (const [, g] of this.g) g.dispose(); this.g = []; this.fall.dispose(); }
}
