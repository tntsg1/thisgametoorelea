// 南部海域的岛：大小、形状、岸线内外的高低、溪往低处流、和周围的海接得上
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { D2R, llToDir, R } from '../../src/shared/geo.ts';
import { decodeIsles, isleAt, IS, isleRivers } from '../../src/shared/isles.ts';
import { decodeHeights, Terrain, type GroundX } from '../../src/shared/terrain.ts';
import { Rivers } from '../../src/shared/water.ts';
import { rainAt } from '../../src/shared/rain.ts';
import { SPECS } from '../../world/isles.data.ts';

const raw = (n: string) => { const b = readFileSync(`assets/earth/${n}.bin`); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer; };
const T = new Terrain(await decodeHeights(raw('height_lo')), await decodeHeights(raw('height_hi')), []); T.isles = await decodeIsles(raw('isles')); T.rivers = new Rivers({ p: new Float32Array(0), off: new Int32Array([0]), fine: 0 }); isleRivers(T.isles, T.rivers);
const g: GroundX = { h: 0, water: 0, veg: 1, surf: 0, surfW: 0 }, at = (lon: number, lat: number, step = 40) => T.sample(llToDir(lon, lat), 700, [], g, step), M = D2R * R;
/** 岛里每一格：离岸多远、高程 */
const cells = (q: typeof T.isles[0]) => { const { w, h, data } = q.sd; let land = 0, edge = 0; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { if (data[y * w + x] <= 0) continue; land++; for (const e of [1, -1, w, -w]) if (data[y * w + x + e] <= 0) edge++; } const c = (q.box[3] - q.box[2]) / h * M; return { km2: land * c * c / 1e6, edge: edge * c * .79 / 1e3 }; };

test('十三座岛都在，大小照资料，没有一座是圆的', () => {
  assert.deepEqual(T.isles.map(q => q.id), SPECS.map(s => s.id)); const want: Record<string, [number, number]> = { beidao: [430, 580], shazhou: [340, 460], anle: [50, 72], bawei: [20, 90], saili: [2, 9] };
  for (const q of T.isles) { const { km2, edge } = cells(q), [a, b] = want[q.id] ?? [4, 120]; assert.ok(km2 > a && km2 < b, `${q.id} ${km2.toFixed(0)} 平方公里`); assert.ok(edge * edge / (4 * Math.PI * km2) > 1.3, `${q.id} 太圆：周长 ${edge.toFixed(0)} 公里`); }
});
test('陆地都在海面以上，礁盘和外海都在海面以下，远近一样', () => {
  for (const q of T.isles) for (const step of [20, 160]) for (let j = 0; j < 90; j++) for (let i = 0; i < 90; i++) { const lon = q.box[0] + (q.box[1] - q.box[0]) * (i + .5) / 90, lat = q.box[2] + (q.box[3] - q.box[2]) * (j + .5) / 90; isleAt(T.isles, lon, lat, 0); const d = IS.d, w = IS.w, s = at(lon, lat, step); if (w < 1) continue; if (d < -320) assert.ok(s.h < 0, `${q.id} 离岸 ${-d | 0} 米冒出 ${s.h.toFixed(1)} 米`); if (d > 330 && s.water < -1e8) assert.ok(s.h > -.6, `${q.id} 岸里 ${d | 0} 米陷到 ${s.h.toFixed(1)} 米，${lon.toFixed(4)},${lat.toFixed(4)} 格 ${step} 水 ${s.water.toFixed(1)}`); }
});
test('溪一路往低处流，全程在岛上', () => {
  let n = 0; for (const q of T.isles) { const s = q.streams; if (!s) continue; for (let r = 0, a = 0; r < s.len.length; a += s.len[r++]) { n++; for (let i = a + 1; i < a + s.len[r]; i++) assert.ok(s.lv[i] <= s.lv[i - 1] + .11, `${q.id} 第 ${r} 条溪倒流`); assert.ok(s.lv[a] < 900); } } assert.ok(n > 200, `只有 ${n} 条溪`);
});
test('范围的边上和真实的海底接得上，岛都在雨林带里', () => {
  for (const q of T.isles) { const [a, b, c, d] = q.box, k = Math.cos(c * D2R); assert.ok(rainAt((a + b) / 2, (c + d) / 2) > .95, q.id); for (let i = 1; i < 40; i++) { const t = i / 40, P: [number, number, number, number][] = [[a, c + (d - c) * t, 1, 0], [b, c + (d - c) * t, 1, 0], [a + (b - a) * t, c, 0, 1], [a + (b - a) * t, d, 0, 1]]; for (const [lon, lat, u, v] of P) { const e = 30 / M, h0 = at(lon - e * u / k, lat - e * v).h, h1 = at(lon + e * u / k, lat + e * v).h; assert.ok(Math.abs(h0 - h1) < 75, `${q.id} 边上错开 ${(h0 - h1).toFixed(0)} 米`); } } }
});
