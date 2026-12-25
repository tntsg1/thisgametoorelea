// 河谷和锦川交界的江（真实的长江三峡一带）。水库的坝早没了，江回到山间奔腾的样子（728）：深潭和急滩一段接一段。
// 离线脚本 world/gorge.ts 按它改水位和江宽，引擎按 canyon() 收窄漫滩、把岸坡切陡。急滩的位置和落差是推测。
import { clamp, smooth } from './noise.ts';
/** 江面水位：经度、海拔。江在这一段大致由西往东，经度一直变大。中间匀着降 */
const LV: readonly (readonly [number, number])[] = [[107.3, 174], [107.9, 158], [108.4, 143], [108.9, 129], [109.3, 117], [109.75, 105], [110.2, 90], [110.6, 77], [110.95, 65], [111.25, 54], [111.4, 40]];
/** 急滩：经度、落差（米，前面的潭只能拦高两三米，实际跌下去的约一半多一点）、长度（米）。109.047 那处在铁路桥下面，109.616 那处在旧公路桥下面 */
export const RAPIDS: readonly (readonly [number, number, number?])[] = [[108.62, 6], [108.86, 6], [109.0436, 26, 760], [109.285, 6], [109.616, 16, 700], [109.83, 5], [110.12, 6], [110.33, 5], [110.62, 7], [110.88, 5]];
/** 峡谷的程度 0–1：两岸陡、没有漫滩 */
export const canyon = (lon: number, lat: number): number => lat < 30.4 || lat > 31.3 ? 0 : smooth(108.36, 108.56, lon) * smooth(111.12, 110.95, lon);
/** 江面最窄的一处：两岸往江心伸出来两座石台，直上直下，中间只剩五六十米宽。568 章的旧公路桥架在石台上（真实的瞿塘峡口，江面本来就是三峡里最窄的）。top 是崖顶比水面高多少，wall 是崖面从水边到崖顶退进去多少 */
export const GATE = { lon: 109.615, lat: 31.01462, half: 28, top: 118, wall: 32 } as const;
const away = (lon: number, lat: number) => Math.abs(lon - GATE.lon) > .02 || Math.abs(lat - GATE.lat) > .02 ? 1e9 : Math.hypot((lon - GATE.lon) * 95290, (lat - GATE.lat) * 111195);
/** 石台的程度 0–1：四百米以内是整的，往外矮下去 */
export const gate = (lon: number, lat: number): number => smooth(980, 380, away(lon, lat));
/** 改过以后的水位和半宽；不归这里管的地方不返回 */
export function rapids(lon: number, lat: number): { lv: number; hw: number; k: number; /** 江面宽窄变化多少 */ v: number } | undefined {
  if (lon < 107.3 || lon > 111.4 || lat < 29.5) return; const i = Math.max(0, LV.findIndex((q, k) => k + 1 < LV.length && lon < LV[k + 1][0])), a = LV[i], b = LV[Math.min(LV.length - 1, i + 1)], u = clamp((lon - a[0]) / (b[0] - a[0] || 1)); let lv = a[1] + (b[1] - a[1]) * u; const k = canyon(lon, lat);
  /* 急滩：前面的潭被它拦得高一些，过了滩就低下去 */ for (const [x, d, l = 480] of RAPIDS) { const e = (lon - x) * 95400; lv += d * (.5 - clamp(.5 + e / l)) * smooth(9500, 2500, Math.abs(e)); }
  const g = smooth(820, 270, away(lon, lat)), hw = 320 + (112 - 320) * smooth(107.95, 108.45, lon) * smooth(111.4, 111.05, lon); return { lv, hw: hw + (GATE.half - hw) * g, k, v: k * (1 - g) };
}
