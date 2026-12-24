// 理想城，企业的总部（145–1061 章）。平面见 plan.ts，楼见 towers.ts，外圈见 rim.ts；中央的致远号、楼面上的全息屏和空中的车船在 src/scenes/lixiang/。
import { Surf } from '../../../../../contracts/world.ts';
import { clamp, mix, smooth } from '../../../../shared/noise.ts';
import { inside, split, type P, type Poly } from '../../poly.ts';
import { Z, cutBy, within, wn, type Line, type Site, type SiteDef } from '../../site.ts';
import { berth } from './berth.ts';
import { dem } from './dem.ts';
import { AIRPORT, DECK, FUSION, HUB, INTAKE, LINES, LOT, QUAY, edge, lift, shoreT, st, works } from './plan.ts';
import { MARKS } from './marks/index.ts';
import { airport } from './places.ts';
import { hub } from './hub.ts';
import { CARVE } from './marks/ring.ts';
import { EDGES, RIMS } from './rim.ts';
import { fringe } from './street.ts';
import { block, builds, heightAt, rise } from './towers.ts';
import { fab } from '../yjind1/blocks.ts';
import { fusion, intake } from './works.ts';

/** 城和四周的废墟都在这个方框里 */
const region: P[] = [[-16500, -21000], [24000, -21000], [24000, 17000], [-16500, 17000]];
const BOUNDS: [number, number, number, number] = [-18700, -23400, 25900, 19000];
function open(): Site {
  const place = within([['lx:chicken', LOT.chicken], ['lx:hub', HUB], ['lx:airport', AIRPORT], ['lx:intake', INTAKE], ['lx:fusion', FUSION], ['lx:quay', QUAY], ...Object.entries(LOT).map(([k, p]): [string, P[]] => ['lx:' + k, p]), ...EDGES]), shore = (x: number, z: number) => { const [s, t] = st(x, z); return (shoreT(s) - t) * 1000; };
  // 城外：半公里空地（420），再往外是旧工业区的废墟（145），越远越稀
  const far = (x: number, z: number) => edge(x, z) + 700 * wn(x, z, 2600, 11) + 260 * wn(x, z, 800, 12), ruins = (x: number, z: number) => (1 - smooth(1700, 4300, far(x, z))) * (1 - smooth(3500, 4100, edge(x, z)));
  const plain = (x: number, z: number) => { const e = edge(x, z), h = Math.max(1.6, dem(x, z)) + wn(x, z, 260, 8) * .5; return e > -24 ? h : mix(h, DECK, lift(e)); };
  return {
    center: [0, 0], weight: (x, z) => { const e = edge(x, z); return e < 4200 ? 1 : 1 - smooth(4700, 6300, e + 340 * wn(x, z, 1900, 13)); }, plain,
    ground(x, z, g) {
      const e = edge(x, z); g.water = -Infinity; if (e < -24) { g.h = plain(x, z); g.veg = 0; g.surf = Surf.Paving; g.surfW = 1; return; }
      const d = shore(x, z); if (d < 60) { g.h = berth(x, z, mix(dem(x, z), 1.4, smooth(-10, 60, d))); g.veg = 0; g.surf = d < 0 ? Surf.Seabed : e < 700 ? Surf.Concrete : Surf.Mud; g.surfW = 1; return; }
      g.h = plain(x, z); const k = smooth(430, 640, e); g.veg = k * (1 - ruins(x, z) * .75) * .9; g.surf = k < .5 ? Surf.Concrete : ruins(x, z) > .3 ? Surf.Rubble : Surf.Auto; g.surfW = k < .5 ? .95 : ruins(x, z) * .7;
    },
    lake: shore, core: (x, z) => edge(x, z) < 4100 ? 1 : 0,
    region, lines: LINES, cutLine: (l, x, z) => { const e = edge(x, z); return l.id.startsWith('old') ? e < 500 || e > 4100 : l.id === 'patrol' || l.id.startsWith('gate') ? false : l.id !== 'rim' && e > -105; }, keepOut: (x, z, m) => { const e = edge(x, z); return e > -100 - Math.min(m, 6) && e < 500 + Math.min(m, 30); },
    zone(x, z) {
      const e = edge(x, z); if (place(x, z)) return Z.Place; if (e > 0) { const d = shore(x, z); if (d < 0) return Z.Water; if (d < 700 + 260 * wn(x, z, 700, 23)) return Z.Wild; /* 海边一条不留旧房 */ if (e < 500 || e > 4000) return Z.Wild; const k = ruins(x, z); return k < .08 ? Z.Wild : wn(x, z, 1500, 21) > .05 ? Z.Industry : wn(x, z, 900, 22) > .1 ? Z.Urban : Z.OldRes; }
      const [s, t] = st(x, z); if (works(s, t)) return Z.Industry; const u = rise(x, z); return u > .62 ? Z.Core : u > .3 ? Z.Mega : Z.Mega4;
    },
    // 先沿六条主轴切开（相对的两条接成一条，两头一直延到方框外），环线才有边可交；不然整圈环线都落在一块里，一刀也切不出来，楼会盖在路上
    split: () => { const o = LINES.filter(l => l.id.startsWith('axis')), far = (a: P, b: P): P => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [b[0] + (b[0] - a[0]) / l * 6e4, b[1] + (b[1] - a[1]) / l * 6e4]; }; let q: Poly[] = [{ p: region, e: region.map(() => 0) }]; for (const i of [0, 1, 2]) { const a = o[i + 3].pts, b = o[i].pts, n = a.length, m = b.length; q = q.flatMap(u => split(u, [far(a[n - 2], a[n - 1]), ...[...a].reverse(), ...b, far(b[m - 2], b[m - 1])], 32)); } 
      // 环线从这一块外面的一点开始绕一圈再切，两个交点都用得上
      const loop = (l: Line) => { const n = l.pts.length, L = l.pts.flatMap((a, i) => { const b = l.pts[(i + 1) % n]; return [0, .25, .5, .75].map((t): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }); q = q.flatMap(u => { const k = L.findIndex(p => !inside(u.p, p[0], p[1])); return k < 0 ? [u] : split(u, [...L.slice(k), ...L.slice(0, k + 1)], l.hw); }); };
      for (const l of LINES) if (!l.id.startsWith('axis')) { if (l.closed) loop(l); else q = cutBy(q, l); } return q; },
    sizes: { [Z.Core]: [8e5, 7.2e4], [Z.Mega]: [8e5, 6e4], [Z.Mega4]: [8e5, 5.2e4] },
    dense: (x, z) => edge(x, z) < 0 ? 1 : ruins(x, z) * .85, wild: (x, z) => edge(x, z) < 0 ? 0 : clamp(.35 + .5 * smooth(700, 3800, edge(x, z))), belt: (x, z) => edge(x, z) < 0 ? Math.floor((1 - rise(x, z)) * 5) : 6,
    ruin: (x, z) => edge(x, z) < 0 ? 0 : .92, worn: (x, z) => edge(x, z) < 0 ? 0 : .85, marks: (x, z) => edge(x, z) < 0 ? 1 : .2, turf: (x, z) => edge(x, z) < 0 ? 0 : .5, farm: () => 'none',
    height: (x, z, _b, r) => edge(x, z) < 0 ? heightAt(x, z, r) : 10 + 42 * r() * r(),
    webs: .78, solid: (x, z) => edge(x, z) < 0, fringe, build(c) { const z = c.bl.z; if (edge(c.bl.c[0], c.bl.c[1]) > 0) return false; if (builds(z)) { block(c); return true; } return z === Z.Industry && fab(c, 6, 1.15); },
    places: [hub, airport, intake, fusion, ...MARKS, ...RIMS], place, carve: CARVE,
  };
}
export const lixiang: SiteDef = { id: 'lixiang', siteKey: 'lixiang:', bounds: BOUNDS, top: 1500, changesAt: [514, 518], open };
