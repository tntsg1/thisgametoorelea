// 登陆营地（786–813）和集装箱营房（814–818）。
// 依据：八艘登陆舰冲上滩头，火炮和坦克跟着上岸（787）；两天后已经有钢板拼的浮桥码头、帐篷、指挥帐和瞭望塔，船只来回运物资（789）；南边伸出一条条浮动码头，北边是一排排整齐的集装箱营房（814）。
// 帐篷、营房怎么排，哨塔和物资堆放在哪里是推测。
import { rng } from '../../../../shared/noise.ts';
import { place, type Place } from '../../kit.ts';
import { RoadCls } from '../../site.ts';
import { boom, booth, fire, flag, laundry, razor, sandbags, tent, tower } from '../../north/kit.ts';
import { tankVeh } from '../xizhou/industry.ts';
import { people } from '../xizhou/folk.ts';
import { gunPit } from '../xizhou/war.ts';
import { floodMast, prefab, shine, stacks } from '../xizhou/lib.ts';
import { At, HUE, K, MC, Pen, T as TT, WARM, boat, container, crate, face, freighter, jig, lampBox, lst, mx, oil, pontoon, sea, truck, type P, type RGB } from './lib.ts';
import { CAMP, LANDX, T, beach, inlandAt, rect } from './plan.ts';
import { natural } from './terrain.ts';

