// 样板外墙上的车流：每条环线上下一百二十层、每层里外两条道。低层慢、高层快；直路上加速，转弯前减到横向加速度不超过一个重力。数值是推测。
import { rng } from '../../../../../shared/noise.ts';
import { DT, PW, SEATS, type Fleet } from '../../../../lixiang/routes.ts';
import { BAY, COLS, FAR, FH, LANES, LOOPS, NEAR, RINGS, ROWS, ZONE, bow, coil, heart, place, row, walls } from './form.ts';

/** 十五层一个限速段 */ const BAND = 15, G = 9, PULL = 3.5;
export const limit = (band: number) => 17 + band * 7; // 每小时六十到二百四十公里
export function fleet(y0: number): Fleet {
  const path: number[] = [], seats: number[] = [], laps: number[] = [], r = rng(8512), SIDE = (FAR - NEAR) / 2; for (const l of LOOPS) {
    const { p, y } = l, n = p.length, tot = n * 2, W = walls(l), J = 5, R = p.map((_, i) => { const a = p[(i + n - J) % n], b = p[(i + J) % n], c = p[i], k = Math.abs((c[0] - a[0]) * (b[1] - c[1]) - (c[1] - a[1]) * (b[0] - c[0])) / (4 * J * J); return k < 1e-4 ? 1e5 : 2 * J / k; }), way = p.map((q, i) => { const o = p[(i + 1) % n]; return Math.abs(o[0] - q[0]) > Math.abs(o[1] - q[1]) ? o[0] > q[0] : o[1] > q[1]; });
    for (let b = 0; b < LANES / BAND; b++) {
      const vm = limit(b), v = R.map(q => Math.min(vm, Math.max(14, Math.sqrt(G * q)))); for (let k = 0; k < 2; k++) { for (let i = 0; i < 2 * n; i++) v[(i + 1) % n] = Math.min(v[(i + 1) % n], Math.sqrt(v[i % n] ** 2 + 4 * PULL)); for (let i = 2 * n; i > 0; i--) v[(i - 1) % n] = Math.min(v[(i - 1) % n], Math.sqrt(v[i % n] ** 2 + 4 * PULL)); }
      const start = path.length / 4; let d = 0, cnt = 0; while (d < tot - vm * DT * .4) { const k = Math.floor(d / 2) % n, f = d / 2 - Math.floor(d / 2), q = p[k], o = p[(k + 1) % n], w = place(q[0] + (o[0] - q[0]) * f, q[1] + (o[1] - q[1]) * f); path.push(w[0], y0 + y[k] + (y[(k + 1) % n] - y[k]) * f + .25, w[1], way[k] ? 1 : 0); cnt++; for (let t = 0; t < DT - 1e-6; t += .05) d += v[Math.floor(d / 2) % n] * .05; }
      laps.push(cnt); const lap = laps.length - 1, c0 = p[0], c1 = p[1], right = -(c1[1] - c0[1]) * W[0][0] + (c1[0] - c0[0]) * W[0][1] > 0 ? 1 : -1; // 墙在右手边还是左手边
      for (let f = b * BAND + 1; f <= (b + 1) * BAND; f++) for (const side of [SIDE, -SIDE]) { /* 里道是进出停靠口的慢车，外道是过路车 */ const m = Math.round(tot / ((side > 0 ? 150 : 48) * (1 + b * .07))); for (let i = 0; i < m; i++) { if (r() < .14) continue; seats.push(start, cnt, ((i + (r() - .5) * .7) / m * cnt + cnt) % cnt, lap, f * FH, side * right, r() < .03 ? 1 : 4, 7 * Math.floor(r() * 500) + (r() < .84 ? Math.floor(r() * 4) : 4 + Math.floor(r() * 3))); } }
    } }
  // 换层圆环：沿里圈往上、沿外圈往下，时速四十多公里，向心加速度不到一个重力
  for (const g of RINGS) { const q = coil(g), c = heart(g), start = path.length / 4, V = 12, cnt = Math.round(q.length / (V * DT)); for (let i = 0; i < cnt; i++) { const f = i / cnt * q.length, j = Math.floor(f), a = q[j], b = q[(j + 1) % q.length], u = f - j, w = place(c[0] + a[0] + (b[0] - a[0]) * u, c[1] + a[1] + (b[1] - a[1]) * u); path.push(w[0], y0 + a[2] + (b[2] - a[2]) * u + .25, w[1], 1); } laps.push(cnt); const n = Math.round(q.length / 21); for (let i = 0; i < n; i++) if (r() > .12) seats.push(start, cnt, (i + (r() - .5) * .4) / n * cnt, laps.length - 1, 0, 0, r() < .03 ? 1 : 4, 7 * Math.floor(r() * 500) + (r() < .84 ? Math.floor(r() * 4) : 4 + Math.floor(r() * 3))); }
  // 花园峡谷里送货的无人机：每一段楼、每两条街之间一圈，不横过大街
  for (let k = 0; k < ROWS; k++) for (const [a, b] of COLS) for (let z = 0; z < 4; z++) { const s0 = a * BAY + 16, s1 = b * BAY - 16, start = path.length / 4, cnt = 100; for (let i = 0; i < cnt; i++) { const w = i / cnt * 6.28318, s = (s0 + s1) / 2 + Math.cos(w) * (s1 - s0) / 2, q = place(s, row(k) + bow(s) + Math.sin(w) * 15); path.push(q[0], y0 + (z + .55) * ZONE * FH + 26 * Math.sin(w * 2 + k + z), q[1], 1); } laps.push(cnt); for (let i = 0; i < 9; i++) seats.push(start, cnt, (i + r() * .8) / 9 * cnt, laps.length - 1, (r() - .5) * 30, (r() - .5) * 9, 2, Math.floor(r() * 4096)); }
  while (path.length / 4 % PW) path.push(0, 0, 0, 0); return { path: new Float32Array(path), seats: new Float32Array(seats), n: seats.length / SEATS, laps, rail: { a: 0, n: 0, clock: new Float32Array(1), feet: new Uint8Array(0), late: [] } };
}
