// 成群的走兽：变异鬣狗、丛林里的猎豹和郊狼、妖怪。
import { add, clamp, noise3, norm, type B, type V3 } from './geo.ts';
import type { Model } from './skin.ts';
import { Field, cell, eye, fbm, spike } from './sdf.ts';
import { spider } from './arth.ts';
import { WILD } from './beasts.ts';
import { GUTS } from './anatomy.ts';
import { drawQuad, quad, ss, type QHead, type Quad, type QLeg, type Spec } from './quad.ts';

/** 四条腿一次写完：给左侧的前后腿，右侧按步态前后错开 */
export const legs4 = (f: V3[], fr: number[], h: V3[], hr: number[], step: [number, number]): [QLeg, QLeg, QLeg, QLeg] => { const mv = (P: V3[], s: number, dz: number): QLeg['p'] => P.map((p, i) => [p[0] * s, p[1], p[2] + dz * [0, .35, .8, 1, 1][i]!]); return [{ p: mv(f, 1, step[0]), r: fr }, { p: mv(f, -1, -step[0]), r: fr }, { p: mv(h, 1, step[1]), r: hr }, { p: mv(h, -1, -step[1]), r: hr }]; };
/** 斑点：1 为斑，0 为底 */
export const spots = (p: V3, f: number, r: number) => { const [d] = cell(p[0] * f, p[1] * f, p[2] * f); return 1 - ss(r * .7, r, d + noise3(p[0] * f * 3, p[1] * f * 3, p[2] * f * 3) * .10); };

const HY: Spec = { c: [.088, .084, .104], L: .205, sw: .058, sh: .056, tw: .041, th: .036, drop: -.034, jaw: 1.2, ear: { p: [.056, .058, -.034], d: [.60, 1, -.10], len: .100, w: .050, tip: .62 }, eye: [.052, .026, .076], er: .0148, nose: .021, brow: 1.1, open: .52 };
const hyena = (b: B, o: { heads: QHead[]; step: [number, number]; low?: number; cut?: boolean; n: number; tint: number }) => {
  const d = o.low ?? 0, Q: Quad = { spine: [[0, .735, -.40], [0, .775, -.12], [0, .80, .12], [0, .850 - d, .38]], r: [.130, .152, .178, .172], w: .74, belly: .10, lean: .9, m: 1.05, foot: 'paw', fs: .058, legs: legs4([[.105, .73 - d, .36], [.122, .500 - d * .6, .27], [.112, .265, .345], [.112, .105, .352], [.114, .042, .375]], [.108, .054, .037, .030, .033], [[.095, .690, -.38], [.122, .455, -.265], [.110, .255, -.455], [.110, .105, -.440], [.112, .042, -.415]], [.118, .056, .033, .029, .032], o.step), heads: o.heads, tail: [[0, .80, -.52], [0, .70, -.60], [.015, .54, -.62], [.02, .40, -.60]], tr: [.034, .034, .036, .012] };
  const tone = (p: V3): V3 => { const back = ss(.70, .95, p[1]), leg = ss(.42, .20, p[1]), sp = spots(p, 15, .34) * ss(.30, .45, p[1]) * ss(.62, .42, p[2]), mg = ss(.045, .02, Math.abs(p[0])) * back * .5, k = o.tint * (1 - .72 * sp) * (1 - .45 * leg) * (1 - mg), bare = ss(.16, .28, fbm(p[0] * 4 + 3, p[1] * 4, p[2] * 4 + o.tint * 9, 3)) * ss(.62, .50, p[2]) * .8; return [k * (1 + bare * .35), k * (1 - bare * .30), k * (1 - bare * .30)]; };
  return drawQuad(b, Q, { mat: 'coat', h: .0098, hf: .0044, tone, count: 26000 * o.n, hcount: 11000 * o.n, len: (p, n) => { const bare = ss(.16, .28, fbm(p[0] * 4 + 3, p[1] * 4, p[2] * 4 + o.tint * 9, 3)); if (p[1] < .075 || bare > .5 && p[2] < .55) return 0; const mane = ss(.055, .02, Math.abs(p[0])) * ss(.2, .8, n[1]) * ss(-.30, .25, p[2]); return p[1] < .40 && p[2] > -.50 ? .012 : p[2] < -.545 ? .060 : .020 + .060 * mane; }, htone: q => (1 - .80 * ss(.085, .150, q[2])) * (1 - .55 * ss(.050, .030, Math.hypot(Math.abs(q[0]) - .050, q[1] - .020, q[2] - .074))) * (1 - .35 * ss(.085, .12, q[1])), hlen: q => q[2] > .115 ? .004 : .007 + .022 * ss(.06, -.05, q[2]), fw: .0072, lift: .42, claw: .026, cut: o.cut, nf: 27000, ribs: 12 });
};
/** 变异鬣狗。第 4、56 章：清泉市最常见的异种，成群结队，会拿同类当诱饵；有长两个头的。皮上的秃斑和瘤是推测 */
const hyenas: Model = {
  fuzz: .8, tol: .0012, view: [34, 10, 1], cut: [-1, 0, 0, 0],
  mats: { ...WILD, ...GUTS, coat: ['cloth', { color: '#75603f', double: true, dust: .1, sheen: '' }], claw: ['bone', { color: '#2b2621', rough: .35 }] },
  make(b) {
    hyena(b, { step: [.07, -.08], n: 1, tint: 1, cut: true, heads: [{ at: [-.135, 1.055, .80], d: [-.34, -.10, 1], spec: HY, neck: [[-.045, .92, .50], [-.105, 1.00, .66]], nr: [.128, .108], iris: [.95, .52, .08], teeth: 'dog', tooth: 1.05 }, { at: [.150, .960, .82], d: [.46, -.34, 1], spec: { ...HY, open: .16 }, neck: [[.050, .885, .52], [.110, .935, .68]], nr: [.120, .102], iris: [.95, .52, .08], teeth: 'dog' }] });
    b.at([-.95, 0, -.42], .42, () => hyena(b, { step: [-.09, .06], low: .06, n: .8, tint: .82, heads: [{ at: [.02, .700, .84], d: [.10, -.30, 1], spec: { ...HY, open: .24 }, neck: [[0, .82, .52], [0, .755, .70]], nr: [.128, .108], iris: [.95, .52, .08], teeth: 'dog' }] }));
  },
  rows: [['出没', '清泉市最常见的异种', 4], ['习性', '成群结队，拿同类当诱饵', 56], ['双头', '有长两个头的个体', 56], ['肩高', '约 0.95 米', undefined, true], ['颌', '裂齿能咬碎骨头', undefined, true]],
  parts: [{ name: '两个头', at: [-.13, 1.18, .80], ch: 56 }, { name: '鬃毛', at: [0, 1.02, .30], guess: true }, { name: '秃斑', at: [.14, .84, -.12], guess: true }, { name: '分叉的颈椎', at: [.05, .95, .55], inner: true, guess: true }, { name: '肺', at: [-.04, .84, .20], inner: true, guess: true }, { name: '肠', at: [-.02, .74, -.25], inner: true, guess: true }],
};

