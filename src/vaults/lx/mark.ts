// 占位记号：人、树、圆柱、圆台这些没有箱体的东西站在哪里。free() 找空地时一起避开，免得把椅子摆到人身上、让人站进柱子里。
import type { Kit } from '../kit.ts';
const AT = new WeakMap<Kit, number[]>();
/** 记下一处：楼面坐标 (x, z)，半径 r，脚底离楼面 y。重复用的部件里面不记，那里的坐标不是楼面的 */
export const note = (k: Kit, x: number, z: number, r: number, y = 0): undefined => { if (k['rec']) return; const [X, Y, Z] = k.w(x, y, z); let q = AT.get(k); if (!q) AT.set(k, q = []); q.push(X, Z, r, Y); };
/** 楼面标高 Y 上记过的地方：[x, z, r, y, …] */ export const noted = (k: Kit) => AT.get(k) ?? [];

// ───────── 楼板、水面和玻璃隔断 ─────────
/** 一块地面：世界坐标的多边形和标高。bad 是水面、草地、电梯筒，不能摆家具 */
export interface Ground { p: [number, number][]; y: number; bad: boolean; box: [number, number, number, number] }
const LAID = new WeakMap<Kit, Ground[]>(), FENCED = new WeakMap<Kit, number[]>();
/** 登记一块地面。重复件里、外壳、顶棚的不算；太小的楼板也不算 */
export const lay = (k: Kit, p: [number, number][], y: number, up: boolean, bad = false): undefined => {
  if (!up || k['rec'] || k['outer'] || /^(ceil|cap)/.test(k.zone)) return; const Y = k.w(0, y, 0)[1], q = p.map(([a, b]): [number, number] => { const w = k.w(a, y, b); return [w[0], w[2]]; }), area = Math.abs(q.reduce((s, a, i) => { const b = q[(i + 1) % q.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2, t = k.tint, wet = bad || k['anim'] === 8 || t[1] > t[0] * 1.14 && t[1] > t[2] * 1.14 && t[1] < .7;
  if (area < (wet ? 3 : 90)) return; const X = q.map(e => e[0]), Z = q.map(e => e[1]); let l = LAID.get(k); if (!l) LAID.set(k, l = []); l.push({ p: q, y: Y, bad: wet, box: [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)] });
};
/** 标高 Y 上下 20 厘米的地面 */ export const grounds = (k: Kit, Y: number) => (LAID.get(k) ?? []).filter(g => Math.abs(g.y - Y) < (g.bad ? 1.6 : .2));
/** 登记一道玻璃、栏杆或台阶沿：每半米一点 */
export const fence = (k: Kit, x0: number, y: number, z0: number, x1: number, z1: number): undefined => { if (k['rec'] || k['outer']) return; const a = k.w(x0, y, z0), b = k.w(x1, y, z1), n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / .5)); let l = FENCED.get(k); if (!l) FENCED.set(k, l = []); for (let i = 0; i <= n; i++) l.push(a[0] + (b[0] - a[0]) * i / n, a[2] + (b[2] - a[2]) * i / n, a[1]); };
/** 标高 Y 上的隔断：[x, z, y, …] */ export const fenced = (k: Kit) => FENCED.get(k) ?? [];

// ───────── 坐着的人对准椅子 ─────────
/** 椅子和沙发登记在这里，按两米见方分格。重复件里的坐标是部件自己的，所以跟着部件的灯光数组分开存 */
type Sit = { X: number; Z: number; Y: number; /** 坐着朝哪边 */ f: [number, number]; /** 能坐的半宽，单人椅是 0 */ w: number; used: number[] };
const SITS = new WeakMap<object, Map<string, Sit[]>>(), cellOf = (X: number, Z: number) => `${Math.floor(X / 2)},${Math.floor(Z / 2)}`;
/** 登记一把椅子或一张沙发。r 是椅子的朝向：靠背在 +z，人朝 −z */
export const sitAt = (k: Kit, x: number, z: number, r: number, w = 0): undefined => {
  const [X, Y, Z] = k.w(x, 0, z), [U, , V] = k.w(x - Math.sin(r), 0, z - Math.cos(r)), l = Math.hypot(U - X, V - Z) || 1; let m = SITS.get(k.lights); if (!m) SITS.set(k.lights, m = new Map()); const s: Sit = { X, Z, Y, f: [(U - X) / l, (V - Z) / l], w, used: [] };
  for (let i = -Math.ceil(w / 2); i <= Math.ceil(w / 2); i++) { const c = cellOf(X - s.f[1] * i * 2, Z + s.f[0] * i * 2); let q = m.get(c); if (!q) m.set(c, q = []); if (!q.includes(s)) q.push(s); }
};
/** 坐姿的人摆在 (x, z)、朝 r：旁边一臂之内有空椅子就坐正，坐反了就转过来；椅子都有人了返回 null。附近没有登记过的椅子就原样返回 */
export const settle = (k: Kit, x: number, z: number, r: number, y: number): [number, number, number] | null => {
  const m = SITS.get(k.lights); if (!m) return [x, z, r]; const [X, Y, Z] = k.w(x, y, z), o = k.w(0, 0, 0), a = k.w(1, 0, 0), b = k.w(0, 0, 1), ex = [a[0] - o[0], a[2] - o[2]], ez = [b[0] - o[0], b[2] - o[2]], n = ex[0] ** 2 + ex[1] ** 2 || 1, h = Math.sqrt(n), F = [(Math.sin(r) * ex[0] + Math.cos(r) * ez[0]) / h, (Math.sin(r) * ex[1] + Math.cos(r) * ez[1]) / h];
  let best: [number, Sit, number] | undefined, full = false; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const s of m.get(cellOf(X + i * 2, Z + j * 2)) ?? []) {
    if (Math.abs(s.Y - Y) > .3) continue; const dx = X - s.X, dz = Z - s.Z, side = -dx * s.f[1] + dz * s.f[0], u = Math.max(-s.w, Math.min(s.w, side)), d = Math.hypot(dx + s.f[1] * u, dz - s.f[0] * u), dot = F[0] * s.f[0] + F[1] * s.f[1]; if (d > (dot > .6 ? .95 : .42)) continue;
    if (s.used.some(q => Math.abs(q - u) < .5)) { if (d < .42) full = true; continue; } if (!best || d < best[0]) best = [d, s, u];
  }
  if (!best) return full ? null : [x, z, r]; const [, s, u] = best; s.used.push(u); const g = s.w ? .05 : .03, dX = s.X - s.f[1] * u + s.f[0] * g - X, dZ = s.Z + s.f[0] * u + s.f[1] * g - Z, lx = (dX * ex[0] + dZ * ex[1]) / n, lz = (dX * ez[0] + dZ * ez[1]) / n, fx = s.f[0] * ex[0] + s.f[1] * ex[1], fz = s.f[0] * ez[0] + s.f[1] * ez[1]; return [x + lx, z + lz, Math.atan2(fx, fz)];
};

