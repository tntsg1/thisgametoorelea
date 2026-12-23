import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autoKind, KINDS, WeatherState } from '../../src/engine/weather.ts';

test('自动天气：同一时刻结果固定，晴和多云占大多数', () => {
  const n: Record<string, number> = {}; let all = 0;
  for (let d = 20000; d < 22000; d++) for (let h = 0; h < 24; h += 6) { const k = autoKind(d, h, 32.7, 6); assert.equal(k, autoKind(d, h + 5.9, 32.7, 6)); n[k] = (n[k] ?? 0) + 1; all++; }
  assert.ok((n.clear + n.cloudy) / all > .8, JSON.stringify(n)); assert.ok(n.rain / all > .05 && n.rain / all < .15, JSON.stringify(n)); assert.equal(n.snow ?? 0, 0);
});
test('雪只出现在冬天的高纬度', () => {
  let s = 0; for (let d = 0; d < 2000; d++) { if (autoKind(d, 12, 55, 0) === 'snow') s++; assert.notEqual(autoKind(d, 12, 55, 6), 'snow'); assert.notEqual(autoKind(d, 12, 10, 0), 'snow'); } assert.ok(s > 50);
});
test('锁定天气：第一帧直接到位，之后平滑过渡，weatherNow 归并', () => {
  const w = new WeatherState(); w.update(.016, 'clear', 12, 32); assert.equal(w.now, 'clear'); assert.equal(w.sky.cover, KINDS.clear.cover);
  w.update(.016, 'storm', 12, 32); assert.equal(w.now, 'rain'); assert.ok(w.sky.cover < .4); for (let i = 0; i < 900; i++) w.update(.016, 'storm', 12, 32); assert.ok(Math.abs(w.sky.cover - KINDS.storm.cover) < .01);
  for (const [k, n] of [['overcast', 'cloudy'], ['dust', 'fog'], ['snow', 'snow']] as const) { w.update(.016, k, 12, 32); assert.equal(w.now, n); }
});
