import assert from 'node:assert/strict';
import test from 'node:test';
import { FILES, LAYERS, SRC } from '../../src/vaults/layers.ts';
import { BED, rockFloor, rockWall } from '../../src/vaults/rock.ts';
import { MISSING, SMALL } from '../../src/vaults/kit.ts';
import { build, plan } from '../../src/vaults/v404.ts';
import { LEVELS, S404 } from '../../src/vaults/s404.ts';
const { about: ABOUT, rooms: ROOMS } = S404;
import { existsSync } from 'node:fs';
test('404 各层设备数量与原文一致', () => {
  const t = (l: number) => plan(l).tally;
  assert.equal(t(1).培养舱, 100, 'B1 一百台培养舱（第 2 章）'); assert.equal(t(2).培养舱, 400, 'B2 的 C、D 区各两百台（第 98 章）'); assert.equal(t(2).床, 200, 'B2 的 B 区两百间（第 97 章）');
  assert.equal(t(3).种植架, 50, 'B3 五十座种植架（第 190 章）'); assert.equal(t(3).黑箱, 2, 'B3 两台黑箱（第 191 章）'); const b4 = t(4); assert.equal(b4.轻型外骨骼, 200); assert.equal(b4.重型外骨骼, 20); assert.equal(b4.黑箱, 4); assert.ok(b4.无人机 >= 300, '三百多架无人机（第 284 章）');
});
/** 同名设备的几何只在第一块里带着，其余几块借用 */
const bases = new Map<string, number>(), baseOf = (k: number, c: { key: string; base: number; inst?: Float32Array }) => { if (!c.inst) return c.base; const g = `${k}|${c.key.split('|').slice(1, 4)}`; if (c.base) bases.set(g, c.base); return bases.get(g) ?? 0; };
test('404 越往下面积越大，几何体有效且不超预算', () => {
  let tri = 0, n = 0, bytes = 0; const now = (w?: [number, number]) => !w || 630 >= w[0] && 630 <= w[1]; LEVELS.forEach((l, i) => { if (i) assert.ok(l.r > LEVELS[i - 1].r && l.y < LEVELS[i - 1].y); for (const c of build(l.k).chunks) { const zone = c.key.split('|')[1], part = zone.split('@')[1] ?? zone; bytes += c.pos.length / 3 * 32 + c.idx.length * 4 + (c.inst?.byteLength ?? 0); if (c.lod < 2 && (!c.lod || c.size >= SMALL) && now(c.when) && !S404.hidden.includes(part) && !S404.apron.includes(part)) { n++; tri += baseOf(l.k, c) / 3 * (c.inst ? c.inst.length / 16 : 1); } assert.ok(c.base > 0 || c.idx.length === 0, c.key); let bad = 0, top = 0; for (let i = 0; i < c.pos.length; i++) if (c.pos[i] !== c.pos[i]) bad++; for (let i = 0; i < c.idx.length; i++) if (c.idx[i] > top) top = c.idx[i]; assert.equal(bad, 0, c.key); assert.ok(top < c.pos.length / 3 || !c.idx.length, c.key); assert.equal(c.nor.length / 4, c.pos.length / 3); for (let i = 3; i < c.nor.length; i += 4) if (c.nor[i] < 0 || c.nor[i] >= LAYERS) bad++; assert.equal(bad, 0, c.key); } });
  // 一个区块画一次。整个画面不许超过 600 次绘制、400 万三角，避难所自己留到 480 次、250 万；显存连光照图在内另有 2.5GB 总账，几何先卡在 260MB
  assert.ok(tri < 2.5e6, `全貌三角面 ${tri}`); assert.ok(n <= 480, `全貌绘制次数 ${n}`); assert.ok(bytes < 260 * 1048576, `几何显存 ${(bytes / 1048576).toFixed(0)}MB`);
});
test('字牌用到的字都在字库里', () => { for (const l of LEVELS) plan(l.k); assert.deepEqual([...MISSING], []); });
test('每层都有说明和房间标注，标注落在楼层范围内', () => { for (const l of LEVELS) { assert.ok(ABOUT[l.k]); assert.ok(ROOMS[l.k].length >= 5); if (l.k !== 1 && l.k !== 3) for (const [n, x, z] of ROOMS[l.k]) assert.ok(Math.hypot(x, z) < l.r + 20, n); } });
test('材质引用的贴图都在素材目录里', () => { assert.equal(SRC.length, LAYERS); for (const f of FILES) assert.ok(existsSync(`assets/tex/${f}.webp`), f); });
test('开挖面：岩壁只朝坑内突出，坑底不高过楼板，索引有效', () => {
  for (let i = 0; i < 4; i++) { const sgn = i < 2 ? 1 : -1, ax = i % 2 ? 2 : 0; for (const p of rockWall(i)) { let min = 9, max = -9; for (let k = ax; k < p.pos.length; k += 3) { const v = p.pos[k] * sgn; min = Math.min(min, v); max = Math.max(max, v); } assert.ok(min > -1.2 && max < 11.5, `${i} ${p.tex} ${min} ${max}`); let top = 0; for (const v of p.idx) top = Math.max(top, v); assert.ok(top < p.pos.length / 3); } }
  const [f] = rockFloor(true), [g] = rockFloor(false); let a = -1e9, b = -1e9; for (let k = 0; k < f.pos.length; k += 3) if (Math.hypot(f.pos[k], f.pos[k + 2]) < 80) { a = Math.max(a, f.pos[k + 1]); b = Math.max(b, g.pos[k + 1]); } assert.ok(a < BED + 2.2, '全貌坑底高过筏基'); assert.ok(b < 1.55, '单层坑底高过楼板');
});