const CH: Spec = { c: [.070, .068, .080], L: .118, sw: .046, sh: .046, tw: .034, th: .030, drop: -.022, jaw: 1.05, ear: { p: [.050, .046, -.020], d: [.85, 1, -.05], len: .046, w: .034, tip: .8 }, eye: [.036, .018, .060], er: .0125, nose: .015, brow: 1 };
/** 变异猎豹：肩高近一米，胸深腰细，脊柱上一排骨刺 */
const cheetah = (b: B) => {
  const Q: Quad = { spine: [[0, .775, -.50], [0, .840, -.20], [0, .800, .12], [0, .850, .42]], r: [.115, .118, .178, .150], w: .68, belly: -.05, lean: .8, m: 1.08, foot: 'paw', fs: .056, hfs: 1, legs: legs4([[.085, .76, .45], [.100, .52, .37], [.095, .26, .45], [.095, .10, .455], [.095, .042, .475]], [.092, .050, .034, .028, .030], [[.080, .76, -.50], [.105, .52, -.34], [.095, .30, -.60], [.095, .11, -.56], [.095, .042, -.53]], [.120, .056, .031, .027, .030], [.16, -.18]), heads: [{ at: [0, 1.055, .80], d: [.12, -.12, 1], spec: { ...CH, open: .34 }, neck: [[0, .925, .55], [0, .995, .68]], nr: [.104, .086], iris: [.95, .58, .10], teeth: 'dog', tooth: 1.05 }], tail: [[0, .84, -.62], [.02, .74, -.84], [.06, .48, -1.04], [.10, .30, -1.28], [.06, .30, -1.50]], tr: [.034, .032, .030, .032, .026] };
  const D = drawQuad(b, Q, { mat: 'cat', h: .0092, hf: .0037, bump: [.0015, 16], tone: (p): V3 => { const sp = spots(p, 17, .40), u = ss(.72, .62, p[1]) * ss(.35, .55, p[1]) * .5, k = 1 - .86 * sp * (1 - u); const t = p[2] < -1.05 ? 1 - .85 * ss(-.2, .3, Math.sin(p[2] * 38)) : 1; return [k * t * (1 + u * .5), k * t * (1 + u * .9), k * t * (1 + u * 1.7)]; }, htone: q => { const tear = ss(.010, .004, Math.abs(Math.abs(q[0]) - (.030 - (q[2] - .06) * .10))) * ss(.055, .070, q[2]) * ss(.030, .0, q[1]); return (1 - .9 * tear) * (1 - .7 * ss(.108, .122, q[2])); }, count: 15000, hcount: 7000, fw: .0055, lift: .2, len: (p, n) => p[1] < .10 ? 0 : p[2] < -1.4 ? .03 : Math.abs(p[0]) < .03 && n[1] > .5 ? .034 : .010, hlen: q => q[2] > .07 ? .003 : .008, claw: .030, cut: true, nf: 26000, ribs: 13 });
  b.m('claw'); for (let i = 0; i < 9; i++) { const z = .52 - i * .125, [p, n] = D.f.hit([0, 1.6, z], [0, -1, 0], 2), L = .055 - Math.abs(i - 3) * .005; spike(b, [add(p, n, -.008), add(add(p, n, L * .6), [0, 0, -L * .25]), add(add(p, n, L), [0, 0, -L * .8])], .011, { n: 9, seg: 9, flat: .6 }); }
};
const CO: Spec = { c: [.066, .062, .080], L: .180, sw: .033, sh: .036, tw: .019, th: .020, drop: -.024, jaw: .92, ear: { p: [.040, .046, -.026], d: [.36, 1, -.02], len: .105, w: .036, tip: .06 }, eye: [.037, .015, .060], er: .0108, nose: .0150, brow: 1.1, open: .20 };
/** 猎影郊狼：瘦长，毛色接近阴影 */
const coyote = (b: B, step: number, low: number) => { const Q: Quad = { spine: [[0, .60, -.36], [0, .62, -.10], [0, .60, .12], [0, .625 - low, .32]], r: [.092, .100, .124, .118], w: .70, belly: -.06, lean: .5, m: .95, foot: 'paw', fs: .044, legs: legs4([[.075, .56 - low, .31], [.088, .385 - low * .6, .25], [.082, .195, .31], [.082, .080, .312], [.082, .034, .328]], [.072, .038, .026, .021, .024], [[.070, .55, -.34], [.088, .365, -.23], [.082, .205, -.42], [.082, .080, -.40], [.082, .034, -.38]], [.088, .042, .023, .020, .024], [step, -step]), heads: [{ at: [.02, .70 - low * 2.2, .62], d: [.14, -.22, 1], spec: CO, neck: [[0, .665 - low * 1.3, .42], [.01, .69 - low * 1.8, .52]], nr: [.090, .074], iris: [.30, .95, .55], teeth: 'dog' }], tail: [[0, .63, -.43], [0, .54, -.58], [.02, .40, -.68], [.03, .28, -.74]], tr: [.028, .046, .050, .012] };
  drawQuad(b, Q, { mat: 'shade', h: .0092, hf: .0037, tone: p => { const s = noise3(p[2] * 7 + p[1] * 4, p[1] * 1.5, 2) > .12 ? .62 : 1; return s * (1 + .5 * ss(.52, .42, p[1])); }, htone: q => 1 - .5 * ss(.09, .14, q[2]), count: 15000, hcount: 7000, fw: .0075, lift: .45, len: (p, n) => p[1] < .05 ? 0 : p[1] < .32 && p[2] > -.5 ? .010 : p[2] < -.45 ? .050 : .030 + .025 * ss(.05, .01, Math.abs(p[0])) * ss(.4, .8, n[1]), hlen: q => q[2] > .10 ? .004 : .010 + .022 * ss(.05, -.05, q[2]), claw: .020 }); };
