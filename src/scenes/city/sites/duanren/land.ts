// 断刃山的山形（733–763）。坐标 ll:107.993,23.824，米，x 向东、z 向南。
// 写到的：十峰山第三座山头，比黑云峰矮，像拦腰截断的长剑，两面是悬崖（732、733）；正面一次只上得去两三百人（737）；有一条羊肠小道穿过去（750）；山体里凿了上百条相连的坑道（735）。
// 底子是真实山体（海拔 1487 米）。推测：剑身南北走向，东西两面削成悬崖，顶上斜着断开；北面留一道坡，是进攻的路；八十里白骨路贴着西边悬崖的半腰过去，路的走向和标高都没动。
import type { GroundOverlay, TerrainPatch } from '../../../../../contracts/world.ts';
import { Surf } from '../../../../../contracts/world.ts';
import { MAT } from '../../../../shared/style.ts';
import { clamp, hash3, mix, smooth } from '../../../../shared/noise.ts';
import { distLine, sdPoly, type P } from '../../poly.ts';
import { wn } from '../../site.ts';
import { dem } from './dem.ts';

export const SITE = 'll:107.993,23.824', E = 2600;
export const T = { hold: 733, storm: 735, fire: 737, taken: 739, left: 764, green: 860 } as const;
/** 上面一截剑身的轮廓 */ export const BLADE: P[] = [[10, -1690], [66, -1430], [92, -1100], [100, -760], [70, -450], [-6, -330], [-76, -470], [-112, -780], [-116, -1100], [-84, -1420], [-30, -1660]];
/** 下面一层肩膀：西边让出公路，东边贴着剑身 */ const SHOULDER: P[] = [[150, -1740], [-150, -1950], [-500, -1960], [-850, -2010], [-900, -1900], [-820, -1700], [-650, -1560], [-650, -1230], [-800, -1160], [-885, -1000], [-872, -850], [-680, -690], [-506, -560], [-388, -350], [-216, -186], [-142, 40], [-70, 250], [90, 320], [230, 100], [236, -300], [232, -1000], [212, -1500]];
/** 公路贴山走的几段（不含桥和隧道）：[x, z, 路面] */ const WAY: [number, number, number][][] = [[[-815, -1000, 1275], [-842, -880, 1276], [-800, -820, 1272]], [[-560, -660, 1259], [-473, -594, 1255], [-356, -378, 1255], [-184, -203, 1248], [-104, 33, 1247], [-80, 130, 1254]]];
/** 隧道头顶的山不能削掉 */ const TUBE: P[] = [[-902, -1977], [-763, -1780], [-545, -1662], [-534, -1438], [-533, -1204]];
/** 剑身顶上：南高北低的一个斜断面，边上缺了几块 */ export const topAt = (x: number, z: number): number => { const u = clamp((z + 1690) / 1360) /* 0 北端，1 南端 */, k = u * 7 + .8 * wn(x, z, 180, 5), f = Math.floor(k), step = f + smooth(.62, 1, k - f); return 1392 + 250 * Math.max(0, .35 * u + .65 * step / 7) ** 1.05 - x * .09 + 13 * wn(x, z, 70, 3) + 6 * wn(x, z, 23, 4) - 34 * smooth(.2, .55, wn(x, z, 130, 6)) + 9 * Math.exp(-(((x - PEAK[0]) ** 2 + (z - PEAK[1]) ** 2) / 210)) + 9 * Math.abs(wn(x, z, 38, 21)) + 4 * Math.abs(wn(x, z, 14, 22)); };
/** 剑身上最高的一块石头，两面旗插在这里（739） */ export const PEAK: P = [16, -420];
/** 悬崖的剖面：t 从崖顶 0 到崖脚 1，中间有两三道窄台 */ const cliff = (t: number, k: number): number => { const u = clamp(t); return clamp(u ** .82 + .055 * Math.sin(u * 15 + k * 3) * smooth(0, .15, u) * smooth(1, .8, u)); };
/** 竖向的棱和沟：把悬崖的边线推进推出 */ const flute = (x: number, z: number): number => 30 * wn(x, z, 130, 7) + 17 * wn(x, z, 46, 8) + 7 * wn(x, z, 17, 9);
/** 离剑身顶面的边线多远，里面是负数 */ export const edge = (x: number, z: number): number => sdPoly(BLADE, x, z) + flute(x, z);
export interface Shape { h: number; /** 是不是崖壁 0–1 */ wall: number; /** 在山头范围里的程度 */ on: number }
export function shape(x: number, z: number, h: number): Shape {
  const r = Math.hypot(x * 1.15, z + 900), on = smooth(E * .88, E * .55, r); if (on <= 0) return { h, wall: 0, on: 0 };
  const j = flute(x, z), dU = sdPoly(BLADE, x, z) + j, dS = sdPoly(SHOULDER, x, z) + j * .7, tube = distLine(TUBE, x, z, false), north = smooth(-1640, -2060, z), south = smooth(-60, 420, z), keep = Math.max(north, south) * .96;
  /* 山肩以外往下削：东边最深 */ const deep = mix(250, 330, smooth(0, 500, x)) * (1 - keep) * smooth(60, 170, tube), out = clamp(dS / 86), cut = deep * cliff(out, wn(x, z, 260, 2)) * smooth(1250, 420, dS); let y = Math.min(h, mix(1306, 1e4, smooth(150, 40, tube)) + 30 * wn(x, z, 160, 6)) - (dS > 0 ? cut : 0); if (dS > 0) y = mix(y, h - cut, smooth(0, 60, dS));
  /* 剑身 */ const u = clamp(dU / 74), top = topAt(x, z); if (dU < 74) { const base = y; y = Math.max(base, mix(top, base, dU <= 0 ? 0 : cliff(u, wn(x, z, 210, 12)))); y -= dU <= 0 ? 7 * smooth(-26, 0, dU) * (.5 + .5 * wn(x, z, 40, 10)) : 0; }
  /* 公路两边：里侧立着崖壁，外侧直接掉下去，路面照原来的标高 */ let road = 0; for (const s of WAY) for (let i = 0; i + 1 < s.length; i++) { const a = s[i], b = s[i + 1], ex = b[0] - a[0], ez = b[1] - a[1], q = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez)), d = Math.hypot(x - a[0] - ex * q, z - a[1] - ez * q), w = smooth(17, 8, d); if (w > road) { road = w; y = mix(y, mix(a[2], b[2], q), w); } }
  const wall = Math.max(dU > 0 ? smooth(0, 6, dU) * smooth(82, 60, dU) : 0, dS > 0 ? smooth(0, 6, dS) * smooth(100, 70, dS) * (1 - keep) : 0) * (1 - road);
  return { h: mix(h, y, on), wall: wall * on, on };
}
/** 洞口：[x, z]。北坡最多，肩膀和两边崖脚也有 */ export const HOLES: P[] = [[-20, -1790], [70, -1860], [-130, -1880], [-70, -1990], [60, -2040], [-230, -2040], [-330, -2110], [-150, -2130], [30, -2200], [160, -2150], [-440, -2170], [-260, -2280], [-60, -2330], [130, -2350], [-560, -2230], [250, -2010], [330, -1720], [350, -1420], [345, -1080], [350, -760], [340, -430], [-990, -1040], [-960, -760], [-760, -560], [-560, -380], [-250, -900], [-262, -1180], [-240, -640], [210, -900], [205, -560]];
/** 洞口朝哪边、那里的坡有多陡、平地伸出去多远 */ export interface Mouth { x: number; z: number; a: number; k: number; L: number }
let MS: Mouth[] | undefined; export const mouths = (): Mouth[] => MS ??= HOLES.map(([x, z]) => { const f = (a: number, b: number) => shape(a, b, dem(a, b)).h, d = 9, gx = (f(x + d, z) - f(x - d, z)) / (2 * d), gz = (f(x, z + d) - f(x, z - d)) / (2 * d), k = Math.max(.35, Math.hypot(gx, gz)); return { x, z, a: Math.atan2(-gz, -gx), k, L: Math.min(13, 7.5 / k) }; });
/** 洞口前面削掉多少 */ const scoop = (x: number, z: number): number => { let c = 0; for (const m of mouths()) { const dx = x - m.x, dz = z - m.z; if (dx * dx + dz * dz > 360) continue; const C = Math.cos(m.a), S = Math.sin(m.a), t = dx * C + dz * S, s = -dx * S + dz * C; if (t < -1 || t > m.L) continue; c = Math.max(c, m.k * (m.L - Math.max(0, t)) * smooth(-1.6, .4, t) * smooth(9.5, 5, Math.abs(s) + .5 * wn(x, z, 5, 30))); } return c; };
/** 十枚 400 毫米火箭弹炸出来的大坑（737）：[x, z, 半径] */ export const PITS: [number, number, number][] = [[-10, -1520, 13], [26, -1290, 11], [-52, -1130, 14], [38, -960, 12], [-30, -790, 13], [30, -610, 10], [-120, -1940, 15], [60, -2090, 13], [-300, -2010, 14], [-190, -2230, 12]];
const pit = (x: number, z: number): number => { let h = 0; for (const [a, b, R] of PITS) { const d = Math.hypot(x - a, z - b) / R * (1 + .14 * wn(x, z, 9, 31)); if (d < 1.9) h += R * (d < 1 ? -.34 * (1 - d * d) + .09 * d * d : .09 * smooth(1.9, 1, d)); } return h; };
/** 打仗烧光的范围：剑身、山肩和北坡 */ export const burnt = (x: number, z: number, ch: number): number => ch < T.fire || ch >= T.green ? 0 : smooth(760, 420, Math.hypot(x + 60, (z + 1350) * .62) + 90 * wn(x, z, 180, 14));
export const land: TerrainPatch = { id: 'duanren:shan', siteKey: SITE, bounds: [-E, -E - 900, E, E - 900], order: 1, changesAt: [T.fire, T.green], apply(x, z, ch, g) {
  const s = shape(x, z, g.h); if (s.on <= 0) return; g.h = s.h - scoop(x, z) + (ch >= T.fire ? pit(x, z) : 0); const b = burnt(x, z, ch) * s.on; if (s.wall > .3) { g.surf = Surf.Rock; g.surfW = Math.min(1, s.wall * 1.3); g.veg *= 1 - s.wall; }
  else if (b > .05) { const k = clamp(b * 1.4 - .3 + .5 * wn(x, z, 24, 15)); g.veg *= 1 - b; if (k > .3) { g.surf = Surf.Rock; g.surfW = clamp((k - .3) * 2.6); } } } };
