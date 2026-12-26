// 卓巴尔山脉和卓巴尔河：山口的海拔和宽窄、双头峰、山北戈壁、河顺流而下、峡谷够深、省和省接得上
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { llToDir } from '../../src/shared/geo.ts';
import { sandsAt } from '../../src/shared/sands.ts';
import { decodePlanes, prominence, decodeHeights, PROVINCES, riverSpans, Terrain, type GroundX } from '../../src/shared/terrain.ts';
import { buildRivers, decodeStreams, fineRivers, Rivers, type RiverSrc, type Streams } from '../../src/shared/water.ts';
import { EARS, gobi, PASS, ptLL } from '../../world/petra.ts';

const raw = (n: string) => { const b = readFileSync(`assets/earth/${n}.bin`); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer; }, src = JSON.parse(readFileSync('world/rivers.json', 'utf8')) as (RiverSrc & { lv: number[]; hw: number[] })[], net: Record<string, Streams> = {};
const T = new Terrain(await decodeHeights(raw('height_lo')), await decodeHeights(raw('height_hi')), []); T.rivers = new Rivers(buildRivers(src, (a, b) => T.raw(a, b), undefined, riverSpans()));
for (const p of PROVINCES) if (['tuofeng', 'zhuobaer', 'zhuoxia'].includes(p.id)) { const [pv, lk] = await decodePlanes(raw(p.height)); T.fine.push({ pv, tp: prominence(pv), lk }); T.rivers.set(p.id, fineRivers(net[p.id] = await decodeStreams(raw(p.streams)))); }
const w = { x: 0, y: 0, z: 0, fall: 0, lv: 0, hw: 0, d: 1e9 }, g: GroundX = { h: 0, water: 0, veg: 1, surf: 0, surfW: 0, flow: w }, ll = (lon: number, lat: number, step = 60) => T.sample(llToDir(lon, lat), 560, [], g, step).h, at = (x: number, y: number, step = 60) => ll(...ptLL(x, y), step);