export const SETTLE = 789;
const MUD: RGB = mx(MC.graphite, MC.sand, .42, .72), CANVAS: RGB[] = [K.khaki, mx(K.khaki, K.olive, .45), mx(K.tarp, K.khaki, .5)];
/** 指挥帐：两顶大帐拼在一起，天线杆、发电机、沙袋（789） */
function command(p: Pen): void {
  for (const [s, t] of [[-4.6, 0], [4.6, .6]]) tent(p.at(s, t), { w: 4.5, d: 3.4, wallH: 1.9, h: 4, c: CANVAS[1], seed: 789 + s, lit: .7 }); const m = p.f(); m.mat('metal', 'concrete', HUE.steel, { wear: .4 }); for (const s of [-9.4, 9.6]) { m.bar([s, 0, -2], [s, 11, -2], .1); for (const y of [7, 9, 10.6]) m.bar([s - .9, y, -2], [s + .9, y, -2], .05); for (const e of [-1, 1]) m.limb([[s, 9.6, -2], [s + e * 4, 0, -4]], [.02, .02], 3); } if (p.lod < 2) return;
  m.mat('metal', 'rust', K.olive, { wear: .5 }); m.box(12.4, .2, 1.4, 1.2, 1.5, .7); for (const e of [-.8, .8]) m.box(12.4 + e, 0, 1.4, .12, .25, .8); m.mat('plain', 'asphalt', TT.dark); m.limb([[11.2, .3, 1.4], [9.2, .06, 1.2], [8.6, .1, .8]], [.05, .05, .05], 4); m.mat('plain', 'bark', TT.plank); m.box(0, .75, 5.6, 1.3, .82, .7, { bottom: true }); for (const e of [-1.1, 1.1]) m.box(e, 0, 5.6, .06, .75, .6); m.mat('plain', 'plaster', mx(MC.canvas, MC.ceramic, .5)); m.box(0, .82, 5.6, 1.1, .84, .55);
}
/** 物资堆：盖着帆布的箱垛、油桶、集装箱 */
function dump(S: At, s: number, t: number, a: number, b: number, seed: number): void {
  const r = rng(seed * 7 + 5); for (let i = 0; i < a * b / 26; i++) { const x = s + (r() * 2 - 1) * a, z = t + (r() * 2 - 1) * b, k = r(), n = seed + i; const w = 1.6 + r() * .2; if (k < .45) S.put(x, z, Math.round(r()) * 1.571, 3, 1, p => { const m = p.f(), h = 1.5 + n % 3 * .5, c = jig(CANVAS[n % 3], .9); m.mat('plain', 'plaster', c, { seed: n, wear: .7 }); m.loft([[-w - .2, -1.3], [w + .2, -1.3], [w + .2, 1.3], [-w - .2, 1.3]], [[-w + .1, -1], [w - .1, -1], [w - .1, 1], [-w + .1, 1]], .05, h); m.cap([[-w + .1, -1], [w - .1, -1], [w - .1, 1], [-w + .1, 1]], h); if (p.lod > 2) for (const e of [-.8, .8]) { m.mat('plain', 'bark', mx(MC.canvas, MC.sand, .4)); m.bar([e, h + .02, -1.05], [e, .1, -1.4], .035); m.bar([e, h + .02, -1.05], [e, h + .02, 1.05], .035); m.bar([e, h + .02, 1.05], [e, .1, 1.4], .035); } });
    else if (k < .7) S.put(x, z, r() * 3, 2, 2, p => { const m = p.f(); for (let j = 0; j < 7; j++) crate(m, (j % 3) * 1.25 - 1.2, Math.floor(j / 3) * .95 - .8, .55, .5, .42, j % 3 ? K.olive : TT.plank, j > 4 ? .52 : 0, n + j); }); else if (k < .86) S.put(x, z, r() * 3, 2, 2, p => { const m = p.f(); for (let j = 0; j < 10; j++) oil(m, (j % 5) * .66 - 1.3, (j / 5 | 0) * .68, j % 4 ? K.olive : HUE.union, n + j); }); else S.put(x, z, Math.round(r()) * 1.571, 4, 1, p => container(p, { c: [HUE.union, K.olive, HUE.white][n % 3], seed: n })); }
}
export const camp: Place = place('h1:camp', rect(-1100, -720, 1100, 1300), [T.land, SETTLE, T.dock, T.box], (ch, e) => {
  if (ch < T.land || ch >= T.box) return; const S = new At(e, [0, 0], 0, natural), W = new At(e, [0, 0], 0, sea), r = rng(7862), set = ch >= SETTLE, bar = ch >= T.dock, ashore = (x: number) => inlandAt(x, 0)[1];
  // 冲在滩上的登陆舰，814 只留下三艘系在浮动码头外头
  if (!bar) LANDX.forEach((x, i) => { const z = ashore(x) + 65 + (i * 5) % 7; S.put(x, z, -Math.PI / 2 + (i % 3 - 1) * .035, 62, 0, p => { lst(new Pen(p.m, p.lf, p.lod, natural, p.x, p.z, p.a, 0), i + 1, { open: true, cargo: ch < SETTLE ? .9 : .4, lit: .35 }); }); /* 从跳板通上岸的车辙 */ const s = ashore(x); S.street([[x, s - 6], [x + 8 * Math.sin(i * 2), s - 60], [x + 16 * Math.sin(i * 1.3), s - 150]], 3.4, RoadCls.Dirt, { flat: true }); });
  // 浮桥码头和浮动码头
  const docks: [number, number][] = bar ? [[-700, 190], [-470, 230], [-240, 250], [0, 230], [230, 250], [460, 210]] : set ? [[-705, 150], [-255, 170], [430, 140]] : [];
  docks.forEach(([x, len], i) => { const z = ashore(x) - 12; W.put(x, z - 3, 0, 9, 0, p => { const m = p.f(), y = natural(p.x, p.z - 8) + .2; m.mat('metal', 'rust', jig(HUE.zinc, .8), { wear: .9 }); face(m, [[-4, y, -10], [4, y, -10], [4, .8, 4], [-4, .8, 4]], [0, 1, .1]); face(m, [[-4, y - .2, -10], [4, y - .2, -10], [4, .55, 4], [-4, .55, 4]], [0, -1, -.1]); for (const e of [-4, 4]) m.bar([e, y, -10], [e, .8, 4], .2); }); pontoon(W, x, z, len, i, { w: 5, lit: true }); for (let k = 2; k < len / 9.6; k += 5) shine(W, 4, 1.6, W.put(x, z + k * 9.6, 0, 1, 2, () => {}));
    for (let k = 0; k < 4; k++) W.put(x + (k % 2 ? 1 : -1) * 1.6, z + 24 + k * len / 5, Math.PI / 2, 4, 2, p => { const q = new Pen(p.m, p.lf, p.lod, () => .82, p.x, p.z, p.a, .82); if (k % 3) truck(q, { c: [K.olive, HUE.union][k % 2], load: k % 2 ? 'crates' : 'canvas', seed: k + i }); else container(q, { c: HUE.union, seed: k }); }); people(new At(e, [0, 0], 0, () => .82) as never, [[x, z + len * .5, 7, 4, 'worker'], [x, z + len * .85, 5, 4, 'worker']], i + 40);
    const end = z + len; if (bar) { const k = i % 3; W.put(x + 22, end - (k === 1 ? 20 : 60), Math.PI / 2 * (i % 2 ? 1 : -1), k === 1 ? 70 : 62, 0, p => k === 0 ? lst(p, i + 11, { open: false, cargo: .5, lit: .5 }) : k === 1 ? freighter(p, i, { L: 104, lit: .5, open: true }) : boat(p, i, { L: 26, tug: true, lit: .5 })); } if (i % 2 === 0) W.put(x - 10, z + len * .55, Math.PI / 2, 14, 1, p => boat(p, i + 20, { lit: .4 })); });
  // 锚地上等着的船（推测）
  for (const [x, z, a, k] of bar ? [[-420, 900, .2, 1], [620, 1080, 2.9, 2], [120, 1220, .1, 5]] : [[-300, 760, .15, 1], [520, 980, 3, 3], [60, 1180, .3, 4]]) W.put(x, z, a, 72, 0, p => k % 2 ? freighter(p, k, { L: 112, lit: .6 }) : lst(p, k + 30, { open: false, cargo: .8, lit: .4 }));
  if (!set) { // 刚登陆：滩上一堆堆卸下来的东西，坦克和火炮往北边推
    for (let i = 0; i < 9; i++) { const x = -860 + i * 210, z = ashore(x) - 62; dump(S, x, z, 20, 10, i + 786); } for (let i = 0; i < 18; i++) { const x = -800 + r() * 1700, z = ashore(x) - 80 - r() * 480; S.put(x, z, -1.57 + (r() - .5) * .9, 5, 1, p => tankVeh(p, { c: K.olive, seed: i })); } for (let i = 0; i < 6; i++) gunPit(S, -500 + i * 190, ashore(-500 + i * 190) - 130, -1.57, i + 3, K.olive); people(S, Array.from({ length: 26 }, (_, i): [number, number, number, number, 'worker'] => { const x = -860 + i * 70; return [x, ashore(x) - 40 - (i * 53) % 220, 7, 14, 'worker']; }), 7861); return;
  }
  // 路：一条沿滩的，几条往北的
  const Z = (x: number, d: number) => ashore(x) - d, along = (d: number): P[] => Array.from({ length: 15 }, (_, i) => { const x = CAMP.x0 - 60 + i * 101; return [x, Z(x, d)]; }), cls = bar ? RoadCls.New : RoadCls.Dirt; S.street(along(110), bar ? 4.4 : 4, cls, { flat: true }); for (const x of [-500, -120, 260]) S.street([[x, Z(x, 40)], [x, -200], [x + 10, -460], [x + 24, -700]], bar ? 3.8 : 3.4, cls, { flat: true });
  /* 踩烂的地：一团团叠起来，没有硬边 */ for (let i = 0; i < 150; i++) { const x = CAMP.x0 - 40 + r() * (CAMP.x1 - CAMP.x0 + 80), z = Z(x, 70 + 370 * r()); S.spot(x, z, 26 + r() * 46, i % 3 ? MUD : mx(MUD, K.grass, .3), .2, .4, i); }
  if (!bar) { // 帐篷：六个方阵
    for (let b = 0; b < 8; b++) { const x0 = -690 + (b % 4) * 300 + (b % 4 > 1 ? 40 : 0), z0 = -110 - (b >> 2) * 150; for (let j = 0; j < 11; j++) for (let i = 0; i < 18; i++) { if (r() < .06 || i % 6 === 5) continue; const x = x0 + i * 9.4 + (r() - .5) * .6, z = z0 - j * 11 + (r() - .5) * .6; if (beach(x, z) < 130 || Math.min(...[-500, -120, 260].map(v => Math.abs(x - v - 6))) < 10) continue; const k = b * 200 + j * 18 + i; S.put(x, z, Math.PI / 2 + (r() - .5) * .06, 4.6, 1, p => tent(p, { w: 3.2, d: 2.3, wallH: 1.1, h: 2.7, c: jig(CANVAS[k % 3], .9 + k % 5 * .04), seed: k, lit: k % 3 ? .55 : 0 })); if (k % 37 === 5) { S.put(x + 7.7, z + 7, 0, 1.4, 2, p => fire(p, true, true, k)); shine(S, 1.2, 2.4); } if (k % 17 === 2) S.put(x + 7.7, z - 6, 1.57, 3, 3, p => laundry(p, 5, k)); } }
    for (let i = 0; i < 7; i++) dump(S, -760 + i * 210, Z(-760 + i * 210, 88), 34, 9, i + 800); people(S, Array.from({ length: 40 }, (_, i): [number, number, number, number, 'worker' | 'civ'] => [-700 + (i * 173) % 1230, -70 - (i * 97) % 330, 5, 9, i % 4 ? 'worker' : 'civ']), 7891);
  } else { // 整整齐齐的集装箱营房
    for (let j = 0; j < 9; j++) for (let i = 0; i < 8; i++) { const x = -700 + i * 160 + (i > 3 ? 20 : 0), z = -52 - j * 39; if ([-500, -120, 260].some(v => Math.abs(x + 27 - v) < 30 + 8)) continue; for (const s of [0, 66]) { if ([-500, -120, 260].some(v => Math.abs(x + s - v - 6) < 36)) continue; prefab(S, x + s, z, j % 2 ? Math.PI : 0, 9, { fl: 2, seed: 8140 + j * 20 + i * 2 + (s ? 1 : 0), lit: .55, c: (i + j) % 5 ? HUE.white : HUE.union, top: (i * 3 + j) % 4 ? HUE.white : HUE.zinc }); } }
    for (let i = 0; i < 6; i++) dump(S, -700 + i * 240, Z(-700 + i * 240, 86), 40, 8, i + 814); people(S, Array.from({ length: 46 }, (_, i): [number, number, number, number, 'worker' | 'civ'] => [-700 + (i * 173) % 1230, -34 - ((i * 7) % 9) * 39, 4, 9, i % 3 ? 'worker' : 'civ']), 8141); for (const x of [-500, -120, 260]) S.put(x + 9, -424, 0, 4, 2, p => { booth(p, { lit: true, seed: 814 }); boom(p.at(-5, 0), 7); });
  }
  // 指挥帐、旗杆、瞭望塔、探照灯、外圈的沙袋和铁丝网（789）
  S.put(-200, -250 + (bar ? -190 : 40), 0, 15, 1, p => command(p)); shine(S, 3, 3); S.put(-176, -196 + (bar ? -220 : 40), 0, 2, 1, p => flag(p, 13, HUE.union, HUE.white)); const RIM: P[] = [[-830, -30], [-840, -260], [-790, -470], [-420, -520], [0, -530], [380, -510], [640, -440], [690, -230], [680, -40]]; RIM.forEach((q, i) => { if (i % 2 === 0) { S.put(q[0], q[1], i, 4, 0, p => tower(p, { h: 10, steel: true, lit: true, seed: i })); shine(S, 11, 5); } });
  for (let i = 0; i < RIM.length - 1; i++) { const a = RIM[i], b = RIM[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 14), g = Math.atan2(b[1] - a[1], b[0] - a[0]); for (let k = 0; k < n; k++) { const u = (k + .5) / n, x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u; if ([-500, -120, 260].some(v => Math.abs(x - v - 12) < 12)) continue; S.put(x, z, g, 7.4, 2, p => razor(p, 13, k + i * 40)); if (k % 6 === 2) S.put(x + Math.sin(g) * 5, z - Math.cos(g) * 5, g, 4, 2, p => sandbags(p, [[-3, 0], [3, 0]], 4, k)); } }
  for (const [x, z] of [[-640, 60], [-360, 40], [-60, 40], [180, 30], [420, 40]]) floodMast(S, x, z - 30, 16, true); for (let i = 0; i < 14; i++) S.put(-740 + i * 92, Z(-740 + i * 92, 104 + (i % 2) * 6), i % 2 ? 0 : Math.PI, 5, 2, p => truck(p, { c: [K.olive, HUE.union, K.khaki][i % 3], load: i % 3 ? 'canvas' : 'crates', seed: i, lights: true })); stacks(S, 330, Z(330, 150), 26, 9, 789, 18); void lampBox; void WARM;
});
