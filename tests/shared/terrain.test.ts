import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { TerrainPatch } from '../../contracts/world.ts';
import { R, llToDir, site, type V3 } from '../../src/shared/geo.ts';
import { G, gnoise3 } from '../../src/shared/noise.ts';
import { cropGrid, decodeHeights, halve, Terrain, type HeightGrid } from '../../src/shared/terrain.ts';

const read = (n: string) => { const b = readFileSync(`assets/earth/${n}.bin`); return decodeHeights(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer); };
const [lo, hi] = await Promise.all([read('height_lo'), read('height_hi')]), full = new Terrain(lo, hi, []);
const g = () => ({ h: 0, water: 0, veg: 1, surf: 0, surfW: 0 }), at = (t: Terrain, lon: number, lat: number, d = 4) => t.sample(llToDir(lon, lat), 700, [], g(), d).h;
const midLon = (hi.lon0 + hi.lon1) / 2, midLat = (hi.lat0 + hi.lat1) / 2; // 不写死具体地点：底图会换

test('裁剪出的小块与整张高程结果相同，包括跨 180° 经线和高清区边缘', () => {
  for (const [lon, lat] of [[midLon, midLat], [179.99, 20], [-179.99, -40], [hi.lon0 + .3, midLat], [midLon, hi.lat1 - .2], [10, 80]]) {
    const c = new Terrain(cropGrid(lo, lon - .3, lon + .3, lat - .2, lat + .2), cropGrid(hi, lon - .3, lon + .3, lat - .2, lat + .2), []);
    for (let i = 0; i < 40; i++) { const a = lon + (i % 7 - 3) * .05, b = lat + (i % 5 - 2) * .05; assert.ok(Math.abs(at(full, a, b) - at(c, a, b)) < 1e-6, `${a},${b}`); }
  }
});
test('地面连续：极点、180° 经线、高清区边界附近走 1 米，高差不超过 3 米', () => {
  const walk = (d: V3, e: V3) => { let p = NaN; for (let i = -40; i < 40; i++) { const q: V3 = [d[0] + e[0] * i / R, d[1] + e[1] * i / R, d[2] + e[2] * i / R], l = Math.hypot(...q); const h = full.sample([q[0] / l, q[1] / l, q[2] / l], 700, [], g()).h; if (!Number.isNaN(p)) assert.ok(Math.abs(h - p) < 3, `${h} ${p}`); p = h; } };
  walk([0, 1, 0], [1, 0, 0]); walk([0, 1, 0], [0, 0, 1]); walk([0, -1, 0], [1, 0, .3]);
  for (const lat of [-60, 10, 50]) walk(llToDir(180, lat), [1, 0, 0]); for (const lon of [hi.lon0 + .1, hi.lon0 + .6, hi.lon1 - .1]) walk(llToDir(lon, midLat), [.7, 0, .7]);
});
test('细节精度到 4 米以内结果不再变化，groundAt 与最细一级地块一致', () => { for (let i = 0; i < 50; i++) { const a = midLon + i * .37, b = midLat - i * .21; assert.equal(at(full, a, b, 4), at(full, a, b, .5)); } });
test('陆地不会被细节淹没，海里不会冒出陆地', () => { let n = 0; for (let i = 0; i < 4000; i++) { const lon = hi.lon0 + 1 + (hi.lon1 - hi.lon0 - 2) * ((i * .618034) % 1), lat = hi.lat0 + 1 + (hi.lat1 - hi.lat0 - 2) * ((i * .754877) % 1), h = at(full, lon, lat); assert.ok(Number.isFinite(h) && h > -12000 && h < 9500); if (Math.abs(h) < .05) n++; } assert.ok(n < 40); });
test('patch 按次序执行，范围外不起作用', () => {
  const p = (id: string, order: number, f: (h: number) => number): TerrainPatch => ({ id, order, siteKey: 'qingquan:', bounds: [-100, -100, 100, 100], apply(_x, _z, _c, q) { q.h = f(q.h); } });
  const t = new Terrain(lo, hi, [p('b', 20, h => h + 5), p('a', 10, () => 100)]), f = site('qingquan:'); assert.equal(t.heightAt(f, 0, 0, 700), 105); assert.equal(t.heightAt(f, 500, 0, 700), full.heightAt(f, 500, 0, 700));
});
test('缩小一半保持均值，奇数边长也行', () => { const a: HeightGrid = { w: 5, h: 3, lon0: 0, lon1: 5, lat0: 0, lat1: 3, data: Int16Array.from({ length: 15 }, () => 700), ox: 0, oy: 0, cw: 5, ch: 3 }, b = halve(a); assert.deepEqual([b.w, b.h], [2, 1]); assert.ok(b.data.every(v => v === 700)); });
test('噪声的解析导数与数值差分一致', () => { for (let i = 0; i < 50; i++) { const x = i * 1.37 - 20, y = i * .91, z = -i * .53, e = 1e-4; gnoise3(x, y, z); const d = [G.x, G.y, G.z], n = [[e, 0, 0], [0, e, 0], [0, 0, e]].map(o => { gnoise3(x + o[0], y + o[1], z + o[2]); const a = G.v; gnoise3(x - o[0], y - o[1], z - o[2]); return (a - G.v) / 2 / e; }); d.forEach((v, k) => assert.ok(Math.abs(v - n[k]) < 1e-5)); } });
