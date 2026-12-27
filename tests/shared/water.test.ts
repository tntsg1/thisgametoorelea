import { wasteAt } from '../../src/shared/waste.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { axis } from '../../src/scenes/rift/canyon.ts';
import { patches as riftP } from '../../src/scenes/rift/terrain.ts';
import { llToDir, R, site } from '../../src/shared/geo.ts';
import { decodeHeights, prominence, Terrain, waterTop, type GroundX } from '../../src/shared/terrain.ts';
import { buildRivers, DRY, LOWLAND, MAIN_WF, Rivers, RV, ST, decodeStreams, type RiverSrc } from '../../src/shared/water.ts';

const read = (n: string) => { const b = readFileSync(`assets/earth/${n}.bin`); return decodeHeights(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer); };
const t = new Terrain(...await Promise.all([read('height_lo'), read('height_hi')]), []), src: RiverSrc[] = JSON.parse(readFileSync('world/rivers.json', 'utf8')), q = buildRivers(src, (a, b) => t.raw(a, b)); t.rivers = new Rivers(q);
const G = (): GroundX => ({ h: 0, water: 0, veg: 1, surf: 0, surfW: 0 }), at = (lon: number, lat: number, d = 4) => { const g = G(); t.sample(llToDir(lon, lat), 700, [], g, d); return g; };

