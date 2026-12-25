import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { AB, abyss, CANYON, DIVE, dive, PADS } from '../../src/shared/abyss.ts';
import { D2R, llToDir } from '../../src/shared/geo.ts';
import { decodeHeights, Terrain } from '../../src/shared/terrain.ts';

const read = (n: string) => { const b = readFileSync(`assets/earth/${n}.bin`); return decodeHeights(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer); };
const T = new Terrain(await read('height_lo'), await read('height_hi'), []), KY = 6371 * D2R, KX = KY * Math.cos(DIVE.lat * D2R), ll = (x: number, y: number): [number, number] => [DIVE.lon + x / KX, DIVE.lat + y / KY];
const at = (lon: number, lat: number, d = 4) => { const g = { h: 0, water: 0, veg: 1, surf: 0, surfW: 0 }; T.sample(llToDir(lon, lat), 700, [], g, d); return g.h; };

test('下潜的范围：五十公里以内能到海床，六十公里以外停在海面，中间连续', () => {
  let p = 1; for (let k = 0; k <= 70; k++) { const v = dive(llToDir(...ll(k * .8, k * .6))); assert.ok(v <= p && p - v < .2, `${k} 公里`); if (k <= 50) assert.equal(v, 1); if (k >= 60) assert.ok(v < 1e-4); p = v; }
});
test('珊瑚城、天庭号、发电站、研究站的水深和书里一致，场地是平的', () => {
  const want: Record<string, [number, number]> = { shanhu: [-300, -200], tianting: [-330, -230], yangliu: [-180, -100], yanjiu: [-640, -560] };
  for (const p of PADS) { const h: number[] = []; for (let i = 0; i < 40; i++) { const a = i * 2.4, r = p.r0 * .9 * Math.sqrt(i / 40); h.push(at(...ll(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r))); } const lo = Math.min(...h), hi = Math.max(...h); assert.ok(lo > want[p.id][0] && hi < want[p.id][1], `${p.id} ${lo} ${hi}`); assert.ok(hi - lo < 8, `${p.id} 高差 ${hi - lo}`); }
});
test('备用入口的峡谷比两边低一百五十米以上，谷底一路往下', () => {
  let p = 0; for (const q of CANYON.slice(1, 6)) { const h = at(...ll(q.x, q.y)); assert.ok(h < p, `${h} ${p}`); p = h; } const q = CANYON[2], h = at(...ll(q.x, q.y)); assert.ok(at(...ll(q.x + .6, q.y - .45)) - h > 150); assert.ok(at(...ll(q.x - .6, q.y + .45)) - h > 150);
});
test('海床不露出水面，边上回到真实水深，粗细两种精度差得不多', () => {
  let hi = -1e9; for (let i = 0; i < 6000; i++) { const r = 48 * Math.sqrt(i / 6000), a = i * 2.39996, q = ll(Math.cos(a) * r, Math.sin(a) * r), h = at(...q); hi = Math.max(hi, h); if (i % 10 === 0 && AB.rock < .3 && h > -400) assert.ok(Math.abs(h - at(...q, 700)) < 60, `${q} ${h} ${at(...q, 700)}`); } assert.ok(hi < -3, String(hi));
  assert.equal(abyss(...ll(59, 0), -1700, 4), false); assert.equal(abyss(112.5, 9, -1700, 4), false);
});
