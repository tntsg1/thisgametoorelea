import assert from 'node:assert/strict';
import test from 'node:test';
import { SITES } from '../../src/scenes/city/sites/index.ts';
import { CityStream } from '../../src/scenes/city/stream.ts';
import { town } from '../../src/scenes/city/town.ts';
import { demo } from './demo/index.ts';
import { fake, settle } from './fake.ts';

if (!SITES.includes(demo)) SITES.push(demo); type S = Record<string, number | string>;
/** 画面里看得见的城市每一处都有东西盖着：在镜头前的地面上撒点，每点都要落在某个正在画的区块里 */
const covered = (s: CityStream, id: string, x: number, z: number, r: number) => { const all = [...(s as any).all].filter((n: any) => n.t.def.id === id && n.on && n.f > 0), L = [16384, 8192, 4096, 2048, 1024, 512, 256, 128]; let bad = 0, two = 0; for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) { const a = x + i * r / 6, b = z + j * r / 6; if (town(id).s.weight(a, b) < 1) continue; const n = all.filter((q: any) => Math.floor(a / L[q.lv]) === q.i && Math.floor(b / L[q.lv]) === q.j).length; if (!n) bad++; if (n > 1) two++; } return [bad, two]; };
test('打开图鉴释放城市几何，回来马上有东西顶着，再逐步补全', async () => {
  const f = fake(), s = new CityStream(f.world), mb = () => (s.stats() as S).mb as number; f.look('demo', 0, -200, 500, 60); await settle(f, s); const full = mb(), shown = (s.stats() as S).shown; assert.ok(full > 5, `只有 ${full} MB`); assert.deepEqual(covered(s, 'demo', 0, -200, 1500), [0, 0]);
  s.trim(1); const a = mb(); assert.ok(a <= full); assert.deepEqual(covered(s, 'demo', 0, -200, 1500), [0, 0]); s.trim(2); const b = mb(); assert.ok(b <= 40 && b < full, `${full} → ${b}`); assert.deepEqual(covered(s, 'demo', 0, -200, 1500), [0, 0], '收完以后有空白或重叠');
  for (let i = 0; i < 5; i++) { s.update(1 / 30); assert.equal(covered(s, 'demo', 0, -200, 1500)[0], 0, '回来以后有空白'); } await settle(f, s); assert.equal((s.stats() as S).shown, shown); assert.deepEqual(covered(s, 'demo', 0, -200, 1500), [0, 0]); s.dispose(); assert.equal(f.mounts.size, 0);
});
test('看不见一座城市 20 秒后，它的区块全部放掉', async () => {
  const f = fake(), s = new CityStream(f.world); f.look('demo', 0, -200, 900, 50); await settle(f, s); assert.ok(f.mounts.size > 5); assert.ok(f.gen.some(q => q.site === 'demo' && q.lv > 3)); assert.ok(f.gen.every(q => q.site === 'demo' || q.lv === 0), '远处的城市只该算最粗的一级'); // 清泉市在 240 公里内，高楼看得见，所以有第 0 级
  f.world.camera.pos = f.world.camera.pos.map(v => v * 1.2) as never; for (let i = 0; i < 60; i++) s.update(.1); assert.ok(f.mounts.size > 0, '刚离开不该放掉'); for (let i = 0; i < 160; i++) s.update(.1); assert.equal(f.mounts.size, 0); assert.equal((s.stats() as S).mb, 0); s.dispose();
});
