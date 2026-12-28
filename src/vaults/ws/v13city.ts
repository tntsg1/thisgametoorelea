// 乐土的城：两面山崖一样的楼、一级级退台花园、楼群之间的凹槽、蓝天和太阳灯、两头的风机墙、看不到底的城底。
// 写到的：两侧楼宇像天堑、头顶蓝天白云、脚下看不到底、外墙的灯带把光送到最底层、太阳是人造的（987）。立面、退台、端墙、城底的设备是推测。
// 坐标：y 从城底算起。北面的楼 s = -1，正面朝 +z；南面的转半圈。
import { AQUA, CHAMP, CON, CREAM, DAY, GRAPH, GRASS, M, SOIL, STEELW, STONE, T, WARM, WHITE, ball, bench, bush, dog, fin, folk, gardener, green, hedge, lampPost, lip, mx, person, quiet, rng, shade, span, sprig, strip, tree, vending, win, type Kit, type RGB } from './v13kit.ts';
import { BX0, BX1, CROWN, DEEP, DUCT, FH, LINES, LIVE, MW, NT, PI, RISE, ROCK, SEG, SHUT, SLOT, SLOTS, SPRING, SUN, TAU, TB, TIER, TOPW, TOWERS, TR, WAR, XE, XT, YR, abs, cos, endX, face, floor, hypot, lineY, max, min, mix, round, sin, vault, type P3 } from './v13.plan.ts';
const H = MW / 2, W3 = [0, 1, 2], TINT: RGB[] = [[.88, .885, .87], [.84, .7, .52], [.68, .76, .69], [.78, .57, .45]];

