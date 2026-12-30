// 平原地面、湖盆和海岸：在水网算好以后，把 15 角秒的高程改到和水对得上。
//   平原：去掉房屋树木的毛刺，水边的地高出水面；湖：岸线按平滑后的边界落在格子之间；
//   泥质海岸：海堤、几公里宽的滩涂、潮沟、河口和近海的沙洲；石质海岸保持原样。
import { clamp, G, gnoise3, smooth } from '../src/shared/noise.ts';
import { D2R } from '../src/shared/geo.ts';
import { blur, contour, Grid, MY, simplify } from './kit.ts';
import { along, away, crossings, type Chan, type Main, type Masks, type Mouth } from './plain.ts';

const noise = (x: number, y: number, k: number) => { gnoise3(x, y, k); return G.v; };
/** 滩面高程（米）。引擎把 0.6 米以下的地方当水底，见 terrain.ts 第 1 步，所以滩面在 0.62–1.15 米之间，看上去露出水面零点几米 */
const FLAT_HI = 1.15, FLAT_LO = .62;

/** 改 z，往 lines 里添潮沟、河口延长段和海堤，返回湖面（湖和外圈一格是湖面海拔，别处 0） */
export function finish(g: Grid, z: Float32Array, raw: Float32Array, k: Masks, lines: Chan[], mains: Main[], mouths: Mouth[], city: (lon: number, lat: number) => number, log: (...a: unknown[]) => void, wide = 1, /** 从来没人修过海堤 */ wild = false): Float32Array {
  const { w, h, n } = g, land = (c: number) => !k.sea[c] && !k.lake[c], px = (c: number) => g.lon(c % w), py = (c: number) => g.lat(c / w | 0), at = (lon: number, lat: number) => { const x = Math.floor((lon - g.box.lon0) * g.k), y = Math.floor((g.box.lat1 - lat) * g.k); return x < 0 || y < 0 || x >= w || y >= h ? -1 : y * w + x; };
  const KM = g.dy / 1000 * .92; // 一格约多少公里：东西和南北的平均
  // ── 平原地面 ──
  const src = new Float32Array(n), on = new Float32Array(n); for (let c = 0; c < n; c++) if (land(c)) { src[c] = Math.max(.5, z[c]); on[c] = 1; } const a = blur(src, w, h, 2), b = blur(on, w, h, 2), edge = away(w, h, c => !k.plain[c], 99);
  const wl = new Float32Array(n).fill(-1), wd = new Float32Array(n).fill(1e9); for (const l of lines) if (!l.main) along(g, { p: l.lon.map((x, i) => [x, l.lat[i]] as [number, number]), hw: l.hw }, 2600, (c, d, i, t) => { if (d < wd[c]) { wd[c] = d; wl[c] = l.lv[i] + (l.lv[i + 1] - l.lv[i]) * t; } });
  for (let c = 0; c < n; c++) if (k.plain[c] && land(c)) { const t = smooth(0, 5, edge[c]); let v = z[c] + (a[c] / Math.max(.01, b[c]) - z[c]) * t; if (wl[c] >= 0) v = Math.max(v, wl[c] + 1.1 - Math.min(.5, wd[c] / 5000)); z[c] = Math.max(1.6, v); }
  for (const m of mains) along(g, m, 1600, (c, d, i, t) => { if (land(c)) z[c] = Math.max(z[c], m.lv[i] + (m.lv[i + 1] - m.lv[i]) * t + 2.2 - d * .0005); });
  // ── 湖盆 ──
  const lk = new Float32Array(n), own = new Int16Array(n), lm = new Float32Array(n); for (let c = 0; c < n; c++) if (k.lake[c]) { own[c] = k.lake[c]; lm[c] = 1; } for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const c = y * w + x; if (k.lake[c] || k.sea[c]) continue; for (const e of [c - 1, c + 1, c - w, c + w, c - w - 1, c - w + 1, c + w - 1, c + w + 1]) if (k.lake[e] && (!own[c] || k.lakes[k.lake[e] - 1].lv > k.lakes[own[c] - 1].lv)) own[c] = k.lake[e]; }
  const ms = blur(lm, w, h, 1, 1); for (let c = 0; c < n; c++) { if (!own[c]) continue; const L = k.lakes[own[c] - 1], v = L.lv + .6 + (.5 - ms[c]) * 6; lk[c] = L.lv; z[c] = k.lake[c] ? Math.min(v, L.lv + .3) : Math.max(z[c], Math.min(v, L.lv + 1.7)); }
  // ── 海 ──
  const sea1 = (c: number) => k.sea[c] === 1, off = away(w, h, c => !k.sea[c], 400), soft = new Float32Array(n), all = new Float32Array(n); for (let c = 0; c < n; c++) if (!k.sea[c]) { all[c] = 1; if (k.plain[c]) soft[c] = 1; } const sa = blur(soft, w, h, 14), sb = blur(all, w, h, 14), mud = new Float32Array(n), W = new Float32Array(n);
  const md = new Float32Array(n).fill(1e9); for (const m of mains) along(g, m, 9000, (c, d) => { if (d < md[c]) md[c] = d; });
  for (let c = 0; c < n; c++) { mud[c] = sb[c] > .01 ? smooth(.62, .9, sa[c] / sb[c]) * smooth(.02, .06, sb[c]) : 0; if (!k.sea[c]) continue; const lo = px(c), la = py(c), X = lo * .85 * MY, Y = la * MY, D = off[c] * KM; W[c] = wide * mud[c] * (1.5 + 2.2 * clamp(.5 + noise(X / 21000, Y / 21000, 3.1) * 1.1 + noise(X / 6000, Y / 6000, 8.3) * .3)) * (k.sea[c] === 2 ? .3 : 1) * (1 - .75 * Math.min(1, city(lo, la) * 5));
    let v = raw[c] > 0 ? .95 : Math.min(raw[c], -.4), t = W[c]; if (mud[c] > 0) { const p = D < t ? FLAT_HI - (FLAT_HI - FLAT_LO) * Math.max(0, D - .4) / Math.max(.3, t - .4) : FLAT_LO - .25 - (D - t) * .55, q = D < t ? p : Math.max(v, p); v = D < t + 9 ? v + (q - v) * mud[c] * (1 - smooth(t + 4, t + 9, D)) : v; if (D < t && mud[c] > .5) v = p; }
    // 近海的沙脊：从岸边一点往外呈放射状，潮低时露出一条条沙洲
    if (la > 31.75 && la < 34.2 && lo > 121 && D > 2 && D < 46) { const ax = (lo - 121.55) * .84, ay = la - 32.95, r = Math.hypot(ax, ay), th = Math.atan2(ay, ax), q = Math.sin(th * 15 + noise(ax * 5, ay * 5, 1.7) * 2.6 + noise(ax * 16, ay * 16, 5.1) * .7), s = smooth(.42, 1, q) * smooth(2, 6, D) * (1 - smooth(26, 46, D)) * smooth(.2, .6, r) * smooth(-.25, .25, noise(ax * 7 + 9, ay * 7, 6.6) + .06); /* 沙脊之间保持原来的水深：直接取 max(v, −5) 会把整片海抬成一块边缘笔直的浅台 */ v += Math.max(0, -5 + 6.1 * s - v) * smooth(0, .3, s) * smooth(34.2, 33.9, la) * smooth(121, 121.25, lo); }
    // 大江口的拦门沙和江心洲
    if (md[c] > 1200 && md[c] < 9000 && lo > 121.4 && city(lo, la) <= 0) { const q = noise(X / 9500, Y / 2100, 12.4) + .4 * noise(X / 3000, Y / 900, 15.4); const s = smooth(.2, .62, q) * smooth(1200, 2200, md[c]) * (1 - smooth(6000, 9000, md[c])); v += Math.max(0, -4 + 5.3 * s - v) * smooth(0, .3, s); }
    if (md[c] < 700) v = Math.min(v, -5 + 4 * smooth(0, 700, md[c])); z[c] = v; }
  // 岸线：按平滑后的边界落在格子之间，不留锯齿
  const sm = blur(Float32Array.from(k.sea, v => v ? 1 : 0), w, h, 1, 1); for (let c = 0; c < n; c++) if (sm[c] > .02 && sm[c] < .98 && !own[c] && mud[c] < .5) { const v = .6 + (.5 - sm[c]) * 7; z[c] = k.sea[c] ? Math.min(z[c], v) : Math.max(v, Math.min(z[c], v + 60)); } else if (sm[c] > .02 && !k.sea[c] && !own[c]) z[c] = Math.max(2, Math.min(z[c], 3.2));
  // ── 河口和潮沟：从岸外一两公里接着往外走，穿过滩涂到深水 ──
  const cosM = Math.cos((g.box.lat0 + g.box.lat1) / 2 * D2R), XY = (l: Chan) => ({ x: l.lon.map(v => v * cosM * MY), y: l.lat.map(v => v * MY), hw: l.hw }), dirOff = (c: number) => { const f = (d: number) => off[c + d] ?? 0, R = 4; return [f(R) - f(-R), f(-R * w) - f(R * w)]; }, creeks: Chan[] = [], ends: Chan[] = [];
  for (const m of mouths) { const c0 = at(m.lon, m.lat); if (c0 < 0 || k.sea[c0] !== 1 || mud[c0] < .4 || city(m.lon, m.lat) > 0) continue; const L: Chan = { lon: [m.lon], lat: [m.lat], lv: [.05], hw: [m.hw] }; let lo = m.lon, la = m.lat, ok = true, hw = m.hw, ux = 0, uy = 0; const ph = noise(lo * 91, la * 91, 4.4) * 6;
    for (let i = 1; i < 34; i++) { const c = at(lo, la); if (c < w * 6 || c > n - w * 6) { ok = i > 3; break; } let [dx, dy] = dirOff(c); const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; if (i > 1) { dx = ux * .7 + dx * .3; dy = uy * .7 + dy * .3; } const q = Math.hypot(dx, dy) || 1; ux = dx / q; uy = dy / q; const t = Math.sin(i * .9 + ph) * .55 + noise(i * .31, ph, 2.2) * .5, ca = Math.cos(t), sa = Math.sin(t), st = 210; lo += (ux * ca - uy * sa) * st / (MY * cosM); la += (ux * sa + uy * ca) * st / MY; const e = at(lo, la); if (e < 0) break; hw = Math.min(hw * 1.09 + 1.5, m.hw * 3 + 90); L.lon.push(lo); L.lat.push(la); L.lv.push(.05); L.hw.push(hw); if (!k.sea[e]) { ok = false; break; } if (off[e] * KM > W[e] + .5) break; }
    if (ok && L.lon.length > 2) (m.fed ? ends : creeks).push(L);
    if (!m.fed && ok) { // 没有河的潮沟：往岸边再伸一小段，越来越细
      const q: Chan = { lon: [m.lon], lat: [m.lat], lv: [.05], hw: [m.hw] }; lo = m.lon; la = m.lat; for (let i = 1; i < 9; i++) { const c = at(lo, la), [dx, dy] = dirOff(c), l = Math.hypot(dx, dy) || 1, t = Math.sin(i * 1.3 + ph) * .8, ca = Math.cos(t), sa = Math.sin(t); lo -= (dx * ca - dy * sa) / l * 170 / (MY * cosM); la -= (dx * sa + dy * ca) / l * 170 / MY; const e = at(lo, la); if (e < 0 || !k.sea[e] || off[e] < 1) break; q.lon.push(lo); q.lat.push(la); q.lv.push(.05); q.hw.push(Math.max(2, m.hw * (1 - i / 9))); } if (q.lon.length > 2) { q.lon.reverse(); q.lat.reverse(); q.hw.reverse(); creeks.push(q); } } }
  { const base = lines.length, cand = [...ends, ...creeks], bad = new Set<number>(); for (const [p, , q] of crossings([...lines, ...cand].map(XY))) { if (q >= base) bad.add(q); else if (p >= base) bad.add(p); } const good = cand.filter((_, i) => !bad.has(base + i)); lines.push(...good); log(`河口延长 ${ends.length} 条，潮沟 ${creeks.length} 条，相交去掉 ${bad.size} 条`); }
  // ── 海堤：沿岸线往里三四百米，一段段直线，只在泥质海岸有 ──
  if (!wild) { const f = blur(Float32Array.from(k.sea, v => v ? 1 : 0), w, h, 2), near = away(w, h, c => k.sea[c] === 1, 9), ok = (c: number) => mud[c] > .55 && near[c] < 5 && !k.lake[c] && city(px(c), py(c)) <= 0; let made = 0, km = 0; for (const p of contour(f, w, h, .27, ok)) { const q = simplify(p, .42); let l = 0; for (let i = 1; i < q.length; i++) l += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]) * KM; if (l < 5) continue; made++; km += l; const o: Chan = { lon: [], lat: [], lv: [], hw: [], dike: true }; for (let i = 0; i < q.length; i++) { const m = i ? Math.max(1, Math.ceil(Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]) / 6)) : 1; for (let j = 1; j <= m; j++) { const t = i ? j / m : 1, a = q[Math.max(0, i - 1)], x = a[0] + (q[i][0] - a[0]) * t, y = a[1] + (q[i][1] - a[1]) * t; o.lon.push(g.box.lon0 + (x + .5) / g.k); o.lat.push(g.box.lat1 - (y + .5) / g.k); o.lv.push(5.4); o.hw.push(4); } } lines.push(o); } log(`海堤 ${made} 段，${km | 0} 公里`); }
  void sea1; return lk;
}
