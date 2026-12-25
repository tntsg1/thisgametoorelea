// 天气：设置里选“自动”时按日期和时段推算，同一时刻每次打开都一样；切换时各项参数平滑过渡。这里只算数字，画面在 clouds.ts 和 atmosphere.ts。
import type { Settings, WeatherNow } from '../../contracts/world.ts';
import { bank, bankAt, type Bank } from '../shared/fog.ts';
/** 一刻的天空参数 */
export interface Sky {
  /** 当地云量，0.3 晴、1 以上铺满 */ cover: number; /** 0 淡积云 … 1 积雨云 */ type: number; /** 云的浓度倍数 */ dens: number; /** 城市低云量 */ low: number; /** 城市薄雾，每米消光 */ mist: number; /** 天光变灰的程度 */ overcast: number;
  rain: number; snow: number; /** 全局雾、沙尘：每公里消光 */ haze: number; /** 雾的颜色 */ tint: [number, number, number];
  /** 清晨（六点半前后）、冬天：0–1，低云按地方加量时用 */ dawn: number; winter: number;
  /** “天国”贴地的灰绿雾：浓淡 0–1、地面海拔 */ veil?: number; base?: number; /** 附近固定在地上的一片雾 */ bank?: Bank;
}
type Kind = Exclude<Settings['weather'], 'auto'>;
const S = (cover: number, type: number, dens: number, low: number, mist: number, overcast: number, rain = 0, snow = 0, haze = 0, tint: Sky['tint'] = [1, 1, 1]): Sky => ({ cover, type, dens, low, mist, overcast, rain, snow, haze, tint, dawn: 0, winter: 0 });
export const KINDS: Record<Kind, Sky> = {
  clear: S(.24, .15, 1, .30, 3e-5, 0), cloudy: S(.50, .35, 1, .52, 4e-5, .12), overcast: S(1.02, .3, .9, .60, 6e-5, .8), rain: S(1.10, .6, 1.3, .66, 1.3e-4, .9, .7, 0, .08), storm: S(1.22, .9, 1.7, .72, 2e-4, 1, 1, 0, .14),
  fog: S(.42, .1, .8, .72, 5e-4, .45, 0, 0, .22), snow: S(1.05, .3, .8, .62, 1.6e-4, .85, 0, .8, .05), dust: S(.22, .1, .7, 0, 3e-4, .35, 0, 0, .30, [1, .74, .48]),
};
const NOW: Record<Kind, WeatherNow> = { clear: 'clear', cloudy: 'cloudy', overcast: 'cloudy', rain: 'rain', storm: 'rain', fog: 'fog', snow: 'snow', dust: 'fog' };
const hash = (n: number) => { let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); return ((x ^ x >>> 16) >>> 0) / 4294967296; };
/** 自动天气。day 为日序号，lat 纬度，month 0–11。七成晴、两成多云、一成雨，清晨可能有雾：用户主要是来看地面的 */
export function autoKind(day: number, hour: number, lat: number, month: number): Kind {
  const slot = Math.floor(hour / 6), r = hash(day * 4 + slot), cold = Math.abs(lat) > 42 && (lat > 0 ? month < 3 || month > 10 : month > 4 && month < 9);
  if (slot === 1 && r < .10) return 'fog'; if (r > .90) return cold ? 'snow' : 'rain'; return r < .70 ? 'clear' : 'cloudy';
}
/** 镜头进了海涯的“天国”：雾贴着地，抬头看不见太阳；升高以后雾留在脚下，能看清省的轮廓。k 菌毯程度，agl 离地高度 */
export function veiled(s: Sky, k: number, agl: number, base: number): Sky {
  if (k < .004) return s; const f = (a: number, b: number) => { const t = Math.max(0, Math.min(1, (agl - a) / (b - a))); return 1 - t * t * (3 - 2 * t); }, h = k * f(250, 5200), m = (a: number, b: number, t: number) => a + (b - a) * t;
  return { ...s, cover: m(s.cover, .5, h), type: m(s.type, .1, h), overcast: m(s.overcast, .82, h), haze: m(s.haze, .46, h), tint: [m(s.tint[0], .80, h), m(s.tint[1], .93, h), m(s.tint[2], .74, h)], veil: k * f(9e3, 15e3), base };
}
/** 锦川的灰雾：雾本身在 clouds.ts 里按地方画。镜头走进去，天光才跟着变暗；一百多米高就出了雾顶，天是晴的 */
export function banked(s: Sky, lon: number, lat: number, ch: number, agl: number): Sky {
  const b = bank(ch); if (!b) return s; const k = bankAt(lon, lat, ch), t = Math.max(0, Math.min(1, (agl - 40) / 240)), h = k * (1 - t * t * (3 - 2 * t)), m = (a: number, c: number) => a + (c - a) * h;
  return { ...s, cover: m(s.cover, .5), type: m(s.type, .1), overcast: m(s.overcast, .7), haze: m(s.haze, .5), tint: [m(s.tint[0], .82), m(s.tint[1], .92), m(s.tint[2], .74)], bank: b };
}
export class WeatherState {
  readonly sky: Sky = { ...KINDS.clear, tint: [1, 1, 1] }; now: WeatherNow = 'clear'; kind: Kind = 'clear'; private first = true;
  /** alt 海拔米，hour 当地时间，lat 镜头下方纬度 */
  update(dt: number, want: Settings['weather'], hour: number, lat: number, date = new Date()) {
    const k = want === 'auto' ? autoKind(Math.floor(date.getTime() / 864e5), hour, lat, date.getMonth()) : want, t = KINDS[k], s = this.sky, a = this.first ? 1 : 1 - Math.exp(-dt / 2.2); this.first = false; this.kind = k; this.now = NOW[k];
    // 清晨和傍晚城市低云、薄雾更多
    const g = (c: number, w: number) => Math.exp(-(((hour - c) / w) ** 2)), d = Math.min(1, g(6.6, 1.9) + g(17.8, 1.4) * .75 + (hour > 21 || hour < 4 ? .35 : 0));
    for (const f of ['cover', 'type', 'dens', 'overcast', 'rain', 'snow', 'haze'] as const) s[f] += (t[f] - s[f]) * a;
    s.low += (Math.min(.85, t.low * (.82 + .42 * d)) - s.low) * a; s.mist += (t.mist * (1 + 2.6 * d) - s.mist) * a; for (let i = 0; i < 3; i++) s.tint[i] += (t.tint[i] - s.tint[i]) * a; s.dawn += (g(6.6, 1.9) - s.dawn) * a; s.winter += (Math.max(0, Math.cos((date.getMonth() - .5) / 6 * Math.PI) * (lat < 0 ? -1 : 1)) - s.winter) * a;
  }
}
