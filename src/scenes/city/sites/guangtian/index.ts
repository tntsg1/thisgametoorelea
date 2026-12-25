// 广田市：海涯行省西北部的大废城，战前八百多万人（796）。规划见 plan.ts，手工场地见 places.ts，攻城留在地上的痕迹见 scar.ts，依据见 docs/cloud/资料-海涯行省.md。
import { Path, type P } from '../../poly.ts';
import { Z, cutBy, within, type Site as Def, type SiteDef } from '../../site.ts';
import { M, Use, estateBlock, filled, jit, oldBlock, urbanBlock, type Bld, type Ctx } from '../../city.ts';
import { CON } from '../haibei/fort.ts';
import { BOX, LAND, LINES, LOTS, SITE, T, denseAt, hitAt, mid, outAt, riverD, weightAt, wildAt, zoneAt } from './plan.ts';
import { places as make } from './places.ts';
import { scar } from './scar.ts';
import { ground, plain } from './terrain.ts';

const at = within(LOTS.map(q => [q.id, q.p])), REGION = LAND.map(([x, z]): P => { const l = Math.hypot(x, z); return [x + x / l * 640, z + z / l * 640]; });
/** 出城的大路一直是柏油路，不在城边断掉 */
const main = new Path(LINES.filter(l => l.hw > 9).map(l => l.pts), 30);
/** 荒了两百年的大城：楼大多还立着，玻璃早没了，一部分只剩骨架 */
const build = (c: Ctx) => filled(() => {
  const { bl, r } = c; if (bl.use !== Use.Built || bl.z !== Z.Urban && bl.z !== Z.OldRes && bl.z !== Z.Estate) return false; const k = mid(...bl.c); if (bl.z === Z.Urban) urbanBlock(c); else if (bl.z === Z.Estate) estateBlock(c, k > .02 || r() < .4); else oldBlock(c);
  for (const b of c.out) { if (b.m === M.Rubble || b.m === M.House || b.m === M.Podium) continue; b.soot = Math.max(b.soot, r() * .3); if (b.h > 26 && r() < .13) Object.assign(b, { m: M.Frame, sty: 'frame', mat: 'concrete_worn', h: Math.max(1, Math.round(b.h / 3.2)) * 3.2, tint: jit(r, CON[b.seed & 3], .08), fallen: false }); else if ((b.sty === 'curtain' || b.sty === 'curtainG') && r() < .55) { b.sty = 'grid'; b.mat = 'concrete_worn'; b.tint = jit(r, CON[b.seed & 3], .1); } if (r() < .26) b.keep = Math.min(b.keep, .45 + r() * .5); } return true;
});
/** 三天攻城（794–796）：进攻走廊里的楼被炮火犁过，挨得重的只剩瓦砾，挨得轻的缺了半截 */
const storm = (q: Bld): void => {
  if (q.m === M.Rubble) return; const h = hitAt(q.x, q.z); if (h < .06) return; const v = (q.seed * 7919 & 1023) / 1023, w = (q.seed * 104729 & 255) / 255; q.soot = Math.max(q.soot, h * (.4 + .6 * w)); q.lit = 0;
  if (v < h * .46) { Object.assign(q, { m: M.Rubble, sty: 'plain', mat: 'rubble', roof: 'rubble', tint: CON[q.seed & 3].map(c => c * .84), h: Math.min(11, 2.4 + q.h * .07 + w * 3), keep: 1, lean: 0, fallen: false, green: 0 }); q.rtint = q.tint; } else if (v < h * 1.3 && q.m !== M.House) { q.keep = Math.min(q.keep, .16 + .7 * w); q.green *= .5; }
};
const open = (): Def => ({
  center: [700, 1750], weight: weightAt, ground, plain, river: riverD, core: (x, z) => outAt(x, z) < 400 ? weightAt(x, z) : 0, region: REGION, lines: LINES, split: () => LINES.filter(l => !l.id.startsWith('huan')).reduce(cutBy, [{ p: REGION, e: REGION.map(() => 0) }]),
  zone: (x, z) => zoneAt(x, z, at(x, z)), dense: denseAt, wild: wildAt, turf: (x, z) => wildAt(x, z) * .7, marks: () => .16, ruin: (x, z) => Math.min(.9, .42 + .3 * wildAt(x, z)), worn: () => .8, trail: (x, z) => outAt(x, z) > 320 && (main.near(x, z)?.d ?? 99) > 20, farm: () => 'none', over: scar, turn: { b: { x0: BOX[0], z0: BOX[1], x1: BOX[2], z1: BOX[3] }, from: T.siege, run: storm },
  height: (x, z, _b, r) => { const k = mid(x, z), u = r(), v = r(); return 18 + 30 * u + k * (30 + 170 * v * v); }, build, lit: (id, ch) => ch < T.gone && (id !== 'gt:hq' || ch >= T.siege),
  sizes: { [Z.Urban]: [3.6e5, 1.9e4], [Z.OldRes]: [3.6e5, 1.5e4], [Z.Estate]: [4.6e5, 3.8e4], [Z.Unfinished]: [4.6e5, 3.8e4], [Z.Industry]: [6e5, 6e4], [Z.Village]: [6e5, 2.8e4], [Z.Wild]: [2.6e6, 7e5], [Z.Place]: [3.6e5, 2e4] },
  places: make(), place: at,
});
const M0 = LOTS[0], fires = Array.from({ length: 9 }, (_, i): [number, number, number] => { const a = i * 2.4, q = 260 + i * 260; return [Math.round(M0.x + Math.cos(a) * q), Math.round(M0.z + Math.sin(a) * q), 220]; });
export const guangtian: SiteDef = { id: 'guangtian', siteKey: SITE, bounds: BOX, top: 230, changesAt: [T.veil, T.siege, 796, T.taken, T.gone, 860, 930, 1000], open, smoke: [{ at: fires, from: T.siege, to: T.taken, black: true }, { at: fires.slice(0, 3), from: T.taken, to: T.gone }] };