const AP: Spec = { c: [.098, .098, .110], L: .225, sw: .070, sh: .064, tw: .052, th: .046, drop: -.060, jaw: 1.05, ear: { p: [.088, .010, -.030], d: [1, .25, -.35], len: .040, w: .030, tip: .8 }, eye: [.034, .036, .092], er: .0125, nose: .016, brow: 1.8, open: .42 };
/** 变异猿猴：狒狒的体形，前肢长，肩背披鬃 */
const ape = (b: B) => { const Q: Quad = { spine: [[0, .62, -.30], [0, .74, -.10], [0, .86, .10], [0, .98, .30]], r: [.140, .160, .205, .200], w: .86, belly: .04, m: 1.15, foot: 'paw', fs: .070, hfs: 1.05, legs: [{ p: [[.19, .90, .32], [.26, .56, .24], [.24, .20, .40], [.24, .10, .43], [.24, .055, .46]], r: [.118, .070, .048, .044, .044] }, { p: [[-.19, .90, .32], [-.27, .56, .30], [-.25, .20, .52], [-.25, .10, .55], [-.25, .055, .58]], r: [.118, .070, .048, .044, .044] }, { p: [[.13, .56, -.28], [.21, .36, -.06], [.19, .15, -.30], [.19, .08, -.27], [.19, .050, -.23]], r: [.125, .070, .046, .040, .042] }, { p: [[-.13, .56, -.28], [-.21, .36, -.12], [-.19, .15, -.38], [-.19, .08, -.35], [-.19, .050, -.31]], r: [.125, .070, .046, .040, .042] }], heads: [{ at: [.02, 1.14, .60], d: [.18, -.22, 1], spec: AP, neck: [[0, 1.04, .42]], nr: [.150], iris: [.90, .30, .06], teeth: 'dog', tooth: 1.5 }], tail: [[0, .66, -.42], [0, .74, -.58], [.03, .62, -.74], [.04, .40, -.78]], tr: [.030, .024, .020, .026] };
  drawQuad(b, Q, { mat: 'ape', h: .0118, hf: .0050, tone: p => .8 + .4 * noise3(p[0] * 5, p[1] * 5, p[2] * 5), htone: (q): V3 => { const face = ss(.070, .105, q[2]), rib = face * (.5 + .5 * Math.sin((Math.abs(q[0]) * .8 + q[1] * .3) * 330)) * ss(.018, .026, Math.abs(q[0])) * ss(.20, .17, q[2]), mid = face * ss(.018, .010, Math.abs(q[0])); return [1 + face * 1.2 + mid * 4.5 - rib * .3, 1 + face * 1.0 - mid * 1.0 + rib * 1.4, 1 + face * 1.1 - mid * 1.2 + rib * 4.5]; }, count: 22000, hcount: 7000, fw: .0095, lift: .42, down: .8, len: (p, n) => p[1] < .12 ? 0 : p[1] < .45 ? .028 : p[1] > .80 ? .10 + .05 * ss(.3, .8, n[1]) : .055, hlen: q => q[2] > .075 ? 0 : .055 + .045 * ss(.03, -.06, q[2]), claw: .022 }); };
