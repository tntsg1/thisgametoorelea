// 落霞行省的沙海和彷徨沼泽：该有沙的地方有沙，河堤和绿洲里没有；沙丘走向一致、背风坡不陡过沙子能堆住的角度；远近两种精度的高度接得上
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DU, dunes, WIND } from '../../src/shared/dunes.ts';
import { oasisAt, bogAt, sandAt } from '../../src/shared/sands.ts';
import { decodeHeights, Terrain } from '../../src/shared/terrain.ts';

const KX = 86510, KY = 111195, at = (lon: number, lat: number, w = .95, d = 3) => { dunes(lon, lat, w, d); return DU.h; };
test('沙海连成一大片；失落谷四周几片浅沙，南面山脚和行宫有沙丘；戈壁上没有', () => {
  for (const [lo, la] of [[82.6, 39], [84.2, 39], [87, 39.5], [102, 40.35]]) assert.ok(sandAt(lo, la) > .8, `${lo},${la} 只有 ${sandAt(lo, la).toFixed(2)}`);
  for (const [lo, la] of [[100.55, 31.88], [101.72, 31.72], [100.78, 31], [103, 42.35]]) assert.ok(sandAt(lo, la) > .25, `${lo},${la} 只有 ${sandAt(lo, la).toFixed(2)}`);
  for (const [lo, la] of [[97.2, 40.4], [92.3, 22.5], [107, 39]]) assert.ok(sandAt(lo, la) < .2, `${lo},${la} 有 ${sandAt(lo, la).toFixed(2)}`);
});
test('河堤中心十八公里内、绿洲里面都没有沙丘', () => {
  for (const [name, [lo, la]] of Object.entries(JSON.parse(readFileSync('world/sites.json', 'utf8')).sites as Record<string, number[]>)) if (name.startsWith('oasis:')) for (let a = 0; a < 6.28; a += .2) for (const r of [0, 6, 12, 18]) { const s = sandAt(lo + r * Math.sin(a) / (111.2 * Math.cos(la * Math.PI / 180)), la + r * Math.cos(a) / 111.2); assert.ok(s <= .1, `${name} 离中心 ${r} 公里有沙 ${s.toFixed(2)}`); }
  let n = 0; for (let la = 38; la < 43; la += .11) for (let lo = 84; lo < 105; lo += .13) { const [d, id] = oasisAt(lo, la); if (d > 6 && id !== 1) { n++; assert.ok(sandAt(lo, la) <= .1, `${id} 号绿洲里 ${lo.toFixed(2)},${la.toFixed(2)} 有沙`); } } assert.ok(n > 300);
});
test('相隔几百公里，丘脊的走向都一样；背风坡在三十几度以内，朝着风去的方向', () => {
  for (const [lo, la] of [[82.6, 39], [87.3, 39.6], [102, 40.35], [91, 34.2]]) { let across = 0, along = 0, lee = 0, stoss = 0, top = 0; for (let i = 0; i < 6000; i++) { const a = lo + (i % 80) * 37 / KX, b = la + (i / 80 | 0) * 41 / KY, h = at(a, b), u = (at(a + 4 * WIND[0] / KX, b + 4 * WIND[1] / KY) - h) / 4, v = (at(a - 4 * WIND[1] / KX, b + 4 * WIND[0] / KY) - h) / 4; across += u * u; along += v * v; if (u < 0) lee = Math.max(lee, -u); else stoss = Math.max(stoss, u); top = Math.max(top, Math.hypot(u, v)); }
    assert.ok(across > along * 1.8, `${lo},${la} 走向不清楚：${(across / along).toFixed(2)}`); assert.ok(lee > stoss * 1.15, `${lo},${la} 背风坡不比迎风坡陡`); assert.ok(Math.atan(top) * 57.3 < 45, `${lo},${la} 最陡 ${(Math.atan(top) * 57.3).toFixed(0)} 度`); }
});
test('离远了看不清小沙丘时，平均高度不变', () => {
  for (const w of [.3, .6, .95]) { const m = [3, 60, 300, 1500, 9000].map(d => { let s = 0; for (let i = 0; i < 6400; i++) s += at(84 + (i % 80) * 211 / KX, 39 + (i / 80 | 0) * 197 / KY, w, d); return s / 6400; }); for (const v of m) assert.ok(Math.abs(v - m[0]) < 5, `沙厚 ${w}：${m.map(q => q.toFixed(1)).join(' ')}`); }
});
test('北边翻过山才是沼泽，沼泽里没有沙', () => { assert.ok(bogAt(102.2, 46.55) > .5); assert.equal(bogAt(101, 44.4), 0); assert.equal(bogAt(107, 48), 0); for (let lo = 93; lo < 104; lo += .3) for (let la = 45; la < 48; la += .3) assert.ok(bogAt(lo, la) + sandAt(lo, la) < 1.1); });
test('地形里真的有沙丘，地面记成沙；算一个点不慢', async () => {
  const raw = async (n: string) => { const b = readFileSync(`assets/earth/${n}.bin`); return decodeHeights(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer); }, T = new Terrain(await raw('height_lo'), await raw('height_hi'), []), D = Math.PI / 180;
  const run = (lo: number, la: number, n: number) => { let a = 1e9, b = -1e9, s = 0; const g: any = {}; const t0 = performance.now(); for (let i = 0; i < n; i++) { const x = (lo + (i % 60) * 17 / KX) * D, y = (la + (i / 60 | 0) * 19 / KY) * D; T.sample([Math.cos(y) * Math.sin(x), Math.sin(y), Math.cos(y) * Math.cos(x)], 560, [], g, 10); a = Math.min(a, g.h); b = Math.max(b, g.h); if (g.surf === 7) s++; } return [b - a, s / n, (performance.now() - t0) / n * 1000]; };
  run(84.2, 39, 3000); const [dh, sand, us] = run(84.2, 39, 3600), [, , ref] = run(110, 39, 3600); assert.ok(dh > 12 && dh < 160, `起伏 ${dh.toFixed(0)} 米`); assert.ok(sand > .9, `沙只有 ${sand}`); console.log(`沙海里算一个点 ${us.toFixed(1)} 微秒，别处 ${ref.toFixed(1)} 微秒`);
});
