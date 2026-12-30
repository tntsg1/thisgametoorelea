// 拉格朗日点空间站。外形和地图上是同一份（src/space/lagrange.ts），这里换一支画笔；剖开看的是中轴箱体，剖切面从南边一排造船舱的正中切过去。
// 写到的：机房在空间站最深处，门前是一座空旷的舱室和一段漆黑的走廊，天花板是几米厚的合金穹顶，被从上面熔穿（1049、1050）；售货区（1049）；造船区和 U 型港（1051）。
// 其余舱室（零件车间、仓库、武备库、住人的舱、生态园、指挥中心、反应堆、泊位）和各处的位置、大小都是推测。共用的巨舱零件在 arkin.ts。
// 局部坐标：x 朝东，y 向上，剖切面 z=0（世界 z=470），舱往 z<0 深。
import { ALL, ARK, arsenal, bridge, cargo, core, decks, eco, edge, factory, flats, homes, lobby, midOnly, port, reactor, shellOf, sleep, type Hall, type Hold, type Win } from './arkin.ts';
import type { B, P2, V3 } from './geo.ts';
import type { Lamp } from '../types.ts';
import { HULL } from './ships.ts';
import type { Model } from './skin.ts';
import { ARM, BAYS, PARTS as N, SPINE, hull, station, type Brush, type Glow, type Tone } from '../../space/lagrange.ts';

const CUT = BAYS[1][1], D = 392, TONE: Record<Tone, [string, number]> = { armor: ['black', 1], plate: ['black2', 1], steel: ['frame', 1], dark: ['dark', 1], deep: ['deep', 1], warn: ['ochre', 1], white: ['white', 1] }, LIGHT: Record<Glow, string> = { warm: 'lwarm', cool: 'lcool', red: 'lred', hot: 'lhot', blue: 'lcool' };
/** 图鉴的画笔。least：比这更细的杆件和更小的方块不画 */
export const pen = (b: B, least: number): Brush => {
  let t: [string, number] = TONE.armor, k = 1; const mat = () => b.m(t[0], t[1] * k), poly = (p: V3[], n: V3) => { const v = p.map(q => b.vert(q, n)), a = p[0], c = p[1], d = p[2], u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], s = (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2]; for (let i = 1; i + 1 < v.length; i++) if (s > 0) b.tri(v[0], v[i], v[i + 1]); else b.tri(v[0], v[i + 1], v[i]); };
  return {
    tone(x, i = 0) { t = TONE[x]; k = .88 + (i * 7 % 5) * .06; },
    box(x, y, z, a, h, c) { const q = [a, h, c].sort((e, f) => f - e); if (q[1] * 2 < least) return; mat().slab([x, y, z], [a * 2, h * 2, c * 2]); },
    bar(p, q, w) { if (w < least * .8) return; mat().stick(p, q, w * .62, 4); },
    face(p, n) { mat(); poly(p, n); },
    lamp(x, y, z, a, h, c, g, l = .7) { if (l < .02 || Math.max(a, h, c) * 2 < least) return; b.m(LIGHT[g]).slab([x, y, z], [a * 2, h * 2, c * 2]); },
    glow(p, n, g, l) { if (l < .02 || Math.max(Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]), Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1], p[2][2] - p[1][2])) < least) return; b.m(LIGHT[g]); poly(p, n); },
  };
};
const make = (b: B) => { for (let i = 0; i < N; i++) station(pen(b, i === 4 ? 9 : 16), i, 1, 'new'); hull(pen(b, 12), 1, .62); };

