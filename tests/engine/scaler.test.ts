import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, Scaler } from '../../src/engine/scaler.ts';

/** 模拟一台显卡：main 按像素数变化，rest 固定；要求计时才给样本 */
const run = (s: Scaler, o: { t: number; n: number; main: number; rest: number; moving: boolean; cpu?: number; timed?: boolean; slow?: number }) => {
  const seen: number[] = []; let t = o.t; for (let i = 0; i < o.n; i++) { const g = o.main * (.3 + .7 * LEVELS[s.level] ** 2) + o.rest, dt = o.slow ?? Math.ceil(Math.max(g, o.cpu ?? 4) / 16.7) * 16.7; t += dt; const l = s.level; if (s.step(t, dt, o.cpu ?? 4, o.moving, o.timed ?? true)) s.sample(o.main * (.3 + .7 * LEVELS[l] ** 2), o.rest, l); seen.push(s.level); } return { seen, t };
};
test('显卡有余量时一直用正常档', () => { const s = new Scaler(); assert.ok(run(s, { t: 0, n: 300, main: 6, rest: 4, moving: true }).seen.every(l => l === 0)); });
test('移动时显卡超时：半秒内降档，降到能赶上为止，之后不来回跳', () => {
  const s = new Scaler(), { seen } = run(s, { t: 0, n: 400, main: 16, rest: 4, moving: true }); assert.ok(seen.indexOf(seen.at(-1)!) < 15); assert.ok(seen.at(-1)! > 0); assert.ok(s.cost(s.level) <= 14.5); assert.equal(new Set(seen.slice(30)).size, 1);
});
test('停下后恢复正常档，再动时立刻用上次算好的档', () => {
  const s = new Scaler(), a = run(s, { t: 0, n: 100, main: 18, rest: 3, moving: true }), low = s.level; assert.ok(low > 0); const b = run(s, { t: a.t, n: 60, main: 18, rest: 3, moving: false }); assert.equal(b.seen.at(-1), 0); assert.ok(b.seen.indexOf(0) * 16.7 < 400); assert.equal(run(s, { t: b.t, n: 1, main: 18, rest: 3, moving: true }).seen[0], low);
});
test('离开重负载区域后逐步升回正常档', () => { const s = new Scaler(), a = run(s, { t: 0, n: 100, main: 24, rest: 3, moving: true }); assert.ok(s.level > 0); run(s, { t: a.t, n: 600, main: 5, rest: 3, moving: true }); assert.equal(s.level, 0); });
test('主线程造成的慢帧不降档', () => { const s = new Scaler(); assert.ok(run(s, { t: 0, n: 300, main: 5, rest: 3, moving: true, cpu: 60 }).seen.every(l => l === 0)); });
test('处理器被别的程序占用、显卡不忙时不降档', () => { const s = new Scaler(); assert.ok(run(s, { t: 0, n: 300, main: 5, rest: 3, moving: true, slow: 33 }).seen.every(l => l === 0)); });
test('没有显卡计时：按帧间隔降档，停下后清零', () => { const s = new Scaler(), a = run(s, { t: 0, n: 60, main: 20, rest: 4, moving: true, timed: false }); assert.ok(s.level > 0); run(s, { t: a.t, n: 60, main: 20, rest: 4, moving: false, timed: false }); assert.equal(s.level, 0); assert.equal(s.want, 0); });
test('关闭时固定用正常档', () => { const s = new Scaler(); s.on = false; assert.ok(run(s, { t: 0, n: 200, main: 40, rest: 4, moving: true }).seen.every(l => l === 0)); });
