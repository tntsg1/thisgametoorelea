// 十峰山绿皮里十几米长的首领（第 733 章）：皮肤像长了苔藓、坑坑洼洼，手臂像挖掘机的铲斗，口水能蚀穿地面。四肢着地的姿势和骨骼内脏是推测。
import { add, clamp, cross, mul, noise3, norm, type B, type V3 } from './geo.ts';
import { Field, cell, fbm, spike } from './sdf.ts';
import { blob } from './anatomy.ts';
import { local } from './bones.ts';
import { caps, rnd } from './fungus.ts';
import { drawQuad, ss, type Quad, type Spec } from './quad.ts';
import { legs4 } from './packs.ts';

const HEAD: Spec = { c: [.275, .235, .245], L: .335, sw: .245, sh: .165, tw: .225, th: .125, drop: -.105, jaw: 1.95, ear: { p: [.235, .030, -.060], d: [1, .15, -.45], len: .130, w: .050, tip: .3 }, eye: [.140, .035, .230], er: .0480, nose: .062, brow: 1.15, open: .42 };
type Fr = ReturnType<typeof local>;
/** 铲斗一样的手：掌和指连成一只敞口的斗，斗沿上是磨平的粗爪。w 朝指尖，v 朝手背 */
const bucket = (f: Field, L: Fr, k: number) => {
  const P = (x: number, y: number, z: number): V3 => L.P(x * k, y * k, z * k);
  f.e(P(0, .02, .30), [.44 * k, .27 * k, .44 * k], .06 * k, L.w, L.v); for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .225; f.t([P(x * .8, .08, .30), P(x, .08, .58), P(x * 1.06, -.06, .80)], [.150 * k, .135 * k, .105 * k], .05 * k).e(P(x, .10, .58), [.115 * k, .09 * k, .10 * k], .03 * k, L.w, L.v); }
  for (const s of [1, -1]) f.t([P(s * .34, -.02, .10), P(s * .47, -.14, .36), P(s * .46, -.20, .64)], [.13 * k, .115 * k, .080 * k], .05 * k);
  f.e(P(0, -.30, .50), [.355 * k, .335 * k, .50 * k], .035 * k, L.w, L.v, true);
};
const teethOf = (b: B, L: Fr, k: number) => { const P = (x: number, y: number, z: number): V3 => L.P(x * k, y * k, z * k); b.m('nail'); for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .238; b.hull([[-.070, -.02, .78], [.070, -.02, .78], [-.075, -.13, .80], [.075, -.13, .80], [-.066, -.16, .98], [.066, -.16, .98], [-.050, -.27, 1.05], [.050, -.27, 1.05], [-.066, -.25, .96], [.066, -.25, .96]].map(p => P(x + p[0]!, p[1]!, p[2]!)), .006 * k); } for (const s of [1, -1]) spike(b, [P(s * .46, -.20, .62), P(s * .45, -.28, .74), P(s * .40, -.38, .80)], .062 * k, { n: 8, seg: 10, pow: .6 }); };

