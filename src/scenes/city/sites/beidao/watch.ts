// 街面上跟着章节变的事：宵禁的哨卡和巡逻车（722–773）、登陆战里的街垒（774–775）、停战以后运救济的车队（776–780）、重建时进城的工人（781–803）。
// 依据：天黑以后宵禁、街上没有人（722）；军港到城边被犁平，城里守着（774）；停战后运粮、餐厅超市开门（776、777）；五万外来的工人（781）。哨卡设在哪几个路口是推测。
import { place, type Place } from '../../kit.ts';
import { booth, boom, jersey, razor, sandbags, tent } from '../../north/kit.ts';
import { flak } from '../luoye/base.ts';
import { blaze, wire } from '../luoye/lib.ts';
import { tankVeh } from '../xizhou/industry.ts';
import { people } from '../xizhou/folk.ts';
import { convoy, floodMast } from '../xizhou/lib.ts';
import { HUE, K, MC, Site, mx, truck, type P, type RGB } from '../haiya1/lib.ts';
import { guard } from './bits.ts';
import { A, BIN, T, U, hitD, us } from './plan.ts';

const BLUE: RGB = mx(MC.vaultBlue, MC.graphite, .35, .9);
/** 哨卡所在的路口（城里的局部坐标）和朝向：0 横着拦南北向的街，1 拦东西向的 */
const POSTS: [number, number, 0 | 1][] = [[0, 640, 0], [-1040, 606, 1], [1040, 606, 1], [0, 1180, 0], [-540, 606, 1], [560, 606, 1], [-1040, 1180, 0], [1040, 1180, 0], [0, -646, 0], [-1040, -40, 0], [1040, -40, 0], [1700, 606, 1], [0, 1700, 0]];
/** 街垒：朝着军港的一面 */
const LINE: [number, number, number][] = [[1040, 1240, .4], [1040, 980, .2], [1190, 1660, .7], [660, 1190, .7], [1560, 640, .1], [900, 1500, .6], [560, 1700, 1.2], [1420, 1010, .3]];
export const watch: Place[] = [place('bd:watch', us([[-1950, -1300], [2500, -1300], [2500, 2700], [-1950, 2700]]), [T.night, T.war, T.ruin, T.build, T.done], (ch, e) => {
  if (ch < T.night || ch >= T.done) return; const S = new Site(e, [0, 0], A), night = ch < T.war, hot = ch >= T.war && ch < T.ruin, ruin = ch >= T.ruin && ch < T.build;
  if (night) { POSTS.forEach(([s, t, k], i) => { const Q = new Site(e, U(s, t), A + (k ? Math.PI / 2 : 0)); for (const g of [-1, 1]) { Q.put(g * 5.6, 14, 0, 3, 1, p => jersey(p, 3, i + g + 2)); Q.put(g * 3, 17, g > 0 ? Math.PI : 0, 6, 1, p => boom(p, 5)); } Q.put(9.6, 15, 0, 2, 1, p => booth(p, { lit: true, seed: i })); Q.put(-8.6, 20, Math.PI / 2 + .2, 6, 1, p => tankVeh(p, { c: BLUE, seed: i, turret: i % 2 === 0 })); for (let j = 0; j < 4; j++) guard(Q, -4 + j * 3, 12 + (j % 2) * 7, Math.PI / 2 * (j % 2 ? 1 : -1), i * 4 + j); floodMast(Q, 11, 20, 9, true); }); /* 沿海滨和大街巡逻 */ for (const [k, i] of [4, 9, 15, 21].entries()) { const a = BIN[Math.min(BIN.length - 2, i)], b = BIN[Math.min(BIN.length - 1, i + 1)], Q = new Site(e, a, Math.atan2(b[1] - a[1], b[0] - a[0])); Q.put(0, 3, 0, 6, 1, p => tankVeh(p, { c: BLUE, seed: 40 + k, turret: false })); for (let j = 0; j < 6; j++) guard(Q, -8 - (j >> 1) * 2, 3 + (j % 2) * 1.6, 0, k * 6 + j + 90); } return; }
  if (hot) { for (const [i, [s, t, a]] of LINE.entries()) { const w = U(s, t); if (hitD(w[0], w[1]) < 20) continue; const Q = new Site(e, w, A + a - Math.PI / 2); Q.put(0, -9, 0, 12, 1, p => sandbags(p, [[-9, 2], [-6, 0], [6, 0], [9, 2]], 6, i + 3)); Q.put(-5, 0, Math.PI / 2, 6, 1, p => tankVeh(p, { c: BLUE, seed: i })); Q.put(6, 1, 0, 6, 1, p => i % 3 ? truck(p, { c: K.olive, load: 'canvas', seed: i }) : flak(p, i)); Q.put(0, -14, 0, 10, 2, p => wire(p, 18, i)); for (let j = 0; j < 9; j++) guard(Q, -8 + j * 2, -7 + (j % 3) * .6, -Math.PI / 2, i * 9 + j); Q.put(12, -30, 0, 4, 1, p => blaze(p, 2.4, 4, i)); } return; }
  if (ruin) { /* 救济车队从装卸区进城，路边是没了家的人的帐篷 */ convoy(e, [U(1990, 1640), U(1190, 1640), U(150, 640)], 34, 3, 776, { lights: true }); for (let i = 0; i < 40; i++) { const s = 1080 + (i % 10) * 15, t = 1220 + (i / 10 | 0) * 17, w = U(s, t); if (hitD(w[0], w[1]) > 60) continue; S.put(s, t, 0, 6, 1, p => tent(p, { w: 3.5, d: 3.24, h: 3, c: i % 3 ? HUE.white : K.olive, seed: i, lit: .5 })); } for (const [s, t] of [[0, 640], [1040, 606], [0, 1180]] as P[]) { S.put(s + 10, t + 14, 0, 2, 1, p => booth(p, { lit: true, seed: s })); guard(S, s + 7, t + 13, 0, s + 5); guard(S, s - 7, t + 13, 0, s + 6); } people(S, [[1140, 1236, 26, 50, 'civ'], [20, 1190, 12, 20, 'civ']], 776); return; }
  /* 重建：一队队卡车和走着去上工的人 */ convoy(e, [U(0, 1690), U(0, 640)], 40, 4, 781, { lights: true }); convoy(e, [U(-1040, 606), U(1040, 606), U(2300, 606)], 44, 4, 782, { lights: true }); for (let i = 0; i < 9; i++) people(S, [[8, 700 + i * 105, 9, 9, 'worker'], [300 + i * 200, 598, 8, 10, 'worker']], i + 781); void razor;
})];
