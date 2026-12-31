// 金加仑港的三组大家伙：两道牛角码头、糖电布联合厂、远郊高似城墙的方块楼。设计见“13 金加仑港”那张图。
// 写到的：伸出去的混凝土码头是牛角，沿岸的城区是牛肚（696）；棉织和染坊最赚钱（770）；种的是棉花、甘蔗、香料（709），制糖厂、棉纺厂的劳工（822）；远郊一排排方块楼高似城墙，离工厂和车站不远，墙上窗户一排排像玉米粒（829）。
// 推测：牛角的弯度和长短，糖厂、电厂、纺织厂、染房连成一座楼，哪一年盖好，方块楼有几片。
import { rng as seeded } from '../../../../shared/noise.ts';
import { M } from '../../city.ts';
import { place, type Place } from '../../kit.ts';
import { container, truck } from '../../north/kit.ts';
import { conveyor } from '../../home/steel.ts';
import { RoadCls } from '../../site.ts';
import { At, boxship, freighter, sea, sts } from '../haiya1/lib.ts';
import { bus } from '../yongdong/lib.ts';
import { clipper } from '../yinyue/kit.ts';
import { steamer } from '../yygang/kit.ts';
import { stack as chimney } from '../xizhou/industry.ts';
import { fields, huts } from './outer.ts';
import { floodMast } from '../xizhou/lib.ts';
import { tree } from '../yinyue/rural.ts';
import { COBBLE, DARK, GREY, MC, PI, ROOFS, Site, TT, UNION, crate, floor, folk, hash, hypot, jig, lampPost, max, mix, mx, near2, rect, rng, round, type Era, type P, type Pen, type RGB } from './kit.ts';
import { BLOCKS, HORNS, T, WORKS, YQ, lot } from './plan.ts';

const YARD: RGB = mx(MC.concrete, MC.asphalt, .35, .92), CONC: RGB = mx(MC.concrete, MC.sand, .2, .95), SOOTY: RGB = mx(MC.concrete, MC.graphite, .35, .85), IND: RGB = mx(MC.vaultBlue, MC.graphite, .3, .8), RED: RGB = mx(MC.scarlet, MC.rust, .45, .85), OCHRE: RGB = mx(MC.hazard, MC.rust, .45, .85), RAW: RGB = mx(MC.ceramic, MC.canvas, .5), CLOTH = [RED, RED, IND, RED, OCHRE, RAW, IND, RED];

