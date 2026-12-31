// 大荒漠四大工业区的核心厂区：在哪里、多大、地面多高。地形、网格、着色器共用。每个核心区铺在一格公路网的正中，外面照旧是一格格的街区。
// 依据：西边原料和粗加工、北边物流仓储和写字楼、东边加工组装、南边接收太空的能源和海水淡化（502）；北边废墟里的地下通道、写字楼、仓库绕成迷宫，东边沙化最重（517）；管道破口养出绿洲和沙虫（529）。位置、外形、尺寸是推测。
import { R } from './geo.ts';
import { G, gnoise3, smooth } from './noise.ts';
type Box = readonly [cx: number, cz: number, hx: number, hz: number];
export interface Zone { id: string; lon: number; lat: number; /** 地面海拔 */ y: number; /** 外形：几个方块拼起来。东 x、南 z，米。最后一个是伸到公路边的走廊 */ box: readonly Box[]; /** 沙子漫到多厚、盖住几成 */ sand: readonly [number, number] }
export const ZN: readonly Zone[] = [
  { id: 'ind_west', lon: 3.88990, lat: 10.46732, y: 304, box: [[0, 0, 8250, 2750], [550, -4200, 7300, 1500], [-600, 4150, 7450, 1450], [10550, 0, 2400, 190]], sand: [7.5, .12] },
  { id: 'ind_north', lon: 23.69305, lat: 14.85052, y: 917, box: [[0, 0, 3250, 6900], [0, -600, 7000, 1700], [-4500, 2600, 1300, 1550], [0, 9850, 190, 3000]], sand: [5, .5] },
  { id: 'ind_east', lon: 35.71639, lat: 5.27145, y: 443, box: [[-1250, -900, 6450, 4950], [6250, -200, 2000, 5650], [-1500, 4800, 4300, 900], [-10300, 0, 2700, 190]], sand: [13, -.22] },
  { id: 'ind_south', lon: 27.70083, lat: -14.37946, y: 1117, box: [[-150, -3000, 7900, 2550], [450, 2950, 7100, 3500], [0, -9200, 190, 3700]], sand: [7, .1] }];
const D = Math.PI / 180;
/** 地下货运枢纽的坑：北区正中，离核心区原点 */ export const HOLE = { k: 1, x: 0, z: -600, a: 640, b: 300, d: 54 } as const;
/** 到第 k 个核心区边线的距离，里面是负的 */
export const zoneOut = (k: number, x: number, z: number): number => { let d = 1e9; for (const [cx, cz, hx, hz] of ZN[k].box) d = Math.min(d, Math.max(Math.abs(x - cx) - hx, Math.abs(z - cz) - hz)); return d; };
const Q = { k: 0, x: 0, z: 0 };
/** 经纬度 → 哪个核心区、离它中心东、南多少米。都不挨着返回 undefined。返回的对象是共用的 */
export function fromZone(lon: number, lat: number): typeof Q | undefined { for (let k = 0; k < 4; k++) { const o = ZN[k]; if (Math.abs(lon - o.lon) > .155 || Math.abs(lat - o.lat) > .155) continue; Q.k = k; Q.x = (lon - o.lon) * D * R * Math.cos(o.lat * D); Q.z = (o.lat - lat) * D * R; return Q; } return; }
/** 地面压平几分 */ export const zoneFlat = (k: number, x: number, z: number): number => smooth(2300, 420, zoneOut(k, x, z));
const n3 = (x: number, y: number, k: number) => { gnoise3(x, y, k); return G.v; };
/** 比厂区地面高多少：货运枢纽挖下去；荒废以后沙子一片片漫进来 */
export function zoneRise(k: number, x: number, z: number, ruin: boolean): number {
  if (k === HOLE.k) { const e = Math.max(Math.abs(x - HOLE.x) - HOLE.a, Math.abs(z - HOLE.z) - HOLE.b); if (e < 30) return -HOLE.d * smooth(18, -8, e); } if (!ruin) return 0; const [h, lo] = ZN[k].sand, s = 70 + k * 3.7;
  const a = n3(x / 1700 + z / 5200, z / 760, s) + .55 * n3(x / 460, z / 230, s + 1.3) + .22 * n3(x / 130, z / 74, s + 2.1); return h * smooth(lo, lo + .95, a + .3 * smooth(-1800, 0, zoneOut(k, x, z)));
}
// ───────── 着色器 ─────────
const F = (v: number) => { const s = v.toPrecision(9), q = /[.e]/.test(s) ? s : s + '.'; return v < 0 ? `(${q})` : q; };
/** P 是面内坐标。返回到最近一个核心区边线的距离，里面是负的 */
export const zoneGLSL = `float zoneD(vec2 P){float r=1e9;vec2 d,q;\n${ZN.map(o => { const a = o.lon * D, b = o.lat * D, X = a * R, t = Math.atan(Math.tan(b) / Math.cos(a)), c2 = Math.cos(b) ** 2, p = Math.cos(a) * c2 / Math.cos(t) ** 2, e = -Math.tan(b) * Math.sin(a) / Math.cos(a) * c2; return ` d=P-vec2(${F(X)},${F(t * R)});if(abs(d.x)<16000.&&abs(d.y)<20000.){q=vec2(${F(Math.cos(b))}*d.x,${F(-p)}*d.y+${F(-e)}*d.x);${o.box.map(([x, z, i, j]) => `r=min(r,max(abs(q.x-${F(x)})-${F(i)},abs(q.y-${F(z)})-${F(j)}));`).join('')}}`; }).join('\n')}\n return r;}`;