test('低于海平面的盆地是陆地，里海和死海按自己的水面算', () => {
  for (const [w, e, s, n, z] of LOWLAND) { let wet = 0, low = 0; for (let i = 0; i < 900; i++) { const g = at(w + (e - w) * (.02 + .96 * ((i * .618034) % 1)), s + (n - s) * (.02 + .96 * ((i * .754877) % 1))); if (g.h < Math.max(0, z)) low++; const lv = waterTop(g); if (lv > -1e8 && g.water < -1e8) { wet++; assert.ok(LOWLAND.some(b => b[4] === lv), `${lv}`); assert.ok(g.h < lv); if (z === DRY) assert.fail(`${w},${s} 不该有水`); } } assert.ok(low > 0, `${w},${s} 应有低于水面的地方`); if (z !== DRY) assert.ok(wet > 0, `${w},${s} 应有水面`); }
});
test('登记的方框没有碰到开阔海洋：框边不会把海切成陆地', () => {
  // 从大洋出发，沿负高程走不到任何一个方框内部
  const g = t.lo!, neg = (x: number, y: number) => g.data[y * g.w + x] < 0, seen = new Uint8Array(g.w * g.h), st = [Math.floor(g.h / 2) * g.w + Math.floor(g.w * .1)]; seen[st[0]] = 1;
  while (st.length) { const k = st.pop()!, x = k % g.w, y = (k - x) / g.w; for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { const c = (a + g.w) % g.w, o = b * g.w + c; if (b >= 0 && b < g.h && !seen[o] && neg(c, b)) { seen[o] = 1; st.push(o); } } }
  const kx = g.w / (g.lon1 - g.lon0), ky = g.h / (g.lat1 - g.lat0);
  for (const [w, e, s, n, , name] of LOWLAND) { let c = 0; for (let y = Math.ceil((g.lat1 - n) * ky); y < (g.lat1 - s) * ky; y++) for (let x = Math.ceil((w - g.lon0) * kx); x < (e - g.lon0) * kx; x++) if (seen[y * g.w + x]) c++; assert.equal(c, 0, name); }
});
test('河道水位顺流基本不升，河道处处有水，只有大荒漠里的河是干的', () => {
  // 河道和海岸线一样被扭曲过，所以在垂直于河道的一条线上找水面
  let hit = 0, tot = 0, dry = 0, arid = 0; const miss: string[] = [], wet: string[] = []; for (let r = 0; r < src.length; r++) for (let i = q.off[r]; i + 1 < q.off[r + 1]; i += 9) { const o = i * ST, a = [0, 1, 2].map(k => q.p[o + k] / R), e = [0, 1, 2].map(k => q.p[o + ST + k] - q.p[o + k]), l = Math.hypot(...e) || 1, n = [a[1] * e[2] - a[2] * e[1], a[2] * e[0] - a[0] * e[2], a[0] * e[1] - a[1] * e[0]].map(v => v / l), g = G(), W = wasteAt(Math.atan2(a[0], a[2]) * 180 / Math.PI, Math.asin(a[1]) * 180 / Math.PI)[0], la = Math.asin(a[1]) * 180 / Math.PI; if (W > .05 && W < .75 || W >= .75 && Math.abs(la + 27) < 1) continue; /* 荒漠的边上，水慢慢没了 */ const sere = W >= .75 && la > -27; /* 南边那条还有水，拉文卡和永夜港靠它 */ let ok = false;
    for (let k = 0; k <= 70 && !ok; k++) for (const s of [k, -k]) { const v = a.map((c, j) => c + n[j] * s * 22 / R), m = Math.hypot(...v); t.sample(v.map(c => c / m), 700, [], g); if (waterTop(g) > g.h) { ok = true; break; } } if (sere) { arid++; if (!ok) dry++; else wet.push(`${src[r].id}:${i - q.off[r]}`); continue; } tot++; if (ok) hit++; else miss.push(`${src[r].id}:${i - q.off[r]}`); }
  assert.ok(hit / tot > .97, `有水的比例 ${hit / tot} ${miss.slice(0, 12)}`); assert.ok(arid > 10 && dry / arid > .97, `荒漠里干的比例 ${dry}/${arid} ${wet}`);
  for (let r = 0; r < src.length; r++) { const a = q.p[q.off[r] * ST + 3], b = q.p[(q.off[r + 1] - 1) * ST + 3]; assert.ok(b <= a + 1, src[r].id); }
});
test('河边地面连续，走 1 米高差不超过 3 米', () => {
  for (let r = 0; r < src.length; r += 2) { const i = (q.off[r] + q.off[r + 1] >> 1) * ST, a = [q.p[i] / R, q.p[i + 1] / R, q.p[i + 2] / R], e = [q.p[i + ST] - q.p[i], q.p[i + ST + 1] - q.p[i + 1], q.p[i + ST + 2] - q.p[i + 2]], l = Math.hypot(...e), n = [a[1] * e[2] - a[2] * e[1], a[2] * e[0] - a[0] * e[2], a[0] * e[1] - a[1] * e[0]].map(v => v / l); let p = NaN, m = 0, near = 1e9;
    for (let k = -2400; k < 2400; k++) { const g = G(); t.sample([a[0] + n[0] * k / R, a[1] + n[1] * k / R, a[2] + n[2] * k / R], 700, [], g); near = Math.min(near, RV.d); if (!Number.isNaN(p)) m = Math.max(m, Math.abs(g.h - p)); p = g.h; } assert.ok(m < 3, `${src[r].id} ${m}`); assert.ok(near < 0, src[r].id); }
});

