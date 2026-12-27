import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { DEEP, EDGE, fromBase, LEVEL, outside, own, PIT } from '../../src/shared/anchor.ts';
import { BASE, BX, BY, CABLE, cableAt, CB, loopAt, STRANDS, TURN, TURNS } from '../../src/shared/cable.ts';
import { llToDir } from '../../src/shared/geo.ts';
import { decodeHeights, Terrain } from '../../src/shared/terrain.ts';
import { faceLL, standing, wasteAt } from '../../src/shared/waste.ts';

const read = (n: string) => { const b = readFileSync(`assets/earth/${n}.bin`); return decodeHeights(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer); };
const T = new Terrain(await read('height_lo'), await read('height_hi'), []);
const at = (lon: number, lat: number, ch: number, d = 4) => { const g = { h: 0, water: 0, veg: 1, surf: 0, surfW: 0 }; T.sample(llToDir(lon, lat), ch, [], g, d); return g.h; };

test('主缆：从里程算出位置，再从位置找回主缆，误差不到一米', () => {
  let n = 0; for (let i = 0; i < 9000; i++) { const x = (i + .37) / 9000 * TURNS * TURN, s = STRANDS[0]; if (s.live(x) < 1) continue; const p = s.pos(x); cableAt(p[0], p[1]); assert.ok(CB.d < 1, `里程 ${Math.round(x)} 差 ${CB.d.toFixed(1)}`); n++; } assert.ok(n > 5000);
});
test('主缆：圈一直往东推，不是一个个正圆', () => {
  let p = 0; for (let u = 0; u < TURNS; u += 8) { const [x, y] = loopAt(u); assert.ok(x > p - 2e4); p = x; assert.ok(Math.abs(y - BY) < 32000); } const r: number[] = []; for (let i = 0; i < 40; i++) { const a = loopAt(20 + i * .5)[1]; r.push(a - BY); } assert.ok(Math.max(...r.map(Math.abs)) - Math.min(...r.map(Math.abs)) > 3000);
});
test('基座：锚井挖下去三百米，围墙里是平的；坐标和主缆的原点一致', () => {
  assert.deepEqual(fromBase(BASE.lon, BASE.lat), [0, 0]); assert.equal(fromBase(30, .5), undefined); const [lo, la] = faceLL(BX, BY); assert.ok(Math.hypot(lo - BASE.lon, la - BASE.lat) < 1e-6);
  for (const ch of [-2, 300]) assert.ok(Math.abs(at(BASE.lon, BASE.lat, ch) - (LEVEL - DEEP)) < 14, `锚井 ${at(BASE.lon, BASE.lat, ch)}`); const m = 111195; for (let i = 0; i < 60; i++) { const a = i * 2.4, r = PIT + 90 + i * 140, x = Math.cos(a) * r, z = Math.sin(a) * r; if (outside(x, z) > -300) continue; assert.ok(Math.abs(at(BASE.lon + x / m, BASE.lat - z / m, -2) - LEVEL) < 1, `${Math.round(x)},${Math.round(z)}`); }
  assert.ok(own(0, 0) && own(5000, 5000 * .2) && !own(EDGE + 2000, 0));
});
test('繁荣纪元没有掉下来的主缆：地上不留沟', () => {
  let cut = 0, same = 0; for (let i = 0; i < 80; i++) { const x = (3 + i * 1.37) * TURN; if (STRANDS[0].live(x) < 1) continue; const p = loopAt(x / TURN), q = faceLL(p[0], p[1]), o = faceLL(p[0], p[1] + 1), d = at(q[0], q[1], -2) - at(q[0], q[1], 300); void o; if (d > 6) cut++; if (Math.abs(d) < 60) same++; } assert.ok(cut > 20, `有沟的 ${cut}`); assert.ok(same > 40);
});
test('城：繁荣纪元的楼比废墟时期多，紧挨电梯的最密', () => {
  let a = 0, b = 0, near = 0, k = 0; for (let i = 0; i < 400; i++) { const r = 11000 + i * 250, t = i * 2.4, x = BX + Math.cos(t) * r, y = BY + Math.sin(t) * r, U = wasteAt(...faceLL(x, y))[2], w = standing(x, y, U, true); a += w; b += standing(x, y, U); if (r < 16000 && U >= .04) { near += w; k++; } } assert.ok(a > b * 1.5, `${a} ${b}`); assert.ok(k < 5 || near / k > .6, `${near / k}`); assert.ok(CABLE.r === 150);
});
