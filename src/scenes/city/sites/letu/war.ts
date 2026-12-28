// 第一、二道防线之间：三年战争掉下来的空间站和电梯碎块，后来被启蒙会拿来藏蜂房和高炮；决战那天南北两个突破口（1047）。
// 写到的：钢筋混凝土的残骸里有战前的房屋，也有空间站的碎块（1047）；坦克停在高处开炮，步兵和长着利爪的骑手冲过第二道（1047）；战后有人来拆东西，天上有秃鹫（1048）。突破口开在南北两边是推测。
import { RoadCls } from '../../site.ts';
import { CHAR, DUST, PI, SANDY, SCALE, SHELLW, Site, TAU, UNION, aaPit, bushes, canPiece, carPiece, cos, drones, folk, hash, hive, hypot, jig, junk, mx, near2, own, pile, place, rank, rect, relics, ringPiece, rng, rubble, sin, tankVeh, tent, truck, walker, wingPiece, type P, type Pen } from './kit.ts';
import { DX, DZ, GAP, GX, GZ, T, scars } from './plan.ts';
import { LPLOTS, type LPlotId } from '../../../../shared/letu.ts';

/** 一处占的那几格：四边的米数 */
export const lot = (id: LPlotId): [number, number, number, number] => { const q = LPLOTS[id]; return [GX + DX * q[0], GZ - DZ * (q[1] + q[3]), GX + DX * (q[0] + q[2]), GZ - DZ * q[1]]; };
const mid = (id: LPlotId): P => { const q = lot(id); return [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2]; };
/** 摔下来的大件：四周一圈压碎的断楼、碎壳、散落的梁；里面藏着蜂房和高炮 */
function crash(id: LPlotId, seed: number, R: number, items: (S: Site) => void, hides: readonly [number, number, number][]) {
  const [x0, z0, x1, z1] = lot(id), [cx, cz] = mid(id), A = (x1 - x0) / 2, B = (z1 - z0) / 2; return place(`lt:${id}`, rect(x0, z0, x1, z1), [T.war, T.dig, T.up, T.fight, T.after, T.calm], (ch, e) => {
    if (ch === 0) return; const S = new Site(e, [cx, cz], 0), r = rng(seed); relics(S, A - 10, B - 10, seed, { dens: .62, no: (s: number, t: number) => hypot(s, t * 1.15) < R + 26 }); items(S);
    for (let i = 0; i < 30; i++) { const g = r() * TAU, d = R * (.35 + .95 * r()); S.put(cos(g) * d, sin(g) * d * .8, r() * TAU, 8, 1, p => { const q = own(p); return pile(p, 1.6 + q() * 5, .8 + q() * 2.2, i % 3 ? 'rust' : 'rubble', i % 3 ? mx(jig(SHELLW, .6 + .3 * q()), SCALE, .3) : jig(DUST, .84), i); }); } for (let i = 0; i < 12; i++) S.spot((r() - .5) * R * 2, (r() - .5) * R * 1.6, 10 + r() * 22, i % 3 ? SANDY : mx(SCALE, SANDY, .4), .5, .5, i); near2(e, () => { for (let i = 0; i < 26; i++) { const g = r() * TAU, d = R * (.3 + r()); S.put(cos(g) * d, sin(g) * d * .8, r() * 6, 3, 2, p => junk(p, 2.6, i + seed)); } for (let i = 0; i < 18; i++) bushes(S, (r() - .5) * A * 1.8, (r() - .5) * B * 1.8, 5, 3, i + seed, .2, .9); });
    if (ch < T.dig) return; const dead = ch >= T.fight, gone = ch >= T.calm; hides.forEach(([s, t, a], i) => { if (i % 3 === 2) aaPit(S, s, t, a, seed + i, dead); else if (!gone) S.put(s, t, a, 9, 0, p => hive(p, seed + i, { net: true, empty: dead, dead: dead && i % 2 === 0 })); }); if (dead && !gone) for (let i = 0; i < 4; i++) S.put((r() - .5) * R * 2.4, (r() - .5) * R * 1.8, 0, 26, 2, p => drones(p, 16, 24, i + seed)); if (ch >= T.after && !gone) { folk(S, 14, [-R, -R * .7, R, R * .7], seed, 'civ', () => false, .6); S.put(R * .7, R * .8, 1.2, 5, 1, p => truck(p, { c: SCALE, load: 'crates', seed })); }
  });
}
export const wrecks = [
  crash('ring', 401, 170, S => { S.put(-20, 6, .5, 150, 0, p => ringPiece(p, 210, 17, 1.15, 401)); S.put(120, -120, 2.1, 60, 0, p => ringPiece(p, 210, 17, .3, 402)); S.put(-150, 130, .9, 46, 0, p => canPiece(p, 8, 38, 403)); }, [[-60, 60, -.6], [40, 90, -.4], [110, 40, .2], [-110, -70, .5], [150, -20, 0]]),
  crash('arc', 411, 150, S => { S.put(10, -10, 3.7, 130, 0, p => ringPiece(p, 210, 17, .82, 411)); S.put(-130, 90, .4, 60, 0, p => wingPiece(p, 96, 412)); S.put(140, 120, 1.2, 40, 0, p => canPiece(p, 6.4, 30, 413)); }, [[-50, -70, 2.6], [60, 70, 3], [0, 110, 1.6], [-120, 10, 2.8]]),
  crash('can', 421, 110, S => { S.put(-40, 6, .25, 60, 0, p => canPiece(p, 11, 74, 421)); S.put(104, -26, 1.7, 40, 0, p => canPiece(p, 11, 34, 422)); S.put(60, 90, -.3, 50, 0, p => wingPiece(p, 70, 423)); }, [[-30, 48, 2.8], [44, -60, .3], [130, 50, 3.1]]),
  crash('wing', 431, 120, S => { S.put(-40, 0, .16, 120, 0, p => wingPiece(p, 190, 431)); S.put(120, 40, 2.4, 60, 0, p => wingPiece(p, 90, 432)); S.put(60, -70, .8, 30, 0, p => canPiece(p, 5.4, 26, 433)); }, [[-70, 50, .1], [30, 60, -.2], [150, -40, .2]]),
  crash('car', 441, 90, S => { S.put(0, 0, .7, 40, 0, p => carPiece(p, 441)); S.put(-96, 60, 2.1, 36, 0, p => carPiece(p, 442)); }, [[50, 60, 2.2], [-40, -70, 1.6]]),
  crash('pod', 451, 90, S => { S.put(10, -10, 2.2, 36, 0, p => canPiece(p, 8.6, 44, 451)); S.put(-90, 70, .5, 60, 0, p => ringPiece(p, 210, 17, .22, 452)); }, [[60, 40, -.7], [-50, -60, .4]]),
];

