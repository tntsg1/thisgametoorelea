// 楼的几何和灯光，由 Worker 调用：每层一个函数，共用的楼板、幕墙、核心筒和标准层在这里。规格见 tower.ts。
import { bake, type Baked } from './bake.ts';
import { Kit, type Chunk } from './kit.ts';
import { lits, type Level, type Spec } from './spec.ts';

/** i 是标准层里从下往上第几层，从 0 起；full 为真时按最细的做（单独的一层，或标准层最上面那层：点开时看到的就是它），为假时家具用简化的 */ export type Draw = (k: Kit, l: Level, i: number, full: boolean) => void;
/** 标准层把灯光折算到同一层里：第 f 层的灯和遮挡挪到最下面 */
function fold(k: Pick<Kit, 'lights' | 'occ' | 'glow'>, H: number, f: number) { const L = k.lights.filter(l => Math.floor(l.y / H) === f).map(l => ({ ...l, y: l.y - f * H })), O: number[] = []; for (let i = 0; i < k.occ.length; i += 8) { if (Math.floor((k.occ[i + 6] + .5) / H) !== f) continue; const o = k.occ.slice(i, i + 8); o[6] -= f * H; o[7] -= f * H; O.push(...o); } return { lights: L, occ: O, glow: k.glow }; }
/** parts 的键是楼层的 tag，“外壳”是图纸上才画的外墙，坐标相对最下面一层的地面。标准层的函数只画一层，由这里往上重复，每 8 层一块，远近分开取舍 */
export function raise(s: Spec, parts: Record<string, Draw>, seed = 1, o: { cast?: number[]; /** 每层画完后的收尾，见 lx/mark.ts 的 tidy */ tidy?: (k: Kit) => void } = {}): (level: number, /** 只要几何，不烘灯光：给图纸用 */ bare?: boolean) => { chunks: Chunk[]; baked: Baked[] } {
  return (level, bare) => {
    const l = s.levels[level - 1], draw = parts[l.tag]; if (!draw) throw new Error(`${s.id} 没有写“${l.tag}”这一层`); const rs = s.regions.filter(r => r.level === level), rep = rs.find(r => r.rep), H = rep?.h ?? 0, n = rep ? Math.round(l.h / H) : 1, B = 8;
    const ks = (bare ? lits(l).slice(-1) : lits(l)).map(([, state]) => { const k = new Kit(s.id + l.tag, seed * 101 + level * 17); k.state = state; k.cell = 64; k.share = true; k.cast = o.cast; k.apart = [...s.hidden, ...s.tall, ...s.apron, ...s.core]; if (!rep) { draw(k, l, 0, true); /* 只给图纸画的外壳：平时外壳由城里的模型来画 */ if (bare && parts.外壳 && level === s.levels.length) { k.apart.push('skin外'); k.at('skin外'); parts.外壳(k, l, 0, true); } } else { for (let b = 0; b * B < n; b++) k.apart.push(`f${b}`, `ceil${b}`); for (let i = 0; i < n; i++) k.storey(i * H, `f${i / B | 0}`, () => draw(k, l, i, i === n - 1)); } o.tidy?.(k); return k; });
    return { chunks: ks[0].finish(rs), baked: bare ? [] : ks.flatMap(k => rs.map(r => { const q = r.rep ? fold(k, r.h, n - 1) : k; return bake(r, q.lights, q.occ, q.glow); })) };
  };
}