// ── 河谷行省的精细高程和河网 ──
const raw = (n: string) => { const b = readFileSync(`assets/earth/${n}.bin`); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer; };
const st = await decodeStreams(raw('streams')), pq = buildRivers(src, (a, b) => t.raw(a, b), st), pt = new Terrain(t.lo, t.hi, []); pt.pv = await decodeHeights(raw('province')); pt.tp = prominence(pt.pv); pt.rivers = new Rivers(pq);
test('省内河网：每条河顺流不升，抽查的河段都有水，走 1 米高差不超过 3 米', () => {
  let hit = 0, tot = 0, worst = 0; for (let r = pq.fine + 1; r + 1 < pq.off.length; r++) { let up = 0; for (let i = pq.off[r] + 1; i < pq.off[r + 1]; i++) up = Math.max(up, pq.p[i * ST + 3] - pq.p[(i - 1) * ST + 3]); assert.ok(up < 1, `第 ${r} 条河水位升高 ${up}`); }
  for (let r = pq.fine + 1; r + 1 < pq.off.length; r += 23) { const i = (pq.off[r] + pq.off[r + 1] >> 1) * ST, a = [0, 1, 2].map(k => pq.p[i + k] / R), e = [0, 1, 2].map(k => pq.p[i + ST + k] - pq.p[i + k]), l = Math.hypot(...e) || 1, n = [a[1] * e[2] - a[2] * e[1], a[2] * e[0] - a[0] * e[2], a[0] * e[1] - a[1] * e[0]].map(v => v / l); let p = NaN, wet = false;
    for (let k = -1500; k < 1500; k += 1) { const g = G(), v = a.map((c, j) => c + n[j] * k / R), m = Math.hypot(...v); pt.sample(v.map(c => c / m), 700, [], g); if (waterTop(g) > g.h) wet = true; if (!Number.isNaN(p) && RV.d < 1e8) worst = Math.max(worst, Math.abs(g.h - p)); p = g.h; } tot++; if (wet) hit++; }
  assert.ok(hit / tot > .95, `有水 ${hit}/${tot}`); assert.ok(worst < 3, `高差 ${worst}`);
});
test('支流一直流进干流的水面，不在河边断头', () => {
  let n = 0; const bad: string[] = [], { p, off } = pq; for (let r = pq.fine + 1; r + 1 < off.length; r += 5) { const e = (off[r + 1] - 1) * ST; let m = 1e9; for (let q = pq.fine; q + 1 < off.length; q++) { if (q === r) continue; for (let i = off[q]; i + 1 < off[q + 1]; i++) { const o = i * ST, dx = p[e] - p[o], dy = p[e + 1] - p[o + 1], dz = p[e + 2] - p[o + 2]; if (dx * dx + dy * dy + dz * dz > 9e6) continue; const ex = p[o + ST] - p[o], ey = p[o + ST + 1] - p[o + 1], ez = p[o + ST + 2] - p[o + 2], t = Math.max(0, Math.min(1, (dx * ex + dy * ey + dz * ez) / (ex * ex + ey * ey + ez * ez || 1))); m = Math.min(m, Math.hypot(dx - ex * t, dy - ey * t, dz - ez * t) - p[o + 4] - (p[o + ST + 4] - p[o + 4]) * t); } } if (m > 900) continue; n++; if (m > 4) bad.push(`${r}:${m.toFixed(0)}`); }
  assert.ok(n > 300); assert.ok(bad.length / n < .02, `${bad.length}/${n} ${bad.slice(0, 12).join(' ')}`);
});
test('宽一点的河转弯是圆弧，不是一个折点', () => {
  let n = 0, sharp = 0; const { p, off } = pq; for (let r = pq.fine; r + 1 < off.length; r++) for (let i = off[r] + 1; i + 1 < off[r + 1]; i++) { const o = i * ST; if (p[o + 4] < 15) continue; const a = [0, 1, 2].map(k => p[o + k] - p[o + k - ST]), b = [0, 1, 2].map(k => p[o + k + ST] - p[o + k]), A = Math.hypot(...a), B = Math.hypot(...b); if (A < 5 || B < 5) continue; n++; if ((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / A / B < Math.cos(.7)) sharp++; }
  assert.ok(n > 40000, `${n}`); assert.ok(sharp / n < .001, `${sharp}/${n}`);
});
test('大裂谷是一整条大峡谷：够宽够深，河面露在外面，支流没有被埋住', () => {
  const rt = new Terrain(t.lo, t.hi, riftP); rt.pv = pt.pv; rt.tp = pt.tp; rt.rivers = pt.rivers; const f = site('daliegu:'), g: any = { h: 0, water: 0 }, at = (x: number, z: number) => { const d = f.dir(x, z); rt.sample(d, 700, rt.near(d, 0), g, 60); return g; }, deep: number[] = [], wide: number[] = [];
  for (let z = -75e3; z <= 235e3; z += 10e3) { if (Math.abs(z) < 6000) continue; let c = axis(z), lo = 1e9, wet = 0; /* 折线是粗的，河在它两侧三公里内 */ for (let o = -3000, a = c; o <= 3000; o += 60) { const h = at(a + o, z).h; if (h < lo) { lo = h; c = a + o; } if (g.water > h) wet++; } const H = (o: number) => at(c + o, z).h; assert.ok(wet, `z=${z} 看不到河面`); const side = (s: number) => { let top = 0, r = 0; for (let o = 1000; o < 19e3; o += 250) top = Math.max(top, H(o * s)); for (let o = 500; o < 19e3; o += 100) if (H(o * s) > lo + .8 * (top - lo)) { r = o; break; } return [top - lo, r]; }, L = side(-1), R = side(1); deep.push(Math.min(L[0], R[0])); wide.push(L[1] + R[1]); }
  const mid = (a: number[]) => a.slice().sort((x, y) => x - y)[a.length >> 1]; assert.ok(mid(deep) > 700 && Math.min(...deep) > 350, `深 ${deep.map(Math.round)}`); assert.ok(mid(wide) > 7000, `两岸塬边相距 ${wide.map(Math.round)}`);
  // 河道被扭曲过，沿垂直于河道的线上找水面
  const b = riftP.find(q => q.id === 'rift:strata')!.bounds, { p, off } = pq, bad: string[] = []; let n = 0; for (let r = pq.fine; r + 1 < off.length; r++) for (let i = off[r]; i + 1 < off[r + 1]; i += 6) { const o = i * ST, m = [0, 1, 2].map(k => p[o + k]), M = Math.hypot(...m), Q = f.toLocal(m); if (p[o + 6] === MAIN_WF || Q[0] < b[0] || Q[2] < b[1] || Q[0] > b[2] || Q[2] > b[3]) continue; const a = m.map(c => c / M), v = [0, 1, 2].map(k => p[o + k + ST] - p[o + k]), L = Math.hypot(...v), x = [a[1] * v[2] - a[2] * v[1], a[2] * v[0] - a[0] * v[2], a[0] * v[1] - a[1] * v[0]].map(c => c / L), wet = (T: Terrain) => { for (let k = 0; k <= 70; k++) for (const s of [k, -k]) { const q = a.map((c, j) => c + x[j] * s * 9 / R), l = Math.hypot(...q), d = q.map(c => c / l); T.sample(d as any, 700, T.near(d as any, 0), g, 4); if (g.water > g.h) return true; } return false; }; if (!wet(pt)) continue; n++; if (!wet(rt)) bad.push(`${r}:${i}`); }
  assert.ok(n > 150, `${n}`); assert.ok(bad.length / n < .03, `${bad.length}/${n} ${bad.slice(0, 10).join(' ')}`);
});
test('省级高程的边缘接得上外面的底图', () => { const g = pt.pv!; for (let i = 0; i < 40; i++) { const f = (i + .5) / 40, lat = g.lat0 + (g.lat1 - g.lat0) * f, lon = g.lon0 + (g.lon1 - g.lon0) * f; for (const [x, y, dx, dy] of [[g.lon0, lat, 1, 0], [g.lon1, lat, 1, 0], [lon, g.lat0, 0, 1], [lon, g.lat1, 0, 1]]) { const a = G(), b = G(); pt.sample(llToDir(x - dx * 1e-5, y - dy * 1e-5), 700, [], a); pt.sample(llToDir(x + dx * 1e-5, y + dy * 1e-5), 700, [], b); assert.ok(Math.abs(a.h - b.h) < 6, `${x},${y} ${a.h} ${b.h}`); } } });