// ───────── 立面：一段三层，24 米宽，正面在 z = 0 ─────────
/** 住宅：通长的阳台，圆角的白栏板，花槽 */
const homes = (k: Kit, v: number) => (): void => {
  k.lod(0); quiet(k, () => { for (const f of W3) { const y = f * FH; win(k, -H, y, -1.8, MW, 3.66); k.m(M.Panel, TINT[v]); lip(k, -H, H, y - .34, .34, -1.8, .3); k.quad([-H, y, .3], [MW, 0, 0], [0, .62, 0]); k.quad([-H, y + .62, .3], [MW, 0, 0], [0, 0, -.5]); k.quad([H, y, -.2], [-MW, 0, 0], [0, .62, 0]); } k.m(M.Panel, shade(TINT[v], .92)); for (const x of [-H, -4, 4]) fin(k, x + .12, 0, SEG - .34, -1.8, .1, .24); });
  k.lod(0); for (const f of W3) hedge(k, -H + .3, H - .3, f * FH + .6, .32, .5, v * 7 + f, .5, 1.5, f === 1 ? .75 : .5);
  k.lod(2); quiet(k, () => { for (const f of W3) { const y = f * FH; k.m(M.Metal, CHAMP); k.box(0, y + 1.06, .26, MW, .05, .06, { bottom: true, b: 0 }); for (let x = -H + .75; x < H; x += 1.5) k.box(x, y + .62, .26, .03, .44, .03, { b: 0 }); for (const x of [-9.4, -1.6, 6.6]) { const r = rng(v * 31 + f * 5 + round(x)); k.m(M.Wood, [.5, .39, .27]); k.box(x, y, -.7, 1.1, .05, .7, { bottom: true, b: .005 }); k.box(x, y + .4, -.7, .9, .05, .6, { bottom: true, b: .01 }); k.m(M.Fabric, [[.62, .3, .22], [.3, .42, .5], [.7, .66, .55]][r() * 3 | 0] as RGB); for (const e of [-1, 1]) { k.box(x + e * 1.2, y + .1, -.7, .5, .34, .5, { b: .03 }); } if (r() < .3) person(k, x + 2.4, -.5, r() * .8 - .4, 'stand', 5 + (r() * 5 | 0), y); green(k, x + 3, x + 3.6, y + .5, -.9, 14, .7, f + 3); k.m(M.Panel, CREAM); k.cyl(x + 3.3, y, -.9, .28, .5, { n: 10 }); } } });
};
/** 波浪形的白色窗台带：每层错开一点 */
const waves = (k: Kit, v: number) => (): void => {
  const N = 8, w = (x: number, f: number): number => .55 + .55 * sin(x / MW * TAU + f * 1.25 + v * 2); k.lod(0); quiet(k, () => { for (const f of W3) { const y = f * FH; win(k, -H, y + .62, -1, MW, 2.86); k.m(M.Panel, TINT[v]); for (let i = 0; i < N; i++) { const x0 = -H + MW * i / N, x1 = x0 + MW / N, a = w(x0, f), b = w(x1, f); k.quad([x0, y - .5, a], [x1 - x0, 0, b - a], [0, 1.12, 0]); k.grid([[[x0, y + .62, a], [x1, y + .62, b]], [[x0, y + .62, -1], [x1, y + .62, -1]]], { crease: 1 }); k.grid([[[x0, y - .5, -1], [x1, y - .5, -1]], [[x0, y - .5, a], [x1, y - .5, b]]], { crease: 1 }); } } });
  k.lod(0); quiet(k, () => { for (const f of W3) for (let i = 0; i < N; i++) { const x0 = -H + MW * i / N, x1 = x0 + MW / N, y = f * FH - .5; strip(k, DAY, .34, [x0, y - .02, w(x0, f) - .1], [x1 - x0, 0, w(x1, f) - w(x0, f)], [0, .09, 0]); } });
  k.lod(2); quiet(k, () => { k.m(M.Metal, CHAMP); for (const f of W3) for (let i = 1; i < 12; i++) k.box(-H + i * 2, f * FH + .62, -.92, .06, 2.86, .1, { b: 0 }); });
};
/** 办公：通高玻璃和竖肋 */
const fins = (k: Kit, v: number) => (): void => {
  k.lod(0); quiet(k, () => { for (const f of W3) { win(k, -H, f * FH, -.7, MW, 3.7); k.m(M.Metal, mx(GRAPH, STEELW, .2)); k.quad([-H, f * FH + 3.7, -.66], [MW, 0, 0], [0, .3, 0]); } k.m(M.Panel, TINT[v]); for (let i = 0; i < 12; i++) fin(k, -H + 1 + i * 2, 0, SEG, -.7, i % 3 ? .25 : .7, i % 3 ? .14 : .3); });
};
/** 两层高的空中花园和一层办公 */
const loggia = (k: Kit, v: number) => (): void => {
  k.lod(0); quiet(k, () => { win(k, -H, 0, -5, MW, 7.7); win(k, -H, 8.5, -.8, MW, 3.1); k.m(M.Panel, TINT[v]); lip(k, -H, H, -.4, .4, -5, .7); lip(k, -H, H, 7.7, .8, -5, .3); lip(k, -H, H, 11.6, .4, -.8, .3, false); k.m(M.Panel, shade(TINT[v], .9)); for (const x of [-8, 0, 8]) k.cyl(x, 0, -1, .32, 7.7, { n: 8, cap: false }); k.m(M.Dirt, SOIL); k.quad([-H, .45, .3], [MW, 0, 0], [0, 0, -1.5]); k.m(M.Panel, TINT[v]); k.quad([-H, 0, .3], [MW, 0, 0], [0, .5, 0]); strip(k, WARM, .5, [-H, 7.66, -4.4], [MW, 0, 0], [0, 0, .24]); });
  hedge(k, -H, H, .45, .32, 1.2, v + 11, .9, 2.6, .9); green(k, -H, H, .6, -.4, 22, 1.5, v + 11); for (const [x, e] of [[-9, 4.6], [-3.4, 5.4], [4.6, 5], [9.6, 4.2]]) sprig(k, (v + round(x)) % 2 ? 5 : 0, x, .4, -1.9, e);
  k.lod(2); quiet(k, () => { k.m(M.Metal, CHAMP); k.box(0, 1.1, .26, MW, .05, .06, { bottom: true, b: 0 }); bench(k, 1, 0, -3.4, PI); person(k, 1.4, -3.3, PI, 'sit', 6, 0); person(k, -6, -3, 1.2, 'walk', 7, 0); });
};
/** 凸出的方盒子，一格格错开 */
const pods = (k: Kit, v: number) => (): void => {
  k.lod(0); quiet(k, () => { for (const f of W3) { const y = f * FH; win(k, -H, y, -.6, MW, FH); for (let i = 0; i < 4; i++) { const out = (i + f) % 2 === 0, x = -H + 3 + i * 6, z = out ? 1.5 : 0, q = 2.75, a = y + .2, b = y + 3.8; k.m(M.Panel, out ? TINT[v] : TINT[(v + 2) % 4]); if (out) { win(k, x - q + .35, a + .35, z - .25, q * 2 - .7, 2.9); for (const [o, A, B] of [[[x - q, a, -.6], [0, 0, z + .6], [0, 3.6, 0]], [[x + q, a, z], [0, 0, -z - .6], [0, 3.6, 0]], [[x - q, b, z], [q * 2, 0, 0], [0, 0, -z - .6]], [[x - q, a, -.6], [q * 2, 0, 0], [0, 0, z + .6]]] as number[][][]) k.quad(o, A, B); for (const [X, Y, w, h] of [[x - q, a, .35, 3.6], [x + q - .35, a, .35, 3.6], [x - q, a, q * 2, .35], [x - q, b - .35, q * 2, .35]]) k.quad([X, Y, z], [w, 0, 0], [0, h, 0]); } else { lip(k, x - 3, x + 3, y - .15, .3, -.6, .5); green(k, x - 2.6, x + 2.6, y + .1, .1, 14, .5, i + f * 3 + v); } } } });
};
/** 深框的方格 */
const grid = (k: Kit, v: number) => (): void => {
  k.lod(0); quiet(k, () => { for (const f of W3) { const y = f * FH; win(k, -H, y, -1.2, MW, FH - .4); k.m(M.Panel, TINT[v]); lip(k, -H, H, y - .4, .55, -1.2, .4); } k.m(M.Panel, TINT[v]); for (let i = 0; i < 8; i++) fin(k, -H + 1.5 + i * 3, .15, SEG - .4, -1.2, .38, .5); });
  k.lod(2); quiet(k, () => { k.m(M.Metal, CHAMP); for (const f of W3) for (let i = 0; i < 8; i++) if ((i * 5 + f * 3) % 4 === 0) k.box(-H + 3 + i * 3 - 1.5 * 1, f * FH + .15, -1.12, 2.4, 3.4, .05, { b: 0 }); });
};
/** 退台上的第一段：两层高的铺面、雨棚、招牌，上面一层是餐厅的露台 */
const SHOPS = ['食堂', '诊所', '餐厅', '图书', '裁缝', '花店', '农场', '小学', '药品', '酒吧', '客房', '健身'];
const shops = (k: Kit, v: number) => (): void => {
  k.lod(0); quiet(k, () => { win(k, -H, .1, -2.4, MW, 6.6); k.m(M.Panel, WHITE); lip(k, -H, H, 6.7, .6, -2.4, 3.2); win(k, -H, 7.3, -2, MW, 4.2); k.m(M.Panel, WHITE); lip(k, -H, H, 11.5, .5, -2, .6); k.m(M.Panel, TINT[(v + 1) % 4]); for (let i = 0; i <= 4; i++) fin(k, -H + .2 + i * 5.9, 0, 6.7, -2.4, -1.6, .5); k.m(M.Panel, WHITE); k.quad([-H, 7.3, 3.1], [MW, 0, 0], [0, .6, 0]); strip(k, WARM, .85, [-H, 6.68, 2.2], [MW, 0, 0], [0, 0, .3]); strip(k, DAY, .4, [-H, 6.72, 3.215], [MW, 0, 0], [0, .16, 0]); });
  hedge(k, -H, H, 7.85, 3.13, .9, v + 2, .6, 1.2, .8); for (const x of [-8, 0, 8]) k.shine(x, 6.2, 1.4, WARM, 26, 15, 1);
  k.lod(1); quiet(k, () => { for (let i = 0; i < 4; i++) { const x = -H + 3.1 + i * 5.9, C = ([[.16, .42, .5], [.62, .3, .16], [.24, .4, .24], [.36, .28, .46]] as RGB[])[(i + v) % 4]; k.m(M.Plain, C); k.box(x, 5.2, -1.7, 4.6, 1, .16, { bottom: true, b: 0 }); k.text(SHOPS[(i + v * 4) % 12], x, 5.42, -1.6, .56, [.95, .95, .92]); k.m(M.Metal, GRAPH); for (const e of [-1, 1]) k.box(x + e * 1.05, .1, -2.3, .08, 2.7, .1, { b: 0 }); k.box(x, 2.8, -2.3, 2.2, .1, .1, { bottom: true, b: 0 }); } });
  k.lod(2); quiet(k, () => { for (const x of [-9, -4, 3, 8.4]) { k.m(M.Metal, CHAMP); k.cyl(x, 0, 1, .32, .74, { n: 12, r1: .3 }); k.m(M.Wood, [.55, .42, .28]); k.cyl(x, .74, 1, .45, .04, { n: 14, bottom: true }); for (const e of [0, 2.1, 4.2]) { k.m(M.Panel, [.8, .78, .72]); k.box(x + cos(e) * .85, 0, 1 + sin(e) * .85, .4, .45, .4, { b: .02 }); } } });
};
/** 每一级顶上的转换层：八米高的大桁架把横撑的力摊开，后面是有树的走廊，下沿是灯带 */
const truss = (k: Kit) => (): void => {
  k.lod(0); quiet(k, () => { win(k, -H, 1, -6, MW, 5.6); k.m(M.Panel, WHITE); lip(k, -H, H, -.4, 1.4, -6, .5); k.box(0, 6.7, -3, MW, 1.3, 7, { bottom: true, b: 0 }); k.m(M.Metal, STEELW); const d = (x0: number, y0: number, x1: number, y1: number): void => { const l = hypot(x1 - x0, y1 - y0), n = [-(y1 - y0) / l * .34, (x1 - x0) / l * .34]; for (const z of [.1]) { k.grid([[[x0 - n[0], y0 - n[1], z], [x1 - n[0], y1 - n[1], z]], [[x0 + n[0], y0 + n[1], z], [x1 + n[0], y1 + n[1], z]]], { crease: 1 }); k.grid([[[x0 + n[0], y0 + n[1], z], [x1 + n[0], y1 + n[1], z]], [[x0 + n[0], y0 + n[1], z - .6], [x1 + n[0], y1 + n[1], z - .6]]], { crease: 1 }); } }; for (const x of [-H, 0]) { d(x, 1, x + 6, 6.7); d(x + 6, 6.7, x + H, 1); } for (const x of [-6, 6]) fin(k, x, 1, 6.7, -.5, .2, .5);
    /* 灯带 */ strip(k, DAY, .95, [-H, -.02, .52], [MW, 0, 0], [0, .42, 0]); strip(k, DAY, .95, [-H, 6.95, .52], [MW, 0, 0], [0, .42, 0]); strip(k, WARM, .7, [-H, 6.68, -4], [MW, 0, 0], [0, 0, .3]); });
  for (const x of [-8, 1.4, 8.6]) sprig(k, 5, x, 1, -3.6, 4.6); k.shine(0, 5.6, -2.6, WARM, 30, 18, 1);
};
/** 退台：十四米宽的花园，铺地、草地、花槽、栏杆。z 从 0（前沿）往里到 -14.3 */
const DW = 100 / 7, deck = (k: Kit, v: number) => (): void => {
  k.lod(0); quiet(k, () => { k.m(M.Tile, STONE); k.quad([-H, .02, 0], [MW, 0, 0], [0, 0, -DW - 5]); k.m(M.Panel, WHITE); lip(k, -H, H, -1.2, 1.7, -.6, .5, true, true); k.quad([H, .02, -.6], [-MW, 0, 0], [0, .48, 0]); }); hedge(k, -H, H, .5, .52, 1, v + 21, .55, 2.2, .7);
  const L: [number, number, number, number][] = v === 0 ? [[-H, -7, 0, -2.2], [4, -7, H, -2.2]] : v === 1 ? [[-9, -8, 9, -3]] : [[-H, -5, -2, -1.6], [2, -8.4, H, -4]]; k.m(M.Leaf, GRASS); for (const [a, b, c, d] of L) { k.m(M.Panel, CREAM); quiet(k, () => k.box((a + c) / 2, 0, (b + d) / 2, c - a, .3, d - b, { b: 0, top: false })); k.m(M.Leaf, GRASS); k.quad([a, .3, d], [c - a, 0, 0], [0, 0, b - d]); green(k, a + .3, c - .3, .3, (b + d) / 2, 30, .35, v * 3 + 1); }
  const P: [number, number, number, number][] = [[[-9, -4.6, 6.4, 0], [-3, -4.4, 5.4, 5], [7, -4.8, 6.8, 1]], [[-6, -5.4, 6.2, 0], [0, -5.6, 5, 3], [6, -5.4, 6.4, 5]], [[-8, -3.2, 5, 5], [6, -6.2, 6.8, 0], [10, -6, 5.2, 2]]][v] as [number, number, number, number][]; for (const [x, z, s, t] of P) tree(k, t, x, .3, z, s, x);
  for (const [x, z] of [[-10, -2.8], [-1.4, -6.4], [3, -2.6], [10.4, -6.4]]) bush(k, x, .3, z, .9, (v + round(abs(x))) % 4); lampPost(k, v ? -11 : 2, 0, -8.6); k.lod(1); bench(k, v ? 0 : 3.4, 0, -9.4, 0); if (v === 1) vending(k, -10.4, 0, -11.2, .6, 1);
  k.lod(2); quiet(k, () => { k.m(M.Metal, CHAMP); k.box(0, 1.12, -.1, MW, .06, .08, { bottom: true, b: 0 }); for (let x = -H + 1; x < H; x += 2) k.box(x, .5, -.1, .05, .62, .05, { b: 0 }); });
};
/** 楼顶花园：四十米深，有水池和凉亭 */
const crownGarden = (k: Kit, v: number) => (): void => {
  k.lod(0); quiet(k, () => { k.m(M.Tile, STONE); k.quad([-H, .02, 0], [MW, 0, 0], [0, 0, -DEEP]); k.m(M.Panel, WHITE); lip(k, -H, H, -1, 1.6, -.6, .5); hedge(k, -H, H, .6, .52, 1, v + 31, .8, 3, .85); k.m(M.Leaf, GRASS); k.quad([-H, .06, -4], [MW, 0, 0], [0, 0, -30]); if (v) { k.m(M.Tile, WHITE); k.box(0, 0, -17, 13, .5, 7, { b: 0 }); k.live(8, () => { k.m(M.Plain, AQUA, .01); k.quad([-6, .52, -14], [12, 0, 0], [0, 0, -6]); }, 0); } else { k.m(M.Panel, WHITE); for (const x of [-4, 4]) for (const z of [-20, -13]) k.cyl(x, 0, z, .2, 3.6, { n: 8 }); k.box(0, 3.6, -16.5, 11, .4, 10, { bottom: true, b: 0 }); } });
  for (const [x, z, s, t] of [[-9, -8, 7, 0], [-10, -26, 8.4, 1], [2, -28, 7.4, 0], [9, -30, 6.6, 3], [9.6, -9, 6.2, 5], [-2, -34, 8, 1]]) tree(k, t, x, .05, z, s, x); lampPost(k, 8, 0, -2.4); bench(k, 3, 0, -3, 0);
};
/** 楼群之间的凹槽：玻璃电梯井、主管道、两侧的窗、两条从顶通到底的灯带 */
const slot = (k: Kit) => (): void => {
  const w = SLOT / 2, D = 16; k.lod(0); quiet(k, () => { k.m(M.Panel, [.5, .53, .55]); k.quad([-w, 0, -D], [SLOT, 0, 0], [0, SEG, 0]); for (const f of W3) { for (const s of [-1, 1]) { k.live(12, () => { k.m(M.Plain, [.5, .52, .54], .9); s < 0 ? k.quad([-w, f * FH, -1], [0, 0, 1 - D], [0, 3.6, 0]) : k.quad([w, f * FH, -D], [0, 0, D - 1], [0, 3.6, 0]); }, 0); k.m(M.Panel, WHITE); s < 0 ? k.quad([-w, f * FH - .4, 0], [0, 0, -D], [0, .4, 0]) : k.quad([w, f * FH - .4, -D], [0, 0, D], [0, .4, 0]); } lip(k, -w, w, f * FH - .2, .3, -D, -D + 2.2); }
    for (const s of [-1, 1]) { k.m(M.Panel, WHITE); k.box(s * (w - .5), 0, -.5, 1, SEG, 1, { b: 0, top: false }); strip(k, DAY, .95, [s * (w - .5) - .28, 0, .02], [.56, 0, 0], [0, SEG, 0]); s < 0 ? strip(k, DAY, .8, [-w + 1.01, 0, -.2], [0, 0, -.5], [0, SEG, 0]) : strip(k, DAY, .8, [w - 1.01, 0, -.7], [0, 0, .5], [0, SEG, 0]); }
    k.m(M.Metal, STEELW); for (const x of [-2.1, 2.1]) for (const z of [-D + 2.4, -D + 6]) k.box(x, 0, z, .22, SEG, .22, { b: 0, top: false }); for (const f of W3) { k.box(0, f * FH, -D + 6, 4.4, .2, .2, { bottom: true, b: 0 }); } for (const [x, c, r] of [[-4.6, [.3, .5, .62], .5], [-3.4, [.66, .34, .2], .5], [3.6, [.55, .58, .58], .42], [4.6, [.72, .68, .5], .34]] as [number, RGB, number][]) { k.m(M.Metal, c); k.pipe([[x, 0, -D + .9], [x, SEG, -D + .9]], r, 8); } });
  k.clear(() => { k.m(M.Plain, [.5, .62, .66]); k.quad([-2.1, 0, -D + 6.05], [4.2, 0, 0], [0, SEG, 0]); });
};
const cab = (k: Kit) => (): void => { k.lod(0); quiet(k, () => { k.m(M.Panel, WHITE); k.box(0, 0, 0, 3.6, .3, 3, { bottom: true, b: 0 }); k.box(0, 3, 0, 3.6, .3, 3, { bottom: true, b: 0 }); strip(k, WARM, .95, [-1.7, 2.98, -1.4], [3.4, 0, 0], [0, 0, 2.8]); strip(k, WARM, .7, [-1.7, .3, -1.4], [3.4, 0, 0], [0, 2.6, 0]); }); };
/** 楼群两端的侧墙 */
const flank = (k: Kit) => (): void => { k.lod(0); quiet(k, () => { for (const f of W3) { win(k, -DEEP / 2, f * FH, -.3, DEEP, 3.5); k.m(M.Panel, WHITE); lip(k, -DEEP / 2, DEEP / 2, f * FH - .5, .5, -.3, .2); } k.m(M.Panel, CREAM); for (let i = 0; i < 6; i++) fin(k, -DEEP / 2 + 1 + i * 7.6, 0, SEG, -.3, .3, .7); }); };
const STY = [homes, waves, fins, loggia, pods, grid], NAME = ['住宅', '波浪', '竖肋', '空中花园', '方盒', '方格'];
/** 一座楼的一级用哪种立面：挨着的不重样 */ const pick = (j: number, i: number, s: number): [number, number] => { const a = (j * 5 + i * 7 + (s > 0 ? 3 : 0)) % 11; return [[0, 1, 2, 0, 4, 1, 5, 0, 2, 4, 3][a], (j * 3 + i + (s > 0 ? 1 : 0)) % 4]; };
/** 面朝中线的坐标系：u 沿 x，w 是离正面多远（往外为正） */
const at = (k: Kit, s: number, x: number, y: number, z: number, fn: () => void): void => k.put(x, y, s * z, s < 0 ? 0 : PI, fn);

