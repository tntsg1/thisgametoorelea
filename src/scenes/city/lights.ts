// 一个区块里会照亮周围的灯（在 Worker 里算）：发光的构件、远一级没画出来的路灯、亮着灯的楼从窗口漏出来的光。
// 每盏灯顺便算好 32 个方向上到最近那栋楼的距离，画灯光时用它挡光。
import type { LampSet } from '../../../contracts/world.ts';
import { heads, LAMP } from '../../engine/lamps.ts';
import type { Bld, Street } from './city.ts';

const WARM = [1, .7, .4], /** 理想城的路灯，和两种窗光 */ COLD = [.71, .8, .9], PANE = [[.78, .87, 1], [1, .85, .68]], /** 路灯光强，和 mesh.ts 里灯头折算出来的一致 */ POST = 30, D = 32, FAR = 63, COS = Array.from({ length: D }, (_, k) => Math.cos(k / D * Math.PI * 2)), SIN = Array.from({ length: D }, (_, k) => Math.sin(k / D * Math.PI * 2));
export function lightSet(lamps: number[], bs: Bld[], foot: (b: Bld) => number, cx: number, cy: number, cz: number, streets: Street[], here: (q: { x: number; z: number }) => boolean, ground: (x: number, z: number) => number, cold = false): LampSet | undefined {
  const a = lamps.slice(); for (const s of streets) for (const [x, z] of heads(s)) if (here({ x, z })) a.push(x - cx, ground(x, z) + LAMP.H - cy, z - cz, POST, ...(cold ? COLD : WARM));
  // 窗光：长边各算一盏，亮的楼四面都算，贴着墙外，高度取底层窗户的位置
  for (const b of bs) { const H = b.h * b.keep, fab = !!b.tag?.startsWith('fab'), J = fab ? 24 : Math.min(b.lit * (b.a + b.b) * Math.min(H, 24) * .012, 9); /* 新厂房四面墙上有照堆场的灯 */ if (b.lit <= .08 || b.pre || b.fallen || J < .5) continue; const y = foot(b) + Math.min(fab ? 9 : 3.4, H * .5) - cy; const both = J > 3; for (let k = 0; k < 4; k++) { const long = (k < 2) === (b.b >= b.a); if (!long && !both) continue; const p = k < 2 ? (k ? -1 : 1) * (b.a + 1.1) : 0, q = k < 2 ? 0 : (k & 1 ? -1 : 1) * (b.b + 1.1); a.push(b.x + b.ux * p - b.uz * q - cx, y, b.z + b.uz * p + b.ux * q - cz, J * (long ? 1 : .6), ...(cold ? PANE[b.seed % 5 < 3 ? 0 : 1] : WARM)); } }
  const n = a.length / 7; if (!n) return; if (cold) for (let i = 3; i < a.length; i += 7) a[i] *= LAMP.WHITE; const p = new Float32Array(n * 4), c = new Uint8Array(n * 4), o = new Uint32Array(n * 8), d = new Float32Array(D);
  // 按 64 米的格子登记楼，每盏灯只和附近的楼比
  const G = 64, grid = new Map<number, number[]>(), top = new Float64Array(bs.length), put = (i: number, j: number, k: number) => { const q = i * 65536 + j, e = grid.get(q); if (e) e.push(k); else grid.set(q, [k]); };
  for (let k = 0; k < bs.length; k++) { const b = bs[k]; if (b.fallen) continue; top[k] = foot(b) + b.h * b.keep - cy; const R = Math.hypot(b.a, b.b); for (let i = Math.floor((b.x - R) / G); i <= (b.x + R) / G; i++) for (let j = Math.floor((b.z - R) / G); j <= (b.z + R) / G; j++) put(i, j, k); }
  const seen = new Int32Array(bs.length).fill(-1);
  for (let i = 0, e = 0; i < n; i++, e += 7) {
    const x = a[e], y = a[e + 1], z = a[e + 2], wx = x + cx, wz = z + cz, reach = Math.min(FAR, Math.sqrt(a[e + 3] / .012)); for (let k = 0; k < 4; k++) p[i * 4 + k] = a[e + k]; for (let k = 0; k < 3; k++) c[i * 4 + k] = Math.min(255, a[e + 4 + k] * 255); d.fill(FAR);
    for (let gi = Math.floor((wx - reach) / G); gi <= (wx + reach) / G; gi++) for (let gj = Math.floor((wz - reach) / G); gj <= (wz + reach) / G; gj++) for (const q of grid.get(gi * 65536 + gj) ?? []) {
      if (seen[q] === i) continue; seen[q] = i; if (top[q] < y - 2) continue; const b = bs[q], X = wx - b.x, Z = wz - b.z, s = X * b.ux + Z * b.uz, t = -X * b.uz + Z * b.ux, as = Math.abs(s), at = Math.abs(t); if (as < b.a && at < b.b || as > b.a + reach || at > b.b + reach) continue;
      for (let k = 0; k < D; k++) { const ux = COS[k], uz = SIN[k], ds = ux * b.ux + uz * b.uz || 1e-9, dt = -ux * b.uz + uz * b.ux || 1e-9, s0 = (-b.a - s) / ds, s1 = (b.a - s) / ds, u0 = (-b.b - t) / dt, u1 = (b.b - t) / dt, near = Math.max(0, Math.min(s0, s1), Math.min(u0, u1)); if (near < d[k] && near < Math.min(Math.max(s0, s1), Math.max(u0, u1))) d[k] = near; }
    }
    for (let k = 0; k < D; k++) o[i * 8 + (k >> 2)] |= Math.min(255, Math.round(d[k] * 4)) << (k & 3) * 8;
  }
  return { p, c, o };
}
