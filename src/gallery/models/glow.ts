// 舱内灯光（纯计算，在 Worker 里跑）：把模型里真实的灯具当作光源，在一个三维格子里算出每处受光，挡板会挡光、墙面会反光。剖开后着色器查这张三维表。
// 第四个通道记两件事：0 表示船壳外面；0.25–1 表示舱内，数值越大，从剖面口照进来的柔光越能到达。
import { lin } from '../../shared/style.ts';
import type { Chunk, V3 } from './geo.ts';
import type { Model } from './skin.ts';

export interface Glow { lo: V3; /** 每格的尺寸 */ h: V3; n: [number, number, number]; data: Uint8Array<ArrayBuffer>; /** 解码：rgb² × k */ k: number }
export interface GlowOpt { /** 整件模型大到一张表照顾不了单间时，给住人的那一块另算一张细表 */ near?: GlowOpt; /** 计算范围，缺省为留下的那一侧的外包盒 */ lo?: V3; hi?: V3; /** 每格的尺寸（米），缺省按体积取 */ h?: V3; /** 灯光能照到的典型距离（米） */ reach?: number; /** 整体亮度 */ level?: number; /** 整个范围都算舱内，单独一间舱室用 */ inside?: boolean }
const MAX = 1.7e6, NB = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const;