/** 局部尺寸约 3.9 米长，外面放大三倍 */
export const troll = (b: B) => {
  const HA: V3 = [0, 1.50, 1.62], wl: V3 = [1.02, .740, 1.42], wr: V3 = [-1.12, 1.22, 1.72];
  const LL = local(wl, [.10, -.42, .90], [.10, .90, .42]), LR = local(wr, [.22, .30, .93], [-.20, -.90, .34]);
  const Q: Quad = { spine: [[0, 1.10, -1.30], [0, 1.44, -.66], [0, 1.78, .06], [0, 1.80, .72]], r: [.42, .52, .66, .56], w: .96, belly: .14, m: 1.35, foot: 'paw', fs: .240, hfs: .92, hump: [[0, 2.16, .22], [.56, .32, .60]], legs: legs4([[.66, 1.78, .82], [1.06, 1.28, .86], [1.06, .92, 1.10], [1.02, .80, 1.36], [1.02, .74, 1.40]], [.400, .300, .260, .225, .210], [[.36, 1.04, -1.20], [.60, .70, -.80], [.54, .34, -1.24], [.54, .21, -1.18], [.54, .115, -1.10]], [.360, .240, .165, .135, .130], [0, -.14]),
    heads: [{ at: HA, d: [0, .02, 1], spec: HEAD, neck: [[0, 1.76, 1.02], [0, 1.62, 1.34]], nr: [.46, .33], iris: [.86, .66, .12], teeth: 'none' }],
    more: f => { f.tag = 'body'; f.both(() => f.e([.48, 1.98, .72], [.32, .32, .40], .18)); for (let i = 0; i < 9; i++) { const z = .74 - i * .22, y = 2.50 - ((i - 2) * .13) ** 2 * 1.2 - (i > 5 ? (i - 5) * .10 : 0); f.e([.03 * (i % 2 ? 1 : -1), y - .06, z], [.075, .10, .085], .07); } f.tag = 'arm'; bucket(f, LL, 1); bucket(f, LR, 1); f.tag = ''; } };
  // 右臂抬起来：换掉默认的对称前腿
  Q.legs[1] = { p: [[-.66, 1.80, .82], [-1.22, 1.44, .92], [-1.20, 1.30, 1.30], [-1.13, 1.23, 1.62], [-1.12, 1.22, 1.70]], r: [.400, .300, .260, .225, .210] };
  const moss = (p: V3) => fbm(p[0] * 2.1 + 5, p[1] * 2.1, p[2] * 2.1 + 3, 4) + .10 * noise3(p[0] * 13, p[1] * 13, p[2] * 13), D = drawQuad(b, Q, { mat: 'moss', h: .0430, hf: .0215, amp: .105, skin: (x, y, z) => { const hd = ss(.36, .62, Math.hypot(x - HA[0], y - HA[1], z - HA[2] - .10)); const [a] = cell(x * 3.1, y * 3.1, z * 3.1), [c] = cell(x * 7 + 3, y * 7, z * 7), m = ss(.02, .22, moss([x, y, z])); return hd * .070 + (.25 + .75 * hd) * (fbm(x * 4, y * 4, z * 4, 3) * .034 + m * .016 * (.6 + .4 * noise3(x * 30, y * 30, z * 30)) - Math.min(.14, Math.max(0, .30 - c)) * .13) - hd * Math.min(.16, Math.max(0, .42 - a)) * .34; }, tone: (p, s): V3 => { const m = ss(.02, .20, moss(p)), [a] = cell(p[0] * 3.1, p[1] * 3.1, p[2] * 3.1), [c] = cell(p[0] * 7 + 3, p[1] * 7, p[2] * 7), hd = ss(.36, .62, Math.hypot(p[0] - HA[0], p[1] - HA[1], p[2] - HA[2] - .10)), pit = Math.max(ss(.40, .24, a) * hd, .7 * ss(.30, .16, c)), lo = ss(.6, .1, p[1]), n = .85 + .4 * fbm(p[0] * 7, p[1] * 7, p[2] * 7, 2); s.alt = clamp(s.alt + pit * .55); const k = n * (1 - pit * .55) * (1 - lo * .3); return [k * (1.05 + m * .30), k * (.92 + m * .72), k * (.95 - m * .25)]; }, fur: 'mossy', len: (p, n) => { const m = moss(p); return m > .12 && (n[1] > .2 || p[1] > 1.7) ? .030 + .085 * ss(.12, .35, m) : 0; }, count: 9000, fw: .0062, lift: .35, down: 1.2, claw: .10, cmat: 'nail', cut: true, nf: 15000, ribs: 12, rows: 6, fat: .036, white: [.60, .54, .36] });
  teethOf(b, LL, 1); teethOf(b, LR, 1);
  // 牙：下颌两颗外翻的獠牙，其余是磨钝的方牙
  const { jr, L } = D.heads[0]!, S = HEAD, P = (q: V3): V3 => add(add(add(HA, L.u, q[0]), L.v, q[1]), L.w, q[2]), JR = S.tw * .62 * S.jaw!, jy = S.drop - S.th * 1.15, low = (a: number, k: number, y: number): V3 => P(jr(Math.sin(a) * JR * k, jy + y, S.L * .88 + Math.cos(a) * JR * k)); b.m('tooth');
  for (let i = 0; i < 11; i++) { const a = -1.35 + i * .27, big = i === 2 || i === 8, l = big ? .20 : .085 + .035 * Math.abs(Math.sin(i * 1.9)); spike(b, [low(a, .84, .060), low(a, .98, .115), low(a * 1.05, big ? 1.10 : 1.02, .115 + l)], big ? .036 : .026, { n: 10, seg: 9, pow: big ? .8 : .45 }); } for (let i = 0; i < 9; i++) { const a = -1.2 + i * .30, x = Math.sin(a) * S.tw * .82, z = S.L * .62 + Math.cos(a) * S.L * .34, y = S.drop - S.th * .55, l = .055 + .035 * Math.abs(Math.sin(i * 2.7)); spike(b, [P([x * .9, y + .03, z]), P([x, y - l * .5, z + .01]), P([x * 1.02, y - l, z + .015])], .024, { n: 7, seg: 8, pow: .5 }); }
  // 腐蚀性的口水：从嘴角拉丝下来，地上蚀出坑
  b.m('drool'); for (const [a, l, w] of [[-.95, .62, .020], [-.50, .88, .015], [.15, .50, .018], [.62, .98, .022], [1.05, .44, .014]] as const) { const p = low(a, 1.02, .030), y1 = Math.max(.02, p[1] - l); b.tube([add(p, [0, .02, -.02]), add(p, [0, -.06, .02]), [p[0] * 1.02, (p[1] + y1) / 2, p[2] + .03], [p[0] * 1.02, y1, p[2] + .03]], t => w * (1.1 - .95 * Math.sin(Math.PI * Math.min(1, t * 1.05)) ** .6 + .55 * ss(.86, .97, t)), { n: 26, seg: 8 }); }
  const pool = (c: V3, r: number, sd: number) => { b.m('scorch'); blob(b, [c[0], -.004, c[2]], [r * 1.35, .016, r * 1.15], { seg: 30, up: [0, 1, 0], disp: n => 1 + .22 * noise3(n[0] * 2.4 + sd, 1, n[2] * 2.4) + .08 * noise3(n[0] * 9, sd, n[2] * 9) }); b.m('drool'); blob(b, [c[0], .006, c[2]], [r, .012, r * .85], { seg: 28, disp: n => 1 + .26 * noise3(n[0] * 2.6 + sd, 4, n[2] * 2.6) }); for (let i = 0; i < 7; i++) { const a = i * 2.4 + sd, q = r * (.3 + .5 * rnd(i, sd)); blob(b, [c[0] + Math.cos(a) * q, .014, c[2] + Math.sin(a) * q * .8], r * (.05 + .07 * rnd(i, sd + 1)), { seg: 10 }); } }; pool([.16, 0, 2.18], .17, 3); pool([-.24, 0, 2.02], .10, 8);
  // 右手斗里铲起来的土石
  b.m('soilm'); blob(b, LR.P(0, .02 - .20, .44), [.32, .20, .36], { d: LR.w, up: LR.v, seg: 26, disp: n => 1 + .18 * noise3(n[0] * 3, n[1] * 3, n[2] * 3) + .08 * noise3(n[0] * 9, n[1] * 9, n[2] * 9) }); b.m('stone'); for (let i = 0; i < 9; i++) { const p = LR.P((rnd(i, 1) - .5) * .44, -.06 - .05 * rnd(i, 4), .20 + .46 * rnd(i, 2)), r = .035 + .055 * rnd(i, 3); blob(b, p, r, { seg: 8, disp: n => 1 + .25 * noise3(n[0] * 2 + i, n[1] * 2, n[2] * 2) }); }
  // 背上的蘑菇，颈上一圈锁链
  for (let i = 0; i < 9; i++) { const z = .55 - i * .20, x = .50 * Math.sin(i * 2.3), [p, n] = D.f.hit([x, 4, z], [0, -1, 0], 4); caps(b, add(p, n, -.01), norm(add(n, [0, .8, 0])), .10, 5, i + 40); }
  const f = D.f.only(['neck', 'body']); b.m('iron'); let up = norm([0, .5, 1]); const X: V3 = [1, 0, 0], Y = cross(up, X); up = norm(up); for (let i = 0; i < 44; i++) { const a = i / 44 * Math.PI * 2, d = add(mul(X, Math.sin(a)), Y, Math.cos(a)), [p, n] = f.hit(add([0, 1.72, 1.10], d, 1.6), mul(d, -1), 3), t = add(mul(X, Math.cos(a)), Y, -Math.sin(a)); b.ring(add(p, n, .020), i & 1 ? n : norm(cross(t, n)), .048, .013, 14, 6); }
};
