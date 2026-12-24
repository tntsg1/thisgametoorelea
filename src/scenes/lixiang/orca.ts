// 虎鲸运输机：隔一段时间从城外飞来，在外圈大厦楼顶的停机坪上空悬停、垂直落下，停一会儿再起飞离开（420）。黑背白腹、背鳍一样的垂尾、四台可倾转的等离子发动机，轮廓照图鉴里的虎鲸（src/gallery/models/orca.ts）简化。
// 班次、进近的路线、停多久都是推测。位置只由时刻决定，所以谁来看都一样。
import { hash3 } from '../../shared/noise.ts';
import { edge } from '../city/sites/lixiang/plan.ts';
import { town } from '../city/town.ts';
import { Build, S, smooth, type Craft, type Skin, type V } from './craft.ts';
import type { Blocks } from './routes.ts';

/** 停机坪：中心、台面海拔、朝城外的方向 */
export interface Pad { x: number; y: number; z: number; nx: number; nz: number }
/** 外圈楼顶放得下虎鲸的停机坪，并且朝外的进近路线上没有东西挡着 */
export function pads(B: Blocks): Pad[] {
  const T = town('lixiang'), out: Pad[] = []; for (const p of T.s.places) if (p.id.startsWith('lx:rim')) { const e = p.era(500); for (const q of e.items) {
    if (q.r < 36 || q.r > 41) continue; const b = e.blds.find(b => Math.hypot(b.x - q.x, b.z - q.z) < 1); if (!b) continue; const s = edge(q.x + b.uz * 30, q.z - b.ux * 30) > edge(q.x, q.z) ? 1 : -1, P: Pad = { x: q.x, y: (b.y ?? 0) + b.h + 9, z: q.z, nx: b.uz * s, nz: -b.ux * s };
    let free = true; for (let t = 0; t < LAP && free; t += 1) { const f = flight(P, t); if (f && B.hit(f.x, f.z, f.y + 3.5, 17, 4)) free = false; } if (free) out.push(P);
  } } return out;
}
/** 一班的时间表（秒）：进近、下落、停着、升起、离开；一共多久一班 */
const IN = 95, DOWN = 16, STAY = 90, UP = 14, OUT = 80, FAR = 6500, OVER = 46; export const LAP = IN + DOWN + STAY + UP + OUT;
export interface Pose { x: number; y: number; z: number; /** 机头方向（水平单位向量） */ hx: number; hz: number; /** 抬头（弧度） */ pitch: number; /** 发动机：0 朝后，1 朝下 */ tilt: number; /** 推力 0–1 */ power: number }
const ease = (a: number, b: number, t: number) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
/** 起飞后 t 秒的姿态。不在天上也不在坪上时没有 */
export function flight(p: Pad, t: number): Pose | undefined {
  if (t < 0 || t >= LAP) return undefined; let d = 0, h = 0, turn = 0, pitch = 0, tilt = 1, power = 1; const T1 = IN + DOWN, T2 = T1 + STAY, T3 = T2 + UP;
  if (t < IN) { const u = 1 - t / IN; d = FAR * u ** 2.2; h = OVER + 430 * u ** 1.7; tilt = 1 - ease(.30, .62, u); pitch = .10 * ease(0, .12, u) * (1 - ease(.35, .7, u)); power = .55 + .45 * (1 - u); }
  else if (t < T1) h = OVER * (1 - ease(IN, T1, t)); else if (t < T2) power = Math.max(0, 1 - (t - T1) / 5) + ease(T2 - 10, T2, t);
  else if (t < T3) { h = OVER * ease(T2, T3, t); turn = ease(T2 + UP * .35, T3 + 3, t); } else { const u = (t - T3) / OUT; d = FAR * u ** 2.2; h = OVER + 460 * u ** 1.6; turn = ease(T2 + UP * .35, T3 + 3, t); tilt = 1 - ease(.12, .45, u); pitch = -.07 * ease(0, .12, u) * (1 - ease(.4, .8, u)); }
  const a = turn * Math.PI, hx = -p.nx, hz = -p.nz; return { x: p.x + p.nx * d, y: p.y + h, z: p.z + p.nz * d, hx: hx * Math.cos(a) - hz * Math.sin(a), hz: hx * Math.sin(a) + hz * Math.cos(a), pitch, tilt, power };
}
/** 同时有几架在班次里 */ export const SHIPS = 3;
/** 第 k 架在 t 秒时：哪个坪、这一班飞了多久 */
export function slot(n: number, k: number, t: number): [number, number] { const GAP = 40, C = LAP + GAP, q = t + k * C / SHIPS, turn = Math.floor(q / C); /* 每架只用自己那三分之一的坪，不会两架落在一起 */ const m = Math.floor(n / SHIPS); return [k + SHIPS * Math.floor(hash3(turn, k, 41) * m), q - turn * C]; }

