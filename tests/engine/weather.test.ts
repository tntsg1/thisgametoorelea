import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aloft, autoKind, KINDS, WeatherState, tale } from '../../src/engine/weather.ts';

test('自动天气：看当地头顶的云，不同地方可以不一样；同一处同一时刻结果固定', () => {
  assert.deepEqual([.2, .55, .63, .9].map(c => autoKind(c, 20000, 14, 107.6, 26.3, 6)), ['clear', 'cloudy', 'overcast', 'rain']);
  let fog = 0, all = 0; for (let lon = -180; lon < 180; lon += 2) for (let d = 0; d < 20; d++) { const k = autoKind(.2, d, 6.5, lon + 1, 31, 6); assert.equal(k, autoKind(.2, d, 8, lon + 1.5, 31.5, 6)); if (k === 'fog') fog++; all++; } assert.ok(fog / all > .04 && fog / all < .13, `${fog / all}`);
});
test('书里写明的天气只在那一章、那个地方附近起作用', () => { assert.equal(tale(87.09, 22.33, 848), 'storm'); assert.equal(tale(87.4, 22.5, 848), 'storm'); assert.equal(tale(87.09, 22.33, 847), undefined); assert.equal(tale(86.3, 22.6, 848), undefined); });
test('雪只出现在冬天的高纬度', () => { assert.equal(autoKind(.9, 0, 12, 100, 55, 0), 'snow'); assert.equal(autoKind(.9, 0, 12, 100, 55, 6), 'rain'); assert.equal(autoKind(.9, 0, 12, 100, 10, 0), 'rain'); });
test('自动天气从高处看：不发灰、不下雨，云量有上限，太空里又放开', () => {
  const s = { ...KINDS.rain }, lo = aloft(s, 200), hi = aloft(s, 5e4), sp = aloft(s, 2e6); assert.deepEqual([lo.overcast, lo.rain], [s.overcast, s.rain]); assert.ok(lo.cap! > 1); assert.deepEqual([hi.overcast, hi.rain, hi.haze], [0, 0, 0]); assert.ok(hi.cap! < .45); assert.ok(sp.cap! > 1);
});
test('锁定天气：第一帧直接到位，之后平滑过渡，weatherNow 归并', () => {
  const w = new WeatherState(); w.update(.016, 'clear', 12, 32); assert.equal(w.now, 'clear'); assert.equal(w.sky.cover, KINDS.clear.cover);
  w.update(.016, 'storm', 12, 32); assert.equal(w.now, 'rain'); assert.ok(w.sky.cover < .4); for (let i = 0; i < 900; i++) w.update(.016, 'storm', 12, 32); assert.ok(Math.abs(w.sky.cover - KINDS.storm.cover) < .01);
  for (const [k, n] of [['overcast', 'cloudy'], ['dust', 'fog'], ['snow', 'snow']] as const) { w.update(.016, k, 12, 32); assert.equal(w.now, n); }
});
