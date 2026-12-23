// 地下能源储备的剖面：合金大厅脚下的山体里，一层层洞库存着固态的氢、氧、氯，最底下是从海边引来海水的管道和电解车间（176、447、502、951 章，转述）。
// 五层洞库从上往下一层比一层深、往南退出来，从南边斜着看能同时看到每一层。层数、罐数和尺寸是推测。
import { COL, Pen, blend, pick, seeded, type C3, type Out } from './kit.ts';
import { RIM, WALL, tiers } from './plan.ts';
import { section } from './rock.ts';
import { lampPost, person, truck } from './town.ts';

/** 挖开的盒子：x0,y0,z0,x1,y1,z1。把整片山坡连同坡上的房子和幕墙切掉一块，从谷里望过去正好看见每一层 */
export const BOX: [number, number, number, number, number, number] = [1190, 316, -1190, 1770, RIM + 24, -424];
const [X0, , ZB, X1, , ZF] = BOX, W = X1 - X0;
/** 每层：地面海拔、净高、前沿（朝谷一侧）、进深。前沿上方留二十多米厚的岩层，所以越往下越靠近谷底 */
export const DECKS: { y: number; h: number; z1: number; d: number; name: string }[] = [
  { y: 690, h: 74, z1: -962, d: 228, name: '低温机房' }, { y: 604, h: 72, z1: -899, d: 200, name: '固态氢' }, { y: 518, h: 72, z1: -796, d: 200, name: '固态氧' }, { y: 432, h: 72, z1: -694, d: 200, name: '固态氯' }, { y: 320, h: 98, z1: -589, d: 330, name: '海水电解' },
];
/** 剖面两侧断面的顶边：阶地和塬面 */
const crest = (z: number) => -z > WALL ? RIM : tiers(-z) - 1.6;
const frost = blend(COL.ceramic, COL.alloy, .35, .9), con = blend(COL.concrete, COL.graphite, .15, .82), steel = blend(COL.graphite, COL.alloy, .35);
/** 立式低温罐：保温外壳、环箍、色带、顶部阀组、爬梯 */
function silo(p: Pen, x: number, y: number, z: number, R: number, H: number, band: C3, k: number, fine: boolean) {
  const m = p.m, n = fine ? 26 : 16; p.mat('metal', 'concrete', blend(frost, COL.concrete, (k * .37) % .3), { seed: k * 13 % 255, wear: .3 }); m.tube(x, y + 5, z, R, y + H - 7, R, n, false); m.tube(x, y + H - 7, z, R, y + H, R * .42, n); p.mat('metal', 'concrete', steel, { seed: 6, wear: .5 }); m.tube(x, y + 1, z, R * .72, y + 5, R, n, false); for (const h of [.18, .4, .62, .84]) m.tube(x, y + 5 + (H - 12) * h, z, R + .55, y + 6 + (H - 12) * h, R + .55, n);
  p.mat('metal', 'concrete_worn', band, { seed: 60, wear: .45 }); m.tube(x, y + 5 + (H - 12) * .46, z, R + .2, y + 5 + (H - 12) * .56, R + .2, n, false); if (!fine) return; p.mat('metal', 'rust', steel, { wear: .5, seed: 9 }); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; m.bar([x + Math.cos(a) * R * .9, y, z + Math.sin(a) * R * .9], [x + Math.cos(a) * R, y + 7, z + Math.sin(a) * R], 1.1); }
  m.tube(x, y + H, z, 1.6, y + H + 3, 1.4, 10); m.limb([[x, y + H + 2, z], [x, y + H + 4.5, z], [x, y + H + 4.5, z - R - 3]], [.7, .7, .7], 8); const lx = x + R * .7, lz = z + R * .75; for (const e of [-.4, .4]) m.bar([lx + e, y, lz + .4], [lx + e, y + H - 6, lz + .4], .09); for (let h = 1; h < H - 6; h += 1.6) m.bar([lx - .4, y + h, lz + .4], [lx + .4, y + h, lz + .4], .06);
}
/** 露天平台上的东西：成堆的货柜、停着的卡车、阀门站、沿边的管排、小吊机 */
function clutter(p: Pen, r: () => number, z0: number, z1: number, y: number, n: number) {
  const m = p.m; for (let i = 0; i < n; i++) { const x = X0 + 24 + (i + .2 + r() * .6) * (W - 48) / n, z = z0 + r() * (z1 - z0), q = r(); if (Math.abs(x - X0 - W / 2) < 16) continue;
    if (q < .42) { const a = r() < .5; for (let j = 0, e = 2 + Math.floor(r() * 5); j < e; j++) for (let f = 0, g = 1 + Math.floor(r() * 3); f < g; f++) { p.mat('metal', 'corrugated', blend(pick(r, [COL.vaultBlue, COL.rust, COL.olive, COL.alloy, COL.hazard]), COL.graphite, .15 + r() * .35), { seed: r() * 255, wear: .75 }); const d = (j - e / 2) * 2.7; m.box(x + (a ? 0 : d), y + f * 2.6, z + (a ? d : 0), a ? 6.1 : 1.22, y + f * 2.6 + 2.55, a ? 1.22 : 6.1); } }
    else if (q < .66) { p.at(x, y, z, r() < .5 ? 1 : -1, r() * .3 - .15); truck(p, 0, 0, r); p.at(0, 0, 0); }
    else if (q < .86) { p.mat('shop', 'concrete_panel', blend(con, COL.alloy, .2), { seed: i, wear: .7, lit: 1 }); m.box(x, y, z, 5, y + 4.2, 3.2); p.mat('metal', 'rust', steel, { wear: .6, seed: i }); for (const e of [-3, 0, 3]) { p.pipe([x + e, y, z + 5.5], [x + e, y + 2.2, z + 5.5], .45, 10); m.limb([[x + e, y + 2.2, z + 5.5], [x + e, y + 2.2, z + 3.2]], [.45, .45], 10); m.tube(x + e, y + 2.6, z + 5.5, .8, y + 2.75, .8, 12); } }
    else { p.mat('plain', 'rust', blend(COL.hazard, COL.rust, .3), { wear: .7, seed: i }); for (const e of [-7, 7]) for (const f of [-3, 3]) m.bar([x + e, y, z + f], [x + e, y + 11, z + f * .4], .5); m.box(x, y + 11, z, 8.5, y + 12.2, 1.6, { bottom: true }); m.bar([x + 2, y + 11, z], [x + 2, y + 5, z], .12); m.box(x + 2, y + 4.2, z, .7, y + 5, .5, { bottom: true }); } }
  p.mat('metal', 'concrete_worn', blend(COL.alloy, COL.vaultBlue, .25), { seed: 40, wear: .6 }); for (const e of [0, 1.6, 3]) p.pipe([X0 + 3, y + 1.4, z0 + e], [X1 - 3, y + 1.4, z0 + e], .55, 8); p.mat('plain', 'rust', steel, { wear: .7 }); for (let x = X0 + 10; x < X1; x += 14) m.box(x, y, z0 + 1.5, .25, y + .9, 2.2);
}
export function energy(o: Out, k: number) {
  const D = DECKS[k], p = new Pen(o), m = p.m, r = seeded('能源储备', k), { y, h, d, z1 } = D, Z0 = z1 - d, zb = Z0 + 3; p.at(0, 0, 0);
  // 楼板：厚混凝土板，前沿露出断面和工字梁
  p.mat('plain', 'concrete_worn', con, { seed: k * 7, wear: .7 }); for (let x = X0; x < X1 - 1; x += W / 10) for (let z = Z0; z < z1 - 1; z += d / Math.ceil(d / 30)) { p.mat('plain', 'concrete_worn', blend(con, COL.graphite, r() * .15), { seed: r() * 255, wear: .75 }); m.flat(x, z, x + W / 10, z + d / Math.ceil(d / 30), y); }
  // 顶盖：十几米厚的混凝土，外沿露出来的一段铺成平台
  const roof = y + h, th = k ? 14 : RIM - .4 - roof, back = k ? DECKS[k - 1].z1 - 2 : ZB; p.mat('plain', 'concrete_worn', blend(con, COL.graphite, .3), { wear: .8, soot: .3 }); m.flat(X0, Z0, X1, z1, roof, .5, true); for (let x = X0; x < X1 - 1; x += W / 20) { p.mat('bigwall', 'concrete_worn', blend(con, COL.sand, r() * .2), { seed: r() * 255, wear: .8 }); m.wall(x + W / 20, z1, x, z1, roof, roof + th); p.mat('plain', 'concrete_worn', blend(con, COL.graphite, r() * .15), { seed: r() * 255, wear: .8 }); m.flat(x, back, x + W / 20, z1, roof + th); }
  p.mat('plain', 'rust', blend(COL.hazard, COL.graphite, .5), { wear: .6 }); p.rail(X0 + 1, X1 - 1, z1 - .4, roof + th, 3); p.mat('metal', 'rust', steel, { wear: .7 }); m.box((X0 + X1) / 2, roof - 2.6, z1 - 1.4, W / 2 - 1, roof, 1.2, { bottom: true });
  if (k > 0) for (let i = 0; i < 9; i++) { p.at(X0 + 34 + i * 64, roof + th, z1 - 5); lampPost(p, 0, 0, true, r, 1, 7); p.at(0, 0, 0); }
  // 平台上的货柜、卡车、阀门站和检修用的龙门架
  if (k > 0) { const z0 = back + 8, z2 = z1 - 10, top = roof + th; clutter(p, r, z0, z2, top, 16); }
  if (k === 4) { clutter(p, r, z1 + 14, ZF - 12, y, 30); p.mat('plain', 'concrete_worn', con, { seed: 77, wear: .8 }); for (let x = X0; x < X1 - 1; x += W / 10) for (let z = z1; z < ZF - 1; z += (ZF - z1) / 5) { p.mat('plain', 'concrete_worn', blend(con, COL.graphite, r() * .2), { seed: r() * 255, wear: .85 }); m.flat(x, z, x + W / 10, z + (ZF - z1) / 5, y); } p.mat('bigwall', 'concrete_worn', con, { seed: 78, wear: .9 }); m.wall(X1, ZF, X0, ZF, y - 26, y); section(o, X0, ZB, ZF, y - 6, crest, 1); section(o, X1, ZB, ZF, y - 6, crest, -1); }
  // 后墙：衬砌、竖肋、每跨一道拱；两侧端墙留给坑壁的岩层
  p.mat('bigwall', 'concrete_worn', blend(con, COL.sand, .1), { seed: 33 + k, wear: .8 }); m.wall(X1, zb, X0, zb, y, y + h); const bay = W / 14; for (let i = 0; i <= 14; i++) { const x = X0 + i * bay; p.mat('bigwall', 'concrete', con, { seed: i, wear: .6 }); m.box(x, y, zb + 2, 1.8, y + h, 2.4); for (let z = zb + 55; z < z1 - 4; z += 56) { m.box(x, y, z, 1.7, y + h, 1.7); } p.mat('metal', 'rust', steel, { wear: .6, seed: i }); m.box(x, y + h - 3.4, (Z0 + z1) / 2, .5, y + h - .2, d / 2 - 1, { bottom: true }); m.box(x, y + h - 3.6, (Z0 + z1) / 2, 1.3, y + h - 3.2, d / 2 - 1, { bottom: true }); }
  // 顶灯、前沿走道和栏杆
  for (let i = 0; i < 14; i++) for (let z = Z0 + 24; z < z1; z += 52) { const x = X0 + (i + .5) * bay; p.mat('lamp', 'concrete', COL.ceramic, { lit: 1 }); m.box(x, y + h - 4.6, z, 2.4, y + h - 4.2, .7, { bottom: true }); p.lamp(x, y + h - 4.8, z, 9, true, 26, h - 4.9); }
  if (k < 4) { p.mat('plain', 'rust', blend(COL.hazard, COL.graphite, .5), { wear: .6 }); p.rail(X0 + 1, X1 - 1, z1 - .5, y, 3); p.mat('plain', 'concrete_worn', COL.hazard, { wear: .85 }); m.flat(X0, z1 - 2.2, X1, z1 - 1.4, y + .05); }
  const band: C3 = [COL.alloy, blend(COL.vaultBlue, COL.ceramic, .15), blend(COL.ceramic, COL.alloy, .1, 1), blend(COL.olive, COL.hazard, .45), COL.vaultBlue][k];
  if (k > 0 && k < 4) { const R = 15.5, rows = Math.floor((d - 30) / 44), n = 13; for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { if (i === 6) continue; const x = X0 + (i + 1) * bay, z = z1 - 24 - j * 44; silo(p, x, y, z, R, h - 14, band, i + j * 20 + k * 50, j === 0); }
    // 汇流管：罐顶一排、罐脚一排
    p.mat('metal', 'concrete', blend(band, COL.alloy, .5), { seed: 14, wear: .4 }); for (let j = 0; j < rows; j++) { const z = z1 - 24 - j * 44 - 18.5; p.pipe([X0 + 2, y + h - 9.5, z], [X1 - 2, y + h - 9.5, z], 1.3, 10); if (!j) p.pipe([X0 + 2, y + 2, z1 - 6.5], [X1 - 2, y + 2, z1 - 6.5], .9, 10); }
    for (let i = 0; i < 18; i++) person(p, X0 + 10 + r() * (W - 20), y, z1 - 3.4 - r() * 1.8, r); }
  if (k === 0) { // 低温机房：压缩机组和冷凝塔
    for (let i = 0; i < 13; i++) { if (i === 6) continue; const x = X0 + (i + 1) * bay; p.mat('metal', 'concrete', blend(frost, COL.vaultBlue, r() * .25), { seed: i * 11, wear: .4 }); m.limb([[x - 13, y + 9, Z0 + 38], [x - 11, y + 9, Z0 + 38], [x + 11, y + 9, Z0 + 38], [x + 13, y + 9, Z0 + 38]], [3, 7, 7, 3], 18, true); p.mat('metal', 'rust', steel, { wear: .6 }); m.box(x, y, Z0 + 38, 12, y + 3, 6); m.tube(x - 6, y + 14, Z0 + 38, 2, y + h - 6, 2, 10); m.tube(x + 7, y, Z0 + 18, 6, y + 40, 6, 16); p.mat('shop', 'corrugated', blend(COL.concrete, COL.alloy, .4), { seed: i, wear: .5, lit: 1 }); m.box(x + 1, y, Z0 + 52, 4, y + 4, 2.4); }
    p.mat('metal', 'concrete', blend(COL.vaultBlue, COL.ceramic, .3), { seed: 4, wear: .3 }); for (const e of [22, 27, 33]) p.pipe([X0 + 2, y + e, Z0 + 10], [X1 - 2, y + e, Z0 + 10], 1.7, 12); }
  if (k === 4) { // 海水干管和电解槽
    const sea = blend(COL.vaultBlue, COL.concrete, .35, .85); for (const [i, z] of [Z0 + 26, Z0 + 56, Z0 + 86].entries()) { p.mat('metal', 'concrete_worn', blend(sea, COL.rust, i * .12), { seed: 20 + i, wear: .7 }); p.pipe([X0 - 6, y + 13, z], [X1 + 6, y + 13, z], 11, 28); p.mat('metal', 'rust', steel, { seed: i, wear: .7 }); for (let x = X0 + 12; x < X1; x += 24) { m.limb([[x - 1, y + 13, z], [x + 1, y + 13, z]], [12.1, 12.1], 28, true); m.box(x, y, z, 2, y + 3.4, 9); } }
    for (let j = 0; j < 4; j++) for (let i = 0; i < 24; i++) { const x = X0 + 22 + i * 23, z = Z0 + 130 + j * 48; if (Math.abs(x - X0 - W / 2) < 14) continue; p.mat('metal', 'concrete', blend(COL.alloy, COL.graphite, .3 + r() * .2), { seed: i + j * 30, wear: .5 }); m.box(x, y + 1.4, z, 7.5, y + 9, 15, { bottom: true }); p.mat('plain', 'corrugated', blend(COL.graphite, COL.alloy, .3), { wear: .5 }); for (let q = -12; q <= 12; q += 4) m.box(x, y + 9, z + q, 7, y + 10.6, 1.2); p.mat('glow', 'concrete', COL.vaultBlue, { lit: .6, green: 0, seed: i * 7 }); m.box(x - 7.6, y + 5, z, .1, y + 5.5, 11); p.mat('metal', 'concrete', pick(r, [blend(COL.vaultBlue, COL.ceramic, .3), frost]), { wear: .4 }); m.limb([[x, y + 10, z - 12], [x, y + 18, z - 12], [x, y + 18, z - 23]], [.8, .8, .8], 8); }
    p.mat('metal', 'concrete', frost, { wear: .4, seed: 3 }); for (let j = 0; j < 4; j++) p.pipe([X0 + 2, y + 18, Z0 + 107 + j * 48], [X1 - 2, y + 18, Z0 + 107 + j * 48], 2, 12); for (let i = 0; i < 40; i++) person(p, X0 + 8 + r() * (W - 16), y, Z0 + 108 + r() * 210, r); for (let i = 0; i < 8; i++) { p.at(X0 + 40 + i * 70, y, z1 + 60); lampPost(p, 0, 0, true, r, -1, 9); p.at(0, 0, 0); } }
  // 贯通各层的竖井：升降机、主输送立管、旋梯
  const cx = X0 + W / 2, cz = Z0 + 26; p.mat('curtain', 'concrete', steel, { seed: 2, wear: .1, lit: 1 }); if (k > -1) m.box(cx, y, cz, 8, y + h + 14, 8, { top: false }); p.mat('metal', 'concrete', frost, { wear: .4, seed: 8 }); for (const e of [-17, 17]) p.pipe([cx + e, y, cz], [cx + e, y + h + 14, cz], 3.4, 16); p.mat('plain', 'rust', steel, { wear: .6 }); const n = 26; for (let i = 0; i < n; i++) { const a = i / n * 25.13, b = (i + 1) / n * 25.13, H = h + 14; m.bar([cx + Math.cos(a) * 12.5, y + H * i / n, cz + Math.sin(a) * 12.5], [cx + Math.cos(b) * 12.5, y + H * (i + 1) / n, cz + Math.sin(b) * 12.5], 1.4, .2); }
}
/** 标注：每层的名字放在前沿中间 */
export const TAGS = DECKS.map(q => ({ name: q.name, at: [X0 + W * .5, q.y + q.h * .5, q.z1] as [number, number, number] }));
