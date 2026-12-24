// 海涯的海岸：外海是沙滩和礁石岬角，内湾是红树林滩；别的省和离海远的地方不受影响
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { D2R, llToDir, R } from '../../src/shared/geo.ts';
import { decodeHeights, decodePlanes, openness, prominence, Terrain, type GroundX } from '../../src/shared/terrain.ts';

const raw = (n: string) => { const b = readFileSync(`assets/earth/${n}.bin`); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer; };
const [pv, lk] = await decodePlanes(raw('haiya')), T = new Terrain(await decodeHeights(raw('height_lo')), await decodeHeights(raw('height_hi')), []); T.fine = [{ pv, tp: prominence(pv), lk }];
const at = (lon: number, lat: number): GroundX => T.sample(llToDir(lon, lat), 700, [], { h: 0, water: 0, veg: 1, surf: 0, surfW: 0 }, 4);
/** 从 lat0 往北走到 lat1，每 4 米一个点 */
const walk = (lon: number, lat0: number, lat1: number) => { const o: GroundX[] = [], n = Math.round((lat1 - lat0) * D2R * R / 4); for (let i = 0; i <= n; i++) o.push({ ...at(lon, lat0 + (lat1 - lat0) * i / n) }); return o; };

test('一号定居点的登陆滩和十号的长滩是沙滩，从水下连着到岸上，没有陡坎', () => {
  for (const [lon, a, b] of [[108.40, 21.632, 21.652], [112.292, 21.503, 21.522]]) {
    const w = walk(lon, a, b), dry = w.filter(g => g.surf === 7 && g.surfW > .5 && g.h > 0), wet = w.filter(g => g.surf === 7 && g.surfW > .5 && g.h < 0);
    assert.ok(dry.length * 4 >= 24 && dry.length * 4 <= 160, `沙滩宽 ${dry.length * 4} 米`); assert.ok(wet.length >= 5, '水边以下也是沙底'); assert.ok(dry.every(g => g.h < 5)); for (let i = 1; i < w.length; i++) assert.ok(Math.abs(w[i].h - w[i - 1].h) < 1.6, `${lon} 第 ${i} 点差 ${(w[i].h - w[i - 1].h).toFixed(2)}`);
  }
});
test('全省海岸上三种样子都有，离海远的地方不改', () => {
  const n: Record<number, number> = {}; for (let lat = 20.05; lat < 23.1; lat += .013) for (let lon = 105.2; lon < 117.2; lon += .0011) { if (openness(lon, lat) < 0) continue; const g = at(lon, lat); if (g.surfW > .5) n[g.surf] = (n[g.surf] ?? 0) + 1; }
  for (const k of [3, 6, 7, 9]) assert.ok((n[k] ?? 0) > 60, `材质 ${k} 只有 ${n[k] ?? 0} 点`);
  for (const [lon, lat] of [[108.1, 22.6], [107.99, 23.55], [108.38, 21.704], [110.2, 23.9], [103, 22], [121, 31]]) { const g = at(lon, lat); assert.equal(g.surfW, 0); assert.equal(g.veg, 1); }
});