test('佩特拉：山口能过路，两边是尖峰', () => {
  assert.ok(Math.abs(at(0, 0) - PASS) < 25, `山口 ${at(0, 0).toFixed(0)}`);
  // 从南到北沿谷底走，每一公里挑左右两公里里最低的一点，坡度一直能走车
  let p = -1; for (let y = -12; y <= 14; y++) { let m = 1e9; for (let x = -2.4; x <= 2.4; x += .15) m = Math.min(m, at(x, y, 120)); if (p > 0) assert.ok(Math.abs(m - p) < 60, `${y} 公里处一公里升降 ${(m - p).toFixed(0)} 米`); assert.ok(m > 3990 && m < PASS + 20, `${y} 公里处 ${m.toFixed(0)}`); p = m; }
  for (const e of EARS) { let m = 0; for (let y = -.8; y <= .8; y += .1) for (let x = -.8; x <= .8; x += .1) m = Math.max(m, at(e.at[0] + x, e.at[1] + y)); assert.ok(m - PASS > 1150, `尖峰 ${m.toFixed(0)}`); }
  let w = 0; for (let x = -3; x <= 3; x += .05) if (at(x, 0) < PASS + 60) w += .05; assert.ok(w > .6 && w < 1.8, `山口宽 ${w.toFixed(2)} 公里`);
});
test('山北是平坦的戈壁，没有常流水；山南是绿的', () => {
  let a = 1e9, b = -1e9; for (let y = -6; y <= 6; y += 2) for (let x = -6; x <= 6; x += 2) { const h = at(86 + x, 111 + y, 200); a = Math.min(a, h); b = Math.max(b, h); } assert.ok(b - a < 130 && a > 3850 && b < 4150, `失落谷四周 ${a.toFixed(0)}–${b.toFixed(0)}`);
  const q = net.zhuobaer; let n = 0; for (let i = 0; i < q.lon.length; i++) if (gobi(q.lon[i], q.lat[i]) > .75) n++; assert.ok(n < 40, `戈壁里还有 ${n} 点溪流`);
  assert.ok(sandsAt(...ptLL(0, 25))[0] > .9); assert.ok(sandsAt(...ptLL(0, -14))[0] < .1 && sandsAt(...ptLL(0, -14))[2] > .8);
});
test('卓巴尔河从佩特拉南口一路往下，峡谷两岸够高', () => {
  const r = src.find(q => q.id === 'zhuobaer')!; assert.equal(r.lv.length, r.pts.length); for (let i = 1; i < r.lv.length; i++) assert.ok(r.lv[i] <= r.lv[i - 1] + 1e-6, `第 ${i} 点水位升高`);
  const [x0, y0] = r.pts[0]; assert.ok(Math.hypot((x0 - 100.3) * 95.8, (y0 - 30.5) * 111.2) < 6, '河源在山口南边几公里');
  // 引擎取高程、查河以前都把位置扭一下（几百米），河不正好从折线上过：在四周一公里多里找河道，河心都在水面以下
  let dry = 0, n = 0, none = 0, eg = ''; for (const id of ['zhuobaer', 'zhuoxia']) { const q = net[id], m = q.main.find(v => v.id === 'zhuobaer')!; let p = 0; for (let j = 0; j < m.line; j++) p += q.len[j]; for (let i = p + 12; i < p + q.len[m.line] - 12; i += 17) { let lo = 1e9, hit = 0; for (let k = -1400; k <= 1400; k += 8) for (const [a, b] of [[k / 98000, 0], [0, k / 111200]]) { w.d = 1e9; const h = ll(q.lon[i] + a, q.lat[i] + b, 10); if (w.d < -w.hw * .3) { hit++; lo = Math.min(lo, h - w.lv); } } n++; if (!hit) { none++; eg += ` ${id} ${q.lon[i].toFixed(3)},${q.lat[i].toFixed(3)}`; } else if (lo > -.4) dry++; } } assert.ok(n > 60 && none <= n * .06 && dry <= n * .04, `${n} 处里 ${none} 处找不到河、${dry} 处没有水；找不到的：${eg}`);
  let top = 0; for (let i = -40; i <= 40; i++) top = Math.max(top, ll(99.027, 28.434 + i * .001, 100)); assert.ok(top - ll(99.027, 28.434) > 700, '峡谷');
});
test('省和省接得上', () => {
  const jump = (a: [number, number], b: [number, number], dx: number, dy: number) => { let m = 0; for (let i = 0; i <= 200; i++) { const x = a[0] + (b[0] - a[0]) * i / 200, y = a[1] + (b[1] - a[1]) * i / 200; m = Math.max(m, Math.abs(ll(x - dx, y - dy, 300) - ll(x + dx, y + dy, 300))); } return m; };
  // 山里坡陡，百米一格的落差拿往里挪半度的一条线来比：边上不能比里面更陡
  const pair = (n: string, a: [number, number], b: [number, number], dx: number, dy: number, sx: number, sy: number) => { const m = jump(a, b, dx, dy), k = jump([a[0] + sx, a[1] + sy], [b[0] + sx, b[1] + sy], dx, dy); assert.ok(m < Math.max(60, k * 1.25), `${n}最大落差 ${m.toFixed(0)} 米，里面 ${k.toFixed(0)} 米`); };
  pair('卓巴尔东边', [102.3, 27.1], [102.3, 32.3], .0005, 0, -.4, 0); pair('北边', [97.3, 32.4], [102.2, 32.4], 0, .0005, 0, -.4); pair('西边', [97.2, 28.05], [97.2, 32.3], .0005, 0, .4, 0); pair('两份之间', [97.95, 27.05], [97.95, 27.95], .0005, 0, .2, 0); pair('驼峰北边', [92.3, 24.6], [94, 24.6], 0, .0005, 0, .3);
});
