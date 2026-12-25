// 70 号避难所的主出入口（645–1033），在珊瑚城边上：海床上露出一块龟壳似的防爆掩体，正面一道齿轮门，门前是一片打过的混凝土场地。
// 写到的：能扛核爆的永久掩体，像龟壳（666）；主入口在城边（668）；天庭号砸下来的时候掩体扛住了，门外的工程设备几乎全毁（657）；725 章以前被封锁、闭着门。推测：大小、位置、门的朝向；725 章以后门前才亮灯。
import { gearDoor, gearFrame } from '../../../../shared/parts.ts';
import { rng } from '../../../../shared/noise.ts';
import { pen } from '../../pen.ts';
import { sheet } from '../../hive.ts';
import { MC, jig, lampBox, mx, type Pen } from '../haiya1/lib.ts';
import { relic } from '../beiyong/cave.ts';
import { tile } from '../tianting/wreck.ts';

/** 中心，和门朝哪边：朝着城里 */ export const GATE = { x: -800, z: 215, a: -.26, R: 31, H: 14.5 } as const;
const C = { conc: mx(MC.concrete, MC.graphite, .3, .85), plate: mx(MC.concrete, MC.ceramic, .18, .92), dark: mx(MC.graphite, MC.asphalt, .4, .7), steel: mx(MC.alloy, MC.graphite, .4), warn: mx(MC.hazard, MC.sand, .3, .85) };
type V = [number, number, number];
export function gate70(p: Pen, on: boolean): void {
  const m = p.f(), L = p.lod, { R, H } = GATE, D = (f: number, a: number, k = 0): V => [Math.cos(a) * Math.sin(f) * (R + k) * 1.12, Math.cos(f) * (H + k) - 1.5, Math.sin(a) * Math.sin(f) * (R + k)], w = { wear: .8, seed: 70, green: .35 };
  /* 底壳，上面一块块厚甲片，像龟背的盾 */ m.mat('plain', 'concrete_worn', C.dark, w); const I = L > 2 ? 48 : L > 1 ? 28 : 14, J = L > 1 ? 10 : 5; sheet(m, Array.from({ length: J + 1 }, (_, j) => Array.from({ length: I }, (_, i) => D(j / J * 1.72, i / I * 6.2832))), true);
  const put = (f0: number, f1: number, a0: number, a1: number, k: number) => { const n = L > 2 ? 4 : L > 1 ? 2 : 1, g = .42 / R, e = .9 / R, q = (u: number, v: number, h: number, i: number) => { const f = f0 + g + i + (f1 - f0 - 2 * g - 2 * i) * v, s = Math.max(.2, Math.sin((f0 + f1) / 2)), a = a0 + (g + i) / s + (a1 - a0 - 2 * (g + i) / s) * u; return D(f, a, h); }; m.mat('plain', 'concrete_worn', jig(C.plate, .9 + (k * 7 % 5) * .04), { ...w, seed: k * 11 & 255 }); sheet(m, Array.from({ length: n + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i) => q(i / n, j / n, 1.1, e)))); if (L < 1) return; const E: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]]; for (let i = 0; i < 4; i++) { const [u0, v0] = E[i], [u1, v1] = E[(i + 1) % 4], b = q(u0, v0, 1.1, e), c = q(.5, .5, 1.1, e); tile(m, [q(u0, v0, 0, 0), q(u1, v1, 0, 0), q(u1, v1, 1.1, e), b], [q((u0 + u1) / 2, (v0 + v1) / 2, 0, 0)[0] - c[0], .3, q((u0 + u1) / 2, (v0 + v1) / 2, 0, 0)[2] - c[2]]); } };
  { let k = 0; const n0 = 6; for (let i = 0; i < n0; i++) put(.03, .46, i / n0 * 6.2832, (i + 1) / n0 * 6.2832, k++); for (const [f0, f1, n, o] of [[.46, .86, 11, .2], [.86, 1.2, 17, .05], [1.2, 1.5, 22, .12]]) for (let i = 0; i < n; i++) { const a0 = o + i / n * 6.2832, a1 = o + (i + 1) / n * 6.2832, am = ((a0 + a1) / 2 + Math.PI) % 6.2832 - Math.PI; if (f0 > .8 && Math.abs(am) < .42) { k++; continue; } put(f0, f1, a0, a1, k++); } }
  /* 门楼：斜面混凝土块，凿进去的门洞里是齿轮门 */ const x0 = 20, x1 = 45, h = 13.4, b = 12.5, B = 17; m.mat('bigwall', 'concrete_worn', C.conc, w); for (const g of [-1, 1]) { m.loft([[x0, g * 6.6], [x1, g * 6.6], [x1, g * B], [x0, g * B]], [[x0, g * 6.6], [x1 - 3, g * 6.6], [x1 - 3, g * b], [x0, g * b]], -3, h, { flat: true }); m.cap(g > 0 ? [[x0, 6.6], [x1 - 3, 6.6], [x1 - 3, b], [x0, b]] : [[x0, -b], [x1 - 3, -b], [x1 - 3, -6.6], [x0, -6.6]], h); } m.box((x0 + x1 - 3) / 2, h - 1.6, 0, (x1 - 3 - x0) / 2, h + 1.4, b, { bottom: true });
  const q = pen(m, { x: 37.4, y: .2, z: 0, rot: Math.PI / 2, seed: 71, wear: .55 }); gearFrame(q, 4.9); gearDoor(q, 4.9, 0); if (on) for (const g of [-1, 1]) lampBox(m, 42.3, h - 2, g * 5.4, .2, .22, 1);
  /* 门前的场地：混凝土板、导向桩、拉断的管线 */ m.mat('plain', 'concrete_worn', C.conc, { ...w, green: .2 }); m.box(52, -3, 0, 15.5, .35, 15); if (L < 2) return; m.mat('metal', 'rust', C.steel, w); for (let i = 0; i < 5; i++) for (const g of [-1, 1]) { m.mat('metal', 'rust', C.steel, w); m.limb([[46.5 + i * 5, -.5, g * 13], [46.5 + i * 5, 4.6, g * 13]], [.32, .3], 8, true); if (on) lampBox(m, 46.5 + i * 5, 4.8, g * 13, .16, .14, 1); } m.mat('metal', 'concrete', C.warn, { wear: .9 }); for (const g of [-1, 1]) m.box(56, .35, g * 8, 11, .4, .22);
}
/** 门外砸烂的工程设备（657） */
export function junk(p: Pen, i: number): void { p.m.frame(p.x, p.y - .3, p.z, Math.cos(p.a), Math.sin(p.a), .3, i); const r = rng(i * 7), k = [3, 1, 0, 3, 2, 1][i % 6]; void r; relic({ ...p, lod: p.lod, m: p.m, f: () => p.m } as unknown as Pen, k, i + 3); }
