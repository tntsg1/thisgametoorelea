// 共享科幻构件（src/shared/parts.ts）的画笔：把构件写进城市的合并网格。
import type { Pen, Skin } from '../../shared/parts.ts';
import type { RGB } from './city.ts';
import type { Mesh } from './mesh.ts';
import { C, enc, mx } from './pal.ts';
import type { Layer, StyName } from './styles.ts';
const SK: Record<Skin, [StyName, Layer]> = { panel: ['armor', 'concrete_panel'], metal: ['metal', 'concrete'], dark: ['metal', 'concrete'], concrete: ['plain', 'concrete_worn'], rust: ['plain', 'rust'], glass: ['curtain', 'concrete'], paint: ['plain', 'concrete'], light: ['glow', 'concrete'] };
/** 在网格当前坐标系里，以 (x, y, z) 为原点画构件。共享构件里的灯带按 style.md 一律画成浅色金属边条；只有航空障碍灯发光，闪烁由着色器处理 */
export function pen(m: Mesh, o: { x?: number; y?: number; z?: number; rot?: number; seed?: number; wear?: number; green?: number; power?: number } = {}): Pen {
  const { x = 0, y = 0, z = 0, rot = 0, seed = 1, wear = .55, green = 0, power = 1 } = o, c = Math.cos(rot), s = Math.sin(rot), T = (a: number, b: number): [number, number] => [x + a * c + b * s, z - a * s + b * c];
  return {
    skin(k, tint, emi = 0) { const [sty, layer] = SK[k]; if (k === 'light') { const alarm = !!tint && tint[1] < .1 && tint[1] > .05, e = alarm ? emi : 0; void power; if (e <= 0) m.mat('metal', 'concrete', mx(C.ceramic, C.alloy, .35), { seed, wear }); else m.mat('glow', layer, enc(tint ?? [1, 1, 1]), { seed, wear: 0, lit: Math.min(1, e / 4), green: alarm ? 1 : 0 }); } else m.mat(sty, layer, tint ? enc(tint) : C.alloy, { seed, wear: k === 'rust' ? .95 : wear, green: green * (k === 'dark' ? .5 : 1) }); },
    box(a, b, d, w, h, e, r = 0) { const [p, q] = T(a, d), k = r + rot; m.frameBox(p, y + b, q, Math.cos(k), -Math.sin(k), w / 2, h, e / 2, true); },
    tube(a, b, r0, r1 = r0, n = 8) { const p = T(a[0], a[2]), q = T(b[0], b[2]); m.limb([[p[0], y + a[1], p[1]], [q[0], y + b[1], q[1]]], [r0, r1], Math.min(n, 8), true); },
    face(p) { const q = p.map(v => { const [a, b] = T(v[0], v[2]); return [a, y + v[1], b]; }); m.poly(q); },
  };
}
export type { RGB };
