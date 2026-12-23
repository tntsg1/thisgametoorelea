import assert from 'node:assert/strict';
import test from 'node:test';
import { DECLINATION, sky } from '../../src/engine/ephem.ts';
import { dirToLL, llToDir } from '../../src/shared/geo.ts';
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], turn = (a: number) => ((a + 540) % 360) - 180;
test('太阳按清泉市地方时走，其他经度自然推出', () => {
  const d = new Date(Date.UTC(2026, 11, 22, 4)), lon = 116.3;
  for (const h of [0, 6, 9.5, 12, 18, 23]) { const s = sky(d, h, lon), p = dirToLL(s.sun); assert.ok(Math.abs(turn(p.lon - (lon + (12 - h) * 15))) < 1e-6); assert.ok(Math.abs(p.lat - DECLINATION) < 1e-6); }
  const n = sky(d, 12, lon).sun; assert.ok(dot(n, llToDir(lon, 40)) > .85); assert.ok(dot(n, llToDir(lon - 180, 40)) < 0);
  // 往西 90 度的地方此时是清晨六点左右，太阳接近地平线
  assert.ok(Math.abs(dot(n, llToDir(lon - 90, 0))) < .02);
});
test('月相按日期走：满月与太阳相对，新月与太阳同向，月亮始终在黄道附近', () => {
  const full = sky(new Date(Date.UTC(2026, 11, 24, 1, 28)), 0, 116), nw = sky(new Date(Date.UTC(2026, 11, 9, 0, 52)), 0, 116); assert.ok(full.phase > .97, String(full.phase)); assert.ok(nw.phase < .03, String(nw.phase)); assert.ok(dot(full.sun, full.moon) < -.94);
  for (let i = 0; i < 30; i++) { const m = dirToLL(sky(new Date(Date.UTC(2026, 0, 1 + i)), 12, 0).moon); assert.ok(Math.abs(m.lat) < 29); }
});
