// 东区剧院，还开着的时候。后来废弃，占地和三段的位置不变（ruins/theatre.ts）。
// 写到的：推进器装配厂和三号生态园车站之间有一座废弃剧院（297）。推测的：完好时的样子——门脸是一整幅红幕布，观众厅的顶像花瓣一样能打开，看得见座位和舞台。
import { rng } from '../../../../../shared/noise.ts';
import type { RGB } from '../../../city.ts';
import { trees, type Pen, type Site } from '../../../north/kit.ts';
import { C as MC, mx } from '../../../pal.ts';
import { SKIN, china, lamp, type V } from '../new/forms.ts';
import { board, chair, paint, steel } from '../new/wares.ts';
import { HUE, close, lv, people, words } from '../old/kit.ts';
import { DARK, patch } from './goods.ts';
import { hub, light } from './mall.ts';

const { sin, cos, PI, max } = Math, TAU = PI * 2, VEL = mx(HUE.red, MC.rust, .35, .95) as RGB;
/** 一幅幕布：褶子竖着，中间拉开，越往下收得越紧 */
const drape = (e: number, w: number, y0: number, y1: number, t: number, n: number, K: number) => (i: number, j: number): V => { const u = i / n, v = j / K, open = .16 + .5 * sin(v * PI * .62) ** 1.4, s = w * (open + (1 - open) * u); return [e * s, y0 + (y1 - y0) * (1 - v), t + sin(u * n * 1.05) * .55 * (.6 + v * .5)]; };
function foyer(p: Pen) {
  const m = p.f(), L = lv(p), n = L > 2 ? 54 : L > 1 ? 30 : 10, K = L > 1 ? 10 : 3; m.mat('pave', 'concrete', SKIN.pearl); m.box(0, -.6, 49.5, 31, .9, 8.5); for (let i = 0; i < 6; i++) m.box(0, -.6, 59 + i * .7, 27 + i, .75 - i * .15, .36); paint(m, VEL); for (const e of [-1, 1]) { patch(m, n, K, drape(e, 28, .9, 15.4, 57.4, n, K), [0, 0, 1]); if (L) patch(m, n, K, drape(e, 28, .9, 15.4, 57.2, n, K), [0, 0, -1]); }
  china(m); for (let i = 0; i < 10; i++) { const s = -30 + i * 60 / 9; m.limb([[s, .9, 60], [s, 12, 60], [s, 16.6, 58]], [.55, .5, .9], L > 1 ? 10 : 5); } m.box(0, 15.6, 50, 32, 17, 10.6, { bottom: true }); m.box(0, .9, 41.4, 30, 15.6, .5); for (const e of [-1, 1]) m.box(e * 30, .9, 49.5, .5, 15.6, 8); lamp(m, SKIN.warm, 1); for (let i = 0; i < 9; i++) m.box(-26.6 + i * 6.65, 15.44, 59, 2, 15.6, .5, { bottom: true }); m.box(0, .95, 58.4, 26, 1.05, .15);
  // 幕布后面看得见的金色大楼梯
  if (L) { for (let i = 0; i < 12; i++) { const t = 52 - i * .62, y = 1.25 + i * .42; china(m, SKIN.white, i); m.box(0, .9, t, 9 - i * .3, y, .32); paint(m, VEL); m.box(0, y, t, 3, y + .03, .32); paint(m, HUE.brass); m.box(0, y - .12, t + .33, 9 - i * .3, y - .02, .02); } china(m); for (const s of [-4, 0, 4]) { lamp(m, SKIN.amber, .9); m.tube(s, 9, 50, .2, 11, 1, 8); } } paint(m, VEL); m.box(0, 17, 59.6, 25, 25.4, .5, { bottom: true }); words(m, '东区剧院', 0, 18.4, 60.2, 5.6, SKIN.white, .95); people(p, 16, 1400, r => [(r() - .5) * 16, 52 + r() * 6, .9], .1);
}
function hall(p: Pen) {
  const m = p.f(), L = lv(p), r = rng(1410), n = L > 1 ? 14 : 6; m.mat('pave', 'concrete', SKIN.dark); m.box(0, -.6, 17, 25, .9, 24); china(m, SKIN.white, 6); for (const e of [-1, 1]) m.box(e * 25, -.4, 17, .6, 17.4, 24);
  // 八片顶：两边各四片，正在打开
  for (let k = 0; k < 4; k++) for (const e of [-1, 1]) { const t0 = 41 - k * 12, at = (i: number, j: number, o = 0): V => { const u = i / n, a = .55 + k * .14, x = 25 - u * 21 * cos(a); return [e * x, 17.2 + u * 21 * sin(a) + sin(u * PI) * 2.4 + o, t0 - 6 + (j - .5) * 11.6 * (1 - .55 * u ** 2.4)]; }; china(m); patch(m, n, 2, (i, j) => at(i, j / 2, .25), [e * .5, 1, 0]); paint(m, VEL); patch(m, n, 2, (i, j) => at(i, j / 2), [-e * .5, -1, 0]); if (L > 1) { lamp(m, SKIN.warm, .8); m.limb(Array.from({ length: n + 1 }, (_, i) => at(i, .5, -.15)), Array(n + 1).fill(.12), 4); } }
  for (let j = 0; j < 14; j++) { const t = 39 - j * 2.7, y = .9 + (13 - j) * .32; m.mat('pave', 'concrete', SKIN.dark); m.box(0, .8, t - .9, 24.4, y, 1.36); if (!L) continue; paint(m, VEL); if (L < 2) { m.box(0, y, t - .6, 22, y + .9, .3); continue; } for (let s = -21.5; s < 21.6; s += L > 2 ? 1.05 : 2.1) { if (Math.abs(Math.abs(s) - 8) < .8) continue; if (L > 2) chair(m, 2, s, y, t - .9, PI / 2, VEL, 1.1); else m.box(s, y, t - .6, .9, y + .9, .26); } }
  people(p, 60, 1420, q => { const j = Math.floor(q() * 14), s = (q() - .5) * 42; return [s, 39 - j * 2.7 - .9, .9 + (13 - j) * .32, -PI / 2]; }, .15); void r;
}
function stage(p: Pen) {
  const m = p.f(), L = lv(p); steel(m, DARK); m.box(0, -.8, -18, 18, 2.1, 11); m.mat('pave', 'concrete', HUE.oak); m.box(0, 2.1, -18, 17.4, 2.2, 10.8); china(m, SKIN.white, 6); for (const e of [-1, 1]) { m.box(e * 18, -.4, -18, .6, 28, 11.4); m.box(e * 18, -.4, -7, 7, 17.4, .6); } m.box(0, -.4, -29, 18, 28, .6); m.box(0, 13, -7, 18, 28, .6, { bottom: true }); m.box(0, 28, -18, 18.8, 29, 12, { bottom: true }); paint(m, VEL); m.box(0, 26, -18, 18.9, 28.2, 12.1, { bottom: true }); words(m, '东区剧院', 0, 19.4, -6.2, 4.4, VEL, .8);
  const n = L > 1 ? 24 : 8, K = L > 1 ? 8 : 3; paint(m, VEL); for (const e of [-1, 1]) patch(m, n, K, drape(e, 11.4, 2.2, 13, -8.2, n, K), [0, 0, 1]); if (!L) return; lamp(m, SKIN.warm, 1); m.box(0, 2.2, -7.6, 11, 2.36, .12); for (let i = 0; i < 5; i++) m.box(-8 + i * 4, 12.6, -10, .7, 12.9, .5, { bottom: true });
  // 布景：一轮大月亮和几座山。演员在台上
  m.mat('lamp', 'concrete', HUE.gold, { lit: .8 }); { const c: V = [3, 8.4, -27.6]; for (let i = 0; i < 24; i++) m.poly([c, [c[0] + cos(i / 24 * TAU) * 3.4, c[1] + sin(i / 24 * TAU) * 3.4, c[2]], [c[0] + cos((i + 1) / 24 * TAU) * 3.4, c[1] + sin((i + 1) / 24 * TAU) * 3.4, c[2]]], [0, 0, 1]); } for (const [s, h, c] of [[-9, 6, HUE.blue], [-2, 4.4, HUE.slate], [9, 5.4, HUE.blue]] as const) { paint(m, c); m.poly([[s - 6, 2.2, -26.8], [s + 6, 2.2, -26.8], [s, 2.2 + h, -26.8]], [0, 0, 1]); } people(p, 9, 1430, r => [(r() - .5) * 16, -11 - r() * 10, 2.2, PI / 2], 0);
}
export function theatre(S: Site) {
  S.area([[-76, -92], [76, -92], [76, 96], [-76, 96]], HUE.path, 1); S.area([[-72, -88], [-32, -88], [-32, 40], [-72, 40]], HUE.lawn, 1); S.area([[32, -88], [72, -88], [72, 40], [32, 40]], HUE.lawn, 1); S.area([[-4, 62], [4, 62], [6, 100], [-6, 100]], VEL, 1);
  hub(S, 0, 52, 36, 0, foyer); hub(S, 0, 17, 40, 0, hall); hub(S, 0, -18, 34, 0, stage);
  for (const [i, s] of [-46, -38, 38, 46].entries()) S.put(s, 70, 0, 3, 1, p => { const m = p.f(), L = lv(p); steel(m); m.box(0, -.3, 0, 2.7, 6, .16); m.mat('seam', 'concrete', [HUE.red, HUE.blue, HUE.gold, HUE.green][i], { lit: .5 }); m.box(0, .8, .1, 2.4, 5.7, .1); if (L > 1) { words(m, '今晚演出', 0, 4.4, .22, .9, SKIN.white, .9); m.mat('lamp', 'concrete', SKIN.warm, { lit: .7 }); const d = (i: number): V => [.5 + cos(i / 16 * TAU) * .8, 2.9 + sin(i / 16 * TAU) * .8, .22]; for (let i = 0; i < 16; i++) m.poly([[.5, 2.9, .22], d(i), d(i + 1)], [0, 0, 1]); paint(m, HUE.slate); m.poly([[-2.2, 1, .24], [1, 1, .24], [-.7, 2.7, .24]], [0, 0, 1]); m.poly([[-.2, 1, .26], [2.2, 1, .26], [1.1, 2.1, .26]], [0, 0, 1]); } });
  for (const s of [-24, 24]) S.put(s, 72, 0, 4, 1, p => { const m = p.f(), L = lv(p); china(m); m.tube(0, -.3, 0, 2.2, 2.9, 1.9, L > 1 ? 18 : 8); paint(m, VEL); m.tube(0, 2.9, 0, 2.7, 3.3, 2.4, L > 1 ? 18 : 8); m.mat('lamp', 'concrete', SKIN.warm, { lit: .9 }); m.box(0, 1.1, 1.95, 1.2, 2.2, .1); board(m, L, '售票', 0, 3.4, .6, PI / 2, 1.2, VEL); });
  // 两束往天上打的灯、排队的人
  for (const e of [-1, 1]) S.put(e * 34, 62, 0, 3, 1, p => { const m = p.f(); steel(m, DARK); m.limb([[0, -.3, 0], [0, 1, 0], [-e * .8, 2.4, .6]], [.6, .5, .9], lv(p) > 1 ? 12 : 6); m.mat('lamp', 'concrete', SKIN.cool, { lit: 1 }); m.limb([[-e * .8, 2.4, .6], [-e * .84, 2.5, .64]], [.84, .84], 12, true); });
  S.put(0, 78, 0, 40, 1, p => { people(p, 22, 1440, r => [-24 + r() * 1.2, 75 + r() * 16, undefined, -PI / 2], .1); people(p, 30, 1441, r => [(r() - .5) * 50, 64 + r() * 28], .1); void close; void max; }); for (const s of [-62, -14, 14, 62]) for (const t of [66, 90]) light(S, s, t, 6, 7, 20);
  const T: [number, number, number][] = []; const r = rng(1450); for (let i = 0; i < 26; i++) T.push([(i % 2 ? 1 : -1) * (38 + r() * 30), -84 + r() * 118, 7 + r() * 6]); trees(S, T, 145);
}
