// 两套能源小件的内部：“河马”便携式聚变反应堆（184、397）、聚变电池与燃料棒（164、322、742）。
// 原文只写到河马有两代、各装在哪里，以及燃料棒用氦三、电池是冷聚变；里面的零件全部是推测。
import { Convex, TAU, type B, type V3 } from './geo.ts';
import type { Model } from './skin.ts';
import { INP } from './pangin.ts';
import { L3, Y, Z } from './workkit.ts';

/** 回转壳：两条轮廓之间的一层，沿 z */
const ringz = (b: B, m: string, r0: number, r1: number, z0: number, z1: number, seg = 48, k = 1) => b.m(m, k).lathe(L3([[r0, z0], [r1, z0], [r1, z1], [r0, z1]]), { dir: Z, loop: true, seg });
const S2 = [-1, 1] as const;

// ───────── “河马” ─────────
/** 剖切面：过两台机器的轴线，向后倒 30 度，从斜上方看进去 */
export const HY = [.239, .329] as const, HZ = [.010, .010 - .09 / Math.sqrt(3)] as const;
export const CUTH: [number, number, number, number] = [0, -.5, -Math.sqrt(3) / 2, .5 * HY[0] + Math.sqrt(3) / 2 * HZ[0]];
/** 机芯外壳：空心的 */
export const hippoCore = (b: B, R: number, h: number) => b.m('gun').lathe(L3([[R * .60, -h * .80], [R * .70, -h * .5, R * .06], [R * .70, h * .5, R * .06], [R * .60, h * .80], [R * .54, h * .80], [R * .64, h * .5], [R * .64, -h * .5], [R * .54, -h * .80]]), { dir: Z, loop: true, seg: 56 });
/** 机芯里面。局部坐标：z 是轴线，剖切面是 y=0，留 y<0 */
export const hippoIn = (b: B, R: number, L: number, n: number) => { const h = L / 2; b.at([0, 0, 0], [0, 0, Math.PI / 3], () => {
  // 屏蔽层和里面的轴向冷却管、一节节的锂包层、第一壁
  ringz(b, 'shield', R * .575, R * .635, -h * .50, h * .50); const N = 10; for (let i = 0; i < N; i++) { const z0 = -h * .5 + h * i / N, z1 = z0 + h / N; ringz(b, 'mod', R * .555, R * .568, z0 + h * .004, z1 - h * .004, 40); ringz(b, 'icool', R * .485, R * .552, z0 + h * .008, z1 - h * .008, 40, i & 1 ? .85 : 1.1); }
  b.m('tung').lathe(L3([[R * .28, -h * .735], [R * .30, -h * .605], [R * .455, -h * .545], [R * .455, h * .545], [R * .30, h * .605], [R * .28, h * .735], [R * .30, h * .735], [R * .32, h * .600], [R * .475, h * .55], [R * .475, -h * .55], [R * .32, -h * .600], [R * .30, -h * .735]]), { dir: Z, loop: true, seg: 48 }); for (let i = 1; i < 12; i++) b.m('mod', .8).ring([0, 0, -h * .56 + h * 1.12 * i / 12], Z, R * .455, R * .006, 40, 4);
  for (const s of S2) b.m(s > 0 ? 'ired' : 'iblue').tube([[s * R * .605, -R * .015, -h * .52], [s * R * .605, -R * .015, h * .52]], R * .018, { n: 2, seg: 8 });
  // 等离子体：中间粗两头细，两条射流通到能量转换器
  const pl = (r: number, k: number) => ({ p: [[0, 0, -h * k], [0, 0, 0], [0, 0, h * k]] as V3[], r: (t: number) => R * r * Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** .6 + R * .004 }); for (const [m, r, k] of [['pglass', .40, .62], ['pglass', .29, .56], ['pmid', .18, .50], ['pcore', .085, .44]] as const) { const q = pl(r, k); b.m(m).tube(q.p, q.r, { n: 26, seg: 24 }); } for (const s of S2) b.m('pglass').cyl([0, 0, s * h * .50], [0, 0, s * h * .80], R * .06, R * .12, 0, 18);
  // 两端的磁镜线圈，外面一层瓷套
  for (const s of S2) { ringz(b, 'iwhite', R * .33, R * .52, s * h * .67 - h * .055, s * h * .67 + h * .055, 40); }
  // 磁体：每个线圈切面上看得到一圈圈超导带；磁镜线圈也一样
  for (const x of S2) { for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * h * 1.06 / n; for (let j = 0; j < 7; j++) b.m('wjack', .7 + (j & 1) * .5).slab([x * R * (.722 + j * .020), R * .001, z], [R * .009, R * .012, h * .17]); } for (const s of S2) for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) b.m('icu').cyl([x * R * (.365 + i * .040), R * .01, s * h * .67 + (j - 1) * h * .032], [x * R * (.365 + i * .040), -R * .05, s * h * .67 + (j - 1) * h * .032], R * .014, R * .014, 0, 8); }
  // 直接能量转换器：一级比一级小的铜环，瓷环隔开；外圈是抽气泵
  for (const s of S2) for (let i = 0; i < 4; i++) { const z = s * h * (.755 + i * .038); ringz(b, 'icu', R * (.16 + i * .015), R * (.47 - i * .02), z - h * .006, z + h * .006, 40); ringz(b, 'iwhite', R * (.47 - i * .02), R * .53, z - h * .012, z + h * .012, 40); }
  // 输出端：汇流盘、控制板、三根铜柱
  ringz(b, 'icu', R * .10, R * .60, h * .895, h * .905, 40); b.m('igreen').cyl([0, 0, h * .930], [0, 0, h * .938], R * .68, R * .68, 0, 40); for (let i = 0; i < 16; i++) { const a = Math.PI + (i + .5) / 16 * Math.PI, r = R * (.30 + (i % 3) * .14); b.m(['idark', 'iblue', 'isteel', 'idark'][i % 4]!).box([Math.cos(a) * r, Math.sin(a) * r, h * .925], [R * .07, R * .06, h * .02], 0); } for (const x of [-.26, 0, .26]) b.at([0, 0, 0], [0, 0, -Math.PI / 3], () => b.m('ibrass').cyl([x * R, -R * .02, h * .90], [x * R, -R * .02, h * 1.06], R * .035, R * .035, 0, 12));
  // 燃料端：阀块、弹丸注入管、进出水的集管
  b.m('ialu').box([0, -R * .12, -h * .945], [R * .52, R * .24, h * .05], R * .01); b.m('isteel').cyl([0, -R * .03, -h * .92], [0, -R * .03, -h * .77], R * .035, R * .02, 0, 12); b.m('haz').pipe([0, -R * .03, -h * .90], [0, -R * .03, -h * .87], R * .055, R * .03, 0, 16); for (const x of S2) { b.m(x > 0 ? 'ired' : 'iblue').tube([[x * R * .605, -R * .015, -h * .52], [x * R * .60, -R * .03, -h * .80], [x * R * .50, -R * .10, -h * .90], [x * R * .30, -R * .16, -h * .93]], R * .028, { n: 14, seg: 9 }); b.m('ibrass').cyl([x * R * .16, -R * .02, -h * .97], [x * R * .16, -R * .02, -h * .92], R * .04, R * .04, 0, 10); }
}); };
const up: V3 = [0, .5, .87];
export const ROOMSH: Model['parts'] = [
  { name: '等离子体', at: [.34, HY[1], HZ[1]], dir: up, inner: true, r: .20, guess: true }, { name: '锂包层和第一壁', at: [.24, HY[1] - .045, HZ[1] + .078], dir: [-.2, -.7, 1], inner: true, r: .12, guess: true }, { name: '超导带线圈', at: [.42, HY[1] + .068, HZ[1] - .118], dir: [.1, 1, .2], inner: true, r: .10, guess: true }, { name: '磁镜线圈', at: [.115, HY[1] + .036, HZ[1] - .063], dir: [-.2, 1, .3], inner: true, r: .10, guess: true }, { name: '直接能量转换器', at: [.62, HY[1] - .03, HZ[1] + .05], dir: [.4, -.4, 1], inner: true, r: .12, guess: true }, { name: '燃料注入阀块', at: [-.71, HY[0] - .008, HZ[0] + .01], dir: [-.6, -.3, 1], inner: true, r: .10, guess: true }, { name: '一代机芯', at: [-.52, HY[0], HZ[0]], dir: [-.2, .8, 1], inner: true, r: .15, guess: true },
];