/** 丛林异种。第 289、671、1028 章：百越行省的变异猎豹、猎影郊狼、变异猿猴和变异蜘蛛。体尺和毛色为推测 */
const jungle: Model = {
  fuzz: .78, tol: .0011, view: [30, 14, 1], cut: [-1, 0, 0, 0],
  mats: { ...WILD, ...GUTS, cat: ['cloth', { color: '#9a7038', double: true, dust: 0, sheen: '' }], shade: ['cloth', { color: '#3a3b38', double: true, dust: 0, sheen: '' }], ape: ['cloth', { color: '#3d3a2c', double: true, dust: 0, sheen: '' }], claw: ['bone', { color: '#2b2621', rough: .3 }], shell: ['chitin', { color: '#2c231b', rough: .34, chip: 0, dust: .15, alt: '#7a3a18' }], bristle: ['cloth', { color: '#5b4632', double: true, dust: 0 }], bug: ['ceramic', { color: '#0c0d10', rough: .05, chip: 0, dust: 0 }] },
  make(b) {
    cheetah(b); b.at([-1.02, 0, .22], .34, () => coyote(b, .10, .03)); b.at([-1.15, 0, -1.10], .22, () => ape(b));
    b.at([-.62, 0, 1.36], .12, () => spider(b, { s: .62, body: 'shell', hair: 'bristle', eye: 'bug', n: 9000 }));
  },
  rows: [['猎影郊狼', '毛色接近阴影，夜里成群', 671], ['变异猎豹', '百越行省的丛林异种', 289], ['变异猿猴', '同上', 1028], ['变异蜘蛛', '同上', 1028], ['猎豹肩高', '约 0.95 米', undefined, true]],
  parts: [{ name: '变异猎豹', at: [0, 1.18, .80], ch: 289 }, { name: '猎影郊狼', at: [-.84, .86, .82], ch: 671 }, { name: '变异猿猴', at: [-1.02, 1.32, -.52], ch: 1028 }, { name: '变异蜘蛛', at: [-.62, .52, 1.30], ch: 1028 }, { name: '骨刺', at: [0, 1.02, .02], guess: true }, { name: '深而窄的胸廓', at: [-.04, .82, .22], inner: true, guess: true }],
};

export const packs: Record<string, Model> = { f_hyena: hyenas, f_jungle: jungle };
void quad;
