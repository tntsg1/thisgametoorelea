import assert from 'node:assert/strict';
import test from 'node:test';
import { outside } from '../../src/shared/anchor.ts';
import { BASE_LV, inCell, parts } from '../../src/scenes/waste/base.ts';
import { baseMesh } from '../../src/scenes/waste/basemesh.ts';

/** 一级里每一块的三角形数，和有没有坏顶点 */
const sum = (whole: boolean, lv: number) => {
  const [S, lod] = BASE_LV[lv], n = Math.round(28000 / S), out: { t: number; ok: boolean; i: number; j: number }[] = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { if (!inCell(lv, i, j).length) continue; const r = baseMesh({ lv, i, j, lod, whole }); if (!r) continue; const g = r.m as unknown as { P: Float32Array[]; n: number }, K = g.P[0].length / 3; let ok = true; for (let v = 0; v < g.n && ok; v++) { const a = g.P[Math.floor(v / K)], q = v % K * 3; ok = Number.isFinite(a[q] + a[q + 1] + a[q + 2]); } out.push({ t: r.m.ni / 3, ok, i, j }); r.m.free(); }
  return out;
};
test('基座：每种功能都有，都在围墙里', () => {
  const n: Record<string, number> = {}; for (const p of parts()) { n[p.t] = (n[p.t] ?? 0) + 1; if (p.t !== 'wall' && p.t !== 'road' && p.t !== 'via') assert.ok(outside(p.x, p.z) < 400, `${p.t} ${Math.round(p.x)},${Math.round(p.z)}`); }
  for (const t of ['well', 'stub', 'leg', 'ring', 'crown', 'bay', 'plinth', 'yard', 'gantry', 'vab', 'keel', 'cool', 'dome', 'rect', 'silo', 'smelt', 'forum', 'plaza', 'term', 'exch', 'bunker', 'radar', 'hatch', 'laser', 'wall']) assert.ok(n[t] > 0, t);
});
for (const whole of [false, true]) test(`基座网格（${whole ? '完好' : '废墟'}）：没有坏顶点，每一块的三角形在上限以内`, () => { for (const [lv, max] of [[1, 140e3], [2, 140e3]] as const) { const L = sum(whole, lv); assert.ok(L.length > 20); for (const q of L) { assert.ok(q.ok, `级 ${lv} ${q.i},${q.j} 有坏顶点`); assert.ok(q.t < max, `级 ${lv} ${q.i},${q.j} ${q.t}`); } } });