export function towers(k: Kit): void {
  k.at('room'); for (const t of TOWERS) for (let i = 0; i < NT; i++) {
    const n6 = i === NT - 1 ? t.top : 6, z = face(i), [st, tint] = pick(t.j, i, t.s); for (let c = 0; c < t.n; c++) { const x = t.x + (c + .5) * MW, y0 = i * TIER;
      for (let m = 0; m < n6; m++) { if (t.s < 0 && i === TB && m === 0 && x > BX0 && x < BX1) continue; /* 街区自己画 */ const sh = m === 0 && i > 0, a = st === 3 || (m === 3 && st !== 0) ? 3 : m === 5 && st === 2 ? 5 : st, v = sh ? (t.j + i + c) % 3 : a === 3 ? tint % 2 : tint; at(k, t.s, x, y0 + m * SEG, z, () => sh ? k.inst(`铺面${v}`, 0, 0, 0, 0, shops(k, v)) : k.inst(`${NAME[a]}${v}`, 0, 0, 0, 0, STY[a](k, v))); }
      if (i < NT - 1) { at(k, t.s, x, y0 + 72, z, () => k.inst('转换层', 0, 0, 0, 0, truss(k))); at(k, t.s, x, y0 + TIER, z, () => { const v = (t.j + c + i) % 3; k.inst(`退台${v}`, 0, 0, 0, 0, deck(k, v)); }); } else at(k, t.s, x, y0 + n6 * SEG, z, () => { const v = (c + t.j) % 2; k.inst(`楼顶花园${v}`, 0, 0, 0, 0, crownGarden(k, v)); }); }
    /* 两端的侧墙 */ for (const [e, X] of [[-1, t.x], [1, t.x + t.n * MW]] as [number, number][]) { const end = abs(X) > XT - 1, high = i === NT - 1; if (!end && !high) continue; for (let m = end ? 0 : 1; m < n6; m++) k.put(X, i * TIER + m * SEG, t.s * (z + DEEP / 2), e * PI / 2, () => k.inst('侧墙', 0, 0, 0, 0, flank(k))); if (end && !high) k.put(X, i * TIER + 72, t.s * (z + DEEP / 2), e * PI / 2, () => { k.at('room'); k.m(M.Panel, WHITE); quiet(k, () => k.quad([-DEEP / 2, -.4, 0], [DEEP, 0, 0], [0, 8.4, 0])); }); }
  }
  for (const [s, x] of SLOTS) { const L = TOWERS.filter(t => t.s === s && (abs(t.x + t.n * MW + SLOT / 2 - x) < 1 || abs(t.x - SLOT / 2 - x) < 1)), top = min(...L.map(t => t.top)), r = rng(round(x) + s * 9); for (let i = 0; i < NT; i++) { const n = i === NT - 1 ? top : 6; for (let m = 0; m < n; m++) at(k, s, x, i * TIER + m * SEG, face(i), () => k.inst('凹槽', 0, 0, 0, 0, slot(k))); if (i < NT - 1) at(k, s, x, i * TIER + 72, face(i), () => k.inst('凹槽转换', 0, 0, 0, 0, () => { k.lod(0); quiet(k, () => { k.m(M.Panel, WHITE); lip(k, -6, 6, -.4, 1.2, -16, .5); k.box(0, 6.9, -7, 12, 1.1, 15, { bottom: true, b: 0 }); strip(k, DAY, .95, [-6, 0, .52], [12, 0, 0], [0, .4, 0]); k.m(M.Panel, [.5, .53, .55]); k.quad([-6, .8, -16], [12, 0, 0], [0, 6.2, 0]); k.m(M.Tile, STONE); k.quad([-6, 8.02, .4], [12, 0, 0], [0, 0, -DW - 1]); }); })); at(k, s, x, i * TIER + 6 + floor(r() * 5) * 12, face(i), () => k.inst('轿厢', 0, 0, -11.8, 0, cab(k))); } }
}

