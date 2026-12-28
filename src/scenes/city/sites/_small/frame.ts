// 小场地的公用框架：一两公里见方的营地、工厂、村子。场地自己只写高低、地面和有什么东西；没写到的地面保持天然的样子。
import { Surf, type Ground, type TerrainPatch } from '../../../../../contracts/world.ts';
import { clamp, smooth } from '../../../../shared/noise.ts';
import type { Fire } from '../../fx.ts';
import type { Place } from '../../kit.ts';
import type { P } from '../../poly.ts';
import { Z, wn, type Site, type SiteDef } from '../../site.ts';

export interface Small {
  id: string; siteKey: string; /** 半边长 */ E: number; top: number; places: Place[]; /** 平时按哪一章画地面 */ base: number;
  /** 地面跟着变的章节 */ at?: number[]; height(x: number, z: number, ch: number): number;
  /** 改过的地面；返回 undefined 就是天然的 */ paint(x: number, z: number, ch: number): Surf | undefined;
  /** 有水的地方：水面标高 */ water?(x: number, z: number, ch: number): number | undefined;
  /** 天然地面上的草木倍率，不写是 1 */ veg?: number; /** 最后再改一遍地面：半沙半土这种要用小数权重的地方 */ tune?(x: number, z: number, ch: number, g: Ground): void;
  lit(id: string, ch: number): boolean; smoke?: Fire[]; /** 场地里算城镇的地方 */ town(x: number, z: number, m: number): boolean;
}
export function small(o: Small): SiteDef {
  const { E, siteKey } = o, B: [number, number, number, number] = [-E, -E, E, E], region: P[] = [[-E, -E], [E, -E], [E, E], [-E, E]], none = () => 0, at = o.at ?? [], era = (ch: number): number => at.filter(c => c <= ch).length;
  const weight = (x: number, z: number): number => { const r = Math.hypot(x, z) + E * .07 * wn(x, z, E * .4, 61); return smooth(E * .97, E * .74, r); };
  const ground = (x: number, z: number, g: Ground, ch: number): void => { g.h = o.height(x, z, ch); g.water = -Infinity; g.veg = o.veg ?? 1; g.surf = Surf.Auto; g.surfW = 0; const s = o.paint(x, z, ch); if (s !== undefined) { g.surf = s; g.surfW = 1; g.veg = 0; } const w = o.water?.(x, z, ch); if (w !== undefined) g.water = w; o.tune?.(x, z, ch, g); };
  const eras: TerrainPatch = { id: `scenes:${o.id}-eras`, siteKey, bounds: B, order: 1, changesAt: at, apply(x, z, ch, g) { if (era(ch) === era(o.base)) return; const w = weight(x, z); if (w <= 0) return; const h0 = g.h; ground(x, z, g, ch); if (w < 1) g.h = h0 + (g.h - h0) * clamp(w); } };
  const chs = new Set([...o.places.flatMap(p => p.changesAt), ...at, ...(o.smoke ?? []).flatMap(f => [f.from, f.to])]), places = o.places.map(p => ({ ...p, poly: [] }));
  const open = (): Site => ({ center: [0, 0], weight, ground: (x, z, g) => ground(x, z, g, o.base), plain: (x, z) => o.height(x, z, o.base), lake: () => 999, region, lines: [], zone: () => Z.Wild, split: () => [{ p: region, e: [0, 0, 0, 0] }], sizes: { [Z.Wild]: [4e8, 4e8], [Z.Place]: [4e8, 4e8] }, dense: none, wild: () => .08, ruin: none, worn: none, marks: () => .5, cars: 0, farm: () => 'none', places, place: (x, z, m) => o.town(x, z, m) ? 'town' : undefined, lit: o.lit });
  return { id: o.id, siteKey, bounds: B, top: o.top, changesAt: [...chs].filter(c => c > 1 && c < 9000).sort((a, b) => a - b), ...(at.length ? { patches: [eras] } : {}), ...(o.smoke ? { smoke: o.smoke } : {}), open };
}