/** 突破口：弹坑、烧毁的坦克和装甲、车辙；战后只剩残骸 */
const gapAt = (g: number, r: number, side = 0): P => { const a = GAP[g][0] + side; return [-40 + cos(a) * r, -30 + sin(a) * r]; };
const burnt = (p: Pen, seed: number): void => tankVeh(p, { c: mx(CHAR, SCALE, .3 + .3 * hash(seed, 1, 1)), seed, turret: seed % 3 > 0 });
export const field = [0, 1].map(g => { const a = gapAt(g, 1300), b = gapAt(g, 3300), box = rect(Math.min(a[0], b[0]) - 700, Math.min(a[1], b[1]), Math.max(a[0], b[0]) + 700, Math.max(a[1], b[1])); return place(`lt:gap${g}`, box, [T.fight, T.after, T.calm], (ch, e) => {
  if (ch < T.fight) return; const S = new Site(e, [0, 0], 0), hot = ch < T.after, faded = ch >= T.calm, r = rng(1047 + g), dir = GAP[g][0], sp = (rr: number, w: number): P => gapAt(g, rr, (r() - .5) * w);
  scars.forEach(([x, z, R], i) => { if ((z < 0 ? 0 : 1) === g) { S.spot(x, z, R * 1.9, mx(CHAR, SANDY, faded ? .75 : .35), faded ? .3 : .6, .4, i); S.spot(x, z, R * .8, mx(CHAR, DUST, .3), faded ? .25 : .7, .3, i); } }); for (let i = 0; i < 5; i++) { const s = (i - 2) * .034; S.street([gapAt(g, 3300, s * 1.4), gapAt(g, 2600, s * 1.1 + .01), gapAt(g, 2100, s), gapAt(g, 1420, s * .7)], 2.2, RoadCls.Dirt); }
  for (let i = 0; i < (faded ? 9 : 24); i++) { const q = sp(1480 + r() * 1300, .3), d = dir + PI + (r() - .5) * .9; S.spot(q[0], q[1], 7, CHAR, .6, .4, i); S.put(q[0], q[1], d, 5, 0, p => burnt(p, i + g * 40)); } for (let i = 0; i < (faded ? 10 : 30); i++) { const q = sp(1440 + r() * 1100, .34); S.put(q[0], q[1], r() * TAU, 4, 1, p => walker(p, i + 700 * g, 'dead')); S.spot(q[0], q[1], 5, CHAR, .5, .4, i); }
  for (let i = 0; i < 10; i++) { const q = sp(1500 + r() * 1200, .34); S.put(q[0], q[1], 0, 26, 2, p => drones(p, 18, 24, i + 90 * g)); }
  if (hot) { /* 高坡上的一排坦克，后面跟着的步兵 */ for (let i = 0; i < 16; i++) { const q = gapAt(g, 3080 + (i % 3) * 34, (i - 7.5) * .0165); S.put(q[0], q[1], dir + PI + .06 * (i % 5 - 2), 5, 0, p => tankVeh(p, { c: UNION, seed: i })); } for (let i = 0; i < 14; i++) { const q = gapAt(g, 1560 + i * 104, (i % 5 - 2) * .02); S.put(q[0], q[1], dir + PI + .1 * (i % 3 - 1), 5, 0, p => tankVeh(p, { c: UNION, seed: i + 20 })); S.put(q[0] - cos(dir + PI) * 11, q[1] - sin(dir + PI) * 11, dir + PI - PI / 2, 9, 2, p => rank(p, Array.from({ length: 10 }, (_, k): [number, number] => [(k % 5 - 2) * 2.3, Math.floor(k / 5) * 2.6 + (k % 2)]), { exo: true, step: true, seed: i })); } }
  else if (!faded) { /* 打扫战场 */ for (let i = 0; i < 9; i++) { const q = sp(1500 + r() * 1200, .3); S.put(q[0], q[1], r() * 6, 5, 1, p => truck(p, { c: i % 3 ? UNION : SCALE, load: i % 2 ? 'armor' : 'crates', seed: i })); folk(S, 9, [q[0] - 22, q[1] - 22, q[0] + 22, q[1] + 22], i + 50 * g, i % 3 ? 'worker' : 'civ', () => false, .5); } const q = gapAt(g, 2900, .03); for (let i = 0; i < 8; i++) S.put(q[0] + (i % 4) * 14, q[1] + Math.floor(i / 4) * 18, 0, 7, 1, p => tent(p, { w: 8, d: 12, c: UNION, seed: i, lit: .5 })); }
}); });
/** 第二、三道之间的街上：打下来以后的拉锯 */
export const streets = place('lt:streets', rect(-1500, -1300, 1400, -640), [T.fight, T.after, T.calm], (ch, e) => {
  if (ch < T.fight || ch >= T.calm) return; const S = new Site(e, [0, 0], 0), r = rng(77); for (let i = 0; i < 16; i++) { const x = GX + DX * (Math.floor(r() * 5) - 1) + (r() - .5) * 9, z = -680 - r() * 560; S.spot(x, z, 6, CHAR, .6, .4, i); S.put(x, z, PI / 2 + (r() - .5), 5, 1, p => i % 2 ? burnt(p, i + 80) : walker(p, i + 900, 'dead')); } for (let i = 0; i < 12; i++) rubble(S, GX + DX * (i % 5 - 1) + 10, -690 - (i * 47) % 540, 7, 5, 1.4, i + 60); if (ch < T.after) for (let i = 0; i < 6; i++) S.put(GX + DX * (i % 3), -700 - i * 74, PI / 2, 5, 0, p => tankVeh(p, { c: UNION, seed: i + 60 }));
});