// ───────── 天幕、太阳、肋拱 ─────────
export function sky(k: Kit): void {
  const NX = 60, NZ = 28; k.at('sky'); quiet(k, () => {
    k.live(17, () => { k.m(M.Plain, [.5, .7, .95], .9); k.grid(Array.from({ length: NZ + 1 }, (_, j) => { const t = mix(-1, 1, j / NZ), z = t * ROCK, e = endX(t * .98); return Array.from({ length: NX + 1 }, (_, i): P3 => [mix(-e, e, i / NX), vault(z), z]); }), { crease: 60, flip: false });
      for (const s of [-1, 1]) k.grid([0, .5, 1].map(q => Array.from({ length: NZ + 1 }, (_, j): P3 => { const t = mix(-1, 1, j / NZ), z = t * ROCK; return [s * endX(t * .98), mix(SPRING, vault(z), q), z]; })), { crease: 60, flip: s < 0 }); }, 0);
    /* 太阳灯：一盏二十多米宽的大灯，挂在沿城长的轨道上 */
    k.at('sky'); const [X, Y, Z] = SUN; k.m(M.Metal, STEELW); for (const e of [-7, 7]) k.box(0, vault(Z + e) - 3.4, Z + e, XE * 2 - 40, 1, .8, { bottom: true, b: 0 }); for (let x = -560; x <= 560; x += 40) k.box(x, vault(Z) - 2.8, Z, .8, .7, 15, { bottom: true, b: 0 });
    k.m(M.Metal, GRAPH); k.pose([X, Y + 5, Z], [0, 0, 0], () => k.lathe([[13.6, -4.6], [14.4, -4], [14.6, -1], [12, 2.6], [5, 3.6]], 40, { foot: false, crease: 30 })); k.box(X, Y + 5, Z, 8, 3.4, 17, { bottom: true, b: 0 }); k.m(M.Plain, [1, .95, .86], 1); k.pose([X, Y + .5, Z], [PI, 0, 0], () => k.cyl(0, 0, 0, 13.6, .1, { n: 40 }));
  });
  /* 外面：分块的肋拱，肋脚压在两面楼的顶端，再外面是喷了混凝土的岩面 */
  k.at('rib'); quiet(k, () => { const n = 40; k.shell(() => { k.m(M.Concrete, [.6, .6, .57]); k.grid(Array.from({ length: n + 1 }, (_, j) => { const t = mix(-1, 1, j / n), z = t * ROCK, e = endX(t * .98) + 4; return Array.from({ length: 31 }, (_, i): P3 => [mix(-e, e, i / 30), vault(z, 12), z * 1.03]); }), { crease: 60, flip: true }); });
    for (let x = -540; x <= 540; x += 45) k.inst('肋拱', x, 0, 0, 0, () => { k.lod(0); const N = 22; for (let j = 0; j < N; j++) { const a = mix(-ROCK, ROCK, j / N), b = mix(-ROCK, ROCK, (j + 1) / N), P = (z: number, d: number, e: number): P3 => [e, vault(z, d), z * (1 + d / 400)]; k.m(M.Concrete, j % 2 ? [.7, .7, .67] : [.64, .64, .61]); for (const e of [-1, 1]) { k.grid([[P(a, 2, e * 2.4), P(b, 2, e * 2.4)], [P(a, 12, e * 2.4), P(b, 12, e * 2.4)]], { crease: 1, flip: e > 0 }); } k.grid([[P(a, 2, -2.4), P(b, 2, -2.4)], [P(a, 2, 2.4), P(b, 2, 2.4)]], { crease: 1, flip: true }); k.grid([[P(a, 13, -3), P(b, 13, -3)], [P(a, 13, 3), P(b, 13, 3)]], { crease: 1 }); } }); });
  /* 楼顶后面到起拱线：衬砌、肋脚、送风口 */
  k.at('room'); for (const s of [-1, 1]) for (let x = -528; x <= 528; x += MW) k.put(x, (NT - 1) * TIER + 24, s * (ROCK - .4), s < 0 ? 0 : PI, () => k.inst('衬砌', 0, 0, 0, 0, () => { k.lod(0); quiet(k, () => { const h = SPRING - (NT - 1) * TIER - 24; k.m(M.Panel, [.7, .78, .85]); k.quad([-H, 0, 0], [MW, 0, 0], [0, h, 0]); k.m(M.Panel, WHITE); for (const X of [-H + 1.4, H - 1.4]) fin(k, X, 0, h, 0, 2.6, 2.4); k.box(0, h - 3, 1.4, MW, 3, 2.8, { bottom: true, b: 0 }); strip(k, DAY, .9, [-H, h - 2, 2.82], [MW, 0, 0], [0, .6, 0]); k.m(M.Metal, GRAPH); for (let i = 0; i < 5; i++) k.box(0, h - 14 + i * 1.6, .3, 13, .9, .5, { bottom: true, b: 0 }); }); }));
}

