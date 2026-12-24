// 自动曝光的测光范围。夜里路灯和窗户很亮，单点亮度要设上限，否则四周会被压成全黑；
// 镜头看向亮着灯的室内时，整个画面都是灯光照亮的墙面，这个上限会让测光偏低、画面过曝，所以按室内的程度放宽。
/** 室内测光的单点亮度上限：高于灯光下的墙面（约 0.02–0.4），低于灯具本身 */
export const ROOM_CAP = .6;
/** 正午看剖面时的平均亮度。夜里剖面整体压到两成（见 vaults/view.ts 的 uGain），曝光目标在暗处也会降低，所以参考亮度按 1.25 次方跟着压 */
const ROOM_REF = .115;
export interface Meter { /** 单点亮度上限 */ cap: number; /** 按太阳高度估出的中等地面亮度 */ ref: number; /** 上一项在测光里占的比重 */ weight: number }
/** 白色为主的房间：只按画面平均测光会拍成灰色，掺进一个比白墙暗的参考亮度，曝光就高一些 */ const PALE = [.15, .55];
/** @param s 镜头处太阳高度的正弦 @param space 太空程度 0–1 @param lit 画面里室内灯光占的程度 0–1 @param enclosed 镜头在室内 @param pale 房间以白色为主的程度 0–1 */
export function meter(s: number, space: number, lit: number, enclosed: boolean, pale = 0): Meter {
  const e0 = 3.6 * Math.exp(-.16 / Math.max(.06, s + .03)) * Math.max(0, s) + (s > 0 ? .5 * Math.min(1, (s + .12) * 2) : .12 * Math.exp(50 * s)), ref = e0 * .13 / Math.PI, out = Math.max(3e-3, ref * 40);
  // 从外面看着灯的剖面：灯光不随太阳变，只按画面平均或按地面亮度，傍晚和夜里都会把室内抬亮一半以上。太阳低下去以后，向正午看同一间屋子时的曝光靠拢
  const S = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); }, day = .62 * Math.min(1, Math.max(0, (s - .02) / .2)), k = lit * (1 - S((s - .3) / .4)), room = ROOM_REF * Math.pow(1 - .8 * S((.05 - s) / .14), 1.25);
  if (enclosed && pale) return { cap: Math.max(out, ROOM_CAP), ref: PALE[0], weight: PALE[1] * pale };
  /* 白色的楼夜里从外面看：墙面比一般房间亮一倍多，参考亮度跟着提高 */ const white = 1 + 1.6 * pale * S((.05 - s) / .14);
  // 两个参考亮度按各自的比重取平均。傍晚和夜里地面亮度接近零、比重也接近零：直接按 k 插值的话，lit 不满的高楼剖面会被它拖得过曝
  const sun = day * (1 - k), inner = .9 * k, w = sun + inner;
  return { cap: Math.max(out, out * Math.pow(ROOM_CAP / out, lit)) * Math.pow(1e7, space), ref: w > 0 ? ref * Math.pow(room * white / ref, inner / w) : ref, weight: enclosed ? 0 : w };
}