/** 前后两对发动机的转轴：高、前后位置 */ export const AX: [number, number][] = [[3.97, -5.4], [4.05, 4.2]];
export function orca(): Craft {
  const b = new Build(), black: Skin = { c: [.020, .026, .030], r: .34, m: .1 }, white: Skin = { c: [.64, .67, .68], r: .38, m: .05 }, blue: Skin = { c: [.075, .44, .70], r: .4, m: 0 }, steel: Skin = { c: [.30, .31, .33], r: .32, m: .85 };
  const q = smooth([[-12.6, .10, 2.72, 2.90, 2], [-12.2, .68, 2.24, 3.44, 2], [-11, 1.44, 1.70, 4.22, 2.2], [-9, 1.98, 1.38, 4.84, 2.5], [-6.5, 2.26, 1.24, 5.10, 2.9], [-3, 2.34, 1.20, 5.12, 3.2], [4, 2.32, 1.22, 5.10, 3.2], [7.6, 2.10, 1.49, 5.06, 3], [9.8, 1.52, 2.76, 4.96, 2.5], [11.8, .80, 3.70, 4.78, 2.2], [13.2, .20, 4.24, 4.60, 2]], 4);
  b.loft(q, 36, (i, a) => { const s = Math.sin(a), z = (q[i][0] + q[i + 1][0]) / 2; return z > -11.2 && z < -8.4 && s > .18 ? S.glass : z > -8.2 && z < -6.4 && s > .20 && s < .52 ? white : s > .06 ? black : s > -.10 ? blue : white; });
  /** 翼面：根和尖的中点、弦长、厚度；up 是厚度方向 */
  const fin = (A: V, ca: number, ta: number, C: V, cb: number, tb: number, up: V, s: Skin) => { const F: [number, number][] = [[-.5, 0], [-.28, .5], [.10, .42], [.5, 0], [.10, -.42], [-.28, -.5]], P = (M: V, c: number, t: number, f: [number, number]): V => [M[0] + up[0] * f[1] * t, M[1] + up[1] * f[1] * t, M[2] + f[0] * c], ax = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], flip = (up[1] * ax[0] - up[0] * ax[1]) > 0; for (let i = 0; i < 6; i++) { const f = F[i], g = F[(i + 1) % 6], v: V[] = [P(A, ca, ta, f), P(A, ca, ta, g), P(C, cb, tb, g), P(C, cb, tb, f)]; b.quad(...(flip ? v : [v[3], v[2], v[1], v[0]]) as [V, V, V, V], s); } for (const [i, j, k, l] of [[0, 1, 2, 3], [3, 4, 5, 0]]) { const v = [i, j, k, l].map(e => P(C, cb, tb, F[e])); b.quad(...(flip ? v : v.reverse()) as [V, V, V, V], s); } };
  b.both(s => {
    AX.forEach(([y, z], i) => {
      const x1 = i ? 6.7 : 5.3; fin([s * 1.9, y, z + (i ? -1.9 : -1.4)], i ? 4.4 : 3.8, .55, [s * x1, y + .05, z], 2.5, .36, [0, 1, 0], black); const cx = s * (x1 + 1.05), T = (k: Skin): Skin => ({ ...k, tip: i + 1 });
      // 短舱：前面进气口，后面喷口
      const R: [number, number][] = [[-2.0, .56], [-1.9, .76], [-1.1, .90], [.4, .88], [1.5, .70], [2.0, .60]], N = 18, ring = (r: number, z0: number, t: number): V => [cx + Math.cos(t / N * 2 * Math.PI) * r, y + Math.sin(t / N * 2 * Math.PI) * r, z + z0]; for (let j = 0; j < R.length - 1; j++) for (let t = 0; t < N; t++) b.quad(ring(R[j][1], R[j][0], t + 1), ring(R[j][1], R[j][0], t), ring(R[j + 1][1], R[j + 1][0], t), ring(R[j + 1][1], R[j + 1][0], t + 1), T(j === 4 ? steel : black));
      for (let t = 0; t < N; t++) { const a = b.v([cx, y, z - 1.86], [0, 0, -1], T(S.belly)), c = b.v(ring(.57, -1.99, t), [0, 0, -1], T(S.belly)), d = b.v(ring(.57, -1.99, t + 1), [0, 0, -1], T(S.belly)); b.tri(a, d, c); const e: Skin = { c: [.45, .72, 1], r: .4, m: 0, e: 1, own: true, tip: i + 1 }, f = b.v([cx, y, z + 1.9], [0, 0, 1], e), g = b.v(ring(.60, 1.99, t), [0, 0, 1], e), h = b.v(ring(.60, 1.99, t + 1), [0, 0, 1], e); b.tri(f, g, h); }
      b.box(s * (x1 + .2), y + .05, z, .35, .26, .42, steel);
    });
    fin([s * .4, 4.45, 10.6], 2.4, .30, [s * 4.5, 4.62, 12.9], .7, .10, [0, 1, 0], black); b.box(s * 2.36, 1.62, .4, .5, .42, 3.6, white, .4); for (const z of [-.9, .9]) b.box(s * 2.5, .46, z, .16, .46, .46, S.belly, .1);
    for (const z of [-4.2, -2.6, 1.4, 3.0, 4.6]) b.box(s * 2.335, 3.75, z, .015, .17, .26, { c: [1, .86, .66], r: .4, m: 0, e: .35 }); b.box(s * 2.36, 3.10, 0, .012, .05, 5.8, { c: [.5, .8, 1], r: .4, m: 0, e: .5 });
  });
  fin([0, 4.7, 8.2], 4.4, .36, [0, 8.2, 11.9], 1.2, .14, [1, 0, 0], black); b.box(0, .45, -8.1, .26, .45, .45, S.belly, .1); b.box(0, 1.0, -8.1, .10, .5, .10, steel); b.box(0, 1.30, -10.2, .5, .05, .12, { c: [1, 1, 1], r: .3, m: 0, e: 1 }); return b.done([-12, 1.3, 13, 4.4, 25.8]);
}
