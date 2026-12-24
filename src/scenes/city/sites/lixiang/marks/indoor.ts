// 临窗一圈室内用的家具。坐标同外面的地标：s、t 是平面，y 是地板标高，a 是朝向（弧度，人坐下去脸朝的方向）。样子是推测。
import { HUE, WARM, cham, flat, lit, mix, metal, mx, off, oval, plate, rr, shift, MC, type Mesh, type P, type RGB } from './lib.ts';

export const FAB = { cream: mx(MC.ceramic, MC.canvas, .35, .95), navy: mx(MC.vaultBlue, MC.graphite, .45, .8), sage: mx(MC.olive, MC.ceramic, .55, .8), plum: mx(MC.vaultBlue, MC.scarlet, .45, .55), coal: mx(MC.graphite, MC.asphalt, .3, .7) };
/** 从 (s,t) 朝 a 走 f 米、再往右手边走 d 米 */
export const step = (s: number, t: number, a: number, f: number, d = 0): P => [s + Math.cos(a) * f - Math.sin(a) * d, t + Math.sin(a) * f + Math.cos(a) * d];
const bx = (m: Mesh, s: number, y: number, t: number, a: number, w: number, h: number, d: number, bottom = false) => m.frameBox(s, y, t, -Math.sin(a), Math.cos(a), w, h, d, bottom);
/** 沙发、卡座：w 是半宽，h 是靠背高 */
export function sofa(m: Mesh, s: number, y: number, t: number, a: number, w: number, c: RGB, h = .82) { flat(m, c, .08); bx(m, s, y + .06, t, a, w, .38, .46, true); const b = step(s, t, a, -.4); bx(m, b[0], y + .06, b[1], a, w, h, .1); if (h < 1.1) for (const e of [-1, 1]) { const q = step(s, t, a, 0, e * (w + .07)); bx(m, q[0], y + .06, q[1], a, .09, .55, .48); } }
/** 方桌、长桌：w、d 是半长半宽 */
export function table(m: Mesh, s: number, y: number, t: number, a: number, w: number, d: number, h = .74, c: RGB = HUE.wood) { flat(m, c, .05); bx(m, s, y + h - .06, t, a, w, .06, d, true); metal(m, HUE.lead); for (const e of w > .7 ? [-.7, .7] : [0]) { const q = step(s, t, a, 0, e * w); bx(m, q[0], y, q[1], a, .06, h - .06, d * .6); } }
export function round(m: Mesh, s: number, y: number, t: number, R: number, h: number, c: RGB, n = 10) { flat(m, c, .05); m.tube(s, y + h - .06, t, R, y + h, R, n); metal(m, HUE.lead); m.tube(s, y, t, .05, y + h - .06, .05, 5, false); m.tube(s, y, t, R * .5, y + .03, R * .5, n); }
export function chair(m: Mesh, s: number, y: number, t: number, a: number, c: RGB) { flat(m, c, .05); bx(m, s, y + .4, t, a, .22, .07, .22, true); const b = step(s, t, a, -.2); bx(m, b[0], y + .44, b[1], a, .2, .42, .03); metal(m, HUE.lead); m.tube(s, y, t, .035, y + .4, .035, 4, false); }
/** 吧台凳 */
export function stool(m: Mesh, s: number, y: number, t: number, c: RGB) { metal(m, HUE.silver); m.tube(s, y, t, .04, y + .7, .04, 5, false); m.tube(s, y, t, .2, y + .03, .2, 8); flat(m, c); m.tube(s, y + .7, t, .2, y + .8, .2, 8); }
export function bed(m: Mesh, s: number, y: number, t: number, a: number, c: RGB) { flat(m, HUE.wood); bx(m, s, y, t, a, 1.05, .28, 1.1); flat(m, HUE.white); bx(m, s, y + .28, t, a, 1, .24, 1.04); flat(m, c); const f = step(s, t, a, .28); bx(m, f[0], y + .5, f[1], a, 1.03, .06, .8); flat(m, HUE.white); for (const e of [-.5, .5]) { const q = step(s, t, a, -.8, e); bx(m, q[0], y + .5, q[1], a, .34, .14, .2); } flat(m, HUE.wood); const b = step(s, t, a, -1.16); bx(m, b[0], y, b[1], a, 1.7, 1.15, .06); }
/** 地毯、落地灯、盆栽 */
export const rug = (m: Mesh, s: number, y: number, t: number, a: number, b: number, c: RGB) => { flat(m, c, .1); m.cap(cham(s, t, a, b, .3), y + .015); };
export function lampOn(m: Mesh, s: number, y: number, t: number) { metal(m, HUE.lead); m.tube(s, y, t, .16, y + .03, .16, 8); m.tube(s, y, t, .018, y + 1.5, .018, 4, false); lit(m, WARM, .7); m.tube(s, y + 1.42, t, .2, y + 1.7, .15, 8); }
export function plant(m: Mesh, s: number, y: number, t: number, h: number, seed: number) { plate(m, HUE.white); m.tube(s, y, t, .2, y + .45, .27, 8); m.mat('crown', 'grass', mx(MC.olive, MC.alloy, 0, 1.15), { seed }); for (let i = 0; i < 3; i++) { const a = i * 2.1 + seed, r = h * (.2 - i * .035), Y = mix(.4, h, (i + 1) / 3); m.limb([[s, y + Y - r * 1.5, t], [s + Math.cos(a) * .08, y + Y - r * .5, t + Math.sin(a) * .08], [s, y + Y, t]], [r * .6, r, r * .2], 6, true); } }
/** 圆角的吊顶灯槽：一圈暖光 */
export function cove(m: Mesh, p: P[], y: number, w: number, c: RGB = WARM, k = .5) { lit(m, c, k); const o = off(p, -w), i = off(p, -w - .16); for (let j = 0; j < o.length; j++) { const l = (j + 1) % o.length; m.quad([[o[j][0], y, o[j][1]], [o[l][0], y, o[l][1]], [i[l][0], y, i[l][1]], [i[j][0], y, i[j][1]]], [0, -1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]); } }
export { oval, rr, shift };