/** 火箭弹烧过的地面：草木成灰，石头烧黑（737） */
export const ash: GroundOverlay = { id: 'duanren:ash', siteKey: SITE, bounds: [-1000, -2500, 900, 0], order: 29, changesAt: [T.fire, T.green], draw(c, v) {
  if (v.chapter < T.fire || v.chapter >= T.green || v.pxPerM < .003) return; const D = v.pxPerM < .05 ? 64 : 34, old = v.chapter < 780 ? 1 : .6; c.save();
  for (let i = Math.floor(Math.max(-1000, v.minX - 80) / D); i * D < Math.min(900, v.maxX + 80); i++) for (let j = Math.floor(Math.max(-2500, v.minZ - 80) / D); j * D < Math.min(0, v.maxZ + 80); j++) { const x = (i + hash3(i, j, 1)) * D, z = (j + hash3(i, j, 2)) * D, b = burnt(x, z, v.chapter); if (b < .06) continue;
    const R = D * (.7 + .8 * hash3(i, j, 3)), g = c.createRadialGradient(x, z, 0, x, z, R), a = b * old * (.34 + .4 * hash3(i, j, 4)); g.addColorStop(0, MAT.graphite); g.addColorStop(1, MAT.graphite + '00'); c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - R, z - R, 2 * R, 2 * R); }
  for (const [x, z, R] of PITS) for (const [q, a] of [[2.6, .34], [1.5, .4], [.9, .5]]) { const g = c.createRadialGradient(x, z, 0, x, z, R * q); g.addColorStop(0, MAT.ichor); g.addColorStop(.5, MAT.ichor); g.addColorStop(1, MAT.ichor + '00'); c.globalAlpha = a * old; c.fillStyle = g; c.fillRect(x - R * q, z - R * q, 2 * R * q, 2 * R * q); }
  c.restore(); } };
