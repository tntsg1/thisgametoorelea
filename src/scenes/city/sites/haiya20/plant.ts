// 制药公司的院子：药厂该有的配套。西边是污水站（制药废水先曝气再沉淀，才许排），西北是锅炉房和冷却塔（蒸汽灭菌、空调冷冻水），
// 北边是带围堰的溶剂罐区（提取和合成用的乙醇、丙酮，漏了也流不出围堰），一条管廊把三处接进大楼北墙。荒了两百年：池子干了，罐体锈穿。布置是推测。
import { rng } from '../../../../shared/noise.ts';
import { M } from '../../city.ts';
import { jig, rod, T, type Pen, type Site } from '../../north/kit.ts';
import { C as MC, mx } from '../../pal.ts';
import { wrecks } from '../../ruins/bits.ts';
import { Marks, rail } from '../xizhou/lib.ts';
import { pipeRack } from '../xizhou/industry.ts';
const CON = mx(MC.concrete, MC.graphite, .16, .9), MUD = mx(MC.soil, MC.graphite, .5, .6), RUSTY = mx(MC.rust, MC.graphite, .35, .85), PALE = mx(MC.alloy, MC.ceramic, .3, .86), old = { seed: 7, wear: 1, soot: .3, green: .16 };
/** 沉淀池：水从中心筒冒上来，慢慢流向四周的溢流堰，泥沉到锥底，刮泥桥绕着中心转 */
function settler(p: Pen, R: number, a: number) {
  const m = p.f(), n = p.lod > 2 ? 32 : p.lod > 1 ? 20 : 12, at = (r: number, i: number, y: number) => [Math.cos(i / n * 6.28318) * r, y, Math.sin(i / n * 6.28318) * r];
  m.mat('plain', 'concrete_worn', CON, old); m.tube(0, -.6, 0, R + .3, 1.3, R + .3, n, false); for (let i = 0; i < n; i++) { const c = Math.cos((i + .5) / n * 6.28318), d = Math.sin((i + .5) / n * 6.28318), uv = [[0, 0], [1, 0], [1, 1], [0, 1]]; m.quad([at(R, i, 1.3), at(R, i + 1, 1.3), at(R + .3, i + 1, 1.3), at(R + .3, i, 1.3)], [0, 1, 0], uv); m.quad([at(R, i, .1), at(R, i + 1, .1), at(R, i + 1, 1.3), at(R, i, 1.3)], [-c, 0, -d], uv, .7); if (p.lod > 1) { m.quad([at(R - .8, i, .85), at(R - .8, i + 1, .85), at(R - .02, i + 1, .85), at(R - .02, i, .85)], [0, 1, 0], uv, .8); m.quad([at(R - .8, i, .6), at(R - .8, i + 1, .6), at(R - .8, i + 1, 1.05), at(R - .8, i, 1.05)], [-c, 0, -d], uv, .8); } }
  m.mat('plain', 'concrete_worn', MUD, { seed: 3, wear: 1, green: .4 }); m.cap(Array.from({ length: n }, (_, i) => [Math.cos(i / n * 6.28318) * R, Math.sin(i / n * 6.28318) * R]), .12, .7); m.mat('plain', 'concrete_worn', CON, old); m.tube(0, 0, 0, .6, 1.9, .6, 12); if (p.lod < 1) return;
  m.mat('metal', 'rust', RUSTY, { wear: 1 }); m.tube(0, .5, 0, 1.7, 1.5, 1.7, 14, false); const q = p.at(0, 0, a, true).f(); q.mat('metal', 'rust', RUSTY, { wear: 1 }); q.box(R / 2, 1.75, 0, R / 2 + .3, 1.95, .55, { bottom: true }); for (const e of [-.5, .5]) rail(q, 0, R + .3, 1.95, e, p.lod); if (p.lod > 1) for (let i = 1; i < 7; i++) q.bar([R * i / 7, 1.8, 0], [R * i / 7 + .3, .15, 0], .06);
}
/** 曝气池：三格，池底一排排微孔曝气管，走道板上架着配气支管 */
function aerate(p: Pen, A: number, B: number) {
  const m = p.f(); m.mat('plain', 'concrete_worn', CON, old); for (const e of [-1, 1]) { m.box(0, -.6, e * B, A + .2, 1.7, .2); m.box(e * A, -.6, 0, .2, 1.7, B); } for (const s of [-A / 3, A / 3]) m.box(s, -.2, 0, .15, 1.6, B); m.mat('plain', 'concrete_worn', MUD, { seed: 5, wear: 1, green: .5 }); m.flat(-A, -B, A, B, .1, .65); if (p.lod < 1) return;
  m.mat('plain', 'concrete_worn', CON, old); m.box(0, 1.6, 0, A, 1.75, .6, { bottom: true }); m.mat('metal', 'concrete', PALE, { wear: .8, soot: .3 }); m.limb([[-A - 5, 2.1, 0], [A, 2.1, 0]], [.24, .24], p.lod > 2 ? 10 : 6, true); for (const e of [-.56, .56]) rail(m, -A, A, 1.75, e, p.lod);
  if (p.lod > 1) for (let i = 0; i < 9; i++) { const s = -A + (i + .5) * A * 2 / 9; for (const e of [-1, 1]) { m.bar([s, 2.1, 0], [s, 1.95, e * .9], .1); m.bar([s, 1.95, e * .9], [s, .3, e * .95], .1); if (p.lod > 2) m.bar([s, .26, e * .9], [s, .26, e * (B - .5)], .09); } }
}
/** 卧式溶剂罐：两只鞍座，罐顶人孔和呼吸阀 */
function vessel(p: Pen, L: number, R: number, seed: number) {
  const m = p.f(), n = p.lod > 2 ? 20 : p.lod > 1 ? 12 : 8, y = R + .7; m.mat('plain', 'rust', mx(PALE, RUSTY, (seed % 5) / 6), { ...old, seed }); m.limb([[-L - R * .32, y, 0], [-L - R * .2, y, 0], [-L, y, 0], [L, y, 0], [L + R * .2, y, 0], [L + R * .32, y, 0]], [R * .4, R * .8, R, R, R * .8, R * .4], n, true); m.mat('plain', 'concrete_worn', CON, old); for (const e of [-.6, .6]) m.box(L * e, -.3, 0, .2, y - R * .5, R * .8); if (p.lod < 2) return;
  m.mat('metal', 'rust', RUSTY, { wear: 1 }); m.tube(L * .3, y + R - .08, 0, .34, y + R + .22, .34, 12); m.tube(-L * .4, y + R - .05, 0, .06, y + R + 1.1, .06, 6); m.tube(-L * .4, y + R + 1, 0, .16, y + R + 1.25, .16, 8); m.bar([-L * .8, y - R, 0], [-L * .8, .35, 0], .12); m.bar([-L * .8, .35, 0], [-L * .8, .35, R + 1], .12); m.tube(-L * .8, .3, R * .7, .17, .5, .17, 8); if (p.lod > 2) for (let i = 0; i < 9; i++) { const Y = .2 + i * .3; rod(m, [L * .3 - .22, Y, R + .12], [L * .3 + .22, Y, R + .12], .03); }
}
/** 机力通风冷却塔：四面百叶进风，顶上一只风筒 */
function cooler(p: Pen, k: number) {
  const m = p.f(), n = p.lod > 2 ? 20 : 10; m.mat('plain', 'concrete_worn', CON, old); m.box(0, -.4, 0, 3.4, .5, 3.4); m.mat('plain', 'corrugated', mx(PALE, MC.canvas, .4, .9), { ...old, seed: k }); m.box(0, 2.3, 0, 3.1, 5.6, 3.1, { bottom: true }); for (const e of [-1, 1]) for (const f of [-1, 1]) m.box(e * 2.9, .5, f * 2.9, .18, 2.3, .18); m.tube(0, 5.6, 0, 1.9, 7.2, 1.75, n, false); m.mat('plain', 'concrete', T.dark); m.cap(Array.from({ length: n }, (_, i) => [Math.cos(i / n * 6.28318) * 1.7, Math.sin(i / n * 6.28318) * 1.7]), 6.2, .5);
  if (p.lod > 1) { m.mat('plain', 'plaster', mx(PALE, MC.canvas, .3, .8), old); for (let i = 0; i < 5; i++) for (const e of [-1, 1]) { m.box(0, .7 + i * .32, e * 3, 2.7, .74 + i * .32, .16, { bottom: true }); m.box(e * 3, .7 + i * .32, 0, .16, .74 + i * .32, 2.7, { bottom: true }); } m.mat('metal', 'rust', RUSTY, { wear: 1 }); for (let i = 0; i < 4; i++) { const a = i * 1.5708 + k; m.bar([0, 6.5, 0], [Math.cos(a) * 1.6, 6.45, Math.sin(a) * 1.6], .22, .04); } }
}
export function plant(S: Site) {
  const r = rng(2077), wear = { wear: 1, soot: .5, green: .2 };
  for (const [i, [x, z]] of ([[-122, 8], [-122, 34]] as const).entries()) S.put(x, z, 0, 11, 0, p => settler(p, 9.5, 1 + i * 2.2)); S.put(-88, 20, Math.PI / 2, 17, 0, p => aerate(p, 15, 6)); S.put(-88, 44, 0, 8, 1, p => { const m = p.f(); m.mat('plain', 'brick', mx(MC.rust, MC.concrete, .5, .8), old); m.box(0, -.5, 0, 5, 3.4, 3); m.mat('plain', 'concrete_worn', CON, old); m.box(0, 3.4, 0, 5.3, 3.65, 3.3, { bottom: true }); m.mat('plain', 'concrete', T.dark); m.box(-2, 0, 3.02, .8, 2.2, .02); m.box(2, 1, 3.02, 1, 2.2, .02); });
  S.bld(-108, -72, 17, 10, 11, M.Shed, 'shed', 'brick', mx(MC.rust, MC.concrete, .55, .8), { roof: 'corrugated', rtint: RUSTY, keep: .86, ...wear }); S.bld(-134, -72, 2.1, 2.1, 42, M.Chimney, 'plain', 'brick', mx(MC.rust, MC.concrete, .5, .78), wear); for (let i = 0; i < 3; i++) S.put(-122 + i * 8, -98, 0, 4.4, 0, p => cooler(p, i));
  S.bld(-44, -92, 26, 13, 8.5, M.Shed, 'shed', 'corrugated', jig(PALE, .8), { roof: 'corrugated', rtint: mx(RUSTY, PALE, .4), keep: .7, ...wear }); S.bld(150, -84, 24, 17, 9.5, M.Shed, 'shed', 'corrugated', mx(MC.vaultBlue, MC.concrete, .7, .8), { roof: 'corrugated', rtint: RUSTY, keep: .92, ...wear });
  S.put(72, -84, 0, 26, 0, p => { const m = p.f(); m.mat('plain', 'concrete_worn', CON, old); m.box(0, -.4, 0, 23.6, .12, 12.6); for (const e of [-1, 1]) { m.box(0, -.4, e * 12.6, 23.8, 1.1, .16); m.box(e * 23.6, -.4, 0, .16, 1.1, 12.6); } if (p.lod > 0) { m.mat('metal', 'concrete', PALE, { wear: .9, soot: .4 }); for (const z of [-1, 0, 1]) m.limb([[-21, .5, z * .5], [21, .5, z * .5]], [.11, .11], 6, true); } }); for (let i = 0; i < 10; i++) S.put(72 - 17.6 + (i % 5) * 8.8, i < 5 ? -90.5 : -77.5, Math.PI / 2, 5, 0, p => vessel(p, 3.6, 1.45, i * 3 + 1));
  pipeRack(S.e, [[-90, -66], [-90, -44], [4, -44], [48, -44], [48, -70]], 5.2, 3); pipeRack(S.e, [[11.5, -44], [11.5, -21]], 5.2, 4);
  // 停车场：车还停在两百年前的车位上
  const k = new Marks(), line = mx(MC.ceramic, MC.concrete, .4, .8), cars: [number, number, number][] = []; for (const [row, z] of [28, 48, 68].entries()) for (let i = 0; i < 17; i++) { const x = 128 + i * 2.9; if (i < 17 && r() < .7) k.add(line, x - .06, z - 2.6, x + .06, z + 2.6); if (r() < (row === 1 ? .62 : .4) && i < 16) cars.push([x + 1.45, z + (r() - .5) * .8, Math.PI / 2 + (r() < .5 ? Math.PI : 0) + (r() - .5) * .1]); } k.put(S); wrecks(S, cars, 61, .95);
}
