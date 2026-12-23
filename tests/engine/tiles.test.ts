import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { FACES, faceDir, MESH } from '../../src/engine/cube.ts';
import { half, tasks, type TileRes } from '../../src/engine/tasks.ts';
import { decodeHeights } from '../../src/shared/terrain.ts';

const b = readFileSync('assets/earth/height_lo.bin'), lo = await decodeHeights(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer);
const tile = (face: number, level: number, x: number, y: number) => (tasks['earth:tile']({ face, level, x, y, chapter: 700, lo }) as [TileRes])[0];
const vert = (t: TileRes, i: number, j: number) => { const k = (j * (MESH + 1) + i) * 4; return [t.center[0] + t.pos[k], t.center[1] + t.pos[k + 1], t.center[2] + t.pos[k + 2]]; };
const near = (a: number[], c: number[], e: number) => assert.ok(Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]) < e, `${a} / ${c}`);

test('同级相邻地块的公共边逐点重合', () => { const l = 9, a = tile(4, l, 200, 300), c = tile(4, l, 201, 300); for (let j = 0; j <= MESH; j++) near(vert(a, MESH, j), vert(c, 0, j), .02); });
test('立方体两个面交界处的地块逐点重合', () => { // +Z 面的右边缘接 +X 面的左边缘
  const l = 6, n = 2 ** l - 1; assert.ok(faceDir(4, 1, 0).every((v, i) => Math.abs(v - faceDir(0, -1, 0)[i]) < 1e-12)); const a = tile(4, l, n, 30), c = tile(0, l, 0, 30); for (let j = 0; j <= MESH; j++) near(vert(a, MESH, j), vert(c, 0, j), 1); });
test('极点所在地块没有异常值', () => { for (const f of [2, 3]) for (const l of [0, 5, 14]) { const h = 2 ** l >> 1, t = tile(f, l, h, h); assert.ok(t.pos.every(Number.isFinite)); assert.ok(t.maxH < 9500 && t.minH > -12000); } });
test('面基底是右手系', () => { for (const [n, u, v] of FACES) assert.deepEqual([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]].map(x => x + 0), n.map(x => x + 0)); });
test('半浮点编码', () => { const d = (h: number) => { const s = h & 0x8000 ? -1 : 1, e = h >> 10 & 31, m = h & 1023; return e ? s * 2 ** (e - 15) * (1 + m / 1024) : s * 2 ** -14 * m / 1024; }; for (const v of [0, 1, -1, .5, .333, -.0123, 2.5e-5, -50, 9000]) assert.ok(Math.abs(d(half(v)) - v) <= Math.max(6e-8, Math.abs(v) / 1000), String(v)); });