// ───────── 两头的端墙：一头进风一头出风，中间夹着喷淋降温的水幕 ─────────
/** 这一处墙上有没有管道口或落地窗 */ const HOLE = (e: number, y: number, z: number, m = 0): boolean => LINES.some(l => hypot(z - l.z, y - lineY(l)) < TR + 1.4 + m) || e < 0 && abs(z) < 32 + m && y > YR - 11 - m && y < YR + 7 + m;
const fan = (k: Kit) => (): void => { k.lod(0); quiet(k, () => { k.pose([0, 0, 0], [PI / 2, 0, 0], () => { k.m(M.Panel, WHITE); k.lathe([[8.6, -.2], [10.6, .4], [10.8, 1.6], [9.9, 2.4], [9, 1.9], [8.8, .2]], 24, { foot: false, crease: 40 }); k.m(M.Plain, [.05, .055, .06]); k.cyl(0, .02, 0, 8.9, .06, { n: 24 }); k.m(M.Metal, STEELW); k.cyl(0, .1, 0, 1.7, 1.9, { n: 14, r1: 1 }); k.m(M.Metal, [.6, .63, .64]); for (let i = 0; i < 9; i++) k.pose([0, .9, 0], [0, i / 9 * TAU, 0], () => k.pose([5, 0, 0], [.62, 0, 0], () => k.box(0, 0, 0, 6.6, .12, 2.5, { bottom: true, b: 0 }))); }); strip(k, DAY, .85, [-11.4, -11.6, .3], [22.8, 0, 0], [0, .4, 0]); }); };
export function ends(k: Kit): void {
  for (const e of [-1, 1]) for (let i = 0; i < NT; i++) {
    const w = i === NT - 1 ? TOPW : face(i), y0 = i * TIER, y1 = i === NT - 1 ? SPRING : y0 + TIER, X = (z: number): number => e * endX(z / w), N = max(20, round(w / 6)), P = (z: number, y: number): P3 => [X(z), y, z]; k.at('room'); quiet(k, () => {
      const rows = round((y1 - y0) / 8), R = (j: number): number => mix(y0, y1, j / rows); for (let j = 0; j < rows; j++) for (let q = 0; q < N; q++) { k.m(M.Panel, (j * 7 + q * 5 + i) % 6 === 0 ? [.6, .65, .67] : (j + q * 3) % 5 === 0 ? [.84, .86, .85] : [.75, .78, .79]); const a = mix(-w, w, q / N), b = mix(-w, w, (q + 1) / N); if (HOLE(e, (R(j) + R(j + 1)) / 2, (a + b) / 2, 1)) continue; k.grid([[P(a, R(j)), P(b, R(j))], [P(a, R(j + 1)), P(b, R(j + 1))]], { crease: 60, flip: e < 0 }); }
      /* 检修走道 */ if (i) { k.m(M.Panel, WHITE); for (let q = 0; q < N; q++) { const a = mix(-w, w, q / N), b = mix(-w, w, (q + 1) / N), I = (z: number, y: number, d: number): P3 => [X(z) - e * d, y, z]; if (HOLE(e, y0, (a + b) / 2)) continue; k.grid([[I(a, y0 + .3, 0), I(b, y0 + .3, 0)], [I(a, y0 + .3, 3.4), I(b, y0 + .3, 3.4)]], { crease: 1, flip: e > 0 }); k.grid([[I(a, y0 - .6, 3.4), I(b, y0 - .6, 3.4)], [I(a, y0 + 1.2, 3.4), I(b, y0 + 1.2, 3.4)]], { crease: 1, flip: e < 0 }); k.grid([[I(a, y0 - .6, 0), I(b, y0 - .6, 0)], [I(a, y0 - .6, 3.4), I(b, y0 - .6, 3.4)]], { crease: 1, flip: e < 0 }); } }
    });
    const n = floor(w * 2 / 25); for (let c = 0; c < n; c++) for (let r = 0; r < 3; r++) { const z = (c - (n - 1) / 2) * 25, y = y0 + 14.5 + r * 25.4, wet = c === floor(n / 4) || c === n - 1 - floor(n / 4); if (wet || HOLE(e, y, z, 11) || y + 12 > SPRING) continue; k.put(X(z) - e * .4, y, z, -e * (PI / 2 + Math.atan(120 * z / (w * w))), () => k.inst('大风机', 0, 0, 0, 0, fan(k))); }
    /* 水幕：从每级走道下沿落到下一级的水槽 */ if (i < NT - 1) for (const c of [floor(n / 4), n - 1 - floor(n / 4)]) { const z = (c - (n - 1) / 2) * 25; if (HOLE(e, y0 + 40, z, 14) || HOLE(e, y1, z, 12)) continue; k.at('room'); quiet(k, () => { k.live(8, () => { k.m(M.Plain, [.34, .47, .5], .035); const g = (a: number, y: number, d: number): P3 => [X(a) - e * d, y, a]; k.grid([1, .66, .33, 0].map((t, j) => [z - 9, z - 3, z + 3, z + 9].map(a => g(a, mix(y0 + 1, y1 - 1, t), 2.4 + j * .5))), { crease: 60, flip: e > 0 }); }, .4); k.m(M.Panel, WHITE); k.box(X(z) - e * 3, y0 + .3, z, 5, 1.4, 21, { b: 0 }); }); }
  }
}

