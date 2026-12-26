// 银月湾：航道和码头够深、城址是干的平地、湾头的岛够碎、细层和省级高程接得上、河顺流进湾
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { llToDir } from '../../src/shared/geo.ts';
import { decodeIsles, isleRivers } from '../../src/shared/isles.ts';
import { decodeHeights, decodePlanes, prominence, PROVINCES, riverSpans, Terrain, type GroundX } from '../../src/shared/terrain.ts';
import { buildRivers, decodeStreams, fineRivers, Rivers, type RiverSrc } from '../../src/shared/water.ts';
import { FINE, toKm, toLL } from '../../world/yinyue.ts';

const raw = (n: string) => { const b = readFileSync(`assets/earth/${n}.bin`); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer; }, src = JSON.parse(readFileSync('world/rivers.json', 'utf8')) as RiverSrc[];
const T = new Terrain(await decodeHeights(raw('height_lo')), await decodeHeights(raw('height_hi')), []); T.rivers = new Rivers(buildRivers(src, (a, b) => T.raw(a, b), undefined, riverSpans()));
for (const p of PROVINCES) if (p.id === 'tuofeng') { /* 别的省用不到，不读 */ const [pv, lk] = await decodePlanes(raw(p.height)); T.fine.push({ pv, tp: prominence(pv), lk }); T.rivers.set(p.id, fineRivers(await decodeStreams(raw(p.streams)))); }
T.isles = await decodeIsles(raw('yinyue')); isleRivers(T.isles, T.rivers);
const g: GroundX = { h: 0, water: 0, veg: 1, surf: 0, surfW: 0 }, at = (x: number, y: number, step = 40) => { const [lon, lat] = toLL(x, y); return T.sample(llToDir(lon, lat), 560, [], g, step).h; };

test('航道从外海到库区一路够深，码头前沿离岸一百五十米就能停油轮', () => {
  for (const [x, y] of [[-31, -1.5], [-26, -1.6], [-21, -3], [-17.5, -4.4], [-14, -5.6], [-9, -7.3], [-6, -7.7]]) assert.ok(at(x, y, 80) < -14.5, `航道 ${x},${y}：${at(x, y, 80).toFixed(1)}`);
  // 沿库区的岸从陆上往海里走，找到水边再往外一百五十米
  for (const t of [.2, .5, .8]) { const x = -3.1 - 3.2 * t, y = -7.2 - 2.3 * t, nx = -.584, ny = .812; let s = -.9; while (s < 1 && at(x + nx * s, y + ny * s, 20) > 0) s += .01; assert.ok(s < .6, '岸线在这附近'); const h = at(x + nx * (s + .15), y + ny * (s + .15), 40); assert.ok(h < -9, `码头前沿 ${t}：${h.toFixed(1)}`); }
});
test('城址是平的干地', () => {
  for (const [name, x0, y0, r, lo, hi] of [['银月城东岸', 2.9, -1.6, .8, 1.5, 12], ['骆驼城', -16.8, -16.2, 1.8, 2, 20], ['库区', -3.6, -9, .8, 1.5, 17], ['造船厂', -8.4, 11.6, .5, 1, 14]] as const) { let a = 1e9, b = -1e9; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const h = at(x0 + i * r / 4, y0 + j * r / 4, 60); a = Math.min(a, h); b = Math.max(b, h); } assert.ok(a > lo - 1.2 && b < hi, `${name} ${a.toFixed(1)}–${b.toFixed(1)}`); }
});
test('湾头是一片零碎小岛', () => {
  const q = T.isles[0].sd, [bx0, by1] = toKm(q.lon0, q.lat1), k = FINE.half[1] * 2 / q.h, id = new Uint8Array(q.w * q.h); let n = 0, wet = 0, all = 0;
  for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) { const X = bx0 + x * k, Y = by1 - y * k; if (X < -6 || X > 1 || Y < -5 || Y > 7) continue; all++; const c = y * q.w + x; if (q.data[c] <= 0) { wet++; continue; } if (id[c]) continue; const S = [c]; id[c] = 1; let m = 0; for (let i = 0; i < S.length; i++) { m++; for (const e of [S[i] - 1, S[i] + 1, S[i] - q.w, S[i] + q.w]) if (e >= 0 && e < id.length && !id[e] && q.data[e] > 0) { id[e] = 1; S.push(e); } } if (m * k * k > .03 && m * k * k < 6) n++; }
  assert.ok(n >= 25, `${n} 座`); assert.ok(wet / all > .22 && wet / all < .6, `水面占 ${(wet / all).toFixed(2)}`);
});
test('细层边上和省级高程接得上', () => {
  let m = 0; const [cx, cy] = FINE.at, [a, b] = FINE.half; for (let i = 0; i < 300; i++) { const t = i / 300 * 2 - 1; for (const [x, y, dx, dy] of [[cx - a, cy + b * t, 1, 0], [cx + a, cy + b * t, 1, 0], [cx + a * t, cy - b, 0, 1], [cx + a * t, cy + b, 0, 1]]) m = Math.max(m, Math.abs(at(x - dx * .03, y - dy * .03, 200) - at(x + dx * .03, y + dy * .03, 200))); } assert.ok(m < 22, `最大落差 ${m.toFixed(1)} 米`);
});
test('卓巴尔河顺流进湾', () => { const r = src.find(q => q.id === 'zhuobaer')! as RiverSrc & { lv: number[] }, [x, y] = toKm(...(r.pts.at(-1) as [number, number])); assert.ok(Math.hypot(x - .8, y - 5.6) < .05); for (let i = 1; i < r.lv.length; i++) assert.ok(r.lv[i] <= r.lv[i - 1] + 1e-6); });
