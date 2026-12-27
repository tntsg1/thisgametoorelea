// 凯旋城的地面：挖通城南的海峡，垒起石山，压平码头、空港和几处大院。
import { Surf, type Ground } from '../../../../../contracts/world.ts';
import { AIR, BOX, FOOT, H, L, PLAZA, STAIR, abs, airD, base, chanD, cityD, clamp, guardD, hillAt, hypot, inF, max, mesaD, min, mix, navyD, navyF, near0, portD, portF, rng, schoolD, shoreD, smooth, stationD, wn, worksD } from './plan.ts';

/** 四边一公里半接回真实地形 */
export const weightAt = (x: number, z: number): number => { const m = min(x - BOX[0], BOX[2] - x, z - BOX[1], BOX[3] - z); return smooth(60, 1500, m + 260 * wn(x, z, 1700, 21) * clamp(m / 500)); };
/** 桥和路按它走：没有码头前沿的坑 */
export function plain(x: number, z: number): number { const h = base(x, z); return hypot(x - H[0], z - H[1]) < 900 ? hillAt(x, z, h) : h; }
export function ground(x: number, z: number, g: Ground): void {
  g.water = -Infinity; let h = plain(x, z); const P = portD(x, z), N = navyD(x, z), q = min(P, N);
  /* 岸壁前沿往里几米就往下掉，泥土不会从石墙外面冒出来；面板底下让低一点 */ if (q < 420) { const t = inF(P < N ? portF : navyF, x, z)[1]; if (t > -9) h = mix(h, min(base(x, z + 0), -10.5), smooth(-8, -2, t) * near0(max(q - t, 0), 0, 60) * (1 - smooth(70, 420, q)) /* 挖深的港池慢慢接到海底，水色才没有一条直线 */); else if (q < 0) h -= .8 * smooth(-44, -36, t); }
  g.h = h; if (h < -.4) { g.veg = 0; g.surf = Surf.Seabed; g.surfW = 1; return; }
  const n = wn(x, z, 170, 25), m = wn(x, z, 48, 27), c = cityD(x, z), w = worksD(x, z), sh = shoreD(x, z);
  const d = mesaD(x, z); if (d < 380) { /* 大理石：崖面全露着，台地上有一点草 */ g.surf = Surf.Rock; g.surfW = clamp(1.15 - .5 * smooth(230, 360, d + 30 * n)); g.veg = d < 0 ? 0 : clamp(.1 + .35 * smooth(150, 330, d) + .2 * m, 0, .5); const [s, t] = L(x, z); if (t > STAIR.t0 && abs(s) < STAIR.w + 40 || t > PLAZA.t0 - 60) g.veg = 0; if (d < 0) { g.surf = Surf.Concrete; g.surfW = 1; } return; }
  if (q < 30) { g.veg = 0; g.surf = Surf.Concrete; g.surfW = .95; return; }
  if (sh < 40 + 12 * n && c > -30 && q > 60) { g.veg = 0; g.surf = Surf.Sand; g.surfW = .9 * smooth(60, 26, sh + 10 * m); return; }
  const inn = near0(c + 60 * n, -40, 60), hard = max(near0(w, -40, 60), near0(airD(x, z), -30, 30), near0(guardD(x, z), -10, 20), near0(schoolD(x, z), -10, 20) * .4, near0(stationD(x, z), 0, 30));
  g.surf = Surf.Dirt; g.surfW = clamp(max(.45 * inn, .8 * hard, .5 * near0(c, 500, 1500)) + .12 * n + .06 * m, 0, .95); g.veg = clamp(1 - inn - hard + .1 * m) * mix(1, .35, near0(c, 500, 1700));
}
void AIR; void FOOT; void rng;