// ───────── 城底：换热的水池、六座聚变堆、送热水的竖管 ─────────
export function abyss(k: Kit): void {
  const w = face(0); k.at('room'); quiet(k, () => {
    k.live(8, () => { k.m(M.Plain, [.1, .26, .3], .012); k.grid(Array.from({ length: 9 }, (_, j) => { const z = mix(-w + 7, w - 7, j / 8), e = endX(z / w) - 5; return Array.from({ length: 31 }, (_, i): P3 => [mix(-e, e, i / 30), .4, z]); }), { flip: true, crease: 60 }); }, 0);
    k.m(M.Concrete, CON); k.floor(0, 0, XE * 2, w * 2, -.6, true, 40); for (const s of [-1, 1]) { k.box(0, -.6, s * (w - 3.5), XT * 2, 2.4, 7, { b: 0 }); k.m(M.Metal, STEELW); T.rail(k, [[-XT, 1.8, s * (w - 7)], [XT, 1.8, s * (w - 7)]], 1.1, STEELW); k.m(M.Concrete, CON); }
  });
  for (const x of [-460, -300, -150, 150, 300, 460]) k.inst('城底聚变堆', x, 0, 0, 0, () => {
    k.lod(0); k.m(M.Concrete, CON); k.cyl(0, -.6, 0, 27, 3, { n: 40 }); k.m(M.Panel, WHITE); k.pose([0, 2.4, 0], [0, 0, 0], () => k.lathe([[20, 0], [21, 1.5], [21, 9], [19, 14], [14, 18], [6, 20.4], [.01, 21]], 48, { foot: false, crease: 34 })); quiet(k, () => { k.m(M.Plain, [.5, .86, 1], .95); k.lathe([[21.1, 7.4], [21.1, 8.6]], 48, { foot: false }); k.lathe([[14.2, 20.3], [13.4, 20.7]], 48, { foot: false }); k.m(M.Metal, STEELW); for (let i = 0; i < 12; i++) k.pose([0, 0, 0], [0, i / 12 * TAU, 0], () => { k.box(22.4, 2.4, 0, 1.6, 10, 1.2, { b: 0 }); k.pipe([[22, 12, 0], [17.4, 18.4, 0], [9, 23, 0]], .55, 8); }); for (const [a, c] of [[.3, [.66, .34, .2]], [2.8, [.3, .5, .62]], [3.5, [.66, .34, .2]], [5.9, [.3, .5, .62]]] as [number, RGB][]) { k.m(M.Metal, c); k.pipe([[cos(a) * 20, 6, sin(a) * 20], [cos(a) * 30, 6, sin(a) * 30], [cos(a) * 30, 6, sin(a) > 0 ? 84 : -84]], 1.5, 10); } }); for (const a of [0, 1.57, 3.14, 4.71]) k.shine(cos(a) * 25, 11, sin(a) * 25, [.55, .88, 1], 220, 60);
  });
  for (const s of [-1, 1]) for (let x = -510; x <= 510; x += 60) k.inst('换热器排', x, 1.8, s * (w - 3.6), s > 0 ? PI : 0, () => { k.lod(0); quiet(k, () => { k.m(M.Metal, [.42, .52, .56]); for (let i = 0; i < 5; i++) k.box(-16 + i * 8, 0, 0, 5, 4.4, 3, { b: 0 }); k.m(M.Metal, [.66, .34, .2]); k.pipe([[-22, 5.2, -.8], [22, 5.2, -.8]], .6, 8); k.m(M.Metal, [.3, .5, .62]); k.pipe([[-22, 5.2, .8], [22, 5.2, .8]], .6, 8); }); k.shine(0, 7, 2, WARM, 60, 26); });
}

