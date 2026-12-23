// 404 号避难所：七层各自的几何和灯光，由 Worker 调用。共用部件在 c404.ts、sector.ts、detail.ts。
import { bake, type Baked } from './bake.ts';
import { b1 } from './b1.ts';
import { b2 } from './b2.ts';
import { b3 } from './b3.ts';
import { b4 } from './b4.ts';
import { b5 } from './b5.ts';
import { b6 } from './b6.ts';
import { b7 } from './b7.ts';
import { H, tower } from './c404.ts';
import { Kit, type Chunk } from './kit.ts';
import { S404 } from './s404.ts';
export function plan(level: number): Kit {
  const k = new Kit('B' + level, 404 + level * 13);
  k.apart = ['tunN', 'tunS', 'shaft', 'ceil', 'ceilE']; if (level === 1) { tower(k, H, 10, true); b1(k); } else [b2, b3, b4, b5, b6, b7][level - 2](k); return k;
}
export function build(level: number): { chunks: Chunk[]; baked: Baked[] } { const k = plan(level), rs = S404.regions.filter(r => r.level === level); return { chunks: k.finish(rs), baked: rs.map(r => bake(r, k.lights, k.occ, k.glow)) }; }
