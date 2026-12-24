import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { FAR, NEAR, Provinces, reachOf, REST, spanOf, touches, type FineSet } from '../../src/engine/provinces.ts';
import { tasks } from '../../src/engine/tasks.ts';
import { llToDir, R } from '../../src/shared/geo.ts';
import { Terrain, type GroundX, type Province } from '../../src/shared/terrain.ts';
import { Rivers } from '../../src/shared/water.ts';

const EMPTY = { p: new Float32Array(0), off: new Int32Array([0]), fine: 0 }, P: Province = { id: 'a', lon0: 103.2, lon1: 114.7, lat0: 29.1, lat1: 45.7, height: 'province', streams: 'streams' };
const eye = (lon: number, lat: number, alt: number) => llToDir(lon, lat).map(v => v * (R + alt));
/** 两个线程的假线程池：任务照真的跑，记下先后 */
const rig = (list: Province[], bytes?: (n: string) => Promise<ArrayBuffer>) => {
  const log: string[] = [], pool = { size: 2, async run(task: string, q: any, o: any = {}) { log.push(`${task}${o.only ?? ''}${task === 'earth:streams' && !q.b ? ' 放掉' : ''}`); return ((await (tasks as any)[task](q)) as unknown[])[0]; }, upload(f: () => void) { log.push('换上'); f(); } };
  const read = async (n: string) => { const b = readFileSync(n); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer; }, t = new Terrain(undefined, undefined, []), g = { fine: [] as FineSet[] }; t.rivers = new Rivers(EMPTY); void tasks['earth:rivers'](EMPTY);
  return { log, t, g, s: new Provinces(pool as never, { bytes: bytes ?? read }, t, g, list) };
};
test('镜头到省界的距离：在省里是离地高度，在省外量到最近的边', () => {
  assert.ok(Math.abs(reachOf(P, eye(110, 35, 5000)) - 5000) < 1); assert.ok(Math.abs(reachOf(P, eye(110, 25, 0)) / (4.1 * 111195) - 1) < .01); assert.ok(reachOf(P, eye(-70, -35, 0)) > 1.2e7);
  assert.ok(touches(P, 115, 40, ...spanOf(40, .5 * Math.PI / 180))); assert.ok(!touches(P, 115.6, 40, ...spanOf(40, .5 * Math.PI / 180)));
});
test('省级地形靠近才读，读好前地块等着，走远待够一会儿才放掉', async () => {
  const { s, t, g, log } = rig([P]); let on = 0; s.changed = (p, ok) => { assert.equal(p, P); assert.ok(ok); on++; };
  s.update(eye(110, 35, NEAR * 1.1), .016); assert.equal(s.loading.length, 0, '太远不读'); s.update(eye(110, 35, NEAR * .9), .016); assert.equal(s.loading.length, 1); assert.equal(g.fine.length, 0);
  const w = s.at(llToDir(110, 35)); assert.ok(w); assert.equal(s.at(llToDir(121, 31)), undefined, '没有精细地形的地方不用等'); await w; assert.equal(s.loading.length, 0); assert.equal(on, 1); assert.equal(s.at(llToDir(110, 35)), undefined);
  assert.ok(log.indexOf('换上') > log.indexOf('earth:streams1'), '每个线程都装好河网才换高程'); assert.equal(t.fine.length, 1); assert.ok(t.rivers!.count >= 0); assert.ok(s.bytes > 3e7 && s.bytes < 9e7, `${s.bytes}`);
  const q: GroundX = { h: 0, water: 0, veg: 1, surf: 0, surfW: 0 }; t.sample(llToDir(106.5, 35.5), 700, [], q, 4); assert.ok(q.h > 900, `${q.h}`);
  const far = eye(110, 35, FAR * 1.1); s.update(far, REST * .6); assert.equal(g.fine.length, 1); s.update(eye(110, 35, 1e4), 1); s.update(far, REST * .6); assert.equal(g.fine.length, 1, '回来过就重新计时'); s.update(far, REST * .6); assert.equal(g.fine.length, 0); assert.equal(t.fine.length, 0); assert.equal(s.bytes, 0); assert.ok(log.includes('earth:streams1 放掉'));
});
test('文件读不到时先用粗地形，不会一直等，过一阵再试', async () => {
  const err = console.error; console.error = () => {}; try { let n = 0; const { s, g } = rig([P], async () => { n++; throw new Error('404'); }); await s.at(llToDir(110, 35)); assert.equal(s.loading.length, 0); assert.equal(g.fine.length, 0); assert.equal(s.at(llToDir(110, 35)), undefined); const k = n; s.update(eye(110, 35, 1e4), 5); assert.equal(n, k); s.update(eye(110, 35, 1e4), 60); s.update(eye(110, 35, 1e4), .1); assert.ok(n > k); await new Promise(ok => setTimeout(ok, 5)); } finally { console.error = err; }
});
