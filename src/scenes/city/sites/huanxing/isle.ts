// 环形岛（海鸥港）的外形：人填出来的一条带子，首尾几乎接上，中间是潟湖（661）；陆地不到三十平方公里的一半（661、722）。坐标系 shanhu:huanxing，米，x 向东、z 向南，原点在潟湖里。
// 战前吹沙船只圈出一圈轮廓，战后用建筑垃圾一块一块往外填，所以岸线是一段段直的、互相错开的填海块，没有沙滩和山（661）。哪一段宽哪一段窄、口子开在西边是推测。
import { mix } from '../../../../shared/noise.ts';
import { Path, type P } from '../../poly.ts';
import { isleOf } from '../nanhai/isle.ts';

export const SITE = 'shanhu:huanxing';
/** 带子的中线：从西边的口子起，往北、往东绕一圈回来。中线点、朝外多宽、朝里多宽 */
const ST: [number, number, number, number][] = [[-2960, -880, 200, 230], [-2730, -1400, 330, 300], [-2400, -1720, 540, 330], [-1700, -2180, 556, 400], [-1000, -2640, 520, 420], [-120, -2790, 360, 400], [860, -2640, 430, 420], [1800, -2180, 560, 520], [2560, -1420, 540, 430], [3020, -500, 330, 320], [2920, 420, 380, 340], [2400, 1160, 540, 420], [1640, 1580, 400, 330], [800, 1800, 280, 270], [-120, 2060, 360, 330], [-1080, 2160, 540, 420], [-1780, 1560, 450, 380], [-2420, 1000, 330, 330], [-2940, 380, 270, 250], [-3030, -420, 200, 210]];
const hash = (i: number, k: number): number => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
/** 带子上的一点：中线位置、朝外的法向、朝外朝里的宽 */
export interface At { x: number; z: number; nx: number; nz: number; o: number; i: number; s: number }
const RAW: At[] = (() => {
  const out: At[] = [], n = ST.length, g = (i: number) => ST[Math.max(0, Math.min(n - 1, i))]; for (let i = 0; i < n - 1; i++) { const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), k = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 20)); for (let j = 0; j < k + (i === n - 2 ? 1 : 0); j++) { const t = j / k, t2 = t * t, t3 = t2 * t, f = (m: 0 | 1 | 2 | 3) => .5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t2 + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t3); out.push({ x: f(0), z: f(1), nx: 0, nz: 0, o: mix(b[2], c[2], t), i: mix(b[3], c[3], t), s: 0 }); } }
  out.forEach((q, i) => { const a = out[Math.max(0, i - 3)], b = out[Math.min(out.length - 1, i + 3)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; q.nx = (b.z - a.z) / l; q.nz = -(b.x - a.x) / l; if (i) q.s = out[i - 1].s + Math.hypot(q.x - out[i - 1].x, q.z - out[i - 1].z); }); return out;
})();
export const LEN = RAW[RAW.length - 1].s;
/** 沿中线 s 米处 */
export const along = (s: number): At => { let a = 0, b = RAW.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (RAW[m].s <= s) a = m; else b = m; } const p = RAW[a], q = RAW[b], t = Math.max(0, Math.min(1, (s - p.s) / (q.s - p.s || 1))), l = Math.hypot(mix(p.nx, q.nx, t), mix(p.nz, q.nz, t)) || 1; return { x: mix(p.x, q.x, t), z: mix(p.z, q.z, t), nx: mix(p.nx, q.nx, t) / l, nz: mix(p.nz, q.nz, t) / l, o: mix(p.o, q.o, t), i: mix(p.i, q.i, t), s }; };
/** 带子坐标 → 平面：t 朝外为正 */ export const on = (s: number, t: number): P => { const q = along(s); return [q.x + q.nx * t, q.z + q.nz * t]; };
/** 一块一块的填海区：起止、朝外和朝里填到多宽。相邻两块错开几十米 */
export interface Sector { k: number; s0: number; s1: number; o: number; i: number }
export const SECTORS: Sector[] = (() => { const out: Sector[] = []; let s = 0; for (let k = 0; s < LEN - 120; k++) { let e = s + 250 + 190 * hash(k, 1); if (LEN - e < 260) e = LEN; const q = along((s + e) / 2), port = q.x < -900 && q.z < -1500 && q.x + q.z < -3700; out.push({ k, s0: s, s1: e, o: Math.max(150, q.o + (port ? 0 : 230 * (hash(k, 2) - .5))), i: Math.max(150, q.i + 190 * (hash(k, 3) - .5)) }); s = e; } return out; })();
export const sectorAt = (s: number): Sector => SECTORS.find(q => s < q.s1) ?? SECTORS[SECTORS.length - 1];
/** 一条沿着带子走的线：每块按自己的宽度走直段，到边界横着错过去 */
export const course = (f: (q: Sector, s: number) => number, step = 60): P[] => { const l: P[] = []; for (const q of SECTORS) { const n = Math.max(1, Math.round((q.s1 - q.s0) / step)); for (let j = 0; j <= n; j++) { const s = q.s0 + (q.s1 - q.s0) * j / n, a = Math.max(q.s0 + (q.k ? .6 : 0), Math.min(q.s1 - (q.s1 < LEN ? .6 : 0), s)); l.push(on(a, f(q, a))); } } return l; };
export const OUTER = course(q => q.o), INNER = course(q => -q.i), rim: P[] = [...OUTER, ...INNER.slice().reverse()];
const cm = new Path([RAW.map((q): P => [q.x, q.z])], 1100, RAW.map(q => q.s));
/** 平面 → 带子坐标 [s, t] */ export const local = (x: number, z: number): P | undefined => { const n = cm.near(x, z); if (!n) return; const q = along(n.v); return [n.v, (x - q.x) * q.nx + (z - q.z) * q.nz]; };
const calm: [number, number, number][] = Array.from({ length: Math.ceil(LEN / 760) + 1 }, (_, i) => { const q = along(Math.min(LEN, i * 760)); return [q.x, q.z, 860]; });
export const isle = isleOf({ id: 'huanxing', site: SITE, rim, peaks: [], seed: 47, wob: 18, step: 900, calm, flats: [[0, 0, 9000]], rise: 0, reef: () => 130, sand: () => 0,
  bays: [[0, -300, 1300, 16], [1300, -200, 1150, 15], [-1300, -300, 1150, 15], [-1500, 200, 900, 14], [400, 700, 900, 15], [-600, 900, 900, 14], [1000, -1100, 1000, 15], [-300, -1300, 1000, 15], [-3060, -650, 420, 13], [-1650, -3260, 640, 16], [-2250, -2860, 640, 17], [-2760, -2420, 640, 17], [-3200, -1800, 620, 16], [-3560, -1150, 640, 16], [-2500, 1950, 560, 14], [-2950, 1450, 560, 14]] });
export const { COAST, shore, landH, bedH, h: isleH } = isle;
