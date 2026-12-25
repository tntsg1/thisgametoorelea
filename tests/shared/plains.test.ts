// 沿海各省（云间、海涯）的河网数据：不断流、不倒流、不互相穿过；几份河网同时在场时各管各的。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { D2R, llToDir, R } from '../../src/shared/geo.ts';
import { decodeHeights, decodePlanes, PROVINCES, prominence, riverSpans, Terrain, waterTop, type GroundX } from '../../src/shared/terrain.ts';
import { buildRivers, decodeStreams, fineRivers, Rivers, RV, type RiverSrc } from '../../src/shared/water.ts';
import { inCities } from '../../world/cities.ts';
import { piercing } from '../../world/plain.ts';

const raw = (n: string) => { const b = readFileSync(`assets/earth/${n}.bin`); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer; };
for (const id of ['yunjian', 'haiya']) {
const P = PROVINCES.find(p => p.id === id)!, st = await decodeStreams(raw(P.streams)), [pv, lk] = await decodePlanes(raw(P.height)), head = (() => { const b = Buffer.from(raw(P.streams)); return JSON.parse(b.subarray(8, 8 + b.readUInt32LE(4)).toString()) as { still: number[] }; })();
const still = new Set(head.still), KX = Math.cos((P.lat0 + P.lat1) / 2 * D2R) * D2R * R, KY = D2R * R;
const lines = (() => { let p = 0; return st.len.map((n, i) => { const s = p; p += n; const f = (a: Float32Array) => Array.from(a.subarray(s, p)); return { i, x: f(st.lon).map(v => v * KX), y: f(st.lat).map(v => v * KY), lon: f(st.lon), lat: f(st.lat), lv: f(st.lv), hw: f(st.hw) }; }); })();
const cell = (g: typeof pv, lon: number, lat: number) => g.data[Math.min(g.h - 1, Math.max(0, Math.floor((g.lat1 - lat) / (g.lat1 - g.lat0) * g.h))) * g.w + Math.min(g.w - 1, Math.max(0, Math.floor((lon - g.lon0) / (g.lon1 - g.lon0) * g.w)))] * g.scale!;

test(id + ' 不倒流：每条河的水位顺流只降不升', () => {
  let bad = 0; for (const l of lines) if (!still.has(l.i)) for (let i = 1; i < l.lv.length; i++) if (l.lv[i] > l.lv[i - 1] + 1e-3) bad++; assert.equal(bad, 0);
});
test(id + ' 不断流：每条河的下游端都接在别的河、湖、海上，水位不低于接到的那条', () => {
  // 线段登记到 400 米的格子里，找端点附近的别的河
  const G = 400, grid = new Map<number, [number, number][]>(), key = (x: number, y: number) => Math.floor(y / G) * 65536 + Math.floor(x / G); for (const l of lines) if (!still.has(l.i)) for (let i = 0; i + 1 < l.x.length; i++) { const m = Math.ceil(Math.hypot(l.x[i + 1] - l.x[i], l.y[i + 1] - l.y[i]) / G * 2) + 1, seen = new Set<number>(); for (let j = 0; j <= m; j++) { const k = key(l.x[i] + (l.x[i + 1] - l.x[i]) * j / m, l.y[i] + (l.y[i + 1] - l.y[i]) * j / m); if (seen.has(k)) continue; seen.add(k); const c = grid.get(k); if (c) c.push([l.i, i]); else grid.set(k, [[l.i, i]]); } }
  const open: string[] = [], high: string[] = []; for (const l of lines) { if (still.has(l.i)) continue; const e = l.x.length - 1, x = l.x[e], y = l.y[e], lon = l.lon[e], lat = l.lat[e]; if (lon < P.lon0 || lon > P.lon1 || lat < P.lat0 || lat > P.lat1) continue; if (cell(lk, lon, lat) > 0 || cell(pv, lon, lat) < 1.3 || inCities(lon, lat) > .5 /* 接到城里自己画的水道上 */) continue; let ok = false, lv = 1e9; for (let v = -1; v <= 1 && !ok; v++) for (let u = -1; u <= 1 && !ok; u++) for (const [i, j] of grid.get(key(x + u * G, y + v * G)) ?? []) { if (i === l.i) continue; const o = lines[i], ex = o.x[j + 1] - o.x[j], ey = o.y[j + 1] - o.y[j], t = Math.max(0, Math.min(1, ((x - o.x[j]) * ex + (y - o.y[j]) * ey) / (ex * ex + ey * ey || 1))), d = Math.hypot(x - o.x[j] - ex * t, y - o.y[j] - ey * t); if (d < o.hw[j] + 25) { ok = true; lv = o.lv[j] + (o.lv[j + 1] - o.lv[j]) * t; break; } } if (!ok) open.push(`${lon.toFixed(3)},${lat.toFixed(3)}`); else if (l.lv[e] < lv - .35) high.push(`${lon.toFixed(3)},${lat.toFixed(3)} ${l.lv[e].toFixed(2)}<${lv.toFixed(2)}`); }
  assert.equal(open.length, 0, `断头 ${open.length} 条 ${open.slice(0, 12).join(' ')}`); assert.equal(high.length, 0, `比接到的河低 ${high.length} 条 ${high.slice(0, 12).join(' ')}`);
});
test(id + ' 河与河只在汇口相接，不互相穿过', () => {
  const q = piercing(lines); assert.equal(q.length, 0, q.slice(0, 8).map(c => `${lines[c[0]].lon[c[1]].toFixed(3)},${lines[c[0]].lat[c[1]].toFixed(3)}`).join(' '));
});
test(id + ' 和河谷两份河网同时装着，各省只查到自己的；拿掉一份，另一份不变', async () => {
  const src = JSON.parse(readFileSync('world/rivers.json', 'utf8')) as RiverSrc[], t = new Terrain(await decodeHeights(raw('height_lo')), await decodeHeights(raw('height_hi')), []), hegu = await decodeHeights(raw('province')); t.rivers = new Rivers(buildRivers(src, (a, b) => t.raw(a, b), undefined, riverSpans())); t.rivers.set('hegu', fineRivers(await decodeStreams(raw('streams')))); t.fine = [{ pv: hegu, tp: prominence(hegu) }];
  const at = (lon: number, lat: number) => { const g: GroundX = { h: 0, water: 0, veg: 1, surf: 0, surfW: 0 }; t.sample(llToDir(lon, lat), 300, [], g, 20); return [g.h, g.water, g.wet]; }, pts = Array.from({ length: 400 }, (_, i) => [104 + 10 * ((i * .7548776662) % 1), 30 + 15 * ((i * .569840291) % 1)] as const), before = pts.map(p => at(...p));
  t.rivers.set(id, fineRivers(st)); t.fine.push({ pv, tp: prominence(pv), lk }); assert.deepEqual(pts.map(p => at(...p)), before);
  // 沿云间的河取样：河心有水，水位就是数据里的水位
  let wet = 0, n = 0; for (const l of lines) { if (l.i % 40 || still.has(l.i) || l.hw[0] > 25 || l.x.length < 3) continue; const k = l.x.length >> 1, lon = l.lon[k], lat = l.lat[k]; if (cell(lk, lon, lat) > 0 || cell(pv, lon, lat) < 1.3 || lon < P.lon0 + .1 || lon > P.lon1 - .1 || lat < P.lat0 + .1 || lat > P.lat1 - .1) continue; const d = llToDir(lon, lat); n++; if (t.rivers.near(lon, lat, d[0] * R, d[1] * R, d[2] * R) && RV.d < 0 && Math.abs(RV.lv - l.lv[k]) < .6) wet++; } assert.ok(n > 60, `${n}`); assert.ok(wet / n > .98, `有水 ${wet}/${n}`);
  // 太湖心里是水，湖面就是登记的湖面
  if (id === 'yunjian') { const g: GroundX = { h: 0, water: 0, veg: 1, surf: 0, surfW: 0 }; t.sample(llToDir(120.1, 31.2), 300, [], g, 20); assert.ok(waterTop(g) - g.h > .5); assert.ok(g.sea! > .3); }
  t.rivers.set(id); t.fine.pop(); assert.deepEqual(pts.map(p => at(...p)), before);
});
}
test('海涯：书里写到的地方，地势都备好了', async () => {
  const P = PROVINCES.find(p => p.id === 'haiya')!, [pv, lk] = await decodePlanes(raw(P.height)), t = new Terrain(await decodeHeights(raw('height_lo')), await decodeHeights(raw('height_hi')), []); t.fine = [{ pv, tp: prominence(pv), lk }]; t.rivers = new Rivers({ p: new Float32Array(0), off: new Int32Array([0]), fine: 0 }); t.rivers.set('haiya', fineRivers(await decodeStreams(raw(P.streams))));
  /** 一点往东 e、往北 n（公里）处的地面 */
  const at = (lon: number, lat: number, e = 0, n = 0) => { const g: GroundX = { h: 0, water: 0, veg: 1, surf: 0, surfW: 0 }; return t.sample(llToDir(lon + e / 111.195 / Math.cos(lat * D2R), lat + n / 111.195), 630, [], g, 20); }, disc = (lon: number, lat: number, r: number) => { const o: number[] = []; for (let i = 0; i < 80; i++) { const a = i * 2.399963, q = r * Math.sqrt((i + .5) / 80); o.push(at(lon, lat, Math.cos(a) * q, Math.sin(a) * q).h); } return o.sort((a, b) => a - b); }, wet = (g: GroundX) => waterTop(g) > g.h;
  { const q = disc(108.1, 22.6, 4.6); assert.ok(q[76] - q[3] < 48, `海北市 ${q[3]} ${q[76]}`); for (let i = 1; i < 60; i++) { const a = i * 2.4, r = 4.6 * Math.sqrt(i / 60); assert.ok(!wet(at(108.1, 22.6, Math.cos(a) * r, Math.sin(a) * r)), '海北市城里没有河'); } }
  for (const [e, n] of [[0, .4], [.35, .75], [-.6, 1.3], [4.2, 2.2], [6, 1]]) { const g = at(108.4, 21.65, e, n); assert.ok(!wet(g) && g.h > 1.5 && g.h < 22, `一号 ${e},${n} ${g.h}`); } for (const [n, d] of [[-1.6, 5], [-3, 9], [-6, 9], [-10, 6]]) { const g = at(108.4, 21.65, 0, n); assert.ok(g.h < -d, `一号的海湾 ${n} ${g.h}`); }
  assert.ok(at(108.4, 21.65, -2.85, 6.15).h - at(108.3845, 21.704).h > 45 && at(108.4, 21.65, -.35, 5.9).h - at(108.3845, 21.704).h > 35, '堡垒镇两边是丘陵');
  assert.ok(!wet(at(112.3, 21.52)) && at(112.3, 21.52).h < 14); assert.ok(wet(at(112.3, 21.52, -.3, -1.1))); assert.ok(at(111.96, 21.42).h < -12); assert.ok(at(111.96, 21.42, 0, 1.9).h > 2);
  { const q = disc(112.2, 22.45, 3); assert.ok(q[72] - q[8] < 45, `岩山市 ${q[3]} ${q[76]}`); let up = 0; for (let i = 0; i < 24; i++) if (Math.max(...[5, 6, 7].map(r => at(112.2, 22.45, Math.cos(i / 24 * 6.283) * r, Math.sin(i / 24 * 6.283) * r).h)) > q[40] + 120) up++; assert.ok(up >= 19, `四周有山 ${up}/24`); }
});
test('锦川：和海涯叠着的地方两份一样，过省界不断；五处场地四周是平地，海拔照定好的数', async () => {
  const t = new Terrain(await decodeHeights(raw('height_lo')), await decodeHeights(raw('height_hi')), []); t.rivers = new Rivers({ p: new Float32Array(0), off: new Int32Array([0]), fine: 0 });
  for (const id of ['haiya', 'jinchuan']) { const P = PROVINCES.find(p => p.id === id)!, [pv, lk] = await decodePlanes(raw(P.height)); t.fine.push({ pv, tp: prominence(pv), lk }); t.rivers.set(id, fineRivers(await decodeStreams(raw(P.streams)))); }
  const px = (g: { data: ArrayLike<number>; w: number; h: number; lon0: number; lon1: number; lat0: number; lat1: number; scale?: number }, lon: number, lat: number) => g.data[Math.floor((g.lat1 - lat) / (g.lat1 - g.lat0) * g.h) * g.w + Math.floor((lon - g.lon0) / (g.lon1 - g.lon0) * g.w)] * (g.scale ?? 1);
  const [a, b] = t.fine, at = (lon: number, lat: number) => { const g: GroundX = { h: 0, water: 0, veg: 1, surf: 0, surfW: 0 }; return t.sample(llToDir(lon, lat), 560, [], g, 20); };
  for (let i = 0; i < 300; i++) { const lon = 105.6 + (Math.floor(1050 * ((i * .7548776662) % 1)) + .5) / 240, lat = 24.85 + (Math.floor(107 * ((i * .569840291) % 1)) + .5) / 240; /* 取格子中心 */ assert.ok(Math.abs(px(a.pv, lon, lat) - px(b.pv, lon, lat)) < .06, `${lon},${lat}`); }
  // 沿经线从荒原走到锦河市，五十米一步，地面没有坎
  for (const lon of [107.8, 107.9, 108.05]) { let h = at(lon, 24.7).h; for (let la = 24.7; la < 25.6; la += .00045) { const v = at(lon, la).h; assert.ok(Math.abs(v - h) < 14, `${lon},${la} ${h} ${v}`); h = v; } }
  for (const [n, lon, lat, r, h] of [['锦河市', 107.6, 26.35, 6.5, 471], ['奇点城', 107.85, 26.35, 3.5, 466], ['尘埃镇', 107.48, 26.8, 1, 530], ['希望镇', 107.78, 26.8, 1, 523], ['马夫镇', 108, 25, 1.5, 242]] as const) for (let i = 0; i < 40; i++) { const u = i * 2.4, q = r * Math.sqrt(i / 40) / 111.195, g = at(lon + Math.cos(u) * q / Math.cos(lat * D2R), lat + Math.sin(u) * q); assert.ok(Math.abs(g.h - h) < (r > 3 ? 16 : 8), `${n} ${g.h}`); }
});
