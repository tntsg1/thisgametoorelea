// 交通图层的线：各地的铁路、公路、地铁和航线汇成一张表。
// 城际的铁路公路取自选线结果（scenes/land/links.ts），城里的铁路取自各城的规划；地铁和航线、书里写到而模型还没修的铁路在这里手写。
import { links, since } from '../scenes/land/links.ts';
import { D2R, R, site } from '../shared/geo.ts';
import { ROUTES } from './lines.ts';
import * as qq from '../scenes/city/plan.ts';
import * as bisite from '../scenes/city/sites/bisite/plan.ts';
import * as jinhe from '../scenes/city/sites/jinhe/plan.ts';
import * as jinjialun from '../scenes/city/sites/jinjialun/plan.ts';
import * as kaixuan from '../scenes/city/sites/kaixuan/plan.ts';
import * as mengma from '../scenes/city/sites/mengma/plan.ts';
import * as xifan from '../scenes/city/sites/xifan/plan.ts';
import * as xizhou from '../scenes/city/sites/xizhou/plan.ts';
import * as yawente from '../scenes/city/sites/yawente/plan.ts';
import * as yinyue from '../scenes/city/sites/yinyue/plan.ts';
import * as yjind1 from '../scenes/city/sites/yjind1/plan.ts';
import * as yongdong from '../scenes/city/sites/yongdong/plan.ts';
import * as yunshang from '../scenes/city/sites/yunshang/plan.ts';
import * as yunxia from '../scenes/city/sites/yunxia/plan.ts';

export type TrafficKind = 'rail' | 'road' | 'metro' | 'route';
type P = [number, number];
/** 一条线。lon/lat 每两个数一个点；h 是海拔，NaN 表示贴着地面、画的时候再取 */
export interface Track { kind: TrafficKind; name: string; ll: number[]; h: Float64Array; /** 每个点从哪一章起有 */ born: Float32Array; /** 到哪一章为止 */ gone?: number; /** 荒废了，或者走向是猜的：画虚线 */ faint?: boolean; /** 点的序号、站名 */ stops: [number, string][]; /** 总长（米） */ len: number }

const near = (a: number, b: number, c: number, d: number) => Math.hypot((c - a) * Math.cos(b * D2R), d - b) * D2R * R;
/** 去掉几乎在一条直线上的点，留下来的点和原线最多差 tol 米。keep 里的点一定留着 */
export function thin(x: ArrayLike<number>, z: ArrayLike<number>, y: ArrayLike<number>, tol: number, keep: (i: number) => boolean, most = 4000): number[] {
  const n = x.length, on = new Uint8Array(n), out: number[] = [], cut: number[] = [0]; for (let i = 1; i < n - 1; i++) if (keep(i)) cut.push(i); cut.push(n - 1); const S: [number, number][] = []; for (let i = 1; i < cut.length; i++) S.push([cut[i - 1], cut[i]]); for (const c of cut) on[c] = 1;
  while (S.length) { const [a, b] = S.pop()!; if (b - a < 2) continue; const dx = x[b] - x[a], dz = z[b] - z[a], dy = y[b] - y[a], L = dx * dx + dz * dz; let w = 0, at = -1;
    for (let i = a + 1; i < b; i++) { const t = L ? Math.max(0, Math.min(1, ((x[i] - x[a]) * dx + (z[i] - z[a]) * dz) / L)) : 0, d = Math.max(Math.hypot(x[i] - x[a] - t * dx, z[i] - z[a] - t * dz), Math.abs(y[i] - y[a] - t * dy) * 1.5); if (d > w) { w = d; at = i; } }
    if (w > tol || L > most * most && b - a > 3) { if (w <= tol) at = a + b >> 1; on[at] = 1; S.push([a, at], [at, b]); } }
  for (let i = 0; i < n; i++) if (on[i]) out.push(i); return out;
}
/** 一座城里的折线，以米计；每 160 米补一个点，好贴着地面走 */
function local(kind: TrafficKind, name: string, key: string, p: readonly (readonly number[])[], o: { from?: number; gone?: number; faint?: boolean; stops?: [number, string][]; step?: number; closed?: boolean } = {}): Track {
  const s = site(key), pts = o.closed ? [...p, p[0]] : p, ll: number[] = [], stops: [number, string][] = []; let len = 0; const step = o.step ?? 160;
  pts.forEach((q, i) => { if (i) { const u = pts[i - 1], d = Math.hypot(q[0] - u[0], q[1] - u[1]), n = Math.ceil(d / step); len += d; for (let k = 1; k < n; k++) { const l = s.toLL(u[0] + (q[0] - u[0]) * k / n, u[1] + (q[1] - u[1]) * k / n); ll.push(l.lon, l.lat); } } const st = o.stops?.find(v => v[0] === i); if (st) stops.push([ll.length / 2, st[1]]); const l = s.toLL(q[0], q[1]); ll.push(l.lon, l.lat); });
  const n = ll.length / 2; return { kind, name, ll, h: new Float64Array(n).fill(NaN), born: new Float32Array(n).fill(o.from ?? -2), gone: o.gone, faint: o.faint, stops, len };
}
/** 经纬度折线。up：飞行高度，两头降到地面 */
function far(kind: TrafficKind, name: string, p: P[], o: { from: number; gone?: number; faint?: boolean; stops?: [number, string][]; up?: number; step?: number }): Track {
  const ll: number[] = [], stops: [number, string][] = []; let len = 0; const step = o.step ?? 2e4;
  p.forEach((q, i) => { if (i) { const u = p[i - 1], d = near(u[0], u[1], q[0], q[1]), n = Math.ceil(d / step); len += d; for (let k = 1; k < n; k++) ll.push(u[0] + (q[0] - u[0]) * k / n, u[1] + (q[1] - u[1]) * k / n); } const st = o.stops?.find(v => v[0] === i); if (st) stops.push([ll.length / 2, st[1]]); ll.push(q[0], q[1]); });
  const n = ll.length / 2, h = new Float64Array(n).fill(NaN); if (o.up) for (let i = 0; i < n; i++) { const t = i / (n - 1), e = Math.min(1, 7 * t, 7 * (1 - t)); h[i] = o.up * e * e * (3 - 2 * e) + 60; } return { kind, name, ll, h, born: new Float32Array(n).fill(o.from), gone: o.gone, faint: o.faint, stops, len };
}
/** 地铁站按给定的次序连成线 */
const chain = (M: readonly { id: string; name: string; x: number; z: number }[], ids: string[], extra: Record<string, [number, number, string]> = {}): { p: P[]; stops: [number, string][] } => { const q = ids.map(i => extra[i] ? { x: extra[i][0], z: extra[i][1], name: extra[i][2] } : M.find(m => m.id === i)!); return { p: q.map(m => [m.x, m.z] as P), stops: q.map((m, i) => [i, m.name] as [number, string]) }; };