// ───────── 内部 ─────────
const on = (w: Win, x: number, y: number) => x >= w.x0 && x < w.x1 && y >= w.y0 && y < w.y1;
/** 画一座共用的舱时换掉几种材质 */ const swap = (b: B, to: Record<string, string>, fn: () => void) => { const m = b.m; b.m = function (this: B, n: string, k?: number | V3, q?: number) { return m.call(this, to[n] ?? n, k, q); }; try { fn(); } finally { b.m = m; } };
/** 机房：计算核心和一圈圈机柜用共用的那一座；这里加上厚穹顶和烧穿的洞，铁水淌到地上 */
const servers: Hall = (b, f, w, h) => { swap(b, { ark: 'ark3' }, () => core(b, f, w, h)); const x = h.x0 + (h.x1 - h.x0) * .72, H = h.y1 - h.y0, at = (dx: number, y: number, z: number, fn: () => void) => { if (on(w, x + dx, y)) b.at([x + dx, y, z], 0, fn); };
  if (w === ALL) { b.m('ark2').lathe([[0, 0], [70, 0], [92, 8], [92, 16], [0, 16]].map(q => [q[0], q[1]]), { at: [x, h.y1 - 16, -4], seg: 40 }); b.m('hollow').lathe([[0, -1], [19, -1], [23, 0], [0, 0]], { at: [x, h.y1 - 16, -4], seg: 26 }); b.m('melt').lathe([[19, -2.4], [24, -2], [25, 0], [19, 0]], { at: [x, h.y1 - 16, -4], loop: true, seg: 26 }); b.m('melt').lathe([[0, 0], [30, 0], [17, 3], [6, 8], [0, 9]], { at: [x + 3, h.y0, -8], seg: 22 }); b.m('hollow').lathe([[30, 0], [46, 0], [34, 2.4], [28, 2]], { at: [x + 3, h.y0, -8], loop: true, seg: 22 }); }
  for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 17 + (i % 3) * 2, L = i % 4 === 0 ? H - 40 : 12 + (i * 37 % 60); at(Math.cos(a) * r, h.y1 - 18, -4 + Math.sin(a) * r * .8, () => { b.m('melt').stick([0, 0, 0], [0, -L, 0], i % 4 ? .7 : 1.3, 5); }); }
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 34 + (i * 53 % 60); at(Math.cos(a) * r, h.y0 + 2, -30 + Math.sin(a) * r * .4, () => b.at([0, 0, 0], [i, i * 1.7, i * .6], () => { b.m(i % 3 ? 'ark3' : 'ark2').slab([0, 0, 0], [6 + i % 5 * 2, 2.4, 4 + i % 4]); })); } };
/** 机房前的舱室：什么都没有的一座大舱，灯灭着，只剩掩体、翻倒的货箱；西墙上一道门通着走廊 */
const waiting: Hall = (b, f, w, h) => { swap(b, { seam: 'hollow' }, () => shellOf(b, w, h, { g: 260, wall: 'ark3', floor: 'ark2', k: [.62, .66, .72], lines: [-60, -250] })); const at = (x: number, y: number, z: number, fn: () => void) => { if (on(w, x, y)) b.at([x, y, z], 0, fn); };
  for (let i = 0; i < 30; i++) { const x = h.x0 + 40 + (i * 0.6180339 % 1) * (h.x1 - h.x0 - 80), z = -22 - (i * 0.3247 % 1) * 260; at(x, h.y0 + 3, z, () => b.at([0, 0, 0], [0, i * 1.3, i % 5 ? 0 : .5], () => { if (i % 3) { b.m(i % 2 ? 'ark2' : 'arkw').slab([0, 2, 0], [15, 10, 7]); b.m('ark3').slab([0, 7.4, 0], [15.6, .8, 7.6]); } else { b.m('ark').slab([0, 1, 0], [18, 8, 2.4]).slab([0, 5, 2.4], [18, 1.2, 5]); } })); }
  if (w === ALL) { b.m('ark2'); for (const s of [-1, 1]) b.slab([h.x0 + 8, h.y0 + 11, s * 9 - 14], [16, 22, 4]); b.slab([h.x0 + 8, h.y0 + 23, -14], [16, 4, 22]); b.m('lred').slab([h.x0 + 16.6, h.y0 + 25, -14], [1, 1.6, 14]); b.m('hollow').slab([h.x0 + 1, h.y0 + 9, -14], [3, 18, 14]); }
  midOnly(b, w, () => { for (let i = 0; i < 12; i++) at(h.x0 + 60 + i * 56, h.y0 + 1, -4, () => { b.m('ark3').slab([0, .6, 0], [4, 1.2, 4]); }); }); };