// ───────── 人 ─────────
export function people(k: Kit): void {
  const r = rng(987), P: P3[] = [], G: P3[] = []; for (let i = 1; i < NT; i++) for (const s of [-1, 1]) for (let q = 0; q < 9; q++) { const x = mix(-520, 520, r()), z = s * (face(i - 1) + 9.5 + r() * 2.4); (q ? P : G).push([x, i * TIER + .02, z]); }
  k.at('room', 1); folk(k, P, 987, LIVE); k.when = LIVE; k.lod(1); for (const [x, y, z] of G) gardener(k, x, y, z, r() * 6); for (let i = 0; i < 10; i++) { const [x, y, z] = P[i * 7]; dog(k, x + .9, y, z + .3, r() * 6, i); }
  /* 关了门以后，只剩园艺机器人还在干活（推测） */ k.when = SHUT; for (const [x, y, z] of G.slice(0, 8)) gardener(k, x, y, z, r() * 6);
  /* 起事那几天：退台上设了路障 */ k.when = WAR; k.lod(1); for (const [i, s, x] of [[5, -1, -250], [5, 1, 120], [4, -1, 300], [6, 1, -120], [6, -1, 40]] as [number, number, number][]) for (let q = 0; q < 5; q++) quiet(k, () => k.inst('路障', x + (q % 2) * .5, i * TIER, s * (face(i - 1) + 2 + q * 2.6), PI / 2, () => { k.m(M.Metal, [.4, .1, .09]); k.box(0, 0, 0, 2.3, 1.1, .4, { b: .03 }); k.m(M.Plain, [.9, .9, .88]); k.quad([-1, .5, .21], [2, 0, 0], [0, .2, 0]); }));
  k.when = undefined;
}
void DUCT; void RISE; void CROWN; void ball;
