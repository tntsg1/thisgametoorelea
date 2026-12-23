// 天水支流河港的水工构件：栈桥平台、门座吊、平底驳船。书里只说江边要建港（416、456），样子都是推测。
import { COOL, HUE, K, MC, Site, WARM, jig, mx, type Pen } from './lib.ts';

/** 栈桥和靠船平台：钢管桩、横梁、混凝土面板、护轮坎、栏杆、橡胶护舷、系船柱。原点在平台和岸壁中间，-t 朝江，wl 是水面 */
export function pier(p: Pen, wl: number) {
  const m = p.f(), y = 2.2, lod = p.lod, n = lod > 1 ? 9 : 5; m.frame(p.x, wl, p.z); m.mat('metal', 'rust', mx(HUE.steel, HUE.rust, .4), { wear: .9 });
  for (let i = 0; i < 6; i++) for (const t of [-18.5, -11.5]) m.tube(-25 + i * 10, -13, t, .42, y - .9, .42, n); for (const t of [-4, 5, 14]) for (const s of [-2.4, 2.4]) m.tube(s, -13, t, .42, y - .9, .42, n);
  m.mat('panelwall', 'concrete', HUE.conc, { wear: .6 }); if (lod > 1) { for (let i = 0; i < 6; i++) m.box(-25 + i * 10, y - 1.1, -15, .45, y - .45, 5, { bottom: true }); for (const t of [-4, 5, 14]) m.box(0, y - 1.1, t, 3.4, y - .45, .45, { bottom: true }); }
  m.box(0, y - .45, -15, 28, y, 5.2, { bottom: true }); m.box(0, y - .45, 6.6, 3.6, y, 16.4, { bottom: true }); if (lod < 2) return;
  m.mat('plain', 'concrete', HUE.warn, { wear: .7 }); m.box(0, y, -20, 28, y + .25, .16); for (const s of [-1, 1]) m.box(s * 3.45, y, 6.6, .13, y + .2, 16.3);
  m.mat('metal', 'concrete', HUE.zinc, { wear: .5 }); const post = (a: number, b: number) => m.bar([a, y, b], [a, y + 1.1, b], .06);
  for (const s of [-1, 1]) { for (let i = 0; i < 11; i++) post(s * 3.45, -8.8 + i * 3.1); for (const h of [.6, 1.1]) { m.bar([s * 3.45, y + h, -9], [s * 3.45, y + h, 22.4], .05); m.bar([s * 3.45, y + h, -9.9], [s * 27.9, y + h, -9.9], .05); } for (let i = 0; i < 9; i++) post(s * (3.6 + i * 3), -9.9); }
  for (let i = 0; i < 7; i++) { m.mat('plain', 'asphalt', K.tire); m.tube(-24 + i * 8, .1, -20.6, .42, 1.8, .42, 10); m.mat('metal', 'rust', K.iron, { wear: .8 }); m.tube(-22 + i * 7.3, y, -19, .26, y + .5, .2, 10); m.tube(-22 + i * 7.3, y + .5, -19, .36, y + .62, .36, 10); }
  for (const s of [-26.5, 26.5]) { m.mat('metal', 'concrete', HUE.steel); m.tube(s, y, -10.6, .1, y + 6, .07, 6); m.mat('lamp', 'concrete', WARM, { lit: 1 }); m.box(s, y + 5.9, -11.4, .3, y + 6.05, .16, { bottom: true }); }
}

/** 平底驳船：斜艏斜艉的船体、舱口围、压着的货、驾驶室、栏杆、轮胎护舷和缆绳。+t 一侧靠岸 */
export function barge(S: Site, s0: number, t0: number, wl: number, seed: number) {
  S.put(s0, t0, 0, 24, 0, p => {
    const m = p.f(), L = 21, B = 3.9, y = 1.35, sand = seed % 3 === 1, hi = p.lod > 1, c = [HUE.union, K.rust, mx(K.olive, K.iron, .3)][seed % 3]; m.frame(p.x, wl, p.z);
    m.mat('metal', 'rust', mx(c, K.rust, .25), { wear: .9, seed }); m.loft([[-L + 3.4, -B + .5], [L - 3.4, -B + .5], [L - 3.4, B - .5], [-L + 3.4, B - .5]], [[-L, -B], [L, -B], [L, B], [-L, B]], -1.1, y, { flat: true });
    m.mat('metal', 'rust', mx(K.iron, K.rust, .5), { wear: .9 }); m.box(0, y, 0, L - .1, y + .04, B - .05); m.box(2.5, y, 0, 14, y + .85, B - .85, { top: false }); m.box(2.5, y + .04, 0, 13.8, y + .3, B - 1);
    m.mat('plain', sand ? 'gravel' : 'bark', sand ? jig(MC.sand, .8) : K.tarp, { wear: .8 }); for (let i = 0; i < 4; i++) { const u = -7.9 + i * 6.9; if (sand) m.tube(u, y + .25, 0, 2.95, y + 1.7 + (i % 2) * .5, .4, hi ? 14 : 6); else m.box(u, y + .1, 0, 3.1, y + 1.5 + (i * 5 % 3) * .4, B - 1.2); }
    m.mat('plain', 'plaster', mx(HUE.white, K.rust, .12), { wear: .8 }); m.box(-L + 4.6, y, 0, 2.6, y + 2.5, 2.5); m.box(-L + 5, y + 2.5, 0, 1.7, y + 4.6, 1.9); m.mat('metal', 'concrete', c, { wear: .6 }); m.box(-L + 5, y + 4.6, 0, 2.1, y + 4.75, 2.3, { bottom: true }); if (!hi) return;
    m.mat('plain', 'concrete', HUE.glass); m.box(-L + 5, y + 3.3, 0, 1.74, y + 4.2, 1.5, { top: false }); m.box(-L + 5, y + 3.3, 0, 1.2, y + 4.2, 1.94, { top: false }); m.box(-L + 4.2, y + .3, 0, .45, y + 2.2, 2.54, { top: false });
    m.mat('metal', 'rust', HUE.steel, { wear: .7 }); m.tube(-L + 2.6, y + 2.5, -1.2, .2, y + 4.4, .2, 8); m.tube(-L + 5, y + 4.7, 0, .05, y + 7.4, .03, 5);
    for (const e of [-1, 1]) { m.mat('metal', 'rust', HUE.steel, { wear: .7 }); for (let i = 0; i < 15; i++) m.bar([-L + 1 + i * 2.8, y, e * (B - .1)], [-L + 1 + i * 2.8, y + 1, e * (B - .1)], .045); for (const h of [.5, 1]) m.bar([-L + 1, y + h, e * (B - .1)], [L - .8, y + h, e * (B - .1)], .035); for (const u of [-L + 1.2, L - 1.6]) m.tube(u, y, e * 2.6, .15, y + .55, .15, 8); m.mat('plain', 'asphalt', K.tire); for (let i = 0; i < 7; i++) m.box(-L + 4 + i * 5.4, .2, e * (B + .12), .45, 1.1, .16, { bottom: true }); }
    m.mat('plain', 'bark', K.cut); for (const u of [-L + 1.2, L - 1.6]) m.limb([[u, y + .4, 2.6], [u * 1.06, 1.75, B + .7], [u * 1.1, 2.45, B + 1.9]], [.045, .045, .045], 5);
  });
}

