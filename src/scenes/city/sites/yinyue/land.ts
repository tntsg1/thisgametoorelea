// 银月城的地面：砌了石岸的岛是平的，靠岸七米以内降到水下，上面由石岸面盖住；天然的岛低平，岸边是缓滩；月牙港里挖深。
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import { distLine } from '../../poly.ts';
import { ARC, PADS, RAIL, ROADS, YG, abs, dens, hypot, max, min, quayD, wildD } from './plan.ts';

export const BOX: [number, number, number, number] = [-5700, -2900, 2400, 7100];
export const weight = (x: number, z: number): number => { const s = mix(7100, 6380, smooth(-2250, -1500, x)), m = min(x - BOX[0], BOX[2] - x, z - BOX[1], s - z); return smooth(20, 380, m + 60 * wn(x, z, 600, 21) * clamp(m / 200)); };
const landH = (x: number, z: number, w: number): number => { let h = rawH(x, z, w); if (x > 250) for (const q of PADS) h = mix(h, q.y, smooth(60, 0, max(abs(x - q.c[0]) - q.a, abs(z - q.c[1]) - q.b))); return h; };
const rawH = (x: number, z: number, w: number): number => .3 + 2.2 * smooth(0, 75, w) + (.45 * wn(x, z, 210, 51) + .15 * wn(x, z, 60, 52)) * smooth(10, 80, w) + max(0, x - 500) * .0012 * smooth(60, 200, w);
const bedH = (x: number, z: number, w: number, q: number): number => { const d = max(0, -w), k = 1 - smooth(1250, 2100, hypot(x - ARC.c[0], z - ARC.c[1] - 250)); let h = -(.35 + 2.7 * smooth(0, 60, d) + .7 * smooth(80, 210, d) + .5 * wn(x, z, 260, 53)); h = mix(h, min(h, -9.5 - .8 * wn(x, z, 300, 54)), k * smooth(20, 160, d)); if (q > -60) h = min(h, -3.4 * smooth(0, 3, -q) - 2.2 * k * smooth(4, 40, -q)); return h; };
export const plain = (x: number, z: number): number => quayD(x, z) > 0 ? YG : landH(x, z, max(0, wildD(x, z)));
export const dry = (x: number, z: number): number => max(quayD(x, z), wildD(x, z));
export function ground(x: number, z: number, g: Ground): void {
  g.water = -Infinity; (g as { sea?: number }).sea = 0; const q = quayD(x, z);
  if (q > 0) { const k = smooth(.09, .05, dens(x, z)); g.h = mix(-3.4, YG + .3 * k * wn(x, z, 120, 55) * smooth(12, 50, q), smooth(1.4, 7, q)); if (g.h < -.4) { g.veg = 0; g.surf = Surf.Seabed; g.surfW = 1; return; } g.veg = .4 * k; g.surf = k > .5 ? Surf.Dirt : Surf.Paving; g.surfW = k > .5 ? .35 : .92; return; }
  const w = wildD(x, z); if (w > 0) { g.h = landH(x, z, w); const n = wn(x, z, 90, 56); if (w < 14 + 6 * n) { g.veg = .25; g.surf = Surf.Mud; g.surfW = .7; } else { g.veg = clamp(.62 + .4 * wn(x, z, 420, 57) + .2 * n, .15, 1); g.surf = Surf.Auto; g.surfW = 0; } /* 铁路、公路和工地上不长树 */ if (x > 250 && z > 2000) { let d = distLine(RAIL, x, z) - 9; for (const r of ROADS) d = min(d, distLine(r, x, z) - 7); for (const r of PADS) d = min(d, max(abs(x - r.c[0]) - r.a, abs(z - r.c[1]) - r.b)); g.veg *= smooth(0, 14, d); } return; }
  g.h = bedH(x, z, w, q); g.veg = 0; g.surf = Surf.Seabed; g.surfW = 1;
}