export function bake(chunks: Chunk[], pivots: Record<string, V3>, mats: Model['mats'], cut: readonly number[], o: GlowOpt = {}): Glow | undefined {
  const lamps = new Map(Object.entries(mats).filter(([, [f]]) => f === 'lamp').map(([k, [, q]]) => [k, lin(q?.color ?? '#ffe9c8').map(v => v * (q?.glow ?? 3)) as V3])); if (!chunks.some(c => lamps.has(c.mat))) return;
  const lo: V3 = [1e9, 1e9, 1e9], hi: V3 = [-1e9, -1e9, -1e9]; if (o.lo && o.hi) { lo.splice(0, 3, ...o.lo); hi.splice(0, 3, ...o.hi); } else { for (const c of chunks) { const p = pivots[c.node] ?? [0, 0, 0]; for (let i = 0; i < c.pos.length; i++) { const j = i % 3, v = c.pos[i] + p[j]; if (v < lo[j]) lo[j] = v; if (v > hi[j]) hi[j] = v; } } for (let j = 0; j < 3; j++) if (Math.abs(cut[j]) > .98) { const at = -cut[3] / cut[j]; if (cut[j] > 0) lo[j] = Math.max(lo[j], at); else hi[j] = Math.min(hi[j], at); } }
  const size = [0, 1, 2].map(j => hi[j] - lo[j]), h0 = Math.cbrt(size[0] * size[1] * size[2] / MAX), h: V3 = o.h ? [...o.h] : [h0, h0, h0], n = size.map((s, j) => Math.max(3, Math.ceil(s / h[j]))) as [number, number, number], [X, Y] = n, XY = X * Y, N = XY * n[2]; for (let j = 0; j < 3; j++) h[j] = size[j] / n[j];
  // 遮挡：每格在三个方向上被板面盖住的比例；同时收集灯具
  const reach = o.reach ?? Math.max(...h) * 9, gw = Math.max(...h) * 1.5, cov = new Float32Array(N * 3), E = new Map<number, number[]>(), step = Math.min(...h) * .62, area = [h[1] * h[2], h[0] * h[2], h[0] * h[1]];
  for (const c of chunks) {
    const lamp = lamps.get(c.mat), f = mats[c.mat][0]; if (f === 'glass' || mats[c.mat][1]?.opacity !== undefined) continue; const o3 = pivots[c.node] ?? [0, 0, 0], P = c.pos, I = c.idx;
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, d = I[t + 2] * 3, ax = P[a] + o3[0] - lo[0], ay = P[a + 1] + o3[1] - lo[1], az = P[a + 2] + o3[2] - lo[2], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[a], vy = P[d + 1] - P[a + 1], vz = P[d + 2] - P[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, A2 = Math.sqrt(nx * nx + ny * ny + nz * nz); if (A2 < 1e-14) continue;
      const ku = Math.max(1, Math.ceil(Math.sqrt(ux * ux + uy * uy + uz * uz) / step)), kv = Math.max(1, Math.ceil(Math.sqrt(vx * vx + vy * vy + vz * vz) / step)), dA = A2 / (ku * kv), ex = Math.abs(nx) / A2, ey = Math.abs(ny) / A2, ez = Math.abs(nz) / A2;
      for (let i = 0; i < ku; i++) for (let j = 0; j < kv; j++) { let u = (i + .5) / ku, v = (j + .5) / kv, w = dA; if (u + v > 1) { if (ku > 1 || kv > 1) continue; u = v = 1 / 3; } if (ku === 1 && kv === 1) { u = v = 1 / 3; w = dA / 2; } const x = ax + ux * u + vx * v, y = ay + uy * u + vy * v, z = az + uz * u + vz * v, q0 = Math.floor(x / h[0]), q1 = Math.floor(y / h[1]), q2 = Math.floor(z / h[2]); if (q0 < 0 || q1 < 0 || q2 < 0 || q0 >= X || q1 >= Y || q2 >= n[2]) continue; const q = q0 + q1 * X + q2 * XY;
        if (lamp) { const ax2 = ex > ey && ex > ez ? (nx > 0 ? 0 : 1) : ey > ez ? (ny > 0 ? 2 : 3) : nz > 0 ? 4 : 5, k = (Math.floor(x / gw) + Math.floor(y / gw) * 512 + Math.floor(z / gw) * 262144) * 6 + ax2; let e = E.get(k); if (!e) E.set(k, e = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]); e[0] += w; e[1] += x * w; e[2] += y * w; e[3] += z * w; e[4] += nx / A2 * w; e[5] += ny / A2 * w; e[6] += nz / A2 * w; for (let r = 0; r < 3; r++) e[7 + r] += lamp[r] * w; } else { cov[q * 3] += ex * w; cov[q * 3 + 1] += ey * w; cov[q * 3 + 2] += ez * w; } }
    }
  }
  if (!E.size) return;
  // 同一个灯具的侧边很弱，并进同一格里最亮的那一面，总光量不变
  const lum = (e: number[]) => e[7] * .3 + e[8] * .6 + e[9] * .1, all = [...E.values()].map(lum).sort((a, b) => a - b), med = all[all.length >> 1];
  { const C = new Map<number, [number, number[]][]>(); for (const [k, e] of E) { const c = Math.floor(k / 6), L = C.get(c); if (L) L.push([k % 6, e]); else C.set(c, [[k % 6, e]]); } E.clear(); let n = 0; for (const L of C.values()) { L.sort((a, b) => lum(b[1]) - lum(a[1])); const [d, m] = L[0], top = lum(m); E.set(n++, m); for (const [f, e] of L.slice(1)) if (f !== (d ^ 1) && lum(e) < top * .3) for (let r = 7; r < 10; r++) m[r] += e[r]; else E.set(n++, e); } }
  for (let i = 0; i < N * 3; i++) { const a = cov[i] / area[i % 3]; cov[i] = a < .12 ? 0 : a > .75 ? 1 : a; }
  const Lt = new Float32Array(N * 3), G = [...E.values()].map(e => { const w = e[0], l = Math.hypot(e[4], e[5], e[6]) || 1; return { p: [e[1] / w, e[2] / w, e[3] / w], n: [e[4] / l, e[5] / l, e[6] / l], c: [e[7], e[8], e[9]], I: e[7] * .3 + e[8] * .6 + e[9] * .1 }; }), soft = (h[0] + h[1] + h[2]) / 3;
  const Z = n[2], im = [1 / h[0], 1 / h[1], 1 / h[2]], lim = [X, Y, Z]; let vis = new Float32Array(0);
  for (const g of G) {
    // 从灯具表面往外退半格再出发，免得被它贴着的板挡住
    const R = reach * Math.min(3, Math.max(.8, Math.sqrt(g.I / med))), px = g.p[0] + g.n[0] * h[0] * .6, py = g.p[1] + g.n[1] * h[1] * .6, pz = g.p[2] + g.n[2] * h[2] * .6, P = [px, py, pz], S = P.map((v, a) => Math.floor(v * im[a])), A = P.map((_, a) => Math.max(0, Math.min(S[a], Math.floor((g.p[a] - R) * im[a])))), Q = P.map((_, a) => Math.min(lim[a] - 1, Math.max(S[a], Math.floor((g.p[a] + R) * im[a]))));
    if (S.some((v, a) => v < A[a] || v > Q[a])) continue; const W = [Q[0] - A[0] + 1, Q[1] - A[1] + 1, Q[2] - A[2] + 1], w1 = W[0], w2 = W[0] * W[1], sz = w2 * W[2]; if (vis.length < sz) vis = new Float32Array(sz * 1.3 | 0); vis.fill(0, 0, sz);
    // 从灯往外一圈一圈递推：一格能见多少光 = 朝灯方向上一格的见光量 × 上一格漏过来的比例。上一格落在四格之间，取加权平均。整行的上一圈都是黑的就跳过
    const seq = (a: number) => { const o = [S[a]]; for (let d = 1; S[a] - d >= A[a] || S[a] + d <= Q[a]; d++) { if (S[a] + d <= Q[a]) o.push(S[a] + d); if (S[a] - d >= A[a]) o.push(S[a] - d); } return o; }, I0 = seq(0), J0 = seq(1), K0 = seq(2), cx = px * im[0] - .5, cy = py * im[1] - .5, cz = pz * im[2] - .5, o0 = A[0] + A[1] * w1 + A[2] * w2, R2 = R * R, [nx, ny, nz] = g.n, [c0, c1, c2] = g.c, soft2 = soft * soft * .5, live = new Uint8Array(W[1] * W[2]);
    for (const k of K0) { const w = k - cz, aw = Math.abs(w), sk = w > 0 ? 1 : -1, nk = Math.abs(k - S[2]) <= 1, dz = (k + .5) * h[2] - g.p[2], mz = w * h[2]; if (dz * dz > R2) continue;
      for (const j of J0) { const v = j - cy, av = Math.abs(v), sj = v > 0 ? 1 : -1, nj = Math.abs(j - S[1]) <= 1, dy = (j + .5) * h[1] - g.p[1], yz = dy * dy + dz * dz, my = v * h[1], L = j - A[1] + (k - A[2]) * W[1], J1 = j === S[1] ? 0 : sj, K1 = k === S[2] ? 0 : sk; if (yz > R2 || !(nj && nk) && !live[L - J1] && !live[L - K1 * W[1]] && !live[L - J1 - K1 * W[1]]) continue;
        for (const i of I0) {
          const dx = (i + .5) * h[0] - g.p[0], d2 = dx * dx + yz; if (d2 > R2) continue; const fc = dx * nx + dy * ny + dz * nz; if (fc < 0 && fc * fc > .12 * d2) continue;
          const at = i + j * w1 + k * w2 - o0, me = i + j * X + k * XY; let T = 1;
          if (!(nj && nk && Math.abs(i - S[0]) <= 1)) {
            const u = i - cx, au = Math.abs(u), si = u > 0 ? 1 : -1; let p0: number, q0: number, p1: number, q1: number, p2: number, q2: number, f1: number, f2: number;
            if (au >= av && au >= aw) { p0 = si; q0 = si; p1 = sj * w1; q1 = sj * X; p2 = sk * w2; q2 = sk * XY; f1 = av / au; f2 = aw / au; } else if (av >= aw) { p0 = sj * w1; q0 = sj * X; p1 = si; q1 = si; p2 = sk * w2; q2 = sk * XY; f1 = au / av; f2 = aw / av; } else { p0 = sk * w2; q0 = sk * XY; p1 = si; q1 = si; p2 = sj * w1; q2 = sj * X; f1 = au / aw; f2 = av / aw; }
            p0 = at - p0; q0 = me - q0; const a = vis[p0], b = f1 > 0 ? vis[p0 - p1] : 0, c = f2 > 0 ? vis[p0 - p2] : 0, d = f1 > 0 && f2 > 0 ? vis[p0 - p1 - p2] : 0; if (!(a > 0 || b > 0 || c > 0 || d > 0)) continue;
            const mx = u * h[0], l = 1 / Math.sqrt(mx * mx + my * my + mz * mz), fx = Math.abs(mx) * l, fy = Math.abs(my) * l, fz = Math.abs(mz) * l; T = 0;
            if (a > 0) { const e = q0 * 3, s = cov[e] * fx + cov[e + 1] * fy + cov[e + 2] * fz; if (s < .8) T += (1 - f1) * (1 - f2) * a * (1 - s); } if (b > 0) { const e = (q0 - q1) * 3, s = cov[e] * fx + cov[e + 1] * fy + cov[e + 2] * fz; if (s < .8) T += f1 * (1 - f2) * b * (1 - s); } if (c > 0) { const e = (q0 - q2) * 3, s = cov[e] * fx + cov[e + 1] * fy + cov[e + 2] * fz; if (s < .8) T += (1 - f1) * f2 * c * (1 - s); } if (d > 0) { const e = (q0 - q1 - q2) * 3, s = cov[e] * fx + cov[e + 1] * fy + cov[e + 2] * fz; if (s < .8) T += f1 * f2 * d * (1 - s); }
            if (T < .004) continue;
          }
          vis[at] = T; live[L] = 1; const cs = fc / (Math.sqrt(d2) || 1e-6); if (cs < -.15) continue; const f = 1 - (d2 / R2) ** 2; T *= (cs * .85 + .15) * f * f / (d2 + soft2); const q = me * 3; Lt[q] += c0 * T; Lt[q + 1] += c1 * T; Lt[q + 2] += c2 * T;
        } } }
  }
  // 反光：光在空格之间扩散几轮，板面挡住
  const D = [1, X, XY]; { let cur = Lt.slice(), nx2 = new Float32Array(N * 3); const sum = Lt.slice(); const T = new Float32Array(N * 3); for (let a = 0; a < 3; a++) for (let q = 0; q < N; q++) { const r = q + D[a]; if (r < N) T[q * 3 + a] = (1 - cov[q * 3 + a]) * (1 - cov[r * 3 + a]) * .155; }
    for (let k = 0; k < n[2]; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { const q = (i + j * X + k * XY) * 3; if (i === X - 1) T[q] = 0; if (j === Y - 1) T[q + 1] = 0; if (k === n[2] - 1) T[q + 2] = 0; }
    for (let it = 0; it < 5; it++) { nx2.fill(0); for (let a = 0; a < 3; a++) { const d = D[a] * 3; for (let q = 0, e = N * 3 - d; q < e; q += 3) { const o = T[q + a]; if (o <= 0) continue; const r = q + d; nx2[q] += cur[r] * o; nx2[q + 1] += cur[r + 1] * o; nx2[q + 2] += cur[r + 2] * o; nx2[r] += cur[q] * o; nx2[r + 1] += cur[q + 1] * o; nx2[r + 2] += cur[q + 2] * o; } } for (let i = 0; i < N * 3; i++) sum[i] += nx2[i] * .8; [cur, nx2] = [nx2, cur]; } Lt.set(sum); }
  // 内外：朝剖面以外的五个轴向看出去，至少四个方向被板面挡住才算舱内。舱门、炮口、升降机口这类开口不会让整条船漏成船外
  const out = new Uint8Array(N); let ma = 0; for (let a = 1; a < 3; a++) if (Math.abs(cut[a]) > Math.abs(cut[ma])) ma = a; const sg = Math.sign(cut[ma]); if (!o.inside) { const shut = new Uint8Array(N); for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { if (a === ma && s === -sg) continue; const [u, v] = [(a + 1) % 3, (a + 2) % 3]; for (let i = 0; i < n[u]; i++) for (let j = 0; j < n[v]; j++) { let t = 1; for (let k = 0; k < n[a]; k++) { const q = (s > 0 ? n[a] - 1 - k : k) * D[a] + i * D[u] + j * D[v]; t *= 1 - cov[q * 3 + a]; if (t < .35) shut[q]++; } } } for (let i = 0; i < N; i++) out[i] = shut[i] >= 4 ? 0 : 1; }
  // 柔光：从剖面口一层层往里传
  const ex = new Float32Array(N), [a1, a2] = [(ma + 1) % 3, (ma + 2) % 3], na = n[ma], along = (i: number) => sg > 0 ? i : na - 1 - i; for (let s = 0; s < na; s++) for (let u = 0; u < n[a1]; u++) for (let v = 0; v < n[a2]; v++) { const q = along(s) * D[ma] + u * D[a1] + v * D[a2]; if (!s) { ex[q] = 1; continue; } let t = 0; for (const [du, dv] of NB) { const U = u + du, V = v + dv; if (U < 0 || V < 0 || U >= n[a1] || V >= n[a2]) continue; const p = along(s - 1) * D[ma] + U * D[a1] + V * D[a2]; t += ex[p] * (1 - cov[p * 3 + ma]) * (du ? 1 - cov[p * 3 + a1] : 1) * (dv ? 1 - cov[p * 3 + a2] : 1) * (du || dv ? .16 : .36); } ex[q] = t * .992; }
  // 曝光：取舱内受光的较亮一档定标，每件模型的亮度就一致
  const L: number[] = []; for (let i = 0; i < N; i += 3) { if (out[i]) continue; const l = Lt[i * 3] * .3 + Lt[i * 3 + 1] * .6 + Lt[i * 3 + 2] * .1; if (l > 1e-9) L.push(l); } if (!L.length) return; L.sort((a, b) => a - b); const gain = (o.level ?? 1) * .17 / L[Math.floor(L.length * .72)], top = 9, data = new Uint8Array(N * 4);
  for (let i = 0; i < N; i++) { for (let e = 0; e < 3; e++) data[i * 4 + e] = Math.min(255, Math.round(Math.sqrt(Math.min(top, Lt[i * 3 + e] * gain) / top) * 255)); data[i * 4 + 3] = out[i] ? 0 : Math.round(64 + 191 * Math.min(1, ex[i])); }
  return { lo, h, n, data, k: top };
}