// ───────── 牛角码头 ─────────
interface Knot { x: number; z: number; /** 局部 +z 朝港池里面 */ a: number; s: number }
/** 沿弯线每 step 米一个点；港池在两道牛角中间 */
function walk(p: P[], step: number): Knot[] {
  const o: Knot[] = [], S = 24, q: P[] = []; for (let i = 0; i + 1 < p.length; i++) { const a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; for (let k = 0; k < S; k++) { const t = k / S, f = (j: 0 | 1): number => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); q.push([f(0), f(1)]); } } q.push(p[p.length - 1]);
  let L = 0; const D = q.map((v, i) => i ? L += hypot(v[0] - q[i - 1][0], v[1] - q[i - 1][1]) : 0), n = round(L / step); for (let i = 0, j = 0; i <= n; i++) { const s = L * i / n; while (j < q.length - 2 && D[j + 1] < s) j++; const k = (s - D[j]) / (D[j + 1] - D[j]), ux = q[j + 1][0] - q[j][0], uz = q[j + 1][1] - q[j][1], l = hypot(ux, uz), x = mix(q[j][0], q[j + 1][0], k), z = mix(q[j][1], q[j + 1][1], k); let nx = -uz / l, nz = ux / l; if (nx * (100 - x) < 0) { nx = -nx; nz = -nz; } o.push({ x, z, a: Math.atan2(-nx, nz), s }); } return o;
}
/** 断面：港池一侧是直壁和岸桥，往外是堆场、车道、挡浪墙，最外面是护坡 */
const IN = 44, WALL = -30, OUT = -62;
const horn = (h: number) => (ch: number, e: Era): void => {
  const w = new At(e, [0, 0], 0, sea), d = new At(e, [0, 0], 0, () => YQ + .04), own = ch >= T.land, new_ = ch >= T.build, busy = ch >= T.city;
  {
    const K = walk(HORNS[h], 40), n = K.length - 1, pt = (k: Knot, v: number): P => [k.x - Math.sin(k.a) * v, k.z + Math.cos(k.a) * v];
    for (let i = 0; i < n; i++) { const A = K[i], B = K[i + 1], c: P = [(A.x + B.x) / 2, (A.z + B.z) / 2]; w.put(c[0], c[1], 0, 62, 0, p => {
      const m = p.f(), q = (v: number, y0: number, v1: number, y1: number, N: number[], len = 8): void => { const a = pt(A, v), b = pt(B, v), f = pt(B, v1), g = pt(A, v1), P4 = ([[a, y0], [b, y0], [f, y1], [g, y1]] as [P, number][]).map(([u, y]) => [u[0] - c[0], y, u[1] - c[1]]); m.quad(P4, N, [[0, 0], [40, 0], [40, len], [0, len]]); }, nx = -Math.sin((A.a + B.a) / 2), nz = Math.cos((A.a + B.a) / 2), st = { seed: 9700 + h * 50 + i, wear: .55, green: .04 };
      m.mat('panelwall', 'concrete_worn', jig(CONC, .8 + (i % 3) * .03), st); q(IN, -12, IN, YQ, [nx, 0, nz], 16); m.mat('plain', 'concrete_worn', jig(CONC, .96 + (i % 4) * .015), st); q(WALL, YQ, IN, YQ, [0, 1, 0], 74);
      m.mat('panelwall', 'concrete_worn', jig(CONC, .9), st); q(WALL, YQ, WALL, YQ + 7.4, [nx, 0, nz], 7); m.mat('plain', 'concrete_worn', CONC, st); q(WALL - 4.4, YQ + 7.4, WALL, YQ + 7.4, [0, 1, 0], 4); m.mat('panelwall', 'concrete_worn', jig(CONC, .74), st); q(WALL - 4.4, YQ + 2, WALL - 4.4, YQ + 7.4, [-nx, 0, -nz], 6); m.mat('plain', 'rubble', jig(SOOTY, .8), st); q(OUT, -5, WALL - 4.4, YQ + 2.2, [-nx * .3, 1, -nz * .3], 30);
      if (p.lod < 1) return; const r = rng(9800 + i + h * 90); m.mat('plain', 'concrete_worn', jig(CONC, .82), { wear: .8 }); for (let k = 0; k < (p.lod > 1 ? 26 : 9); k++) { const u = r(), v = mix(WALL - 7, OUT + 5, r()), a = pt(A, v), b = pt(B, v), y = mix(YQ + 1, -3.4, (WALL - 7 - v) / (WALL - 12 - OUT)), z = 1.1 + r() * .9; m.box(mix(a[0], b[0], u) - c[0], y - z, mix(a[1], b[1], u) - c[1], z, y + z * .7, z * .8); }
      if (new_) { m.mat('metal', 'rust', mx(MC.alloy, MC.graphite, .4), { wear: .6 }); for (const v of [IN - 5, IN - 31]) { const a = pt(A, v), b = pt(B, v); m.bar([a[0] - c[0], YQ + .1, a[1] - c[1]], [b[0] - c[0], YQ + .1, b[1] - c[1]], .22, .14); } }
    }); }
    // 牛角尖：圆头和一座 46 米高的灯塔
    const E = K[n]; w.put(E.x, E.z, E.a, 66, 0, p => { const m = p.f(), N = p.lod > 1 ? 28 : 14; m.mat('panelwall', 'concrete_worn', jig(CONC, .86), { wear: .6, seed: 9790 + h }); m.tube(0, -12, 6, 41, YQ + .5, 40, N); m.mat('plain', 'concrete_worn', CONC, { wear: .5 }); m.tube(0, YQ + .5, 6, 17, YQ + 5, 15, N); for (let k = 0; k < 6; k++) { m.mat('plain', 'concrete', k % 2 ? MC.ceramic : jig(RED, 1.05), { wear: .35 }); m.tube(0, YQ + 5 + k * 5.6, 6, 6.6 - k * .56, YQ + 10.6 + k * 5.6, 6.04 - k * .56, N, k === 5); } m.mat('plain', 'concrete', DARK); m.tube(0, YQ + 38.6, 6, 4.6, YQ + 39.4, 4.6, N); m.mat('lamp', 'concrete', TT.warm, { lit: .9 }); m.tube(0, YQ + 39.4, 6, 1.9, YQ + 43, 1.9, N); m.mat('plain', 'concrete', RED); m.tube(0, YQ + 43, 6, 2.8, YQ + 46, .3, N); });
    // 岸桥、堆场、车、船
    const each = (from: number, step: number, f: (k: Knot, j: number) => void): void => { for (let s = from, j = 0; s < K[n].s - 30; s += step, j++) f(K[Math.min(n, round(s / 40 * (n * 40 / K[n].s)))], j); }, put = (S: At, k: Knot, v: number, s: number, da: number, r: number, min: number, f: (p: Pen) => void): void => { const q = pt(k, v); S.put(q[0] + Math.cos(k.a) * s, q[1] + Math.sin(k.a) * s, k.a + da, r, min, f); };
    each(200, busy ? 120 : 160, (k, j) => busy ? put(d, k, IN - 18, 0, 0, 46, 0, p => sts(p, j + h * 7, { up: j % 4 === 3 ? 1.1 : 0, lit: true, c: j % 3 === 1 ? RED : UNION })) : put(d, k, IN - 8, 0, 0, 20, 0, p => steamer(p, j + 90, { w: PI / 2, lit: true, J: 18 })));
    each(260, own ? 290 : 240, (k, j) => busy ? put(w, k, IN + 19, 0, j % 2 ? PI : 0, 118, 0, p => boxship(p, j + h * 3, { L: 224, lit: .6, load: .5 + j % 3 * .2 })) : own ? put(w, k, IN + 11, 0, j % 2 ? PI : 0, 64, 0, p => freighter(p, 60 + j + h * 5, { L: 112, lit: .6 })) : put(w, k, IN + 9, 0, j % 2 ? PI : 0, 40, 0, p => clipper(p, 60 + j + h * 5, { L: 70, lit: .6 })));
    each(150, 42, (k, j) => { if (busy) for (const v of [-2, 5]) put(d, k, v, 0, 0, 19, 0, p => { const r = seeded(j * 37 + h * 11 + v), C = [UNION, RED, mx(MC.olive, MC.graphite, .2), GREY, OCHRE]; for (let b = 0; b < 3; b++) { const y = 1 + floor(r() * 4.2); for (let l = 0; l < y; l++) { const m = p.f(); if (p.lod > 2) container(p.at((b - 1) * 12.6, 0, 0, true, l * 2.6), { c: C[floor(r() * 5)], seed: j + l }); else { m.mat('plain', 'corrugated', C[floor(r() * 5)], { seed: j + l, wear: .3 }); m.box((b - 1) * 12.6, l * 2.6, 0, 6.05, l * 2.6 + 2.58, 1.22 * (p.lod > 1 ? 1 : 2.4)); } } } p.f(); }); put(d, k, WALL + 2.2, 12, 0, 1.4, 1, p => lampPost(p, 9, true)); });
    near2(e, () => { each(60, 26, (k, j) => { if (j % 2 === 0) put(d, k, WALL + 9 + j % 4 * 2, 0, j % 4 ? 0 : PI, 5, 2, p => truck(p, { seed: j + h, load: (['crates', 'canvas', 'logs'] as const)[j % 3], lights: own })); else put(d, k, mix(8, IN - 24, hash(j, h)), 0, hash(j, 3) * 6, 2, 2, p => crate(p.f(), 0, 0, 1, 1.2, .8, CLOTH[j % 8])); }); }, 1);
  }
};

