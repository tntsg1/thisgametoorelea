// 理想城内部剖面：楼层表是否自洽，和城市里的外观尺寸是否一致，每层是否都有画法
import assert from 'node:assert/strict';
import test from 'node:test';
import { DP, HANG, Y1 } from '../../src/scenes/city/sites/lixiang/marks/duandian.ts';
import { TBUILD } from '../../src/vaults/btowers.ts';
import { MISSING } from '../../src/vaults/kit.ts';
import { duandian } from '../../src/vaults/lx/duandian.ts';
import { D, DUANDIAN } from '../../src/vaults/lx/duandian.spec.ts';
import { TOWERS } from '../../src/vaults/stowers.ts';

const PARTS: Record<string, Record<string, unknown>> = { duandian };

test('每座楼的楼层表自洽：同一处的楼层不重叠，房间标注落在自己那一层里', () => {
  for (const s of TOWERS) {
    assert.ok(TBUILD[s.id], `${s.id} 没有登记画法`); const R = s.levels.map(l => s.regions.find(r => r.level === l.k)!);
    s.levels.forEach((l, i) => { const a = R[i]; assert.ok(l.tag.length <= 4, `${s.id} 的按钮字太长：${l.tag}`); assert.ok(l.y + l.h <= s.tower!.top, `${s.id} ${l.tag} 高过切口`);
      for (const [n, x, z] of s.rooms[l.k]) assert.ok(x >= a.x0 && x <= a.x0 + a.w && z >= a.z0 && z <= a.z0 + a.d, `${s.id} ${l.tag} 的“${n}”在楼外`);
      s.levels.forEach((m, j) => { if (j <= i) return; const b = R[j], over = (p: number, q: number, u: number, v: number) => Math.min(p + q, u + v) - Math.max(p, u); if (l.y < m.y + m.h - .11 && m.y < l.y + l.h - .11 && s.id !== 'duandian') assert.ok(Math.min(over(a.x0, a.w, b.x0, b.w), over(a.z0, a.d, b.z0, b.d)) <= 2.01, `${s.id}：${l.tag} 和 ${m.tag} 重叠`); });
    });
    assert.equal(new Set(s.levels.map(l => l.tag)).size, s.levels.length, `${s.id} 有重名的楼层`);
    const p = PARTS[s.id]; if (p) assert.deepEqual(Object.keys(p).sort(), s.levels.map(l => l.tag).sort(), `${s.id} 的画法和楼层表对不上`);
  }
});

test('端点集团：环、核心和花园楼板的尺寸和外观一致', () => {
  assert.deepEqual([D.H, D.c, D.w, D.b, D.y0, D.y1, D.Y], [DP.H, DP.c, DP.w, DP.b, DP.y0, DP.y1, Y1]); assert.deepEqual([...D.hang], HANG);
  const at = (t: string) => DUANDIAN.levels.find(l => l.tag === t)!; for (const [t, i] of [['花园一', 0], ['花园二', 1], ['花园三', 2]] as const) assert.equal(at(t).y, HANG[i]);
  assert.ok(at('网关层').y + at('网关层').h <= DP.y1 + .5, '机房高过了核心'); assert.ok(at('智脑').y >= DP.y0, '智脑低过了核心');
});

test('端点集团：智脑、体验厅、大厅能生成，字都在字库里，三角数在预算内', () => {
  for (const t of ['智脑', '体验厅', '大厅']) { const { chunks, baked } = TBUILD.duandian(DUANDIAN.levels.find(l => l.tag === t)!.k); let n = 0; for (const c of chunks) { n += c.base / 3 * (c.inst ? c.inst.length / 16 : 1); assert.ok(c.pos.every(Number.isFinite), `${t} 有坏点`); } assert.ok(baked.length && n > 3e4 && n < 34e5, `${t} ${n | 0} 三角`); }
  assert.deepEqual([...MISSING], []);
});
