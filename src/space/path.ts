// 太空电梯的升降舱在哪里：全部由时间算出来，不存状态，所以任何一帧、镜头和模型两边算出来都一样。
// 写到的：升降舱来回穿梭；走的不是直线，在大气层上面划一道弧，到同步轨道上的空间站；飞到圆环正中停住，圆环内侧两条折叠的悬臂伸过来接住（1023）。
// 推测的：八艘舱、一趟三分钟、停多久。基座在北纬 7.8 度，同步轨道只能在赤道上空，所以弧线往南弯；上行偏东、下行偏西，两股不相撞。
import { clamp, smooth } from '../shared/noise.ts';
import { BASE } from '../shared/cable.ts';
import { D2R, R, llToDir, type V3 } from '../shared/geo.ts';

export const LON = 111.4, LAT = 7.8, /** 同步轨道的高度（米） */ GEO = 35_786_000, /** 圆环正中 */ HUB: V3 = llToDir(LON, 0).map(v => v * (R + GEO)) as V3;
/** 舱停在泊位上时，舱底的海拔 */ export const REST = 11 + 1.2, /** 舱高 */ TALL = 48;
export const CABINS = 8, GAP = 60, CYCLE = CABINS * GAP;
const TAU = 7, H0 = 60, HALF = GEO / 2, CLIMB = TAU * Math.log(HALF / H0 + 1), /** 单程几秒 */ TRIP = CLIMB * 2, TOP = 32, WAIT = CYCLE - TRIP * 2 - TOP;
const PADS = [-165, -55, 55, 165], south = (m: number) => m / R / D2R;
export type Leg = 'wait' | 'up' | 'top' | 'down';
export interface Fix { w: V3; leg: Leg; /** 这一段走了多少 0–1 */ k: number; h: number }
/** 第 i 艘在时刻 t 的位置：舱底正中的世界坐标 */
export function cabin(i: number, t: number): Fix {
  let u = ((t + i * GAP) % CYCLE + CYCLE) % CYCLE; const pad = PADS[i % 4], at = (h: number, lon: number, lat: number, leg: Leg, k: number): Fix => ({ w: llToDir(lon, lat).map(v => v * (R + h)) as V3, leg, k, h }); if (u < WAIT) return at(REST, LON, LAT - south(pad), 'wait', u / WAIT); u -= WAIT;
  if (u < TRIP) return fly(u, 1, 'up', u / TRIP); u -= TRIP; if (u < TOP) return at(GEO - TALL / 2, LON, 0, 'top', u / TOP); u -= TOP; return fly(TRIP - u, -1, 'down', u / TRIP);
  /** s 是上行走了几秒（下行倒着数）；e 是上行 1、下行 −1 */
  function fly(s: number, e: 1 | -1, leg: Leg, k: number): Fix {
    if (s < CLIMB) { const h = H0 * (Math.exp(s / TAU) - 1), q = arc(h, e); return at(REST + h, q[0], q[1] - south(pad) * (1 - smooth(2e4, 2e5, h)), leg, k); }
    /* 快到了：先对准圆环的高度，再从侧面平着滑进正中 */ const d = H0 * (Math.exp((TRIP - s) / TAU) - 1), h = GEO - TALL / 2 - d * d / (d + 9000), q = arc(h, e), lat = q[1] * smooth(2e4, 4e5, d) + e * south(d) * smooth(1.2e5, 2e4, d) * R / (R + GEO); return at(h, LON + (q[0] - LON) * smooth(2e4, 4e5, d), lat, leg, k);
  }
}
/** 弧线：高度 → 经度、纬度 */
export function arc(h: number, e: 1 | -1): [number, number] { const s = clamp(h / GEO), k = smooth(1.2e5, 6e6, h); return [LON + e * 7 * 4 * s * (1 - s) * k, LAT * (1 - smooth(.0035, 1, s) ** .8)]; }
/** 马上要起飞、还来得及飞过去跟着的那一艘 */
export function next(t: number, need = 7): number { let best = 0, b = 1e9; for (let i = 0; i < CABINS; i++) { const u = ((t + i * GAP) % CYCLE + CYCLE) % CYCLE, w = WAIT - u; if (w > need && w < b) { b = w; best = i; } } return best; }

/** 近地轨道的防御平台：海拔 420 公里，一圈一个半小时。写到的：“堑壕”计划要在几个近地环绕轨道上部署（986），1020 章看到的是第一座；另外两座从 1050 章起，是推测 */
export const LEO = 420_000, ORBITS = [{ inc: 24, node: 96, at: -.35 }, { inc: 52, node: -40, at: 1.1 }, { inc: 74, node: 170, at: 4.4 }], RATE = Math.sqrt(3.986e14 / (R + LEO) ** 3);
/** 第 i 座平台的位置和朝向（前进方向、背离地心、左手边） */
export function platform(i: number, t: number): { w: V3; basis: number[] } {
  const { inc, node, at } = ORBITS[i], a = at + t * RATE, I = inc * D2R, N = node * D2R, go = (b: number): V3 => { const x = Math.cos(b), y = Math.sin(b), lon = N, p: V3 = [Math.sin(lon) * x + Math.cos(lon) * y * Math.cos(I), y * Math.sin(I), Math.cos(lon) * x - Math.sin(lon) * y * Math.cos(I)]; return p; }, u = go(a), f = go(a + Math.PI / 2), s: V3 = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]];
  return { w: u.map(v => v * (R + LEO)) as V3, basis: [...f, ...u, ...s] };
}
/** 某一点的东、上、南 */
export function basisAt(w: V3): number[] { const l = Math.hypot(...w), u = w.map(v => v / l), c = Math.hypot(u[0], u[2]) || 1, e = [u[2] / c, 0, -u[0] / c]; return [...e, ...u, e[1] * u[2] - e[2] * u[1], e[2] * u[0] - e[0] * u[2], e[0] * u[1] - e[1] * u[0]]; }

/** 升降舱和圆环从第几章起有 */ export const RUN = 1023;
/** 升降舱走的弧线，画在标注层上。只在镜头够高时看得见 */
export const TRACK: V3[][] = ([1, -1] as const).map(e => Array.from({ length: 97 }, (_, i) => { const h = 1500 + (GEO - 1500) * (i / 96) ** 2.4, [lo, la] = arc(h, e); return llToDir(lo, la).map(v => v * (R + h)) as V3; }));
/** 老电梯的主缆，从塔冠直上到九万公里高的配重。只有繁荣纪元才有 */ export const OLD: V3[][] = [Array.from({ length: 65 }, (_, i) => llToDir(BASE.lon, BASE.lat).map(v => v * (R + 3000 + 9e7 * (i / 64) ** 3)) as V3)];
export const track = (ch: number) => ch >= RUN ? TRACK : ch < -1 ? OLD : [];
/** 拉格朗日点空间站：离地球约 150 万公里，方长猜在 L1 或 L2 附近（798）。放在 L1（地球和太阳之间）是推测；要改到 L2，把 SIDE 改成 -1 */ export const SIDE: 1 | -1 = 1, LAG = 1.5e9;
export const yardAt = (sun: V3): V3 => sun.map(v => v * SIDE * LAG) as V3;