function build(): Track[] {
  const T: Track[] = [];
  // 城际：用设计高程；山里的隧道画在正上方的地面上
  for (const l of links()) { const kind = l.kind === 'rail' ? 'rail' : l.kind === 'road' || l.kind === 'exp' ? 'road' : undefined; if (!kind) continue; const born = Array.from({ length: l.n }, (_, i) => since(l, l.s[i])), c = Math.cos(l.lat[l.n >> 1] * D2R), m = D2R * R, x = Array.from(l.lon, v => v * m * c), z = Array.from(l.lat, v => v * m), y = Array.from(l.y, (v, i) => l.t[i] === 1 ? v : v + Math.max(0, l.dg[i]));
    const I = thin(x, z, y, 5, i => born[i] !== born[i - 1]); T.push({ kind, name: l.name, ll: I.flatMap(i => [l.lon[i], l.lat[i]]), h: Float64Array.from(I, i => y[i]), born: Float32Array.from(I, i => born[i]), faint: l.ruin > .35, stops: [], len: l.len }); }
  // 城里的铁路。只列城际选线没有经过的
  const rail = (name: string, key: string, p: readonly (readonly number[])[], from = -2, o: { gone?: number; faint?: boolean; closed?: boolean } = {}) => T.push(local('rail', name, key, p, { from, ...o }));
  rail('曙光城—清泉市铁路', 'qingquan:', qq.RAIL[0].pts, 286); for (const l of xizhou.RAILS) rail(l.id === 'spur' ? '西洲市支线' : '曙光城—黎明城铁路', 'xizhou:', l.pts, l.from);
  rail('蜜獾城—比斯特镇铁路', bisite.SITE, bisite.RAIL, 616); rail('比斯特镇—凯旋城新线', bisite.SITE, bisite.RAILW, 959); rail('雄狮城—佩特拉—银月湾铁路', 'oasis:yinyue', yinyue.RAIL, 727);
  for (const l of jinhe.RAILS) rail('锦河市旧铁路', 'jinhe:', l.pts, -2, { faint: true }); for (const l of yongdong.RAILS) rail('永东市旧铁路', 'll:117.55,31.95', l.pts, -2, { faint: true }); for (const l of yunshang.RAIL) rail('云上市旧铁路', yunshang.SITE, l.pts, -2, { faint: true }); for (const l of yunxia.RAIL) rail('云霞市旧铁路', yunxia.SITE, l.pts, -2, { faint: true });
  rail('沿海货运铁路', 'jinjialun:', jinjialun.RAIL, 770); rail('猛犸城铁路', mengma.SITE, mengma.RAIL, 785); rail('西帆港—雄狮城铁路', xifan.SITE, xifan.RAIL, 776);
  for (const l of kaixuan.RAILS) rail(l.id === 'railport' ? '凯旋城港口支线' : '凯旋城铁路', 'kaixuan:', l.pts, 1); for (const l of yawente.RAILS) rail(l.id === 'railport' ? '亚文特城港口支线' : '亚文特城铁路', 'yawente:', l.pts, l.from ?? 1);
  for (const l of yjind1.RAILS) rail('一号工业区货运环线', 'll:122.55,31.2', l.p, 1, { closed: l.closed });
  // 书里写到、地面上还没有修出来的铁路，走向是推测：西帆港到雄狮城的铁路修好以后接着往永流河修（877），957 章被人拆掉；中部工业区的铁路（882）
  const xf = site(xifan.SITE), end = xifan.RAIL[xifan.RAIL.length - 1], e = xf.toLL(end[0], end[1]);
  T.push(far('rail', '西帆港—雄狮城铁路', [[e.lon, e.lat], [72.9, 19.18], [73.1, 19.3], [73.3, 19.5], [73.47, 19.66], [73.62, 19.76], [73.86, 19.9], [74.08, 19.93]], { from: 776, gone: 957, faint: true, step: 1500 }), far('rail', '雄狮城—永流河铁路', [[74.18, 19.93], [74.5, 19.86], [74.9, 19.7], [75.3, 19.62], [75.72, 19.46]], { from: 877, gone: 957, faint: true, step: 1500 }));
  T.push(far('rail', '中部工业区铁路', [[76.72, 19.02], [77.2, 19.1], [77.9, 18.98], [78.7, 18.92], [79.2, 18.78], [79.6, 18.68], [80.1, 18.72], [80.6, 18.55]], { from: 882, faint: true, step: 1500 }));
  // 地铁
  const metro = (name: string, key: string, p: P[], stops: [number, string][], from = -2, faint = false) => T.push(local('metro', name, key, p, { from, stops, faint, step: 220 })), clean = (s: string) => s.replace(/（[^）]*）/g, '').replace(/，.*/, '');
  const Q = ROUTES.qq_metro, N = ROUTES.qingquan_metro_north, X = ROUTES.xizhou_subway; metro('12 号线', Q.site, Q.p, [[0, '花园街站'], [7, '市中心']]); Q.also!.forEach((l, i) => i === 1 || i === 2 ? 0 : metro(i === 0 ? '7 号线' : i === 3 ? '环线' : `清泉市地铁`, Q.site, l.p, i === 0 ? [[4, '新世界百货站']] : []));
  metro('巨石城—北郊地铁', N.site, N.p.slice(0, N.later![0]), N.stops.filter(s => s[0] < N.later![0]).map(([i, n]) => [i, clean(n)])); metro('巨石城—曙光城地铁', N.site, N.p.slice(N.later![0] - 1), N.stops.filter(s => s[0] >= N.later![0]).map(([i, n]) => [i - N.later![0] + 1, clean(n)]), N.later![1]);
  metro('西洲市地铁东西线', X.site, X.p, [[2, '四新区站'], [7, '希望镇'], [9, '101 号营地']]); X.also!.forEach((l, i) => metro(['西洲市地铁南北线', '西洲市地铁东线', '西洲市地铁南环'][i], X.site, l.p, i === 1 ? [[2, '东区站']] : []));
  const hub: Record<string, [number, number, string]> = { hub: [292, 1478, '锦河中心站'] }, J = (n: string, ids: string[]) => { const c = chain(jinhe.METRO, ids, hub); metro(n, 'jinhe:', c.p, c.stops); }; J('锦河地铁南北线', ['m1', 'm3', 'm6', 'hub', 'm10']); J('锦河地铁东西线', ['m5', 'm6', 'm7']); J('锦河地铁环线', ['m14', 'm2', 'm1', 'm13', 'm4', 'm7', 'm12', 'm9', 'hub', 'm11', 'm8', 'm5', 'm14']);
  const yh: Record<string, [number, number, string]> = { hub: [-282, -942, '体育中心站'] }, Y = (n: string, ids: string[]) => { const c = chain(yongdong.METRO, ids, yh); metro(n, 'll:117.55,31.95', c.p, c.stops); }; Y('永东地铁南北线', ['m8', 'm1', 'hub', 'm2', 'm3', 'm4', 'm5']); Y('永东地铁东西线', ['m7', 'm6', 'hub', 'm9', 'm10']);
  metro('云上地铁南北线', yunshang.SITE, [[1300, -9200], [1000, -6600], [1250, -4000], [830, -760], [1150, 500], [1500, 3300], [1750, 4300], [1700, 6300], [2400, 8700]], [[3, '换乘站']]); metro('云上地铁东西线', yunshang.SITE, [[-12300, -900], [-9300, -1300], [-6500, -2700], [-3950, -3300], [-1700, -2300], [830, -760], [3000, -700], [5600, -900], [8300, 300]], [[3, '中央站'], [5, '换乘站']]);
  metro('金加仑港地铁一号线', 'jinjialun:', [[-5200, -560], [-3600, -640], [-2200, -640], [-900, -480], [60, -640], [460, -1960], [430, -4200], [200, -6200], [60, -8600]], [[0, '钢铁厂'], [3, '港口'], [5, '骑士一路起点站'], [8, '北郊']], 770);
  metro('永夜港地下隧道', 'yongye:', [[-2300, -6300], [-1300, -5100], [-600, -3980], [0, -2700], [350, -1500], [500, -500]], [[2, '隧道入口']], -2, true);
  // 航线
  const H = ROUTES.hangxian, hs = site(H.site), LL = (p: P[]) => p.map(([x, z]) => { const l = hs.toLL(x, z); return [l.lon, l.lat] as P; }), way = (name: string, p: P[], from: number, stops: [number, string][], o: { up?: number; gone?: number } = {}) => T.push(far('route', name, p, { from, stops, ...o }));
  way('银月湾—百越海峡航线', LL(H.p), 661, [[0, '银月湾'], [11, '薯条港'], [15, '环形岛']]); way('安乐岛—珊瑚城航线', LL(H.also![0].p), 723, [[0, '安乐岛'], [2, '珊瑚城']]);
  const pin = (key: string, x = 0, z = 0): P => { const l = site(key).toLL(x, z); return [l.lon, l.lat]; }, JL = pin('jinjialun:', 0, 500), YY = pin('yongye:', -900, 0), ST = pin('shutiao:'), sea: P[] = [[82.6, 16.3], [84.2, 17.3], [86.6, 18.8], [89.5, 20], [92.0, 21.05]];
  way('银月湾—金加仑港航线', [JL, ...sea], 661, [[0, '金加仑港'], [5, '银月湾']]); way('金加仑港—薯条港航线', [JL, [82.6, 16.0], [86.5, 13.2], [92, 8.4], [95.6, 6.2], [98.3, 5.2], [100.5, 3.2], [102.3, 1.65], [103.45, 1.08], [103.86, 1.2]], 692, [[9, '薯条港']]);
  way('金加仑港—西帆港航线', [JL, [82.2, 15.8], [81.6, 14.4], [81.4, 12], [82.3, 8.6], [82, 6], [80.2, 5.4], [78.4, 6.6], [76.2, 8.4], [74.4, 12], [72.9, 15.4], [72.5, 18.5], [72.78, 18.9]], 754, [[12, '西帆港']]);
  way('永夜港—西帆港航线', [[72.78, 18.9], [72.2, 18.2], [66, 12], [58, 2], [52, -8], [48, -20], [40, -31], [30, -35.2], [21.5, -36], [18.0, -35], YY], 817, [[10, '永夜港']], { gone: 954 });
  way('西帆港—海涯航线', [[103.86, 1.2], [104.6, 2], [106, 5], [109.6, 9.4], [111.2, 13], [111.3, 16.6], [109.6, 18.2], [109, 20], [108.5, 21.5]], 849, [[8, '一号定居点']]);
  const SG = pin('qingquan:', 0, -9000), LX = pin('lixiang:'); way('理想城—曙光城航班', [LX, [118, 31.9], [114, 32.7], SG], 518, [], { up: 10000 }); way('曙光城—薯条港飞艇', [SG, [108.6, 26], [107.4, 18], [105.4, 8], ST], 662, [], { up: 7000 }); way('曙光城—开拓城飞艇', [SG, [98, 34.6], [80, 32.5], [62, 24.5], [48, 14.5], [36, 6]], 532, [], { up: 7500 });
  return T;
}
let ALL: Track[] | undefined;
export const tracks = (): Track[] => ALL ??= build();
