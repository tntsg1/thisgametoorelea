// 0 号避难所的平面。原点在电梯（工业大厦正中），+x 指向裁决者号的坠落点，也就是反应堆的位置（512）；y 从避难所地面算起，单位米。
// 写到的：大厦地下二层是漏斗形的厅，四条走廊通到正中的小电梯（506）；下来是齿轮门，旁边有一条打开的通道（506）；大厅左边的合金门后是窄走廊（507）；
// 只有一层、很紧凑（507）；X-13 的门有两三层楼高，里面有档案室、摆折叠椅的房间、生活区（507、510）；管理者办公室在一条走廊的尽头、拐角后面（507、509）；反应堆边有落地窗（512）；整座没有完工（512）。
// 推测：所有尺寸、深度、别的 X 区、主机房、蓄电池、冷却剂罐。
import { LOTS, SINK } from '../../scenes/city/sites/kaituo/plan.ts';
export type R4 = [number, number, number, number]; export type Era = [number, number];
const { x, z } = LOTS.tower, dx = SINK[0] - x, dz = SINK[1] - z;
export const AT = { x, z, ground: [x, z] as [number, number] }, TURN = Math.atan2(dz, dx), REACH = Math.hypot(dx, dz);
/** 大厦地下二层、避难所的地面，相对大厦的地面 */ export const YB = -14, YV = -100;
/** 没有菌的时候；母巢醒着；冻住；炸毁以后 */
export const CLEAN: Era = [-1e9, 329], HIVE: Era = [330, 508], ICE: Era = [509, 511], SICK: Era = [330, 511], LIVE: Era = [-1e9, 511], GONE: Era = [512, 1e9];
/** 灯：有反应堆供电；换成备用电源以后暗一半 */ export const E = { torch: [-1e9, 508] as Era, ally: ICE };
/** 岩体切面离地多高 */ export const CUT = 3.4;
export const /** 电梯井 */ LIFT: R4 = [-1.9, -1.9, 1.9, 1.9], ARR: R4 = [2.1, -8, 16, 9.6], TUN: R4 = [16, -3.6, 150, 3.6], SVC: R4 = [16, 5.6, 150, 8.4], HALL: R4 = [150, -21, 206, 21], NC: R4 = [178.4, -48, 181.6, -21], AVE: R4 = [176, -60, 400, -48];
export const BX = (i: number): number => 197 + i * 37, NORTH = (i: number): R4 => [BX(i) - 13, -87, BX(i) + 13, -61], SOUTH = (i: number): R4 => [BX(i) - 13, -47, BX(i) + 13, -27];
export const S2: R4 = [206, 2.4, 446, 5.6], MC: R4 = [298.4, 5.6, 301.6, 40], MC2: R4 = [301.6, 36.8, 322, 40], OFFICE: R4 = [322, 31, 332, 44], SRV: R4 = [326, 7, 372, 27], BAT: R4 = [376, 7, 404, 27], CRY: R4 = [408, 7, 444, 34];
export const SIDE: R4[] = [[302.4, 9, 311, 18], [302.4, 20, 311, 30], [289, 9, 297.6, 18], [289, 20, 297.6, 31]];
export const LOCK: R4 = [400, -60, 408, -48], ARCH: R4 = [408, -70, 440, -44], MEET: R4 = [440, -62, 454, -48], HOME: R4 = [454, -76, 492, -44], PLAY: R4 = [408, -90, 440, -71];
export const CTL: R4 = [446, -9, 473, 9], CORE = { x: 490, z: 0, R: 19, r1: 19.6, r2: 23 };
/** 每间的净高 */
export const H = { arr: 7, tun: 6.4, low: 3.2, hall: 11, ave: 9.5, bay: 9, srv: 4.4, cry: 9, x13: 5.4, core: 18 };
export const ROOMS: [R4, number][] = [[LIFT, 3.4], [ARR, H.arr], [TUN, H.tun], [SVC, H.low], [HALL, H.hall], [NC, H.low], [AVE, H.ave], ...[0, 1, 2, 3, 4, 5].flatMap((i): [R4, number][] => [[NORTH(i), H.bay], [SOUTH(i), H.bay]]), [S2, H.low], [MC, H.low], [MC2, H.low], [OFFICE, H.low], [SRV, H.srv], [BAT, H.srv], [CRY, H.cry], ...SIDE.map((r): [R4, number] => [r, H.low]), [LOCK, 8.6], [ARCH, H.x13], [MEET, 4], [HOME, H.x13], [PLAY, 4.4], [CTL, 5]];
export const inside = (x: number, y: number, z: number): boolean => ROOMS.some(([r, h]) => y > -.2 && y < h && x > r[0] && x < r[2] && z > r[1] && z < r[3]) || Math.hypot(x - CORE.x, z - CORE.z) < (y < 3.4 ? CORE.r2 : CORE.R) && y > -.2 && y < H.core;
/** 地下二层的漏斗厅：半径、净高、台阶的内外半径和级数、中间平地 */
export const FUN = { R: 30, h: 8.4, r0: 27, r1: 7, n: 11, deep: 4.4 };
export const funnel = (r: number): number => r >= FUN.r0 ? 0 : r <= FUN.r1 ? -FUN.deep : -FUN.deep * Math.min(1, Math.ceil((FUN.r0 - r) / (FUN.r0 - FUN.r1) * FUN.n) / FUN.n);