// ───────── 糖电布联合厂 ─────────
/** 一间占 60 米：五层，每层 12 米。底层装车，二层染房朝海开着，挂出布来；三层织布、四层纺纱是长窗；顶层榨糖，锯齿形屋顶 */
const HB = 30, FL = 12, N = 10;
function module_(p: Pen, i: number): void {
  const m = p.f(), L = p.lod, y = -HB, far = L < 1; m.mat('plain', 'concrete_worn', jig(CONC, .92 + i % 3 * .03), { seed: 9900 + i, wear: .45, soot: .12 }); m.box(0, -1, 0, 30, 1.2, HB); m.mat('plain', 'concrete_worn', jig(SOOTY, .55), { wear: .5 }); m.box(0, 1.2, 4, 30, FL - 1, HB - 7);
  m.mat('plain', 'concrete_worn', jig(CONC, 1.02), { seed: 9950 + i, wear: .35, soot: .1 }); for (let f = 1; f <= 5; f++) m.box(0, f * FL - 1.1, 0, 30, f * FL, HB + (f === 1 || f === 2 ? 2.4 : .6), { bottom: true }); for (const s of far ? [-30] : [-30, -15, 0, 15]) for (const g of [-1, 1]) m.box(s, 0, g * (HB - .8), 1.1, FL * 5 - 1, 1.2);
  for (let f = 1; f < 5; f++) { m.mat(f === 1 ? 'plain' : 'plant', f === 1 ? 'concrete_worn' : 'concrete_panel', f === 1 ? jig(SOOTY, .5) : f === 4 ? jig(RAW, .9) : jig(CONC, .95), { seed: 9960 + i * 5 + f, wear: .3, lit: .7 }); m.box(0, f * FL, f === 1 ? 3 : 0, 30, (f + 1) * FL - 1.1, f === 1 ? HB - 4 : HB - 1.6); }
  // 锯齿屋顶
  const T4 = 5; for (let k = 0; k < T4; k++) { const z0 = -HB + k * 12, z1 = z0 + 12, y0 = FL * 5, y1 = y0 + 7; m.mat('plain', 'corrugated', jig(ROOFS[1], .8), { seed: i + k, wear: .3 }); m.quad([[-30, y1, z0], [30, y1, z0], [30, y0, z1], [-30, y0, z1]], [0, 1, .58], [[0, 0], [60, 0], [60, 14], [0, 14]]); m.mat('lamp', 'concrete', TT.warm, { lit: .22 }); m.quad([[-30, y0 + .6, z0], [30, y0 + .6, z0], [30, y1 - .5, z0], [-30, y1 - .5, z0]], [0, 0, -1], [[0, 0], [1, 0], [1, 1], [0, 1]]); if (!far) { m.mat('plain', 'concrete', SOOTY); for (const s of [-29.9, 29.9]) m.poly([[s, y0, z0], [s, y0, z1], [s, y1, z0]], [s > 0 ? 1 : -1, 0, 0]); } }
  // 挂在外面晾的布：一匹宽 4 米、长二十多米，从四层的挑架上垂到底层
  const r = rng(9970 + i), n = far ? 4 : 10, w = far ? 6.6 : 2.2; for (let k = 0; k < n; k++) { const s = -30 + (k + .5) * 60 / n, c = CLOTH[(k * 3 + i * 5 + floor(k / 3)) % 8], y1 = FL * 4 - .6, y0 = FL * (1.05 + .5 * r()), z = HB + 3.2; if (!far && r() < .1) continue; m.mat('plain', 'plaster', jig(c, .9 + r() * .2), { wear: .05, seed: k }); const U = L > 1 ? 5 : 1; for (let u = 0; u < U; u++) { const a = s - w + 2 * w * u / U, b = s - w + 2 * w * (u + 1) / U, q = (v: number): number => z + (L > 1 ? .5 * Math.sin(v * 2.3 + i) : 0); for (const g of [1, -1]) m.quad([[a, y0, q(a)], [b, y0, q(b)], [b, y1, z], [a, y1, z]], [0, 0, g], [[0, 0], [2, 0], [2, 24], [0, 24]]); } }
  if (far) return; m.mat('metal', 'rust', mx(MC.alloy, MC.graphite, .5), { wear: .5 }); m.bar([-30, FL * 4 - .4, HB + 3.2], [30, FL * 4 - .4, HB + 3.2], .4); for (let s = -30; s < 30; s += 7.5) m.bar([s, FL * 4 - .5, HB], [s, FL * 4 - .4, HB + 3.4], .3);
  // 二层染房：一排两人多高的染缸，从敞开的一面看得见，缸口冒着各色的光
  for (let k = 0; k < 6; k++) { const s = -25 + k * 10, c = CLOTH[(k + i * 2) % 8]; m.mat('metal', 'concrete', mx(MC.alloy, MC.ceramic, .3), { wear: .4 }); m.tube(s, FL, HB - 2.6, 1.9, FL + 4.6, 1.9, L > 1 ? 14 : 6, true); m.mat('plain', 'concrete', c, { wear: .1 }); m.tube(s, FL + 2.6, HB - 2.6, 1.96, FL + 3.5, 1.96, L > 1 ? 14 : 6, false); m.mat('lamp', 'concrete', mx(TT.warm, c, .35), { lit: .7 }); m.box(s, FL * 2 - 2, HB - 1.6, 1.4, FL * 2 - 1.7, .3, { bottom: true }); }
  // 底层的装车口：一格一扇卷帘门，亮着灯
  for (let k = 0; k < 4; k++) { const s = -22.5 + k * 15, open = (k + i) % 3 > 0; m.mat(open ? 'plain' : 'plain', open ? 'concrete' : 'corrugated', open ? DARK : UNION, { wear: .3 }); m.box(s, 1.2, -HB + 7, 5.2, 8.4, 4.3); m.mat('lamp', 'concrete', TT.warm, { lit: .8 }); m.box(s, 9.2, -HB + 1.4, 1.6, 9.5, .3, { bottom: true }); m.mat('lamp', 'concrete', TT.warm, { lit: .5 }); m.box(s, 9.2, HB - 2.6, 1.6, 9.5, .3, { bottom: true }); }
}
function works(ch: number, e: Era): void {
  const S = new Site(e, [WORKS.x, WORKS.z], WORKS.r), { a, b } = WORKS; if (ch < T.city) { S.area(rect(-a, -b, a, b), COBBLE, .96); return huts(S, a, b, 9); } S.area(rect(-a, -b, a, b), YARD, 1); for (let k = 0; k < 9; k++) S.area(rect(-a + 4 + k * 88, HB + 5, -a + 88 + k * 88, HB + 26), jig(YARD, .84 + k % 3 * .05), 1);
  const x0 = -a + 46; S.street([[-a, b - 30], [a, b - 30]], 8, RoadCls.St, { ruin: .05, lamps: true }); S.street([[-a, -62], [a, -62]], 7, RoadCls.St, { ruin: .05, lamps: true });
  for (let i = 0; i < N; i++) S.put(x0 + 30 + i * 60, 0, 0, 74, 0, p => module_(p, i)); /* 每隔两间一座楼梯塔，顶上是水箱 */ for (let i = 0; i <= N; i += 2) S.put(x0 + i * 60, -HB - 4, 0, 40, 0, p => { const m = p.f(); m.mat('plain', 'concrete_worn', jig(CONC, .86), { seed: 9930 + i, wear: .4, soot: .1 }); m.box(0, 0, 0, 5, 72, 6); m.mat('lamp', 'concrete', TT.warm, { lit: .35 }); m.box(0, 4, -6.05, .7, 68, .1); m.mat('metal', 'concrete', i % 4 ? UNION : RED, { wear: .2 }); m.tube(0, 72, 0, 4.4, 79, 4.4, p.lod > 1 ? 20 : 8); });
  // 北侧：两排棉包和糖包的库房、一条接到沿海铁路的货运站台
  for (let k = 0; k < 7; k++) S.bld(-a + 60 + k * 104, -b + 34, 44, 17, 11, M.Shed, 'shed', 'corrugated', jig([UNION, ROOFS[1], CONC][k % 3], .95), { roof: 'corrugated', rtint: jig(ROOFS[k % 3], .9), wear: .2, green: 0, soot: .08, lit: .7 });
  S.area(rect(-a + 8, -b + 60, a - 8, -b + 104), jig(YARD, .8), 1); near2(e, () => { const r = rng(9022); for (let k = 0; k < 110; k++) { const s = mix(-a + 16, a - 16, r()), t = -b + 64 + r() * 34; S.put(s, t, r() < .5 ? 0 : PI / 2, 4, k % 3 ? 2 : 1, p => { const m = p.f(); if (k % 10 === 0) return container(p, { c: CLOTH[k % 8], seed: k }); m.mat('plain', 'plaster', jig(k % 3 ? RAW : mx(MC.canvas, MC.soil, .3), .85 + r() * .2), { wear: .2, seed: k }); const h = 1 + k % 3; for (let y = 0; y < h; y++) for (let x = 0; x < 3 - y; x++) m.box((x - (2 - y) / 2) * 1.5, y * 1.1, 0, .7, y * 1.1 + 1.05, .9); }); } }, 1); for (const s of [-300, -100, 100, 300]) floodMast(S, s, -b + 64, 20, true);
  // 锅炉房和 120 米的烟囱，架空的蒸汽管接到染房
  const bx = x0 + 600 + 46; S.put(bx, 0, 0, 40, 0, p => { const m = p.f(); m.mat('plant', 'concrete_panel', SOOTY, { wear: .4, soot: .3, lit: .8 }); m.box(0, 0, 0, 20, 36, 20); m.mat('plain', 'concrete', DARK); for (const s of [-10, 10]) m.box(s, 36, 0, 5, 42, 14); m.mat('metal', 'rust', RED, { wear: .5 }); for (const t of [-6, 0, 6]) { m.bar([-20, 21, t], [-48, 17, t], 2.6); m.bar([20, 30, t], [36, 26, t], 2.2); } }); S.put(bx + 42, 0, 0, 9, 0, p => chimney(p.f(), 6.4, 120, p.lod));
  // 甘蔗场：堆成小山的甘蔗和蔗渣，斜廊送上顶层；卡车排队卸货
  const heap = (s: number, t: number, A: number, B: number, H: number, c: RGB, sd: number): void => S.put(s, t, 0, max(A, B), 0, p => { const m = p.f(), n = p.lod > 1 ? 22 : 10, R = [1, .82, .5, .16], Y = [0, .45, .82, 1]; m.mat('plain', 'grass', c, { seed: sd, wear: .7 }); for (let j = 0; j < 3; j++) for (let k = 0; k < n; k++) { const g = (q: number, l: number): number[] => { const u = q / n * 2 * PI, v = R[l] * (1 + .1 * Math.sin(u * 3 + sd) + .06 * Math.sin(u * 5 + sd * 2)); return [Math.cos(u) * A * v, Y[l] * H, Math.sin(u) * B * v]; }, u = (k + .5) / n * 2 * PI; m.quad([g(k, j), g(k + 1, j), g(k + 1, j + 1), g(k, j + 1)], [Math.cos(u), .9, Math.sin(u)], [[0, 0], [6, 0], [6, 6], [0, 6]]); } });
  heap(-a + 90, b - 84, 48, 30, 17, mx(MC.straw, MC.olive, .35), 3); heap(-a + 196, b - 80, 38, 26, 13, mx(MC.straw, MC.olive, .45), 5); heap(bx - 4, b - 84, 40, 28, 21, mx(MC.straw, MC.canvas, .5, .95), 7); S.put(-a + 90, b - 84, 0, 90, 0, p => { conveyor(p, [0, 14, 0], [40, 56, -(b - 84) + HB]); p.f(); }); S.put(bx, 0, 0, 80, 0, p => { conveyor(p, [-4, 18, b - 96], [0, 34, 18]); p.f(); });
  // 蒸发池：染房的废水晒干，不排进海里
  for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) { const s = -a + 300 + i * 38, t = b - 108 + j * 32, c = mx([RED, IND, OCHRE][(i + j) % 3], MC.ceramic, .35 + .06 * (i % 4), .8); S.area(rect(s - 17, t - 14, s + 17, t + 14), jig(CONC, .9), 1); S.area(rect(s - 15.6, t - 12.6, s + 15.6, t + 12.6), c, 1); }
  near2(e, () => { const r = rng(9031); for (let k = 0; k < 28; k++) S.put(-a + 20 + k * 25, b - 34 + (k % 2) * 7, k % 2 ? PI : 0, 6, k % 3 ? 2 : 1, p => truck(p, { seed: k, load: (['logs', 'crates', 'canvas'] as const)[k % 3], lights: true })); for (let k = 0; k < 40; k++) if (k % 3 !== 1) S.put(x0 + 7.5 + k * 15, -HB - 7, PI / 2, 6, k % 4 ? 2 : 1, p => truck(p, { seed: k + 60, load: 'crates', lights: true })); for (let k = 0; k < 70; k++) S.put(mix(x0, x0 + 600, r()), HB + 6 + r() * 10, r() * 6, 2, 2, p => crate(p.f(), 0, 0, 1, 1.1 + r(), .8, CLOTH[k % 8])); }, 1); for (const s of [-240, -20, 200]) floodMast(S, s, b - 46, 22, true); folk(S, 84, [-a + 10, HB + 5, a - 10, b - 20], 9040, 'worker'); folk(S, 56, [x0, -b + 60, x0 + 600, -46], 9050, 'worker');
  for (let k = 0; k < 40; k++) { const q = S.w(-a + 12 + k * 19, b - 12); tree(e, q[0], q[1], 7 + hash(k, 3) * 3, 9060 + k); }
}

