// 固定在地上的一片雾：锦川 597–613 章的灰雾。镜头在雾里、贴着雾顶、从几十公里高看下去，看到的都是同一片。
// 章节依据：从松果木农庄一带起雾，半径十数公里，黄昏时到了锦河市区边上，像一堵不透风的墙，偶尔漏出几片山峦和森林（597）；往北盖到希望镇北边的林子（598）；
// 雾里能见度不足二十米（602，画面里放宽到两三百米，不然什么也看不见）；母巢毁掉以后散去（613）。厚度、边界的准确位置是推测。
import { smooth } from './noise.ts';
export interface Bank { /** 中心，经纬度 */ lon: number; lat: number; /** 半径，米 */ r: number; /** 浓淡 0–1 */ k: number; /** 中心地面的海拔；往北每米升高多少 */ base: number; slope: number; /** 往上变淡的厚度，米 */ thick: number }
/** 边缘从半径的这个比例开始变淡：比别处的雾陡，远看是一堵墙 */ export const EDGE = .9;
/** 量过的盆地地面：中心 471 米，往北每公里高 1.3 米 */
const SHAPE = { base: 471, slope: .0013, thick: 78 };
/** 这一章的灰雾；没有雾的章节返回 undefined */
export function bank(ch: number): Bank | undefined {
  if (ch < 597 || ch >= 614) return; if (ch < 598) return { lon: 107.84, lat: 26.37, r: 25.5e3, k: 1, ...SHAPE, base: 459 };
  return { lon: 107.775, lat: 26.478, r: 45.5e3, k: ch < 613 ? 1 : .3, ...SHAPE };
}
/** 离中心多远，米 */ export const bankD = (b: Bank, lon: number, lat: number): number => Math.hypot((lon - b.lon) * Math.cos(b.lat * Math.PI / 180), lat - b.lat) * 111195;
/** 一处的雾有多浓，0–1（贴着地面） */
export function bankAt(lon: number, lat: number, ch: number): number { const b = bank(ch); return b ? b.k * (1 - smooth(EDGE, 1, bankD(b, lon, lat) / b.r)) : 0; }
/** 这一处雾底（地面）的海拔 */ export const bankBase = (b: Bank, lat: number): number => b.base + (lat - b.lat) * 111195 * b.slope;
