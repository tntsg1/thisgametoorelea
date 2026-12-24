import assert from 'node:assert/strict';
import test from 'node:test';
import { LOWCLOUDS, lowAmount, lowAt } from '../../src/engine/clouds.ts';
import { LIFT, SHELL_H } from '../../src/engine/shared.ts';
import { KINDS, WeatherState } from '../../src/engine/weather.ts';
import { DECK, OUT } from '../../src/scenes/city/sites/lixiang/plan.ts';
import { R, site, type V3 } from '../../src/shared/geo.ts';

test('远处水面朝镜头挪的距离小于云的高度，从太空看海上才有云', () => { for (const i of [0, 1]) assert.ok(LIFT[i] < SHELL_H[i] * .8, `第 ${i} 档 ${LIFT[i]} 米`); });

test('低云：镜头在哪座城就用哪座城的，走远了整段关掉', () => {
  const c = LOWCLOUDS.map(L => site(L.siteKey).dir(L.x, L.z)), at = (key: string, x: number, z: number, h = 800): V3 => { const d = site(key).dir(x, z); return [d[0] * (R + h), d[1] * (R + h), d[2] * (R + h)]; };
  LOWCLOUDS.forEach((L, i) => { assert.deepEqual(lowAt(at(L.siteKey, L.x, L.z), c), [i, 1]); assert.deepEqual(lowAt(at(L.siteKey, L.x + L.radius + 5e4, L.z), c), [i, 1], '还看得见的地方不能提前关'); assert.equal(lowAt(at(L.siteKey, L.x + L.radius + 72e3, L.z), c)[1], 0); });
  const k = lowAt(at('lixiang:', 32e3 + 66e3, 0), c)[1]; assert.ok(k > 0 && k < 1, '中间是慢慢退掉的');
});

test('理想城的低云：清晨和冬天铺成云海，晴天正午只有几片；沙尘天没有', () => {
  const L = LOWCLOUDS.find(q => q.siteKey === 'lixiang:')!, now = (kind: keyof typeof KINDS, hour: number, month: number) => { const s = new WeatherState(); s.update(0, kind, hour, 31.2, new Date(2026, month, 15)); return { low: lowAmount(L, s.sky), mist: Math.max(0, s.sky.mist - L.thin) }; };
  const dawn = now('clear', 6.6, 0), noon = now('clear', 12, 6), winter = now('clear', 12, 0); assert.ok(dawn.low > .7, `${dawn.low}`); assert.ok(noon.low < .3, `${noon.low}`); assert.ok(winter.low > noon.low); assert.equal(noon.mist, 0, '晴天正午不起雾，也就不花时间算'); assert.ok(dawn.mist > 0); assert.equal(now('dust', 6.6, 0).low, 0);
  assert.equal(L.ground, DECK); assert.ok(L.top * (.85 + .3 * .85) < 749 + 30, '云顶不能埋住矮塔的空中花园'); assert.ok(OUT.every(p => Math.hypot(p[0] - L.x, p[1] - L.z) < L.radius * .62), '城里到处都有，变稀的一圈在城外');
});
