// 70 号避难所的备用入口（723–725）：海底峡谷壁上的大洞，做到齿轮门和门前那片空地。规划和依据见 plan.ts。洞是把海床挖开一条槽、再用网格把洞顶的岩层盖回去做成的，镜头可以从洞口开进去。
import { Surf } from '../../../../../contracts/world.ts';
import { AB } from '../../../../shared/abyss.ts';
import { rng } from '../../../../shared/noise.ts';
import { place, type Place } from '../../kit.ts';
import { Z, type Site, type SiteDef } from '../../site.ts';
import { At } from '../haiya1/lib.ts';
import { rock } from '../shanhu/life.ts';
import { dolphin } from '../shanhu/shell.ts';
import { door, gantry, lid, lining, lock, pillar, pool, quay, relic, ribs } from './cave.ts';
import { ALL, BOX, F, PILLAR, PLAZA, SITE, T, WATER, X, base, bed, cave, half, reach, region } from './plan.ts';

const HUGE: [number, number] = [4e6, 4e6], open = (p: Place): Place => ({ ...p, poly: [] });
export const shell: Place = place('by:rock', region, [], (_ch, e) => {
  const S = new At(e, [0, 0], 0, bed); S.put(PILLAR.x, PILLAR.z, 0, 52, 0, p => pillar(p, PILLAR.h)); S.put(60, 0, 0, 130, 0, p => lining(p, 0, 120, true)); S.put(110, 0, 0, 160, 0, p => lid(p, 0, 230, true)); for (let x = 120; x < X.door; x += 90) { const b = Math.min(X.door, x + 90); S.put((x + b) / 2, 0, 0, 90, 0, p => lining(p, x, b, false)); } for (let x = 230; x < X.back + 30; x += 100) { const b = Math.min(X.back + 34, x + 100); S.put((x + b) / 2, 0, 0, 110, 0, p => lid(p, x, b, false)); }
  /* 洞口和峡谷底塌下来的石头 */ const r = rng(7213); for (let i = 0; i < 150; i++) { const inn = i < 64, x = inn ? -30 + 185 * r() : -300 + 290 * r(), w = inn ? half(x) : 210, z = inn ? (r() < .7 ? Math.sign(r() - .5) * w * (.72 + .24 * r()) : (r() - .5) * 2 * w) : (r() - .5) * 2 * w, h = 1.2 + 8 * r() ** 2.6; if (Math.hypot(x - PILLAR.x, z - PILLAR.z) < 24 + h || !inn && base(x, z) > F + 30 || inn && Math.abs(z) < 34 && h > 2.5) continue; S.put(x, z, 0, h * 1.3, h > 3 ? 1 : 2, p => rock(p.f(), p.lod, 0, 0, 0, h, i)); }
});
export const works: Place = place('by:works', region, ALL, (ch, e) => {
  const S = new At(e, [0, 0], 0, bed), on = ch >= T.open; S.put(X.lock1, 0, 0, 66, 0, p => lock(p, X.lock1, 27, on, 11)); S.put(X.lock2, 0, 0, 66, 0, p => lock(p, X.lock2, 27, on, 23)); for (let x = X.lock1 + 8; x < X.hall + 20; x += 90) { const b = Math.min(X.hall + 20, x + 90), a = x; if (a < X.lock2 && b > X.lock2 - 8) { S.put((a + X.lock2 - 8) / 2, 0, 0, 80, 1, p => ribs(p, a, X.lock2 - 8, on)); S.put((X.lock2 + 8 + b) / 2, 0, 0, 70, 1, p => ribs(p, X.lock2 + 8, b, on)); } else S.put((a + b) / 2, 0, 0, 76, 1, p => ribs(p, a, b, on)); }
  for (const [a, b] of [[X.hall + 6, 1400], [1400, 1500], [1500, X.quay]]) S.put((a + b) / 2, 0, 0, 98, 0, p => pool(p, a, b)); S.put(X.quay, 0, 0, 82, 0, p => quay(p, on)); S.put(X.door, 0, 0, 92, 0, p => door(p, on, on));
  /* 723 章海豚号停在码头边 */ if (ch >= T.visit && ch <= T.open) S.put(1498, 9, .012, 104, 0, p => dolphin(p.at(0, 0, 0, true, F + WATER - 3.4 - p.y), true));
  /* 空地 */ for (const [x, z, s] of [[1672, -26, 1], [1726, 30, 2]]) S.put(x, z, 0, 62, 1, p => gantry(p, s)); const r = rng(724); for (let i = 0; i < 62; i++) { const x = X.quay + 14 + r() * 196, g = r() < .5 ? -1 : 1, z = g * (24 + r() * 44), k = [0, 0, 0, 1, 1, 2, 3, 4, 5, 5][Math.floor(r() * 10)], a = (r() < .7 ? 0 : 1.571) + (r() - .5) * .16; if (x > X.door - 24 && Math.abs(z) < 34 || Math.abs(Math.abs(z - (x < 1700 ? -26 : 30)) - 17) < 3.4) continue; S.put(x, z, a, 7, k === 1 || k === 5 ? 2 : 1, p => relic(p, k, i)); }
});
const top = PLAZA;
export const beiyong: SiteDef = { id: 'beiyong', siteKey: SITE, bounds: [...BOX], top: 90 + top, sunk: true, changesAt: ALL, open: (): Site => ({
  center: [0, 0], weight: reach, plain: bed, ground(x, z, g) { const h = bed(x, z), inn = cave(x, z), w = inn ? 0 : (base(x, z), AB.rock); g.h = h; g.water = -Infinity; g.veg = 0; g.surf = inn && x > X.lock2 ? Surf.Concrete : Surf.Reef; g.surfW = inn && x > X.lock2 ? 1 : .02 + .98 * w; }, region, lines: [], split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: HUGE }, zone: () => Z.Wild, dense: () => 0, wild: () => 0, ruin: () => 0, worn: () => 0,
  places: [shell, works].map(open), place: (x, z, m) => x > -160 - m && x < X.back + m && Math.abs(z) < 100 + m ? 'by:rock' : undefined, lit: (_id, ch) => ch >= T.open,
}) };
