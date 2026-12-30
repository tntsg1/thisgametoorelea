// 核弹坑的坑沿。括号里的数字是章号。
// 原文写到的：坑中心原有建筑完全消失，连残骸都没有；周边是层叠的混凝土废墟，像人造山丘，半埋在细沙里（635）；坑里常年罩着浓雾，西边六百米处有入口（635、636）。
// 推测的：每堆废墟的位置和大小、朝向坑外倒的楼板和柱子、埋了一半的汽车、沙地的走向。
import { noise2, rng } from '../../../shared/noise.ts';
import type { Era } from '../kit.ts';
import { T, jig, pile, Site, truck } from '../north/kit.ts';
import { spill } from './kit.ts';
import { C as MC, mx as blend } from '../pal.ts';
import { CENTER } from '../plan.ts';
import type { P } from '../poly.ts';
import { craterR } from '../terrain.ts';

export const RIM: P[] = [[-1950, 16000], [1950, 16000], [1950, 20000], [-1950, 20000]];

export function baoxin(ch: number, e: Era) {
  const film = ch < 660 ? .95 : 0; // 660 章以前，坑沿的断墙和瓦砾也裹着菌毯
  const S = new Site(e, CENTER), r = rng(635), at = (a: number, t: number): P => { const R = craterR(a) * t; return [Math.cos(a) * R, Math.sin(a) * R]; }, taken: number[][] = [];
  const TONE = [blend(MC.concrete, MC.sand, .3, .72), blend(MC.concrete, MC.soil, .35, .8), blend(MC.concrete, MC.graphite, .25, .8), blend(MC.sand, MC.concrete, .45, .7)], SAND = blend(blend(MC.sand, MC.soil, .5), MC.alloy, .3, .95), ASH = blend(MC.soil, MC.concrete, .5, .85);
  for (let i = 0; i < 1500; i++) {
    const a = r() * 6.28318, t = .95 + r() * .26, [x, z] = at(a, t), R = 6 + r() * r() * 30, H = R * (.2 + r() * .2), k = r(), clump = noise2(Math.cos(a) * 9, Math.sin(a) * 9, 61); if (clump + .3 * (1 - Math.abs(t - 1.06) / .12) < -.12 || taken.some(q => Math.hypot(q[0] - x, q[1] - z) < (q[2] + R) * .5)) continue; taken.push([x, z, R]);
    { const [X, Z] = S.w(x, z); spill(S, X, Z, R, i % 3 ? ASH : SAND, i); }
    // 楼板和柱子朝坑外倒，越靠坑里埋得越深
    S.put(x, z, a, R * 1.25, R > 14 ? 0 : 1, p => {
      const m = p.f(); m.film = film; const q = rng(i * 7 + 3), bury = Math.max(0, 1.02 - t) * 14; pile(p, R, H, 'rubble', jig(TONE[i % 4], .8 + q() * .25), i, .8); if (R > 12) pile(p.at(R * .5, R * .35), R * .6, H * .6, 'rubble', jig(TONE[(i + 1) % 4], .85), i + 5, .8); if (R > 18) pile(p.at(-R * .55, -R * .3), R * .5, H * .8, 'rubble', jig(TONE[(i + 2) % 4], .85), i + 9, .9);
      const n = p.lod > 2 ? 9 : p.lod > 1 ? 6 : 3; for (let j = 0; j < n; j++) { const s = (q() - .6) * R * 1.3, u = (q() - .5) * R * 1.2, L = 2.6 + q() * 5.5, up = q() * .7, h = Math.max(0, H * (1 - Math.hypot(s, u) / R)) - .4 - bury * .15, w = 1.6 + q() * 2.4; m.mat('plain', 'concrete_worn', jig(TONE[(i + j) % 4], .85 + q() * .4), { seed: i + j, wear: 1, soot: k * .5 }); m.bar([s, h, u], [s + L * .92, h + L * up, u + (q() - .5) * 2], w, .26 + q() * .12); if (p.lod > 2) { m.mat('plain', 'rust', T.rust, { wear: 1 }); for (let b = 0; b < 5; b++) { const y = u + (b - 2) * w * .4; m.bar([s + L * .92, h + L * up, y], [s + L * .92 + .5 + q() * 1.3, h + L * up + (q() - .3) * 1.1, y + (q() - .5) * .5], .035); } } }
      if (k < .45 && R > 10) { const c = p.lod > 1 ? 4 : 2; for (let j = 0; j < c; j++) { const s = (j - c / 2) * 3.4, u = R * .3 * (j % 2 ? 1 : -1), h = 2.5 + q() * 6; m.mat('plain', 'concrete_worn', jig(T.conc, .8), { seed: j + i, wear: 1 }); m.bar([s, -1, u], [s + h * .34, h, u + (q() - .5) * 1.4], .75, .75); } } /* 还立着的断柱，也往外歪 */ m.film = 0;
    });
  }
  for (let i = 0; i < 34; i++) { const a = r() * 6.283, [x, z] = at(a, 1.02 + r() * .1); if (taken.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + 5)) continue; S.put(x, z, r() * 6.28, 5, 2, p => truck(p, { c: jig(T.rust, .6 + (i % 3) * .1), load: 'none', seed: i + 635 })); }
}
