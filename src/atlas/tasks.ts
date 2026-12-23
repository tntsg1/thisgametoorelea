// 行省范围：按各行省已知地点就近划分，再加噪声让边界自然。原文没有写边界走向，所以全部是推测。
import type { Tasks } from '../../contracts/world.ts';
import { R, dirToLL, llToDir, type V3 } from '../shared/geo.ts';
import { noise3 } from '../shared/noise.ts';
import { decodeHeights, sampleGrid } from '../shared/terrain.ts';

export interface BorderReq { lo: ArrayBuffer; /** 每个种子：方向 xyz、半径（米）、行省、州 */ seeds: Float64Array; box: [number, number, number, number]; step: number; reach: number; /** 坐标表给出的行省多边形，有就优先 */ polys?: { p: number; pts: [number, number][] }[] }
export interface BorderRes { w: number; h: number; box: [number, number, number, number]; /** 每格最近的种子，-1 为海或无归属 */ cell: Int16Array; /** 每点 4 个数：xyz + 种类；NaN 分隔折线 */ lines: Float32Array }

const inside = (x: number, y: number, p: [number, number][]) => { let k = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) k = !k; return k; };

export const tasks: Tasks = {
  async 'atlas:borders'(q: BorderReq) {
    const g = await decodeHeights(q.lo), [lon0, lat0, lon1, lat1] = q.box, w = Math.round((lon1 - lon0) / q.step), h = Math.round((lat1 - lat0) / q.step), n = q.seeds.length / 6, S = q.seeds;
    const cell = new Int16Array(w * h).fill(-1), prov = new Int16Array(w * h).fill(-1), zhou = new Int16Array(w * h).fill(-1), d: V3 = [0, 0, 0];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const lon = lon0 + (i + .5) * q.step, lat = lat0 + (j + .5) * q.step; if (sampleGrid(g, lon, lat) <= 0) continue;
      llToDir(lon, lat, d); for (let o = 0, k = 9, a = q.polys ? .008 : .028; o < 3; o++, k *= 2.3, a *= .5) { const x = noise3(d[0] * k, d[1] * k, d[2] * k + 3.7), y = noise3(d[0] * k + 11.3, d[1] * k, d[2] * k), z = noise3(d[0] * k, d[1] * k + 7.9, d[2] * k); d[0] += x * a; d[1] += y * a; d[2] += z * a; }
      const l = Math.hypot(d[0], d[1], d[2]); d[0] /= l; d[1] /= l; d[2] /= l; let best = -1, bd = q.reach, want = -2; if (q.polys) { const c = dirToLL(d); want = -1; for (const y of q.polys) if (inside(c.lon, c.lat, y.pts)) { want = y.p; break; } if (want < 0) continue; bd = 1e9; prov[j * w + i] = want; }
      for (let s = 0; s < n; s++) { const e = s * 6, c = d[0] * S[e] + d[1] * S[e + 1] + d[2] * S[e + 2]; if (c < .9 && want < -1 || want >= 0 && S[e + 4] !== want) continue; const m = Math.acos(c > 1 ? 1 : c) * R - S[e + 3]; if (m < bd) { bd = m; best = s; } }
      if (best >= 0) { const k = j * w + i; cell[k] = best; if (!q.polys) prov[k] = S[best * 6 + 4]; zhou[k] = S[best * 6 + 5]; }
    }
    // 沿格子边收集两侧归属不同的线段，再首尾相接成折线
    const W = w + 1, adj = new Map<number, number[]>(), kind = new Map<number, number>();
    const add = (a: number, b: number, k: number) => { (adj.get(a) ?? adj.set(a, []).get(a)!).push(b); (adj.get(b) ?? adj.set(b, []).get(b)!).push(a); kind.set(Math.min(a, b) * 4 + (Math.abs(a - b) === 1 ? 0 : 1), k); };
    const diff = (a: number, b: number) => prov[a] < 0 || prov[b] < 0 ? 0 : prov[a] !== prov[b] ? 1 : zhou[a] !== zhou[b] && zhou[a] >= 0 && zhou[b] >= 0 ? 2 : 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i; let c: number; if (i + 1 < w && (c = diff(k, k + 1))) add(j * W + i + 1, (j + 1) * W + i + 1, c); if (j + 1 < h && (c = diff(k, k + w))) add((j + 1) * W + i, (j + 1) * W + i + 1, c); }
    const used = new Set<number>(), eid = (a: number, b: number) => Math.min(a, b) * 4 + (Math.abs(a - b) === 1 ? 0 : 1), out: number[] = [];
    const walk = (a: number, b: number) => {
      const k = kind.get(eid(a, b))!, pts = [a]; let p = a, c = b;
      while (true) { used.add(eid(p, c)); pts.push(c); const nx = adj.get(c)!.filter(x => !used.has(eid(c, x)) && kind.get(eid(c, x)) === k); if (adj.get(c)!.length !== 2 || !nx.length) break; p = c; c = nx[0]; }
      emit(pts, k);
    };
    const emit = (ids: number[], k: number) => {
      if (ids.length < 4) return; const closed = ids[0] === ids[ids.length - 1]; let P = ids.map(v => [lon0 + v % W * q.step, lat0 + Math.floor(v / W) * q.step]);
      for (let t = 0; t < 14; t++) { const Q = P.map(p => [...p]); for (let i = 0; i < P.length; i++) { if (!closed && (i === 0 || i === P.length - 1)) continue; const a = P[i ? i - 1 : P.length - 2], b = P[i < P.length - 1 ? i + 1 : 1]; Q[i][0] = P[i][0] * .4 + (a[0] + b[0]) * .3; Q[i][1] = P[i][1] * .4 + (a[1] + b[1]) * .3; } P = Q; }
      const v: V3 = [0, 0, 0], m = Math.ceil(q.step * 111 / 2.5);
      for (let i = 0; i < P.length; i++) for (let s = 0; s < (i < P.length - 1 ? m : 1); s++) {
        const f = s / m, a = P[i], b = P[Math.min(P.length - 1, i + 1)]; let lon = a[0] + (b[0] - a[0]) * f, lat = a[1] + (b[1] - a[1]) * f;
        const end = closed ? 1 : Math.min(1, Math.min(i + f, P.length - 1 - i - f) / 3); lon += end * (.035 * noise3(lon * 4, lat * 4, 1.5) + .012 * noise3(lon * 17, lat * 17, 2.5)); lat += end * (.035 * noise3(lon * 4, lat * 4, 5.5) + .012 * noise3(lon * 17, lat * 17, 6.5));
        const r = R + Math.max(0, sampleGrid(g, lon, lat)) + 12; llToDir(lon, lat, v); out.push(v[0] * r, v[1] * r, v[2] * r, k);
      }
      out.push(NaN, NaN, NaN, 0);
    };
    for (const [a, l] of adj) if (l.length !== 2) for (const b of l) if (!used.has(eid(a, b))) walk(a, b);
    for (const [a, l] of adj) for (const b of l) if (!used.has(eid(a, b))) walk(a, b);
    const lines = new Float32Array(out); return [{ w, h, box: q.box, cell, lines } satisfies BorderRes, [cell.buffer, lines.buffer]];
  },
};
