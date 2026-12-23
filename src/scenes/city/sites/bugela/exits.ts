// 布格拉通往城外的三条路（北、西、东）。城缘到城际公路的起点还有两三公里，这一段原来是真实地形，城市引擎不知道那里的高度，只能画贴图、出不了路面。
// 这里沿路采了真实地形的高度，磨平成一条坡线：路两边几十米的地面照坡线修平，再往外一百多米慢慢接回真实地形；末端和城际公路的路面一样高。
import { clamp, smooth } from '../../../../shared/noise.ts';
import type { P } from '../../poly.ts';

/** 路两边修平的宽度，接回真实地形的宽度；坡线过了接口再往外延一段 */
const FLAT = 34, EASE = 140, STEP = 100;
interface Exit { /** 沿哪个轴走：0 是 x，1 是 z */ ax: 0 | 1; /** 起点、往外的方向 */ u0: number; dir: 1 | -1; /** 每一百米一个高程，最后两三个在城际公路上 */ y: number[]; /** 沟：起止位置和沟底高程，上面架桥 */ gap?: [number, number, number[]] }
const EXITS: Record<'E' | 'W' | 'N', Exit> = {
  E: { ax: 0, u0: 6200, dir: 1, y: [1173.7, 1172.9, 1172.1, 1171.5, 1170.9, 1170.5, 1170.2, 1170.1, 1170.4, 1170.9, 1171.5, 1172, 1172.4, 1172.6, 1172.6, 1172.6, 1172.7, 1172.9, 1173.2, 1173.4, 1173.5, 1173.7, 1173.9, 1174, 1173.9, 1173.9, 1173.8, 1173.7, 1173.4, 1171.1, 1168.8] },
  // 西边这条路在离接口一公里处横过一条黄土沟，六百多米宽、四十米深（真实地形），填不起来，架一座桥
  W: { ax: 0, u0: -5500, dir: -1, y: [1230.1, 1230.3, 1230.4, 1230.6, 1230.8, 1231.3, 1231.7, 1231.8, 1231.5, 1231.1, 1231.2, 1232, 1233.1, 1233.9, 1234.4, 1234.9, 1235.4, 1236, 1237, 1238.1, 1239.3, 1240.5, 1241.7, 1243, 1243.7, 1243.5, 1242.7, 1241.3, 1240.1, 1238.7, 1237.1, 1238.2, 1239.4], gap: [-7215, -7885, [1235, 1210, 1203, 1201, 1195, 1200, 1219, 1243]] },
  N: { ax: 1, u0: -5300, dir: -1, y: [1217.5, 1216.7, 1216.5, 1217, 1217.8, 1218.6, 1219, 1219.3, 1219.4, 1219.4, 1219.2, 1216.9, 1213.9, 1211.2, 1209.9, 1210, 1210.4, 1210.9, 1211.2, 1212.4, 1214.2, 1217, 1219.9, 1221.7, 1221.8, 1220.2, 1216.4, 1211.6, 1206.9, 1207, 1207.2] },
};
const at = (y: number[], t: number) => { const n = y.length - 1, i = Math.min(n - 1, Math.max(0, Math.floor(t))), f = clamp(t - i), a = y[Math.max(0, i - 1)], b = y[i], c = y[i + 1], d = y[Math.min(n, i + 2)]; return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); };

/** road 是三条路的中心线，由城里往外 */
export function exits(road: Record<'E' | 'W' | 'N', P[]>) {
  const all = (['E', 'W', 'N'] as const).map(k => { const e = EXITS[k], n = e.y.length - 1, L = n * STEP, c = new Float64Array(n * 2 + 1), q = road[k]; for (let i = 0; i <= n * 2; i++) { const u = e.u0 + e.dir * i * STEP / 2; let j = 0; while (j < q.length - 2 && (q[j + 1][e.ax] - u) * e.dir < 0) j++; const a = q[j], b = q[j + 1], t = (u - a[e.ax]) / (b[e.ax] - a[e.ax] || 1); c[i] = a[1 - e.ax] + (b[1 - e.ax] - a[1 - e.ax]) * Math.min(t, 6); } return { ...e, L, c, lo: Math.min(...c) - FLAT - EASE, hi: Math.max(...c) + FLAT + EASE }; });
  const O = { w: 0, y: 0 }, D = { y: 0, g: 0 }, find = (x: number, z: number) => { for (const e of all) { const u = e.ax ? z : x, v = e.ax ? x : z; if (v < e.lo || v > e.hi) continue; const s = (u - e.u0) * e.dir; if (s < 0 || s > e.L) continue; const t = s / STEP * 2, i = Math.min(e.c.length - 2, Math.floor(t)); return { e, u, s, d: Math.abs(v - e.c[i] - (e.c[i + 1] - e.c[i]) * (t - i)) }; } return undefined; };
  return {
    /** 路廊的权重和坡线高度；不在路廊里返回 undefined */
    bed(x: number, z: number) { const q = find(x, z); if (!q) return; const { e, u, s, d } = q; let w = smooth(0, 90, s) * (1 - smooth(FLAT, FLAT + EASE, d)) * (1 - smooth(e.L - 110, e.L, s)); if (e.gap) { const a = (u - e.gap[0]) * e.dir, b = (u - e.gap[1]) * e.dir; w *= Math.max(1 - smooth(0, 26, a), smooth(-26, 0, b)); } if (w <= 0) return; O.w = w; O.y = at(e.y, s / STEP); return O; },
    /** 桥面和桥下地面的高度 */
    deck(x: number, z: number) { const q = find(x, z); if (!q || !q.e.gap || q.d > 30) return; const { e, u, s } = q, g = e.gap!, t = (u - g[0]) / (g[1] - g[0]); if (t <= 0 || t >= 1) return; D.y = at(e.y, s / STEP); D.g = Math.min(D.y - .2, at(g[2], t * (g[2].length - 1))); return D; },
  };
}
