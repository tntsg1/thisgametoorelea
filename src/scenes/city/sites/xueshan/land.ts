// 血山（旧名雪峰）的山形。坐标 ll:107.993,23.761，米，x 向东、z 向南。
// 写到的：十峰山里最高最险的一座，终年积雪（728、740、750），像一柄从天上落下的长戟，把八十里山路劈成两半（743）。底子是真实山体；推测：峰顶收得更尖，三道刃脊往下分。
// 雪线在 engine/ground.glsl.ts 里压低到 2200 米上下，陡崖会露出石头。
import type { TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { AT, FLAT, MX } from '../../../../vaults/jc/xs.plan.ts';
import { wn } from '../../site.ts';
import { dem } from './dem.ts';
export const SITE = 'll:107.993,23.761', /** 峰顶 */ TOP = { x: -80, z: -1500 } as const;
const RIDGE = [[-1.25, 1], [.85, .8], [2.75, .9]] as const;
/** 加在真实山体上的高度 */
export const spear = (x: number, z: number): number => { const dx = x - TOP.x, dz = z - TOP.z, r = Math.hypot(dx, dz); if (r > 1500) return 0; const a = Math.atan2(dz, dx); let k = 0; for (const [w, s] of RIDGE) { let d = Math.abs(a - w - .16 * wn(x, z, 420, 4)); if (d > Math.PI) d = 2 * Math.PI - d; k = Math.max(k, s * Math.exp(-((d * r / (70 + r * .16)) ** 2))); } return (330 * Math.exp(-r / 210) + 175 * k * smooth(1500, 200, r) - 95 * (1 - k) * smooth(1400, 260, r) * smooth(0, 240, r)) + (16 * wn(x, z, 110, 5) + 7 * wn(x, z, 36, 6)) * smooth(1500, 500, r); };
/** 换成剖面里的坐标：前一个朝洞口外（北），后一个朝东 */ export const local = (x: number, z: number): [number, number] => [AT.z - z, x - AT.x];
/** 山底下那个洞口附近的山坡。洞口外面削出一小块平地，土堆在外沿；地下的剖面也用这里的高度，断面的上沿才和地面接得上 */
export const slope = (x: number, z: number): number => { const [u, v] = local(x, z), n = dem(x, z) + 5 * wn(x, z, 74, 41) + 1.7 * wn(x, z, 21, 42), d = Math.max(0, Math.hypot(Math.max(MX + .6 - u, u - FLAT, 0), Math.max(Math.abs(v) - 10.5 - 2.4 * wn(x, z, 9, 43), 0))); return clamp(n, H0 - .66 * d, H0 + 2.3 * d); };
/** 洞口平地的高度 */ const H0 = dem(AT.x, AT.z - 215);
/** 归这一段管的程度 */ const own = (x: number, z: number): number => { const [u, v] = local(x, z); return smooth(640, 420, Math.hypot(u, v)); };
export const land: TerrainPatch = { id: 'xueshan:shan', siteKey: SITE, bounds: [-4600, -5600, 4600, 3600], order: 1, apply(x, z, _ch, g) { g.h += spear(x, z); { const w = own(x, z); if (w > 0) { g.h = mix(g.h, slope(x, z), w); const [u, v] = local(x, z); g.veg *= smooth(10, 34, Math.hypot(Math.max(MX - 6 - u, u - FLAT - 8, 0), Math.max(Math.abs(v) - 12, 0))); } } /* 雪线附近不长树 */ g.veg *= clamp(1 - smooth(1880, 2160, g.h + 90 * wn(x, z, 300, 8))); } };
