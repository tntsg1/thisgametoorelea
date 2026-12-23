// 巨石城外地铁站的位置、范围和明挖口尺寸。只有数据，地形和模型都用它。
import type { P } from '../poly.ts';

/** 站口中心和朝向：s 沿隧道往北郊，t 横着 */
export const NMETRO: P = [-9058, 8139], NA = -.667, CUT = { a: 24, b: 6.6, d: 12.6 };
const ca = Math.cos(NA), sa = Math.sin(NA);
export const W = (s: number, t: number): P => [NMETRO[0] + ca * s - sa * t, NMETRO[1] + sa * s + ca * t];
/** 场地范围：半长 66，半宽 40 */
export const nmetroAt = (x: number, z: number, g = 0) => { const dx = x - NMETRO[0], dz = z - NMETRO[1]; return Math.abs(dx * ca + dz * sa) < 66 + g && Math.abs(-dx * sa + dz * ca) < 40 + g; };
/** 明挖口往下挖多少米：给地形用。沿隧道方向多挖一段，上面盖着路面板，这样隧道口里面不会被土挡住 */
export const DECK = 11;
export const cutDepth = (x: number, z: number) => { const dx = x - NMETRO[0], dz = z - NMETRO[1], d = Math.max(Math.abs(dx * ca + dz * sa) - CUT.a - DECK, Math.abs(-dx * sa + dz * ca) - CUT.b); return d > 2.6 ? 0 : (CUT.d + .5) * Math.min(1, (2.6 - d) / 2.4); };

/** 曙光城南的坡道：隧道从这里出地面，接上铁路（550 规划）。s 朝北（上坡），t 朝东；铁路在 t = -15 */
export const PODAO: P = [-331, -7300], PA = -Math.PI / 2, RAMP = { s0: -100, s1: 100, b: 5.4, d: 8.2 };
/** 轨面比地面低多少米 */
export const rampDepth = (s: number) => RAMP.d * Math.max(0, Math.min(1, (RAMP.s1 - s) / (RAMP.s1 - RAMP.s0)));
export const rampCut = (x: number, z: number) => { const s = PODAO[1] - z, t = x - PODAO[0], e = Math.max(RAMP.s0 - DECK - s, s - RAMP.s1, Math.abs(t) - RAMP.b), D = rampDepth(s); return e > 2.2 || D < .25 ? 0 : (D + .45) * Math.min(1, (2.2 - e) / 2); };

/** 地下线路的走向，坐标同上（米）。巨石城外站、花园街站、菱湖湿地公园和曙光城坡道的位置是定好的，中间怎么拐是推测 */
export const NLINE: P[] = [[-9058, 8139], [-8200, 7460], [-7100, 6700], [-5600, 5950], [-3900, 5250], [-2100, 4520], [-500, 3900], [800, 3480], [1600, 3270], [2000, 3150], [2160, 2900], [2130, 2500], [1850, 1950], [1380, 1330], [820, 760], [250, 420], [60, 60], [-20, -500], [-90, -1500], [-170, -3000], [-240, -4600], [-300, -6000], [-331, -7150], [-331, -7400]];
