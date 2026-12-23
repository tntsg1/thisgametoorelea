// 地点位置：运行时按 锚点表 → 坐标补充表 → 相对父地点的偏移 解析。更换坐标表后这里不用改。
import coordsRaw from '../../data/coords.json';
import { anchorAt, llToWorld, site, type SiteFrame, type V3 } from '../shared/geo.ts';
import { byId, PLACES, primary } from './data.ts';

type Row = { at: [number, number] } | { from: string; e: number; n: number } | { in: string } | { none: string };
export const COORDS = coordsRaw as unknown as Record<string, Row>;
export interface Spot { site: SiteFrame; x: number; z: number; /** 位置来源 */ how: 'anchor' | 'table' | 'offset' | 'parent' }
export const HOW = { anchor: '按原文方位和距离定位', table: '按资料库坐标定位（推测）', offset: '按与其他地点的距离推算（推测）', parent: '原文只写了所属地点，具体位置未知' };

const dupes = new Map<string, string[]>(); for (const p of PLACES) if (p.same) dupes.set(p.same, [...dupes.get(p.same) ?? [], p.id]);
const cache = new Map<string, Spot | undefined>(); let cacheCh = NaN;
export function spot(id: string, chapter: number): Spot | undefined {
  if (chapter !== cacheCh) { cache.clear(); cacheCh = chapter; }
  if (cache.has(id)) return cache.get(id);
  cache.set(id, undefined); // 先占位，防止互相引用时死循环
  const v = find(primary(id), chapter) ?? find(id, chapter); cache.set(id, v); return v;
}
function find(id: string, ch: number): Spot | undefined {
  for (const k of [id, ...dupes.get(id) ?? []]) { const a = anchorAt(k, ch) ?? anchorAt(k, 1) ?? anchorAt(k, 1e9); if (a) return { ...a, how: 'anchor' }; }
  for (const k of [id, ...dupes.get(id) ?? []]) {
    const c = COORDS[k]; if (!c || 'none' in c) continue;
    if ('at' in c) return { site: site(`ll:${c.at[0]},${c.at[1]}`), x: 0, z: 0, how: 'table' };
    const b = spot('in' in c ? c.in : c.from, ch); if (!b) continue;
    if ('in' in c) return { ...b, how: 'parent' };
    if (Math.hypot(c.e, c.n) < 60) return { site: b.site, x: b.x + c.e * 1e3, z: b.z - c.n * 1e3, how: 'offset' };
    const o = b.site.toLL(b.x, b.z), t = site(`ll:${o.lon},${o.lat}`).toLL(c.e * 1e3, -c.n * 1e3); return { site: site(`ll:${t.lon},${t.lat}`), x: 0, z: 0, how: 'offset' };
  }
  return undefined;
}
/** 没有位置的地点及原因 */
export const unplaced = () => PLACES.filter(p => !p.same && !spot(p.id, 630)).map(p => ({ id: p.id, name: p.name, why: (COORDS[p.id] as { none?: string })?.none ?? '上级地点没有位置' }));
export const spotLL = (s: Spot) => s.site.toLL(s.x, s.z);
export const spotWorld = (s: Spot, h: number, out?: V3): V3 => s.site.toWorld(s.x, h, s.z, out);
/** 取景距离（米）：有尺寸按尺寸，没有就按类别 */
export function viewDistance(id: string): number {
  const p = byId.get(id); if (p?.size) return Math.max(120, Math.min(4e6, p.size * 1.6));
  return ({ city: 26000, district: 5000, water: 60000, facility: 1200, region: 900000, station: 500, rail: 9000, town: 2600, building: 420, vault: 700, road: 3000, mountain: 90000, ship: 900, other: 1500 } as Record<string, number>)[p?.kind ?? ''] ?? 2000;
}
export { llToWorld };
