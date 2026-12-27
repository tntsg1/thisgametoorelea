// 雄狮城的地面：台地上是踩实的红褐土，城外是田；西边、北边是长着灌木林的崖坡，底下是河；支沟里三口水塘，石砌的岸；862 章烧过以后城南一片黑灰和碎砖，过几十章才长草。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { wn } from '../../site.ts';
import { bank } from '../../course.ts';
import { BREACH, SITE, T, beckAt, burntAt, cliffAt, gorgeAt, lotAt, outAt, plain, railD, shellAt, wallAt, weightAt } from './plan.ts';

export const weight = weightAt;
export function ground(x: number, z: number, g: Ground): void {
  g.h = plain(x, z); g.water = -Infinity; const o = outAt(x, z), w = wallAt(x, z), n = wn(x, z, 190, 81), f = wn(x, z, 46, 82) + .5 * wn(x, z, 15, 83), town = smooth(120, -60, o), foot = smooth(26, 8, Math.abs(w)), steep = cliffAt(x, z);
  g.veg = mix(clamp((steep ? .82 : .5) + .34 * n + .2 * f), .02, steep && w > 0 ? foot * .8 : Math.max(town, foot * .7)); g.surf = town > .25 ? f > .85 ? Surf.Gravel : Surf.Dirt : Surf.Auto; g.surfW = steep && w > 0 ? foot * .6 : Math.max(clamp(town * 1.25) * clamp(.86 + .1 * f), foot * .8);
  const q = lotAt(x, z, 8); if (q === 'station' || q === 'camp') { g.surf = Surf.Dirt; g.surfW = .82; g.veg *= .15; } else if (q === 'hamlet' || q === 'manor') { g.surf = Surf.Dirt; g.surfW = clamp(.45 + .35 * f); g.veg *= .7; } const rl = railD(x, z); if (rl < 7) { g.surf = Surf.Gravel; g.surfW = .9 * smooth(7, 4, rl); g.veg = 0; }
  const s = gorgeAt(x, z); if (s && s.d < 70) { g.h = bank(g.h, s, 30 + 14 * n, g, 0); if (s.d > 0 && s.d < 18) { g.surf = f > .1 ? Surf.Rock : Surf.Gravel; g.surfW = .7 * smooth(18, 4, s.d); g.veg *= smooth(2, 16, s.d); } }
  const b = beckAt(x, z); if (b && b.d < 60) { const pond = b.hw > 16, inn = w < 0; g.h = bank(g.h, b, pond ? 7 : inn ? 9 : 14, g, inn ? 1 : 0); if (b.d > 0 && b.d < 14) { g.surf = inn && pond ? Surf.Paving : b.d < 4 ? Surf.Mud : Surf.Grass; g.surfW = .75 * smooth(14, 5, b.d); g.veg *= pond && inn ? 0 : smooth(1, 9, b.d); } }
}
/** 烧过的地方有多黑：862 章起，867 章开始清，920 章以后看不出来 */ const char = (ch: number): number => ch < T.fire ? 0 : ch < T.hold ? 1 : ch < 885 ? .75 : ch < 905 ? .45 : ch < 930 ? .2 : 0;
export const patches: TerrainPatch[] = [
  { id: 'shizhou:ash', siteKey: SITE, bounds: [-560, 700, 5700, 5600], order: 40, changesAt: [T.fire, T.hold, 885, 905, 930], apply(x, z, ch, g) { const k = char(ch); if (!k || g.water > -1e8) return; const b = burntAt(x, z) * k; if (b < .1) return; const f = wn(x, z, 38, 84) + .6 * wn(x, z, 11, 85); if (f > .35 - .3 * b) { g.surf = f > .75 ? Surf.Rubble : Surf.Mud; g.surfW = clamp(b * (1.1 + .3 * f)); } if (ch >= T.hold) g.veg = Math.max(g.veg, .28 * b * smooth(-.2, .5, f)); } },
  /* 缺口：炮弹把墙脚犁了一遍，留下一串浅坑；968 章补墙的时候填平 */ { id: 'shizhou:gap', siteKey: SITE, bounds: [1500, 4500, 3300, 5700], order: 41, changesAt: [T.raid, T.wall], apply(x, z, ch, g) { if (ch < T.raid || ch >= T.wall || g.water > -1e8) return; const k = Math.max(shellAt(x, z), ...BREACH.map(q => 1.2 - Math.hypot(x - q[0], z - q[1]) / (q[2] * 1.9))); if (k <= 0) return; const a = wn(x, z, 17, 86), b = wn(x, z, 7, 87); g.h -= clamp(k) * (1.1 * smooth(.25, .75, a) - .35 * smooth(.05, .25, a) * smooth(.4, .25, a)) + .12 * b * clamp(k); g.surf = Surf.Rubble; g.surfW = Math.max(g.surfW, clamp(k) * .8); g.veg *= 1 - clamp(k); } },
];
