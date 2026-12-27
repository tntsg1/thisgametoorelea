// 天气：设置里选“自动”时每个地方各有各的天气，看那里头顶的云有多厚（全球的云图在 clouds.ts，慢慢往东飘，一天走十四度）；手动选了就到哪里都是那一种。切换时各项参数平滑过渡。这里只算数字，画面在 clouds.ts 和 atmosphere.ts。
import type { Settings, WeatherNow } from '../../contracts/world.ts';
import { bank, bankAt, type Bank } from '../shared/fog.ts';
/** 一刻的天空参数 */
export interface Sky {
  /** 当地云量，0.3 晴、1 以上铺满 */ cover: number; /** 0 淡积云 … 1 积雨云 */ type: number; /** 云的浓度倍数 */ dens: number; /** 城市低云量 */ low: number; /** 城市薄雾，每米消光 */ mist: number; /** 天光变灰的程度 */ overcast: number;
  rain: number; snow: number; /** 全局雾、沙尘：每公里消光 */ haze: number; /** 雾的颜色 */ tint: [number, number, number];
  /** 清晨（六点半前后）、冬天：0–1，低云按地方加量时用 */ dawn: number; winter: number;
  /** “天国”贴地的灰绿雾：浓淡 0–1、地面海拔 */ veil?: number; base?: number; /** 附近固定在地上的一片雾 */ bank?: Bank; /** 自动天气：各地的云直接照云图画，这是云量的上限 */ cap?: number;
}
type Kind = Exclude<Settings['weather'], 'auto'>;
const S = (cover: number, type: number, dens: number, low: number, mist: number, overcast: number, rain = 0, snow = 0, haze = 0, tint: Sky['tint'] = [1, 1, 1]): Sky => ({ cover, type, dens, low, mist, overcast, rain, snow, haze, tint, dawn: 0, winter: 0 });
export const KINDS: Record<Kind, Sky> = {
  clear: S(.24, .15, 1, .30, 3e-5, 0), cloudy: S(.50, .35, 1, .52, 4e-5, .12), overcast: S(1.02, .3, .9, .60, 6e-5, .8), rain: S(1.10, .6, 1.3, .66, 1.3e-4, .9, .7, 0, .08), storm: S(1.22, .9, 1.7, .72, 2e-4, 1, 1, 0, .14),
  fog: S(.42, .1, .8, .72, 5e-4, .45, 0, 0, .22), snow: S(1.05, .3, .8, .62, 1.6e-4, .85, 0, .8, .05), dust: S(.22, .1, .7, 0, 3e-4, .35, 0, 0, .30, [1, .74, .48]),
};
const NOW: Record<Kind, WeatherNow> = { clear: 'clear', cloudy: 'cloudy', overcast: 'cloudy', rain: 'rain', storm: 'rain', fog: 'fog', snow: 'snow', dust: 'fog' };
const hash = (n: number) => { let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); return ((x ^ x >>> 16) >>> 0) / 4294967296; };
/** 云图上的云量分几档：晴、多云、阴，再往上是雨。按面积算大约是七成半、一成半、半成、半成 */
export const STEPS = [.50, .60, .66] as const;
/** 自动天气。c 是这个地方在云图上的云量 0–1，day 日序号，lon、lat 经纬度，month 0–11。清晨有些地方起雾，两度见方一块 */
export function autoKind(c: number, day: number, hour: number, lon: number, lat: number, month: number): Kind {
  const cold = Math.abs(lat) > 42 && (lat > 0 ? month < 3 || month > 10 : month > 4 && month < 9); if (c > STEPS[2]) return cold ? 'snow' : 'rain'; if (c > STEPS[1]) return 'overcast';
  if (hour >= 5 && hour < 9 && hash(day * 7919 + Math.floor(lon / 2) * 181 + Math.floor(lat / 2)) < .08) return 'fog'; return c > STEPS[0] ? 'cloudy' : 'clear';
}
/** 书里写明了天气的地方：时间轴停在这几章、镜头又在附近，自动天气就照书里的来。别处照旧看云图 */
export const TALE: { ch: [number, number]; lon: number; lat: number; km: number; kind: Kind }[] = [
  /* 马州和猛犸州的州界，暴雨和雷声 */ { ch: [848, 848], lon: 87.09, lat: 22.33, km: 60, kind: 'storm' },
  /* 雄狮城：大火那天乌云压得很低，接着下了很久的暴雨，一直下到天都 */ { ch: [862, 862], lon: 74.197, lat: 19.902, km: 40, kind: 'overcast' }, { ch: [863, 863], lon: 74.197, lat: 19.902, km: 280, kind: 'rain' },
  /* 大荒漠中间常年刮黄沙暴，沙里混着铁锈，挡无线电（805）。放在电梯基座西北边一千公里，是推测 */ { ch: [1, 1079], lon: 18.6, lat: 7.6, km: 330, kind: 'dust' },
];
export const tale = (lon: number, lat: number, ch: number): Kind | undefined => TALE.find(q => ch >= q.ch[0] && ch <= q.ch[1] && Math.hypot((lon - q.lon) * Math.cos(lat * Math.PI / 180), lat - q.lat) * 111.2 < q.km)?.kind;
/** 云图一天往东移十四度，返回移了几圈（0–1） */
export const drift = (ms: number) => ms / 864e5 * 14 / 360 % 1;
/** 自动天气从高处往下看：升到云上以后不再发灰、下雨，云也留出缝隙，看得见地面；从太空看云图又是原来的样子 */
export function aloft(s: Sky, alt: number /* 离地高度，米 */): Sky {
  const f = (a: number, b: number) => { const t = Math.max(0, Math.min(1, (alt - a) / (b - a))); return t * t * (3 - 2 * t); }, k = 1 - f(2500, 8000);
  return { ...s, overcast: s.overcast * k, haze: s.haze * k, rain: s.rain * k, snow: s.snow * k, mist: s.mist * (.35 + .65 * k), cap: 1.3 - .87 * f(2200, 6500) + .87 * f(25e4, 7e5) };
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
  /** hour 当地时间，lat、lon 镜头下方的经纬度，cloud 那里在云图上的云量（自动天气用） */
  update(dt: number, want: Settings['weather'], hour: number, lat: number, date = new Date(), lon = 0, cloud = .3) {
    const k = want === 'auto' ? autoKind(cloud, Math.floor(date.getTime() / 864e5), hour, lon, lat, date.getMonth()) : want, t = KINDS[k], s = this.sky, a = this.first ? 1 : 1 - Math.exp(-dt / 2.2); this.first = false; this.kind = k; this.now = NOW[k];
    // 清晨和傍晚城市低云、薄雾更多
    const g = (c: number, w: number) => Math.exp(-(((hour - c) / w) ** 2)), d = Math.min(1, g(6.6, 1.9) + g(17.8, 1.4) * .75 + (hour > 21 || hour < 4 ? .35 : 0));
    for (const f of ['cover', 'type', 'dens', 'overcast', 'rain', 'snow', 'haze'] as const) s[f] += (t[f] - s[f]) * a;
    s.low += (Math.min(.85, t.low * (.82 + .42 * d)) - s.low) * a; s.mist += (t.mist * (1 + 2.6 * d) - s.mist) * a; for (let i = 0; i < 3; i++) s.tint[i] += (t.tint[i] - s.tint[i]) * a; s.dawn += (g(6.6, 1.9) - s.dawn) * a; s.winter += (Math.max(0, Math.cos((date.getMonth() - .5) / 6 * Math.PI) * (lat < 0 ? -1 : 1)) - s.winter) * a;
  }
}
