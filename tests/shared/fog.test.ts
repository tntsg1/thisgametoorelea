import test from 'node:test';
import assert from 'node:assert/strict';
import { bank, bankAt, bankBase, bankD } from '../../src/shared/fog.ts';
import { banked, KINDS } from '../../src/engine/weather.ts';

type P = [number, number];
const JH: P = [107.6, 26.35], SG: P = [107.85, 26.35], XW: P = [107.781, 26.8], CA: P = [107.4795, 26.7996], MF: P = [108, 25.0];
test('锦川的灰雾：597 章从松果木农庄起，598 章到希望镇，613 章变淡，以后没有', () => {
  assert.ok(!bank(596) && !bank(614) && !bank(630)); assert.equal(bankAt(...SG, 596), 0);
  assert.ok(bankAt(...SG, 597) > .95); assert.ok(bankAt(...JH, 597) > 0 && bankAt(...JH, 597) < 1, '597 章刚到城区边上'); assert.equal(bankAt(...XW, 597), 0);
  for (const c of [598, 602, 612]) { for (const p of [JH, SG, XW]) assert.ok(bankAt(p[0], p[1], c) > .95, `${c} ${p}`); assert.equal(bankAt(...CA, c), 0, '联盟驻扎的尘埃镇在雾外面'); assert.equal(bankAt(...MF, c), 0); }
  assert.ok(bankAt(...JH, 613) < .4 && bankAt(...JH, 613) > .1);
});
test('雾底跟着盆地的地面：北边高、南边低，和量过的高程差不到十五米', () => { const b = bank(602)!; for (const [lat, h] of [[26.476 + .3956, 530], [26.476, 471], [26.476 - .3956, 418]] as const) assert.ok(Math.abs(bankBase(b, lat) - h) < 15, `${lat} ${bankBase(b, lat)}`); assert.ok(Math.abs(bankD(b, b.lon, b.lat + 1) - 111195) < 1); });
test('镜头在雾里天光变暗，升到雾顶以上恢复；别处和别的章节原样返回', () => {
  const s = KINDS.clear, low = banked(s, ...JH, 602, 2), top = banked(s, ...JH, 602, 600); assert.ok(low.haze > .4 && low.overcast > .6); assert.ok(top.haze === s.haze && !!top.bank);
  assert.equal(banked(s, ...JH, 630, 2), s); assert.equal(banked(s, 111, 33, 602, 2).haze, s.haze);
});
