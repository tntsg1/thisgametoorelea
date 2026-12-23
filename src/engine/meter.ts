// 自动曝光的测光范围。夜里路灯和窗户很亮，单点亮度要设上限，否则四周会被压成全黑；
// 镜头看向亮着灯的室内时，整个画面都是灯光照亮的墙面，这个上限会让测光偏低、画面过曝，所以按室内的程度放宽。
/** 室内测光的单点亮度上限：高于灯光下的墙面（约 0.02–0.4），低于灯具本身 */
export const ROOM_CAP = .6;
export interface Meter { /** 单点亮度上限 */ cap: number; /** 按太阳高度估出的中等地面亮度 */ ref: number; /** 上一项在测光里占的比重 */ weight: number }
/** @param s 镜头处太阳高度的正弦 @param space 太空程度 0–1 @param lit 画面里室内灯光占的程度 0–1 @param enclosed 镜头在室内 */
export function meter(s: number, space: number, lit: number, enclosed: boolean): Meter {
  const e0 = 3.6 * Math.exp(-.16 / Math.max(.06, s + .03)) * Math.max(0, s) + (s > 0 ? .5 * Math.min(1, (s + .12) * 2) : .12 * Math.exp(50 * s)), ref = e0 * .13 / Math.PI, out = Math.max(3e-3, ref * 40);
  return { cap: Math.max(out, out * Math.pow(ROOM_CAP / out, lit)) * Math.pow(1e7, space), ref, weight: enclosed ? 0 : .62 * Math.min(1, Math.max(0, (s - .02) / .2)) };
}
