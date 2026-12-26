// 把一座绿洲拼成场地：地形、水渠、河堤、田和村子是公用的，城区由各座自己给。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import type { Fire } from '../../fx.ts';
import { place, type Place } from '../../kit.ts';
import type { P } from '../../poly.ts';
import { Z, type Site, type SiteDef } from '../../site.ts';
import { H, R, dam, polar } from './dam.ts';
import { MODERN, RICH, land } from './land.ts';
import { paint } from './paint.ts';
import { CW, WD, WW, canalD, canalDry, clamp, lotAt, mix, planeAt, roadD, smooth, village, weightOf, wn, type Oasis } from './plan.ts';

export interface City { id: string; siteKey: string; top: number; changesAt: number[]; /** 城里、城外的手工场地 */ places(): Place[]; patches?: TerrainPatch[]; smoke?: Fire[]; /** 堤外手工压平的地方（机场、站场），改 g.h */ shape?(x: number, z: number, g: Ground): void; /** 城区的地面 */ town?(x: number, z: number, g: Ground): void; lit?(id: string, ch: number): boolean; /** 从哪一章起堤上、村里夜里有灯，默认一直有 */ plain?(x: number, z: number): number | undefined }
const { hypot } = Math, circle = (r: number, n = 96): P[] => Array.from({ length: n }, (_, i) => polar(i / n * Math.PI * 2, r));
export function oasis(o: Oasis, c: City): SiteDef {
  const E = (o.far ?? 16500) + 900, region: P[] = [[-E, -E], [E, -E], [E, E], [-E, E]], none = () => 0, lean = weightOf(o);
  /** 整个范围都按自己的高度走，楼和树才不会陷进地里；最外圈八百米接回底图 */ const weight = (x: number, z: number): number => { const r = hypot(x, z); return r < E - 1000 ? 1 : 1 - smooth(E - 850, E - 60, r + 60 * wn(x, z, 900, 66)); };
  const plain = (x: number, z: number): number => { const q = c.plain?.(x, z); if (q !== undefined) return q; const w = lean(x, z); return w >= 1 ? planeAt(o, x, z) : w <= 0 ? o.nat(x, z) : mix(o.nat(x, z), planeAt(o, x, z), w); };
  const ground = (x: number, z: number, g: Ground): void => {
    const r = hypot(x, z); g.water = -Infinity; g.h = plain(x, z) + .5 * wn(x, z, 420, 62); /* 堤外没有田的地方是沙土和稀草 */ const n = wn(x, z, 300, 63) + .4 * wn(x, z, 90, 64); g.surf = Surf.Dirt; const damp = r > R ? smooth(15500, 10800, r + 900 * wn(x, z, 1500, 65)) : 0; g.surfW = r > R ? clamp(.75 - .55 * damp + .3 * n, .1, .85) : .85; g.veg = r > R ? clamp(.08 + .5 * damp - .16 * n, 0, .6) : .06;
    /* 田往外稀下去的地方，沙土一舌一舌地让给外面的绿洲或者戈壁，从高处看不出一个圆 */ if (r > 9e3) { const rim = smooth(10700, 14300, r + 2300 * wn(x, z, 5200, 67) + 900 * wn(x, z, 1300, 68)); g.surfW *= 1 - rim; g.veg = mix(g.veg, 1, rim); }
    if (r < o.hub + 60) c.town?.(x, z, g); else if (r > R + 60) c.shape?.(x, z, g);
  };
  /** 种了东西的地方不长野草；干渠挖下去，放水 */
  const till: TerrainPatch = { id: `scenes:${o.id}-till`, siteKey: c.siteKey, bounds: [-E, -E, E, E], order: 1, changesAt: [], apply(x, z, _ch, g) {
    const r = hypot(x, z); if (r > E) return; if (r > R + 60 || r > o.hub + 150 && r < R - 60) { const l = lotAt(o, x, z); if (l) { g.veg *= 1 - Math.min(1, l.rich * 1.4); g.surf = Surf.Dirt; g.surfW = Math.max(g.surf === Surf.Dirt ? g.surfW : 0, .9 * l.rich); } } if (r > o.hub && roadD(o, x, z) < 14) { g.veg = 0; g.surf = Surf.Dirt; g.surfW = .9; }
    const d = canalD(o, x, z); if (d < CW + 7 && Math.abs(r - R) > 47) { const h = g.h, lift = .7 * smooth(CW + 7, CW + 1.5, d), none = canalDry(o, x, z); if (roadD(o, x, z) > 2 || r > R) { g.h = d < CW ? h + .7 - (.7 + (none ? .9 : 2.5)) * smooth(CW, WW - 1.4, d) : h + lift; if (d < CW) { if (!none) g.water = h - WD; g.surf = none && d < WW ? Surf.Sand : Surf.Concrete; g.surfW = .9; } g.veg = 0; } }
  }, /* 镜头站在堤顶上，不钻进坝里；门洞里照旧走地面 */ deck(x, z) { const r = hypot(x, z); return Math.abs(r - R) < 32 && roadD(o, x, z) > -1 ? planeAt(o, x, z) + H : undefined; } };
  const open = (): Site => ({ center: [0, 0], weight, ground, plain, region, lines: [], zone: () => Z.Wild, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e8, 4e8], [Z.Place]: [4e8, 4e8] }, dense: none, wild: () => .1, ruin: none, worn: none, marks: () => .8, farm: () => 'none', under: (g, v) => paint(g, v, o),
    places: [...c.places(), { ...place(o.id + ':dam', circle(R + 90), [], (_ch, e) => dam(e, o.dam)), poly: [] /* 远看不把整圆涂成水泥灰 */ }, ...land(o)], place: (x, z, m) => hypot(x, z) < o.hub + m ? 'town' : undefined, lit: c.lit ?? (() => true) });
  void village; return { id: c.id, siteKey: c.siteKey, bounds: [-E, -E, E, E], top: Math.max(130, c.top), changesAt: [...new Set([...c.changesAt, MODERN, RICH])].sort((a, b) => a - b), patches: [till, ...(c.patches ?? [])], smoke: c.smoke, open };
}
