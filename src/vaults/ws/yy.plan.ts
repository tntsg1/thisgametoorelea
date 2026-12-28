// 永夜港地下旧车站的平面。原点在电梯正中，+x 顺着隧道往东；y 从车站地面算起，单位米。
// 写到的（898）：黑水巷一间破屋，厕所的瓷砖底下有梯子，下到地下室；地下室有电梯，直达五六百米深；下面是一条人联时代的隧道，走一段到一处开阔的候车厅，路上有变异蝎子；据点里有人员档案、库存清单、终端机；隧道有一段塌了。
// 推测：这么深的线路多半是跨大陆的真空管磁悬浮，不是城里的地铁；所以隧道里是两根抽成真空的大管子，旁边是检修道，候车厅的站台边上是一只只登车气闸。所有尺寸、房间的用途、启蒙会哪一年搬进来，都是推测。
import { SPOTS } from '../../scenes/city/sites/yongye/plan.ts';
export type R4 = [number, number, number, number]; export type Era = [number, number];
const q = SPOTS.poshi; export const AT = { x: q.x, z: q.z, ground: [q.x, q.z] as [number, number] }, TURN = q.r;
/** 地下室的地面、车站的地面，相对破屋的地面。真实深度五百六十米左右，图上把井道缩短了 */ export const YB = -4.4, YS = -64, SAYS = '入口下面五六百米，图上把井道缩短了';
export const /** 战前 */ PRE: Era = [-1e9, -1], /** 战后 */ OLD: Era = [1, 1e9], /** 没人的一百多年 */ DARK: Era = [1, 859], /** 启蒙会占着 */ ORDER: Era = [860, 897], /** 玩家发现以后 */ USED: Era = [898, 1e9], CAMP: Era = [860, 1e9];
/** 岩体切面离地多高 */ export const CUT = 3.4;
export const BASE: R4 = [-4.4, -4.4, 7.4, 4.2], LIFT: R4 = [-1.8, -1.8, 1.8, 1.8], LOBBY: R4 = [-7, -5, 11, 7], LINK: R4 = [2.6, 7.2, 6.2, 16], TUN: R4 = [-58, 16.2, 120, 34.6], STA: R4 = [120.2, -3, 236, 48], ESC: R4 = [236.2, -1, 268, 15], EAST: R4 = [236.2, 18.4, 292, 34.6];
/** 候车厅北面的一排房间：档案室、机房、库房、宿舍、聚会的屋子、配电和风机房 */ export const ARC: R4 = [122, -20, 141, -3.2], SRV: R4 = [141.4, -20, 151, -3.2], STO: R4 = [151.4, -20, 171, -3.2], DORM: R4 = [171.4, -20, 187, -3.2], MEET: R4 = [187.4, -20, 209, -3.2], PLANT: R4 = [209.4, -20, 234, -3.2];
export const H = { lobby: 4.2, link: 3, tun: 8.2, sta: 13, room: 4, esc: 12 };
export const ROOMS: [R4, number][] = [[LIFT, 3], [LOBBY, H.lobby], [LINK, H.link], [TUN, H.tun], [STA, H.sta], [ESC, H.esc], [EAST, H.tun], ...[ARC, SRV, STO, DORM, MEET, PLANT].map((r): [R4, number] => [r, H.room])];
/** 两根真空管的中线；半径；圆心离地 */ export const Z1 = 21.6, Z2 = 30.6, R = 2.55, YC = 1.35, PIT = -1.7;
/** 北站台、南站台的边；中间检修道 */ export const NP = 18.7, SP = 33.4, MID: [number, number] = [24.6, 27.6];
export const inside = (x: number, y: number, z: number): boolean => ROOMS.some(([r, h]) => y > PIT - .2 && y < h && x > r[0] && x < r[2] && z > r[1] && z < r[3]);
