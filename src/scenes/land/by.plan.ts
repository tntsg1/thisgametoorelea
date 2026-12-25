// 百越城外手画的几条“线”：三座港口近海的拦网、淡水管道入海的一段、沿海公路北边的果园农场。它们和公路一样切段、按远近加载，只是不走选线。
// 依据：三座港口近海都拉着拦网（薯条港 684、油条港 733、馒头港 922）；海底淡水管道 691 开工、718 通水；717 起沿海公路路北是围着栅栏的果园和农场；1026 起郊外种棉花、甘蔗，朝森林的一面有铁丝网和围墙。位置、长度、式样都是推测。
// 只有数据和坐标，不引用 links.ts（它要引用这里）。
import { D2R, R, site } from '../../shared/geo.ts';
import { curve, type P } from '../city/poly.ts';
import type { Link } from './links.ts';

/** 农场的轴线离公路中线多远；农场从公路中线起量的外沿 */ export const AX = 190, EDGE = 352;
interface Spec { id: string; kind: 'net' | 'pipe'; name: string; from: number; key: string; hw: number; pts: P[]; /** 会变样的章号 */ turn?: number[]; /** 船进出的口子，占全长的比例 */ gates?: number[] }
const CHIP = 'll:103.895,1.2935', OIL = 'll:103.947,1.144', BUN = 'll:103.434,-0.566';
const SPECS: Spec[] = [
  { id: 'by_net_st', kind: 'net', name: '薯条港拦网', from: 684, key: CHIP, hw: 1, pts: [[-2220, 1330], [-1900, 1800], [-1000, 1950], [300, 1600], [1500, 1050], [2450, 450], [2800, -60]], gates: [.52] },
  { id: 'by_net_gy', kind: 'net', name: '薯条港工业区拦网', from: 717, key: CHIP, hw: 1, pts: [[-2360, 1360], [-2600, 2050], [-3500, 2800], [-4500, 3500], [-5400, 3800], [-5950, 3400], [-5960, 2700]], gates: [.6] },
  { id: 'by_net_yt', kind: 'net', name: '油条港拦网', from: 733, key: OIL, hw: 1, pts: [[-1800, 0], [-1650, -720], [-600, -1250], [700, -1300], [2200, -980], [3150, -640], [3400, -190]], gates: [.4] },
  { id: 'by_net_mt', kind: 'net', name: '馒头港拦网', from: 922, key: BUN, hw: 1, pts: [[-30, -2250], [900, -2100], [1700, -1000], [1900, 200], [1500, 1400], [700, 2000], [-110, 2100]], gates: [.5] },
  { id: 'by_pipe', kind: 'pipe', name: '海底淡水管道入海处', from: 691, key: CHIP, hw: 1.6, pts: [[2560, -1650], [3050, -1600], [3400, -1400], [3620, -1270], [3860, -1170], [4300, -1040], [5000, -930]], turn: [718] },
];
/** 手画的线凑成一条 Link */ export const make = (land: string, seed: number, o: Omit<Spec, 'pts' | 'key'>, ll: P[], y: number, kind: Link['kind']): Link => {
  const n = ll.length, L: Link = { id: o.id, land, cave: false, kind, name: o.name, hw: o.hw, from: o.from, ruin: 0, ends: [0, 0, 0, 0], n, lon: Float64Array.from(ll, p => p[0]), lat: Float64Array.from(ll, p => p[1]), y: new Float32Array(n).fill(y), dg: new Float32Array(n), t: new Uint8Array(n), s: new Float64Array(n), len: 0, seed, turn: o.turn, gates: o.gates };
  for (let k = 1; k < n; k++) L.s[k] = L.s[k - 1] + Math.hypot((L.lon[k] - L.lon[k - 1]) * Math.cos(L.lat[k] * D2R), L.lat[k] - L.lat[k - 1]) * D2R * R; L.len = L.s[n - 1]; return L;
};
/** q0：编号从哪里起，和 decode 的错开 */
export function handmade(road: Link, q0: number): Link[] {
  const out = SPECS.map((o, i) => { const f = site(o.key); return make('baiyue', (q0 + i) * 101 + 7, o, curve(o.pts, 40).map(p => { const e = f.toLL(p[0], p[1]); return [e.lon, e.lat]; }), o.kind === 'net' ? 0 : 3, o.kind); });
  // 农场：公路往北平移。方向先抹平，免得弯道内侧的田垄挤在一起
  const f = site(CHIP), p: P[] = []; for (let i = 0; i < road.n; i++) { const e = f.fromLL(road.lon[i], road.lat[i]); p.push([e[0], e[1]]); } const at = (s: number): P => { let i = 0; while (i < road.n - 2 && road.s[i + 1] < s) i++; const u = (s - road.s[i]) / (road.s[i + 1] - road.s[i] || 1); return [p[i][0] + (p[i + 1][0] - p[i][0]) * u, p[i][1] + (p[i + 1][1] - p[i][1]) * u]; }, q: P[] = [];
  for (let s = 260; s < road.len - 90; s += 20) { const a = at(Math.max(0, s - 170)), b = at(Math.min(road.len, s + 170)), c = at(s), L = Math.hypot(b[0] - a[0], b[1] - a[1]); q.push([c[0] - (b[1] - a[1]) / L * AX, c[1] + (b[0] - a[0]) / L * AX]); }
  out.push(make('baiyue', (q0 + 40) * 101 + 7, { id: 'by_farm', kind: 'net', name: '沿海公路北边的果园农场', from: road.from, hw: AX, turn: [1026] }, q.map(p => { const e = f.toLL(p[0], p[1]); return [e.lon, e.lat]; }), 5, 'farm')); return out;
}
