// 从大裂谷来的电：城外一排高压铁塔，到城北的变电站（652 章：七成以上的能源靠大裂谷；铁塔和变电站的样子、位置是推测）
import type { Item } from '../city/kit.ts';
import type { Mesh } from '../city/mesh.ts';
import { C as MC, mx } from '../city/pal.ts';
import { BEACON } from './signs.ts';

/** 变电站占的地：x0、z0、x1、z1 */
export const SUB: [number, number, number, number] = [360, -4960, 640, -4760];
/** 铁塔的位置：第一座紧挨变电站，往北和出城的路平行 */
const LINE: [number, number][] = Array.from({ length: 11 }, (_, i) => { const z = -5020 - i * 310; return [500 - Math.min(1, i / 6) * 420, z]; });
const H = 62, ARMS: [number, number][] = [[38, 13], [47, 10], [56, 7]], iron = (m: Mesh) => m.mat('metal', 'rust', mx(MC.alloy, MC.graphite, .45), { wear: .7 });
function pylon(i: number): Item {
  const [x, z] = LINE[i], n = LINE[Math.min(i + 1, LINE.length - 1)], q = LINE[Math.max(i - 1, 0)], a = Math.atan2(n[1] - q[1], n[0] - q[0]) + Math.PI / 2, next = i + 1 < LINE.length ? LINE[i + 1] : undefined;
  return { x, z, r: 170, min: 0, build(m, y, lod, gy) {
    m.frame(x, y, z, Math.cos(a), Math.sin(a)); iron(m); const w = (v: number) => 5.4 * (1 - v / H) ** 1.5 + .8;
    for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (const [u, v] of lod < 1 ? [[0, H]] : [[-1, 14], [14, 32], [32, H]]) m.bar([e * w(Math.max(0, u)), u, f * w(Math.max(0, u))], [e * w(v), v, f * w(v)], lod < 1 ? .7 : .42);
    for (const [v, s] of ARMS) { m.bar([-s, v, 0], [s, v, 0], .6); if (lod > 0) for (const e of [-1, 1]) { m.bar([e * s, v, 0], [e * w(v), v + 4, 0], .3); m.bar([e * s, v, 0], [e * s, v - 3, 0], .3); } }
    if (lod > 0) for (let v = 4, k = 0; v < 36; v += 6, k++) for (const f of [-1, 1]) { const b = v + 6, c = k & 1 ? 1 : -1; m.bar([c * w(v), v, f * w(v)], [-c * w(b), b, f * w(b)], .2); m.bar([f * w(v), v, c * w(v)], [f * w(b), b, -c * w(b)], .2); }
    if (lod > 1) { m.mat('plain', 'concrete_worn', MC.concrete, { wear: .8 }); for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.box(e * 5.4, -.8, f * 5.4, 1, .5, 1); m.mat('glow', 'concrete', BEACON, { lit: .8, green: 1 }); m.box(0, H, 0, .3, H + .6, .3); }
    // 到下一座塔的电缆，中间垂下去
    if (!next || lod < 1) return; m.frame(x, y, z, 1, 0); m.mat('metal', 'concrete', mx(MC.graphite, MC.alloy, .2), { wear: .3 }); const dx = next[0] - x, dz = next[1] - z, dy = gy(...next) - y, N = 6, ux = Math.cos(a), uz = Math.sin(a); for (const [v, s] of ARMS) for (const e of [-1, 1]) for (let k = 0; k < N; k++) { const P = (t: number): [number, number, number] => [e * s * ux + dx * t, v - 3 + dy * t - 4 * 9 * t * (1 - t), e * s * uz + dz * t]; m.bar(P(k / N), P((k + 1) / N), .16); }
  } };
}
/** 变电站：几排变压器、门形架、控制楼、围墙和岗楼 */
const station = (): Item => { const [x0, z0, x1, z1] = SUB, x = (x0 + x1) / 2, z = (z0 + z1) / 2, a = (x1 - x0) / 2 - 6, b = (z1 - z0) / 2 - 6; return { x, z, r: 175, min: 0, build(m, y, lod) {
  m.frame(x, y, z, 1, 0); m.mat('plain', 'concrete_worn', mx(MC.graphite, MC.concrete, .4), { wear: .8, soot: .3 }); for (const e of [-1, 1]) { m.box(0, -1, e * b, a, 4.4, .3); m.box(e * a, -1, 0, .3, 4.4, b); }
  m.mat('plant', 'concrete_worn', mx(MC.graphite, MC.alloy, .3), { wear: .7, soot: .3, lit: .6 }); m.box(-a + 26, -1, b - 24, 18, 15, 13); m.box(a - 9, -1, -b + 9, 4, 17, 4);
  for (let i = 0; i < 6; i++) { const s = -62 + i * 32; m.mat('metal', 'concrete', mx(MC.alloy, MC.graphite, .4), { wear: .6 }); m.box(s, 0, 22, 6, 7, 4); if (lod > 0) { for (const e of [-1, 1]) m.box(s + e * 7.6, 1, 22, 1.1, 6, 3.4); iron(m); for (const e of [-1, 1]) { m.bar([s + e * 11, -1, -30], [s + e * 11, 19, -30], .6); m.bar([s + e * 11, -1, -4], [s + e * 11, 19, -4], .6); } for (const t of [-30, -4]) m.bar([s - 12, 19, t], [s + 12, 19, t], .8); if (lod > 1) { m.mat('metal', 'concrete_worn', mx(MC.rust, MC.ceramic, .4), { wear: .3 }); for (const e of [-3.4, 0, 3.4]) { m.tube(s + e, 7, 22, .5, 10, .3, 7); m.bar([s + e, 10, 22], [s + e, 19, -4], .1); m.bar([s + e * 2, 19, -4], [s + e * 2, 19, -30], .1); } } } }
  if (lod > 1) { m.mat('lamp', 'concrete', MC.ceramic, { lit: 1 }); for (const [s, t] of [[-a + 2, -b + 2], [a - 2, b - 2], [0, b - 2]]) m.box(s, 9, t, .5, 9.2, .2, { bottom: true }); }
} }; };
export const grid = (): Item[] => [station(), ...LINE.map((_, i) => pylon(i))];