const hold = (x0: number, x1: number, y0: number, y1: number): Hold => ({ x0, x1, y0, y1, ring: (_, i = 0) => [[x0 + i, 0], [x0 + i, -D + i], [x1 - i, -D + i], [x1 - i, 0]] });
interface Room { name: string; x0: number; x1: number; y0: number; y1: number; fn: Hall; ch?: number }
const TOP = SPINE.b - 34;
export const HALLS: Room[] = [
  { name: '泊位', x0: -6440, x1: -5560, y0: 20, y1: TOP, fn: port }, { name: '远洋货仓', x0: -6440, x1: -5560, y0: -TOP, y1: -20, fn: cargo },
  { name: '反应堆', x0: -5520, x1: -4560, y0: -TOP, y1: TOP, fn: reactor },
  { name: '主控服务器机房', x0: -4520, x1: -3360, y0: -330, y1: 330, fn: servers, ch: 1050 },
  { name: '指挥中心', x0: -3320, x1: -2560, y0: 140, y1: TOP, fn: bridge }, { name: '机房前的舱室', x0: -3320, x1: -2560, y0: -110, y1: 100, fn: waiting, ch: 1050 }, { name: '备件仓库', x0: -3320, x1: -2560, y0: -TOP, y1: -150, fn: cargo },
  { name: '生态园', x0: -2520, x1: -1960, y0: 20, y1: TOP, fn: eco }, { name: '休眠舱', x0: -2520, x1: -1960, y0: -TOP, y1: -20, fn: sleep },
  { name: '住人的舱', x0: -1920, x1: -960, y0: -TOP, y1: TOP, fn: homes },
  { name: '售货区', x0: -920, x1: -120, y0: 20, y1: TOP, fn: lobby, ch: 1049 }, { name: '武备库', x0: -920, x1: -120, y0: -TOP, y1: -20, fn: arsenal },
  { name: '零件车间', x0: -80, x1: 672, y0: 20, y1: TOP, fn: factory }, { name: '材料仓库', x0: -80, x1: 672, y0: -TOP, y1: -20, fn: cargo },
];
interface Deck { x0: number; x1: number; y0: number; y1: number; kinds: string[]; small: [number, number, number, number][] }
const wide = (x0: number, x1: number, y0: number, y1: number, kinds: string[]): Deck => ({ x0, x1, y0, y1, kinds, small: [[(x0 + x1) / 2 - 76, (x0 + x1) / 2 + 76, y0, y1]] }), tall = (x0: number, x1: number, kinds: string[], y0 = -TOP, y1 = TOP): Deck => ({ x0, x1, y0, y1, kinds, small: [[x0, x1, y0 > -15 ? y0 : -15, y0 > -15 ? y0 + 30 : 15]] });
const DECKS: Deck[] = [
  wide(-6440, -5560, -15.5, 15.5, ['locker store brief store', 'mess galley berth berth', 'pumps dcs stairs pumps']), wide(-3320, -2560, 104, 136, ['cabin brief cabin cabin', 'ctl radio dcs ctl', 'mess galley cabin book']), wide(-3320, -2560, -146, -114, ['server elec server dcs', 'arms locker arms store', 'pumps elec stairs pumps']), wide(-2520, -1960, -15.5, 15.5, ['lab cold lab lab', 'pumps pumps elec pumps', 'ward med wash ward']), wide(-920, -120, -15.5, 15.5, ['tea food wear book', 'store cold store shop', 'arms brief arms locker']), wide(-80, 672, -15.5, 15.5, ['shop shop store shop', 'ctl elec dcs shop', 'locker wash mess galley']),
  wide(-4520, -3360, 336, TOP, ['server elec server dcs', 'elec pumps store elec', 'ctl dcs server radio', 'stairs store pumps shop']), wide(-4520, -3360, -TOP, -336, ['pumps pumps elec pumps', 'server elec dcs elec', 'store cold store shop']),
  tall(-5556, -5524, ['locker brief', 'pumps elec', 'stairs store', 'dcs ctl']), tall(-4556, -4524, ['ctl dcs', 'elec pumps', 'stairs store', 'server elec']), tall(-3356, -3324, ['server elec', 'dcs ctl', 'stairs store'], -86), tall(-2556, -2524, ['cabin cabin', 'stairs mess', 'berth berth', 'elec pumps']), tall(-1956, -1924, ['flat mess', 'ward med', 'stairs food', 'class book']), tall(-956, -924, ['tea food', 'wear book', 'flat flat', 'stairs gym']), tall(-116, -84, ['shop store', 'locker wash', 'stairs elec', 'mess galley']),
];
const build = () => {
  const H = HALLS.map(p => hold(p.x0, p.x1, p.y0, p.y1)), run = (d: Deck, b: B, f: boolean, w: Win) => decks(b, f, w, d.x0, d.x1, d.y0, d.y1, d.kinds, { cw: 7.6, d: 8.6, far: d.y1 - d.y0 > 200 ? 4 : 1 });
  /** 机房门前那段走廊 */
  const hallway = (b: B) => { b.m('ark3').slab([-3340, -111.4, -14], [44, 2.8, 30]).slab([-3340, -90, -14], [44, 2.8, 30]).slab([-3340, -100, -28], [44, 20, 2.4]); b.m('lred'); for (let i = 0; i < 4; i++) b.slab([-3355 + i * 10, -109.6, -26.4], [6, .5, .4]); };
  interface Q { lo: V3; hi: V3; px: number; run: (b: B, w: Win) => void } const T: Q[] = [], add = (x0: number, x1: number, y0: number, y1: number, px: number, z: number, fn: Q['run']) => { T.push({ lo: [x0, y0, z], hi: [x1, y1, 2], px, run: fn }); };
  const cut = (a: number, b: number, s: number) => { const n = Math.max(1, Math.round((b - a) / s)); return Array.from({ length: n }, (_, i) => [a + (b - a) * i / n, a + (b - a) * (i + 1) / n] as const); };
  HALLS.forEach((p, i) => { const h = H[i]; for (const [y0, y1] of cut(p.y0 - 2, p.y1 + 2, 330)) for (const [x0, x1] of cut(p.x0 - 2, p.x1 + 2, 330)) add(x0, x1, y0, y1, .5, -400, (b, w) => { b.sift = [6, 210]; p.fn(b, false, w, h); }); });
  HALLS.forEach((p, i) => { const h = H[i]; for (const [y0, y1] of cut(p.y0 - 2, p.y1 + 2, 140)) for (const [x0, x1] of cut(p.x0 - 2, p.x1 + 2, 215)) add(x0, x1, y0, y1, 4.5, -400, (b, w) => { b.sift = [.4, 6]; p.fn(b, false, w, h); p.fn(b, true, w, h); if (y0 < p.y0) { b.sift = [.02, 40]; edge(b, w, h.x0 + 4, h.x1 - 4, p.y0); } }); });
  const room = (x0: number, x1: number, y0: number, y1: number, fn: (b: B, f: boolean, w: Win) => void) => add(x0, x1, y0, y1, 9, -14, (b, w) => { b.sift = [.3, 160]; fn(b, false, w); }), small = (x0: number, x1: number, y0: number, y1: number, fn: (b: B, f: boolean, w: Win) => void) => add(x0, x1, y0, y1, 22, -14, (b, w) => { b.sift = [.004, .3]; fn(b, false, w); b.sift = [.004, 160]; fn(b, true, w); });
  for (const d of DECKS) { const fn = (b: B, f: boolean, w: Win) => run(d, b, f, w); const thick = d.x1 - d.x0 > 300 && d.y1 - d.y0 > 100; /* 机房上下的设备层又长又高，切小一点 */ for (const [y0, y1] of cut(d.y0, d.y1, thick ? 56 : 138)) for (const [x0, x1] of cut(d.x0, d.x1, thick ? 128 : 160)) room(x0, x1, y0, y1, fn); for (const [a, c, e, g] of d.small) for (const [y0, y1] of cut(e, g, 15)) for (const [x0, x1] of cut(a, c, 40)) small(x0, x1, y0, y1, fn); }
  { const i = HALLS.findIndex(p => p.fn === homes), p = HALLS[i], h = H[i], fn = (b: B, f: boolean, w: Win) => flats(b, f, w, h); for (const [e, g] of [[p.x0, p.x0 + 68], [p.x1 - 68, p.x1]]) { for (const [y0, y1] of cut(p.y0, p.y1, 138)) room(e, g, y0, y1, fn); for (const [y0, y1] of cut(-60, 60, 24)) small(e, g, y0, y1, fn); } }
  const inner: NonNullable<Model['inner']> = { tol: 2.2, make(b) { b.at([0, 0, CUT], 0, () => { b.sift = [260, 1e12]; HALLS.forEach((p, i) => { p.fn(b, false, ALL, H[i]); if (p.fn === homes) flats(b, false, ALL, H[i]); }); b.sift = [160, 1e12]; for (const d of DECKS) run(d, b, false, ALL); b.sift = undefined; hallway(b); }); }, fine: { tiles: T.map(({ lo, hi, px }) => ({ lo: [lo[0], lo[1], lo[2] + CUT] as V3, hi: [hi[0], hi[1], hi[2] + CUT] as V3, px })), px: .5, tol: .06, near: { tiles: 6, tris: 135000 }, make(b, i) { const q = T[i]; b.tol = q.px > 15 ? .012 : q.px > 6 ? .04 : q.px > 2 ? .09 : .5; b.at([0, 0, CUT], 0, () => q.run(b, { x0: q.lo[0], x1: q.hi[0], y0: q.lo[1], y1: q.hi[1] })); } } };
  const L = (name: string, p: string, at: V3, color: string, r: number, k: number): Lamp => { const q = HALLS.find(h => h.name === p)!; return { name, at: [at[0], at[1], at[2] + CUT], color, r, k, lo: [q.x0 - 2, q.y0 - 2, CUT - D - 8], hi: [q.x1 + 2, q.y1 + 4, CUT + 6] }; };
  const lamps: Lamp[] = [L('泊位顶灯', '泊位', [-6000, 520, -20], '#eef2f4', 620, 1), L('反应堆', '反应堆', [-5040, 0, 10], '#ffb0d4', 700, 1.1), L('机柜的冷光', '主控服务器机房', [-3940, 0, 10], '#7fb8f0', 640, 1), L('铁水', '主控服务器机房', [-3685, -200, 6], '#ff8a3a', 420, 1.2), L('星图', '指挥中心', [-2940, 330, 6], '#9cc8ff', 420, 1), L('人造太阳', '生态园', [-2240, 500, -50], '#fff0d0', 560, 1.4), L('天光柱', '住人的舱', [-1440, 40, -8], '#ffe8c4', 760, 1.3), L('车间顶灯', '零件车间', [296, 520, -26], '#e8eef2', 620, 1)];
  return { inner, lamps };
};
const IN = build(), mid = (n: string): V3 => { const p = HALLS.find(h => h.name === n)!; return [(p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, CUT - 1]; }, size = (n: string) => { const p = HALLS.find(h => h.name === n)!; return Math.min(p.x1 - p.x0, (p.y1 - p.y0) * 1.5) * .5; };
const model: Model = {
  tol: 3, float: true, view: [32, 16, 1], cut: [0, 0, -1, CUT], inner: IN.inner, lights: IN.lamps, glow: { lo: [-6480, -600, CUT - D - 10], hi: [3000, 600, CUT + 4], h: [34, 30, 26], reach: 260, level: 1.5 },
  mats: { ...HULL, ...ARK, black: ['ceramic', { color: '#24292e', rough: .42, wear: .1, chip: .03, dust: .05, size: 160, cap: '#4a4f52' }], black2: ['ceramic', { color: '#3b4349', rough: .46, wear: .1, chip: .03, dust: .06, size: 160, cap: '#5a6063' }], frame: ['steel', { color: '#7b858a', rough: .42, chip: .04, metal: .4, size: 120, cap: '#8c918f' }], dark: ['steel', { color: '#2c3236', rough: .5, chip: .04, metal: .4, dust: .06, size: 120, cap: '#565b5d' }], deep: ['plastic', { color: '#0f1214', rough: .9, chip: 0, dust: 0, cap: '#33383b' }], hollow: ['plastic', { color: '#07090a', rough: .95, chip: 0, dust: 0 }], ochre: ['paint', { color: '#a8812c', rough: .5, chip: .08, dust: .06, size: 60 }], white: ['ceramic', { color: '#a9b1b1', rough: .42, wear: .1, chip: .03, dust: .08, size: 120, cap: '#c2c4be' }],
    lwarm: ['lamp', { color: '#ffd9a2', glow: 1.3 }], lcool: ['lamp', { color: '#cfe4f4', glow: 1.3 }], lred: ['lamp', { color: '#e0453a', glow: 1.6 }], lhot: ['lamp', { color: '#ff8a3a', glow: 1.4 }] },
  make,
  rows: [['位置', '离地球约 150 万公里，推测在 L1、L2 点附近', 798], ['性质', '配着点防御系统的造船厂，没有鱼雷发射器', 1049], ['外壳', '漆黑的陶钢，等离子束只烧出拳头大的疤', 1049], ['武装', '磁轨炮装在舱室外侧，打完收进冷却槽', 1049], ['大小', '比猎户号还大，远看像一道山脉', 1049], ['造船', '方正的区块沿固定轨道送到站外的 U 型港拼装', 1051], ['停产', '最后一名员工一个半世纪以前去世', 1049], ['复工', '猎户号送来四万个集装箱，恢复造船', 1061], ['造过的船', '猎户号、“真理”号', 1074], ['全长', '24 公里', undefined, true], ['中轴箱体', '长 9.5 公里，截面 1,880 × 1,180 米', undefined, true], ['港里的船', '造到一半的“真理”号', undefined, true]],
  parts: [{ name: 'U 型港', at: [8200, ARM.b, ARM.z], dir: [0, 1, .4], ch: 1051 }, { name: '造船区', at: [3040, 290, 900], dir: [1, .2, .3], ch: 1051 }, { name: '悬吊', at: [6900, 1160, 300], dir: [0, 1, 0], ch: 1051 }, { name: '钢骨架', at: [-3900, 900, 4600], dir: [0, .2, 1], ch: 1049 }, { name: '朝地球的外壳', at: [-3900, -3300, 3300], dir: [0, -.6, .8], guess: true }, { name: '散热翼', at: [-10900, 200, 2600], dir: [0, 1, 0], guess: true }, { name: '相控雷达', at: [-8300, 2700, 620], dir: [0, 1, 0], guess: true },
    { name: '造船舱：未完工的船壳和机械臂', at: [1850, 290, CUT - 1], inner: true, r: 420, ch: 1051 }, { name: '机房门前的走廊', at: [-3340, -100, CUT - 1], inner: true, r: 60, ch: 1050 }, { name: '熔穿的穹顶', at: [-3685, 300, CUT - 1], inner: true, r: 130, ch: 1050 }, ...HALLS.map(h => ({ name: h.name, at: mid(h.name), inner: true as const, r: size(h.name), ...(h.ch ? { ch: h.ch } : { guess: true as const }) })), { name: '中层甲板', at: [-520, 0, CUT - 1], inner: true, r: 34, guess: true }],
};
export const lagrange: Record<string, Model> = { x_lagrange: model };