// ───────── 收尾：站着的人不踩进家具 ─────────
const BODY = /^(man(walk|stand|work)\d+|android(stand|work)|lxbot)$/;
/** 一层画完后调用。走动、站着、干活的人如果踩进家具、站进墙和柱子，或者和别人叠在一起，就挪到一米八以内最近的空处；没有空处就不画这一个。返回 [挪了几个, 去掉几个] */
export const tidy = (k: Kit): [number, number] => {
  const O = k.occ, S = 3, G = new Map<string, number[]>(), at = (x: number, z: number) => `${Math.floor(x / S)},${Math.floor(z / S)}`, uses = k['uses'] as Map<string, { name: string; m: number[] }>, N = noted(k), put = (x0: number, x1: number, z0: number, z1: number, v: number) => { for (let i = Math.floor(x0 / S); i <= Math.floor(x1 / S); i++) for (let j = Math.floor(z0 / S); j <= Math.floor(z1 / S); j++) { const c = `${i},${j}`, q = G.get(c); if (q) q.push(v); else G.set(c, [v]); } };
  for (let i = 0; i < O.length; i += 8) { const [x, z, a, b, u, v] = O.slice(i, i + 6), e = Math.abs(a * u) + Math.abs(b * v) + .3, f = Math.abs(a * v) + Math.abs(b * u) + .3; put(x - e, x + e, z - f, z + f, i); } for (let i = 0; i < N.length; i += 4) if (N[i + 2] > .305) put(N[i] - N[i + 2] - .3, N[i] + N[i + 2] + .3, N[i + 1] - N[i + 2] - .3, N[i + 1] + N[i + 2] + .3, -1 - i);
  /** 离地两拃到一人高之间有没有东西 */ const hit = (x: number, y: number, z: number, pad: number) => (G.get(at(x, z)) ?? []).some(i => { if (i < 0) { const j = -1 - i; return Math.abs(N[j + 3] - y) < 1 && Math.hypot(N[j] - x, N[j + 1] - z) < N[j + 2] + pad; } if (O[i + 6] > y + 1.6 || O[i + 7] < y + .22) return false; const dx = x - O[i], dz = z - O[i + 1]; return Math.abs(dx * O[i + 4] + dz * O[i + 5]) < O[i + 2] + pad && Math.abs(dz * O[i + 4] - dx * O[i + 5]) < O[i + 3] + pad; });
  const P = new Map<string, number[][]>(), crowd = (x: number, y: number, z: number, r: number) => { const i = Math.floor(x / S), j = Math.floor(z / S); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if ((P.get(`${i + a},${j + b}`) ?? []).some(q => Math.abs(q[1] - y) < 1 && Math.hypot(q[0] - x, q[2] - z) < r)) return true; return false; }, seat = (x: number, y: number, z: number) => { const c = at(x, z), q = P.get(c); if (q) q.push([x, y, z]); else P.set(c, [[x, y, z]]); };
  for (const u of uses.values()) if (/^mansit/.test(u.name)) for (let i = 0; i < u.m.length; i += 16) seat(u.m[i + 12], u.m[i + 13], u.m[i + 14]);
  let moved = 0, gone = 0; for (const u of uses.values()) { const n = u.name.split('@')[0]; if (!BODY.test(n)) continue; const keep: number[] = [], work = n.includes('work'); for (let i = 0; i < u.m.length; i += 16) { const m = u.m.slice(i, i + 16), s = Math.hypot(m[4], m[5], m[6]), [x, y, z] = m.slice(12, 15);
    if (m[5] > s * .97 && (hit(x, y, z, work ? .05 : .1) || crowd(x, y, z, .24))) { let ok = false; for (let r = work ? .2 : .35; r < 1.9 && !ok; r += work ? .15 : .3) for (let a = 0; a < 12 && !ok; a++) { const t = a / 12 * 6.2832 + i, X = x + Math.cos(t) * r, Z = z + Math.sin(t) * r; if (hit(X, y, Z, work ? .14 : .24) || crowd(X, y, Z, .55)) continue; m[12] = X; m[14] = Z; ok = true; } if (!ok) { gone++; continue; } moved++; }
    seat(m[12], y, m[14]); keep.push(...m); } u.m.length = 0; for (const v of keep) u.m.push(v); }
  return [moved, gone];
};