// ───────── 方块楼 ─────────
/** 一片八栋：每栋长 300 米、十九层，四排两列；楼间是树、球场和菜摊，十层有过街廊 */
const block = (k: number) => (ch: number, e: Era): void => {
  const q = BLOCKS[k], S = new Site(e, [q.x, q.z], q.r); if (ch < T.suburb - 8 + k * 2) return fields(S, q.a, q.b, 9400 + k); const c = [mx(MC.ceramic, MC.sand, .45, .95), mx(MC.concrete, MC.ceramic, .5), mx(MC.sand, MC.rust, .18, 1), mx(MC.ceramic, MC.vaultBlue, .14, .95)][k % 4]; S.area(rect(-q.a, -q.b, q.a, q.b), COBBLE, .95); for (let j = 0; j < 4; j++) { const t = -168 + j * 112; S.street([[-q.a, t - 26], [q.a, t - 26]], 5, RoadCls.St, { ruin: .03, lamps: true }); S.area(rect(-q.a + 14, t + 14, q.a - 14, t + 74), mx(MC.olive, MC.straw, .3, .95), .9);
    for (const s of [-158, 158]) { S.bld(s, t, 150, 7.4, 19 * 2.8 + 1.4, M.Box, 'panel', 'concrete_panel', jig(c, .96 + (j % 2) * .05), { roof: 'concrete_worn', rtint: GREY, wear: .14, green: 0, soot: .04, lit: .72 }); S.put(s, t, 0, 152, 0, p => { const m = p.f(), H = 19 * 2.8 + 1.4; m.mat('plain', 'concrete', jig(c, .8), { wear: .2 }); for (let i = 0; i < 6; i++) { const x = -125 + i * 50; m.box(x, 0, -8.6, 3.4, H + 4.6, 1.8); if (p.lod > 0) m.box(x, H, 0, 5, H + 3.4, 4); } m.mat('plain', 'concrete', k % 2 ? RED : UNION, { wear: .15 }); for (const f of [-1, 1]) m.box(f * 150.2, 0, 0, .3, H, 7.5); if (p.lod < 2) return; const r = rng(9500 + k * 40 + j * 7 + s); m.mat('metal', 'concrete', mx(MC.vaultBlue, MC.graphite, .3)); for (let i = 0; i < 34; i++) m.box(-145 + i * 8.6, H, 4, 1.2, H + 1.5 + r(), 1); }); }
    if (j < 3) for (const s of [-60, 60]) S.put(s, t + 56, 0, 52, 0, p => { const m = p.f(); m.mat('plain', 'concrete', jig(c, .86), { wear: .15 }); m.box(0, 28, 0, 2.6, 28.5, 48.4, { bottom: true }); for (const f of [-1, 1]) m.box(f * 2.5, 28.5, 0, .12, 29.7, 48.4); if (p.lod > 0) { m.mat('lamp', 'concrete', TT.warm, { lit: .5 }); for (let i = -4; i < 5; i++) m.box(0, 31.2, i * 10, .5, 31.3, .5, { bottom: true }); m.mat('plain', 'concrete', jig(c, .8)); m.box(0, 31.3, 0, 2.6, 31.6, 48.4, { bottom: true }); } });
    for (let i = 0; i < 20; i++) { const w = S.w(-q.a + 30 + i * (q.a * 2 - 60) / 19 + hash(i, j) * 6, t + 26 + hash(i, j + 9) * 38); tree(e, w[0], w[1], 6 + hash(i, k) * 4, 9600 + k * 90 + j * 20 + i); }
    near2(e, () => { for (let i = 0; i < 9; i++) S.put(-q.a + 40 + i * 78, t - 24, i % 2 ? PI : 0, 7, 1, p => i % 3 ? truck(p, { seed: i + j, load: 'canvas', lights: true }) : bus(p, i, { c: UNION })); }, 1); folk(S, 34, [-q.a + 20, t + 14, q.a - 20, t + 74], 9700 + k * 50 + j); }
};
export const places: Place[] = [
  place('jj:horn0', [[-3420, -60], [-2140, -60], [-2140, 1760], [-3420, 1760]], [T.land, T.build, T.city], horn(0)), place('jj:horn1', [[2330, -60], [3660, -60], [3660, 1720], [2330, 1720]], [T.land, T.build, T.city], horn(1)),
  place('jj:works', lot('works'), [T.city], works), ...BLOCKS.map((_, k) => place('jj:block' + k, lot('block' + k), [T.suburb - 8 + k * 2], block(k))),
];
