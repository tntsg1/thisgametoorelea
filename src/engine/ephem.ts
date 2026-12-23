// 太阳和月亮的方向。清泉市的地方时等于用户电脑的时间，其他地方按经度自然推出。
import { D2R, llToDir, type V3 } from '../shared/geo.ts';
/** 地面实拍色是夏季的，所以太阳赤纬固定在夏末，不随电脑日期进入冬季；月相按电脑日期走。 */
export const DECLINATION = 11;
export interface Sky { sun: V3; moon: V3; /** 恒星时角（弧度），星空随它转 */ sid: number; /** 月面受光比例 0–1 */ phase: number }
export function sky(date: Date, hour: number, lon0: number): Sky {
  const d = date.getTime() / 864e5 - 10957.5, sin = (x: number) => Math.sin(x * D2R), cos = (x: number) => Math.cos(x * D2R);
  const g = 357.529 + .98560028 * d, L = 280.459 + .98564736 * d + 1.915 * sin(g) + .02 * sin(2 * g), e = 23.439;
  const mM = 134.963 + 13.064993 * d, F = 93.272 + 13.22935 * d, mL = 218.316 + 13.176396 * d + 6.289 * sin(mM), mB = 5.128 * sin(F);
  // 黄经差决定月相；月亮的赤纬按太阳所在的虚拟季节推，保证满月与太阳相对
  const sL = Math.asin(Math.min(1, sin(DECLINATION) / sin(e))) / D2R, ra = (l: number, b: number) => Math.atan2(sin(l) * cos(e) - Math.tan(b * D2R) * sin(e), cos(l)) / D2R, dec = (l: number, b: number) => Math.asin(sin(b) * cos(e) + cos(b) * sin(e) * sin(l)) / D2R;
  const l = 180 - sL, m = l + (mL - L), sub = lon0 + (12 - hour) * 15, sun = llToDir(sub, dec(l, 0)), moon = llToDir(sub + ra(m, mB) - ra(l, 0), dec(m, mB));
  return { sun, moon, sid: (sub - ra(l, 0)) * D2R, phase: (1 - (sun[0] * moon[0] + sun[1] * moon[1] + sun[2] * moon[2])) / 2 };
}
