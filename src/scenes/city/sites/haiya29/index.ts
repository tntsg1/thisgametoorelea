// 二号到九号定居点（899 起）。书里没有单独写过这八处，位置之外的样子都是按各处真实海岸推测的，依据写在 spec.ts 开头。云间行省的几处小地方也用这套做法（yjtowns）。
import type { Place } from '../../kit.ts';
import { Z, type Site, type SiteDef } from '../../site.ts';
import type { P } from '../../poly.ts';
import { marks } from './marks.ts';
import { plan, type Plan } from './plan.ts';
import { SPECS, type Spec } from './spec.ts';
import { towns } from './town.ts';

const HUGE: [number, number] = [4e6, 4e6], open = (p: Place): Place => ({ ...p, poly: [] }), rect = (x0: number, z0: number, x1: number, z1: number): P[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], whole = (p: P[]) => ({ p, e: p.map(() => 0) });
export const def = (s: Spec, id: string, marked: (pl: Plan) => Place[], more: Partial<SiteDef> = {}, dem?: (x: number, z: number) => number): SiteDef => { const pl = plan(s, dem), F = s.field, T = pl.T, BOX = pl.B, region = rect(...BOX); return { id, siteKey: s.site, bounds: [...BOX], top: 80, changesAt: [T.found, T.wave, T.full].filter(c => c > 1), patches: pl.patches, ...more, open: (): Site => ({
  center: [0, 0], weight: pl.weight, ground: pl.ground, plain: (x, z) => Math.max(s.tide ? .4 : 1.2, pl.shape(x, z)), lake: () => 1e4, region, lines: pl.lines, sizes: { [Z.Wild]: HUGE, [Z.Place]: HUGE, [Z.Field]: [3e5, 3.2e4] },
  /* 田是一块方地，单独切出来，四周还是野地 */ split: () => F ? [whole(rect(BOX[0], BOX[1], BOX[2], F[1])), whole(rect(BOX[0], F[3], BOX[2], BOX[3])), whole(rect(BOX[0], F[1], F[0], F[3])), whole(rect(F[2], F[1], BOX[2], F[3])), whole(rect(...F))] : [whole(region)], zone: (x, z) => F && x > F[0] && x < F[2] && z > F[1] && z < F[3] ? Z.Field : Z.Wild,
  dense: () => 0, wild: () => .2, ruin: () => 0, worn: () => .12, marks: () => .7, farm: () => F ? 'crop' : 'none', places: [...(s.bare ? [] : [towns(pl)]), ...marked(pl).map(open)], place: (x, z, m) => !s.bare && pl.town.at(x, z) < m ? `d${s.n}:town` : undefined, lit: (_id, ch) => ch >= T.found && !s.dark }) }; };
export const dings: SiteDef[] = SPECS.map(s => def(s, `haiya${s.n}`, marks, { top: s.n === 2 || s.n === 8 ? 110 : 80 }));