/** 门座吊：四条腿的门架、转盘、机房、驾驶室、桁架臂和吊钩。y0 是岸壁顶面 */
export function quayCrane(p: Pen, y0: number, seed: number) {
  const m = p.f(), c = mx(HUE.warn, K.rust, .12), H = 10, hi = p.lod > 1; m.frame(p.x, y0, p.z); m.mat('metal', 'concrete', c, { wear: .6, seed: seed & 63 });
  for (const s of [-1, 1]) for (const t of [-1, 1]) { m.bar([s * 4.6, .9, t * 5], [s * 2.2, H, t * 2.2], .75); m.box(s * 4.6, .15, t * 5, 1.3, .95, .45, { bottom: true }); } for (const s of [-1, 1]) m.bar([s * 4.4, 1.6, -5], [s * 4.4, 1.6, 5], .4); for (const t of [-1, 1]) m.bar([-3.5, 5, t * 3.7], [3.5, 5, t * 3.7], .35);
  m.box(0, H, 0, 3, H + .7, 3, { bottom: true }); m.tube(0, H + .7, 0, 1.7, H + 1.5, 1.7, hi ? 16 : 8); if (hi) { m.mat('metal', 'rust', HUE.steel, { wear: .8 }); for (const s of [-4.6, 4.6]) m.box(s, 0, 0, .08, .15, 14); m.mat('metal', 'concrete', HUE.zinc); for (let i = 0; i < 16; i++) m.bar([4.75 - i * .16, 1 + i * .58, 4.2 - i * .19], [4.75 - i * .16, 1 + i * .58, 4.75 - i * .19], .05); }
  const u = -Math.PI / 2 + .5 + (seed & 3) * .16; m.frame(p.x, y0 + H + 1.5, p.z, Math.cos(u), Math.sin(u)); m.mat('metal', 'concrete', mx(HUE.warn, HUE.white, .1), { wear: .6 }); m.box(-1.6, 0, 0, 3.6, 3, 1.9, { bottom: true }); m.mat('plain', 'concrete', HUE.dark); m.box(-4.8, .2, 0, .9, 2.2, 1.8, { bottom: true }); m.mat('plain', 'concrete', HUE.glass); m.box(2.9, .5, 1.2, .9, 2.4, .7, { bottom: true });
  m.mat('metal', 'concrete', c, { wear: .6 }); const tip = [23, 13], n = hi ? 12 : 4, q = (k: number, e: number, h: number) => [1.6 + (tip[0] - 1.6) * k, 1 + (tip[1] - 1) * k + h * (1 - k * .7), e * (1 - k * .7)];
  for (const e of [-1, 1]) for (const h of [0, 1.7]) m.bar(q(0, e, h), q(1, e, h), .17); for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, f = i % 2 ? 1 : -1; for (const e of [-1, 1]) m.bar(q(a, e, i % 2 ? 1.7 : 0), q(b, e, i % 2 ? 0 : 1.7), .08); if (hi) { m.bar(q(a, f, 0), q(b, -f, 0), .07); m.bar(q(a, f, 1.7), q(b, -f, 1.7), .07); } }
  for (const e of [-1, 1]) m.bar([-2, 3, e * 1.2], [-1.2, 9, 0], .2); m.mat('metal', 'rust', HUE.steel); for (const e of [-1, 1]) { m.bar([-1.2, 9, 0], [tip[0] - .5, tip[1] + .5, e * .3], .05); m.bar([-1.2, 9, 0], [-4.4, 3, e * 1.2], .06); } m.bar([tip[0], tip[1], 0], [tip[0], 0, 0], .05); m.mat('metal', 'concrete', HUE.warn); m.box(tip[0], -.9, 0, .35, .1, .35, { bottom: true });
  if (hi) { m.mat('lamp', 'concrete', COOL, { lit: 1 }); m.box(4, .2, -1.2, .25, .45, .25, { bottom: true }); }
}
