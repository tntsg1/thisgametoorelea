// 血山（旧名雪峰）的山形。坐标 ll:107.993,23.761，米，x 向东、z 向南。
// 写到的：十峰山里最高最险的一座，终年积雪（728、740、750），像一柄从天上落下的长戟，把八十里山路劈成两半（743）。底子是真实山体；推测：峰顶收得更尖，三道刃脊往下分。
// 雪线在 engine/ground.glsl.ts 里压低到 2200 米上下，陡崖会露出石头。
import type { TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
export const SITE = 'll:107.993,23.761', /** 峰顶 */ TOP = { x: -80, z: -1500 } as const;
const RIDGE = [[-1.25, 1], [.85, .8], [2.75, .9]] as const;
/** 加在真实山体上的高度 */
export const spear = (x: number, z: number): number => { const dx = x - TOP.x, dz = z - TOP.z, r = Math.hypot(dx, dz); if (r > 1500) return 0; const a = Math.atan2(dz, dx); let k = 0; for (const [w, s] of RIDGE) { let d = Math.abs(a - w - .16 * wn(x, z, 420, 4)); if (d > Math.PI) d = 2 * Math.PI - d; k = Math.max(k, s * Math.exp(-((d * r / (70 + r * .16)) ** 2))); } return (330 * Math.exp(-r / 210) + 175 * k * smooth(1500, 200, r) - 95 * (1 - k) * smooth(1400, 260, r) * smooth(0, 240, r)) + (16 * wn(x, z, 110, 5) + 7 * wn(x, z, 36, 6)) * smooth(1500, 500, r); };
export const land: TerrainPatch = { id: 'xueshan:shan', siteKey: SITE, bounds: [-4600, -5600, 4600, 3600], order: 1, apply(x, z, _ch, g) { g.h += spear(x, z); /* 雪线附近不长树 */ g.veg *= clamp(1 - smooth(1880, 2160, g.h + 90 * wn(x, z, 300, 8))); } };