// ───────── 聚变电池与燃料棒 ─────────
export const FZ = .42, CUTF: [number, number, number, number] = [0, 0, -1, FZ];
/** 冷聚变电池里面，轴沿 z。level 是剩余电量，电解液跟着降 */
const cellIn = (b: B, L: number, r: number, level: number) => {
  ringz(b, 'insul', r * .72, r * .82, L * .10, L * .90, 40); const n = 16; for (let i = 0; i < n; i++) { const z = L * (.12 + .76 * i / n); ringz(b, i & 1 ? 'icu' : 'idark', r * .585, r * .715, z + L * .002, z + L * .76 / n - L * .002, 36); }
  ringz(b, 'iwhite', r * .545, r * .58, L * .10, L * .90, 36); const top = L * (.13 + .70 * level); b.m('cliq').lathe(L3([[r * .22, L * .12], [r * .54, L * .12], [r * .54, top], [r * .22, top]]), { dir: Z, loop: true, seg: 36 });
  b.m('ialu').cyl([0, 0, L * .09], [0, 0, L * .91], r * .10, r * .10, 0, 18); for (let i = 0; i < 9; i++) { const z = L * (.15 + i * .082); b.m(z < top ? 'cglow' : 'idark').lathe(L3([[r * .10, z], [r * .20, z + L * .008], [r * .20, z + L * .056], [r * .10, z + L * .064]]), { dir: Z, seg: 24 }); }
  // 两端：瓷座、控制板、触点弹簧、泄压片
  for (const [z, s] of [[L * .09, -1], [L * .91, 1]] as const) { b.m('iwhite').cyl([0, 0, z - L * .008], [0, 0, z + L * .008], r * .82, r * .82, 0, 36); b.m('igreen').cyl([0, 0, z + s * L * .018], [0, 0, z + s * L * .024], r * .70, r * .70, 0, 30); for (let k = 0; k < 3; k++) b.m('isteel').ring([0, 0, z + s * L * (.030 + k * .009)], Z, r * .20, r * .030, 24, 6); for (const x of S2) b.m('icell').box([x * r * .48, -r * .14, z + s * L * .034], [r * .20, r * .22, L * .022], 0); }
};
/** 氦三燃料棒里面：一粒粒氦三胶囊、压紧弹簧、两头的隔热块 */
const rodIn = (b: B, L: number, r: number) => { const z0 = r * 5.2, z1 = L - r * 7.6, n = 20, d = (z1 - z0) / n; ringz(b, 'iwhite', r * .70, r * .77, r * 3.6, L - r * 3.6, 30); for (let i = 0; i < n; i++) { const a = z0 + d * i, e = a + d * .94; b.m('mod').lathe(L3([[0, a], [r * .66, a, r * .12], [r * .66, e, r * .12], [0, e], [0, e - r * .10], [r * .56, e - r * .10, r * .10], [r * .56, a + r * .10, r * .10], [0, a + r * .10]]), { dir: Z, loop: true, seg: 26 }); b.m('he3', .8 + (i % 3) * .2).cyl([0, 0, a + r * .16], [0, 0, e - r * .16], r * .50, r * .50, r * .08, 22); } b.m('ired').cyl([0, 0, r * 3.7], [0, 0, z0 - r * .1], r * .68, r * .68, 0, 26); b.m('ired').cyl([0, 0, z1 + r * .1], [0, 0, z1 + r * .8], r * .68, r * .68, 0, 26); const k = 84; b.m('isteel').tube(Array.from({ length: k + 1 }, (_, i) => { const a = i / k * TAU * 7; return [Math.cos(a) * r * .50, Math.sin(a) * r * .50, z1 + r * .95 + (r * 3.0) * i / k] as V3; }), r * .085, { n: k, seg: 6, smooth: false }); };
/** 用平板围成的空心外壳 */
export const shellOf = (b: B, C: Convex, m: string, t: number, bv = 0) => { for (const q of C.plates(() => t, 0)) if (!q.empty) b.m(m).conv(q, bv); };
/** 固态氢电池：储氢块、加热棒、散热片、右边一叠燃料电池。o 是底面中心 */
const brickIn = (b: B) => {
  const y0 = .012, z = -.004; b.m('hsol').box([-.036, .070, z], [.108, .096, .062], .003); for (let i = 0; i < 8; i++) b.m('ialu').slab([-.036, .030 + i * .0115, z + .001], [.116, .0018, .068]); for (const x of [-.066, -.036, -.006]) { b.m('ired').cyl([x, .016, .020], [x, .126, .020], .0032, .0032, 0, 10); b.m('ibrass').cyl([x, .126, .020], [x, .134, .020], .0045, .0045, 0, 8); } b.m('icu').tube([[-.074, .130, .020], [.004, .130, .020], [.020, .124, .020], [.024, .112, .020]], .0026, { n: 14, seg: 8 });
  for (let i = 0; i < 14; i++) b.m(['icool', 'ialu', 'idark', 'ialu'][i % 4]!).slab([.034 + i * .0044, .064, z + .001], [.0034, .078, .060]); for (const y of [.022, .106]) b.m('iframe').box([.063, y, z], [.068, .006, .066], .001); for (const x of [.03, .07]) b.m('ibrass').cyl([x, .108, .010], [x, .150, .010], .003, .003, 0, 8); b.m('igreen').box([.063, .124, z], [.056, .0016, .050], 0); for (let i = 0; i < 6; i++) b.m(i & 1 ? 'idark' : 'icell').box([.042 + i * .0085, .127, .010 - (i % 2) * .016], [.006, .005, .009], 0); b.m('isteel').cyl([-.060, .126, .020], [-.060, .150, .020], .0045, .0045, 0, 10); void y0;
};
/** 核动力电池：两粒发热的陶瓷芯、石墨壳、热电偶、气凝胶。底面中心为原点，轴向上 */
const canIn = (b: B) => b.aim([0, 0, 0], Y, () => { ringz(b, 'iwhite', .036, .0465, .006, .094, 36); ringz(b, 'idark', .012, .019, .016, .084, 30); for (const z of [.018, .051]) { b.m('pucore').cyl([0, 0, z], [0, 0, z + .031], .0108, .0108, .001, 22); } for (let i = 0; i < 6; i++) for (let j = 0; j < 9; j++) b.at([0, 0, 0], [0, 0, Math.PI / 2 * 0 + j * TAU / 16 + .001], () => b.m((i + j) & 1 ? 'icu' : 'isteel').slab([.0277, 0, .020 + i * .012], [.0165, .0040, .0085])); b.m('idark').cyl([0, 0, .006], [0, 0, .015], .035, .035, 0, 30).cyl([0, 0, .085], [0, 0, .094], .035, .035, 0, 30); b.m('igreen').cyl([0, 0, .100], [0, 0, .102], .038, .038, 0, 30); b.m('icu').cyl([0, 0, .094], [0, 0, .118], .004, .004, 0, 10); });
/** 充电座里：三副线圈、弹簧触点、一块电路板 */
const dockIn = (b: B) => { b.m('igreen').box([0, .0085, -.02], [.54, .0018, .10], 0); for (let i = 0; i < 3; i++) { const x = -.18 + i * .18; for (let k = 0; k < 4; k++) b.m('icu').ring([x, .019 + k * .0055, -.01], Y, .030, .0026, 30, 6); b.m('idark').cyl([x, .010, -.01], [x, .042, -.01], .020, .020, 0, 24); b.m('isteel').cyl([x, .036, -.01], [x, .052, -.01], .006, .006, 0, 12); for (let k = 0; k < 4; k++) b.m(k & 1 ? 'icell' : 'idark').box([x + .055 + k * .017, .0145, -.02], [.012, .010, .018], .0006); } for (const x of [-.27, .27]) b.m('ibrass').box([x, .014, -.02], [.012, .010, .02], 0); };
export const RACK = { x: -.52, y: .345 };
/** 检测架上的燃料棒、三只立着的电池、躺着的一只、固态氢、核动力电池，全在剖切面上 */
export const fusionIn = (b: B) => { b.at([RACK.x, RACK.y, FZ], [0, Math.PI / 2, 0], () => rodIn(b, 1.04, .026)); for (let i = 0; i < 3; i++) b.aim([-.15 + i * .18, .050, FZ], Y, () => cellIn(b, .23, .050, [.95, .6, .3][i]!)); b.at([-.66, .0525, FZ], [0, Math.PI / 2, 0], () => cellIn(b, .23, .050, .85)); b.at([.50, 0, .40], 0, () => brickIn(b)); b.at([.70, 0, FZ], 0, () => canIn(b)); b.at([.03, 0, .43], 0, () => dockIn(b)); };
export const INF: Model['mats'] = { shield: INP.shield!, mod: INP.mod!, tung: INP.tung!, wjack: INP.wjack!, pglass: INP.pglass!, pmid: INP.pmid!, pcore: INP.pcore! };
export const INC: Model['mats'] = { mod: INP.mod!, cliq: ['plastic', { color: '#2f8f9c', rough: .1, chip: 0, dust: 0, cap: '#4fb4be' }], cglow: ['lamp', { color: '#9fe8ff', glow: 1.0, cap: '#bff2ff' }], he3: ['lamp', { color: '#b48cff', glow: .8, cap: '#cdb4ff' }], hsol: ['plastic', { color: '#a9c8dc', rough: .35, chip: 0, dust: 0, cap: '#cfe3ee' }], pucore: ['lamp', { color: '#ff7a30', glow: 1.3, cap: '#ff9a55' }] };
const f: V3 = [0, .3, 1];
export const ROOMSC: Model['parts'] = [
  { name: '氦三胶囊', at: [.05, RACK.y, FZ], dir: [.1, 1, .5], inner: true, r: .09, guess: true }, { name: '压紧弹簧', at: [.41, RACK.y, FZ], dir: [.3, 1, .5], inner: true, r: .07, guess: true }, { name: '电解液和电极', at: [-.13, .15, FZ], dir: [-.4, .1, 1], inner: true, r: .12, guess: true }, { name: '温差发电环', at: [.067, .20, FZ], dir: [.3, .4, 1], inner: true, r: .08, guess: true }, { name: '固态氢储块', at: [.465, .075, FZ], dir: [-.2, -.5, 1], inner: true, r: .09, guess: true }, { name: '燃料电池堆', at: [.565, .07, FZ], dir: [.3, -.3, 1], inner: true, r: .08, guess: true }, { name: '发热的陶瓷芯', at: [.70, .065, FZ], dir: f, inner: true, r: .07, guess: true }, { name: '充电线圈', at: [-.13, .028, FZ], dir: [-.3, -.6, 1], inner: true, r: .08, guess: true },
];
