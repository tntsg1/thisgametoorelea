import { test } from 'node:test';
import assert from 'node:assert/strict';
import { meter, ROOM_CAP, type Meter } from '../../src/engine/meter.ts';
/** 与 post.ts 里 EXP_FS 相同的算法：若干采样点的亮度 → 曝光倍数 */
const expose = (px: number[], m: Meter) => { let L = Math.pow(px.reduce((a, l) => a + Math.pow(Math.min(m.cap, Math.max(1e-7, l)), .4), 0) / px.length, 2.5); L = 2 ** (Math.log2(L) * (1 - m.weight) + Math.log2(Math.max(m.ref, 1e-7)) * m.weight); const ev = Math.min(1, Math.max(0, (Math.log2(L) + 11) / 9)), t = ev * ev * (3 - 2 * ev); return Math.min(110, Math.max(.12, (.030 + .205 * t) / L)); };
const NIGHT = -.5, DAY = .8, room = [.05, .08, .1, .12, .15, .2, .25, .3], mid = .14;
test('夜里在亮着灯的室内：不设室内测光会过曝，设了之后墙面在正常范围', () => {
  assert.ok(expose(room, meter(NIGHT, 0, 0, false)) * mid > 2); const v = expose(room, meter(NIGHT, 0, 1, true)) * mid; assert.ok(v > .1 && v < .35, String(v));
});
test('夜里从坑外看剖面：一半是亮着灯的楼层，一半是黑夜，楼层不发白', () => {
  const view = [...room.map(l => l * .2), ...room.map(() => 2e-5)], v = expose(view, meter(NIGHT, 0, 1, false)) * mid * .2; assert.ok(v > .1 && v < .6, String(v));
});
test('室外画面不受影响；白天的上限不会因为室内测光而变低', () => {
  for (const s of [-.5, -.05, 0, .1, .8]) { const a = meter(s, 0, 0, false); assert.ok(a.cap >= 3e-3 && a.weight >= 0 && a.weight <= .62); assert.ok(meter(s, 0, 1, false).cap >= Math.max(a.cap, ROOM_CAP) - 1e-9); }
  assert.equal(meter(DAY, 0, 0, false).cap, meter(DAY, 0, 1, false).cap); assert.equal(meter(DAY, 0, 1, true).weight, 0);
});
test('从坑外看同一层：傍晚和夜里的室内亮度与正午相差不超过四分之一', () => {
  // 正午：室内、阳光下的坑壁各占一半，平均亮度按 401 号 B2 正午的实测曝光（2.07 倍）反推，约 0.074；太阳落下去以后坑壁变暗，夜里室内还要乘压暗倍数
  const see = (s: number, wall: number, gain: number) => expose([...room.map(l => l * .5 * gain), ...room.map(() => wall)], meter(s, 0, 1, false)), noon = see(.93, .072, 1); assert.ok(Math.abs(noon - 2.07) < .15, `正午曝光 ${noon.toFixed(2)}`);
  for (const [s, wall, gain] of [[.32, .03, 1], [.1, .012, 1], [-.005, .003, .73], [-.5, 2e-5, .2]] as const) { const r = see(s, wall, gain) * gain / noon; assert.ok(r > .75 && r < 1.25, `太阳高度正弦 ${s}：${r.toFixed(2)} 倍`); }
});
test('夜里从外面看高楼剖面：室内只占一半比重，也不会被接近零的地面亮度拖得过曝', () => {
  const view = [...room.map(l => l * .2), ...room.map(() => 2e-5), ...room.map(() => 2e-5)], v = expose(view, meter(NIGHT, 0, .55, false)); assert.ok(v < 30 && v * mid * .2 > .1, `曝光 ${v.toFixed(1)}`);
  for (const s of [-.5, -.05, .1, .8]) assert.deepEqual([meter(s, 0, 0, false).ref > 0, meter(s, 0, 0, false).weight <= .62], [true, true]);
});
