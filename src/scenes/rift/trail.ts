// 天然段的栈道：铁梁插进崖壁，上面铺木板，旧了，断了几截，断口用绳桥和梯子续上。走向和样式是推测（任务书要求有栈道，原文没有细节）。
import { COL, Pen, blend, seeded, type Out } from './kit.ts';
import { CITY, RIM, bedY, fromAxis } from './plan.ts';
import { crag, faceA } from './rock.ts';
import { person } from './town.ts';

/** 每条栈道：哪一侧、起止里程、离谷底的高度占崖高的几成 */
export const TRAILS = [{ side: -1, s0: CITY + 340, s1: 11600, k: .43 }, { side: 1, s0: CITY + 340, s1: 8900, k: .165 }, { side: 1, s0: 6600, s1: 11200, k: .70 }];
const BAY = 6;
/** 栈道在里程 s 处的 [离轴距离, 海拔]。取前后几米里最突出的崖面，栈道不会钻进岩石 */
export function trailAt(i: number, s: number): [number, number] { const t = TRAILS[i], b = bedY(s), y = b + (RIM - b) * t.k + 11 * Math.sin(s / 310 + i * 2) + 5 * Math.sin(s / 97 + i); let a = 1e9; for (const d of [-4, 0, 4]) { const A = faceA(s + d, t.side, y), q = fromAxis(s + d, A * t.side); for (const h of [-1, 1.5, 3.5]) a = Math.min(a, faceA(s + d, t.side, y + h) - crag(q[0], y + h, q[1], 6)); } return [a, y]; }
export function trail(o: Out, side: number, s0: number, s1: number) {
  if (o.lod < 1) return; const p = new Pen(o), m = p.m, fine = o.lod > 2, step = o.lod > 1 ? BAY : BAY * 4;
  TRAILS.forEach((t, i) => { if (t.side !== side) return; const a = Math.max(s0, t.s0), b = Math.min(s1, t.s1); if (b <= a) return; const P = (s: number, out: number, up: number): number[] => { const [A, y] = trailAt(i, s), q = fromAxis(s, (A - out) * side); return [q[0], y + up, q[1]]; }, wood = blend(COL.canvas, COL.soil, .5, .8), n0 = Math.floor(a / step), n1 = Math.floor(b / step); p.at(0, 0, 0);
    for (let k = n0; k < n1; k++) { const s = k * step, e = s + step, r = seeded('栈道', i, Math.floor(s / 24)), gone = r() < .1, q = seeded('栈道段', i, k), A = P(s, 0, 0), B = P(e, 0, 0), Ao = P(s, 2.3, 0), Bo = P(e, 2.3, 0), Ai = P(s, -1.2, 0), Bi = P(e, -1.2, 0); p.mat('plain', 'concrete_worn', blend(wood, COL.graphite, q() * .3), { wear: .9, seed: k & 255 });
      if (gone) { if (o.lod > 1) { p.mat('plain', 'rust', COL.graphite, { wear: .8 }); for (const w of [.3, 2]) { const u = P(s, w, 0), v = P(e, w, 0); m.bar(u, v, .09); m.bar([u[0], u[1] + 1, u[2]], [v[0], v[1] + 1, v[2]], .05); } if (fine) for (let c = 0; c < 9; c++) if (q() < .7) { const u = P(s + step * (c + .5) / 9, .3, .05), v = P(s + step * (c + .5) / 9, 2, .05); p.mat('plain', 'concrete_worn', wood, { wear: .9 }); m.bar(u, v, .22); } } continue; }
      const quad = (y: number, up: number) => { const v = [Ai, Bi, Bo, Ao].map(c => [c[0], c[1] + y, c[2]]), f = (side > 0) === (up > 0) ? v : [v[1], v[0], v[3], v[2]]; m.quad(f, [0, up, 0], [[0, 0], [step, 0], [step, 3.5], [0, 3.5]]); };
      if (!fine) { quad(.1, 1); quad(-.12, -1); } else for (let c = 0; c < 14; c++) { if (q() < .06) continue; const u = s + step * (c + .5) / 14, w = 2.15 + q() * .3, y = .04 + q() * .05; m.mat('plain', 'concrete_worn', blend(wood, COL.graphite, q() * .5), { wear: .9, seed: c * 17 }); m.bar(P(u, -1.1, y), P(u, w, y - q() * .05), .34 + q() * .04); }
      if (o.lod < 2) continue; p.mat('plain', 'rust', blend(COL.rust, COL.graphite, .4), { wear: .9, seed: k & 127 }); m.bar([Ai[0], Ai[1] - .2, Ai[2]], [Ao[0], Ao[1] - .2, Ao[2]], .24); m.bar(P(s, -.8, -3), [Ao[0], Ao[1] - .25, Ao[2]], .16); m.bar([Ao[0], Ao[1] - .1, Ao[2]], [Bo[0], Bo[1] - .1, Bo[2]], .16); m.bar(P(s, .2, -.1), P(e, .2, -.1), .16);
      m.bar([Ao[0], Ao[1], Ao[2]], [Ao[0], Ao[1] + 1.15, Ao[2]], .08); if (q() < .88) { m.bar([Ao[0], Ao[1] + 1.1, Ao[2]], [Bo[0], Bo[1] + (q() < .1 ? .4 : 1.1), Bo[2]], .05); if (fine) m.bar([Ao[0], Ao[1] + .6, Ao[2]], [Bo[0], Bo[1] + .6, Bo[2]], .04); }
      // 每隔一段一盏马灯；常亮的规矩和城里一样：半山腰以下白天也亮
      if (k % 5 === 0) { const h = seeded('马灯', i, k)() < .72; p.mat(h ? 'lamp' : 'plain', 'concrete', COL.ceramic, { lit: 1 }); if (fine) m.box(Ao[0], Ao[1] + 1.2, Ao[2], .1, Ao[1] + 1.5, .1); if (h) { p.at(Ao[0], Ao[1], Ao[2]); p.lamp(0, 1.4, 0, 1.6, t.k < .5); p.at(0, 0, 0); } }
      if (fine && q() < .05) { const c = P(s + 3, 1, .1); p.at(c[0], c[1], c[2]); person(p, 0, 0, 0, q); p.at(0, 0, 0); }
    } });
}
