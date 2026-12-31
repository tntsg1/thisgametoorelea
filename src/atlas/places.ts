// 地点位置：运行时按 锚点表 → 坐标补充表 → 相对父地点的偏移 解析。更换坐标表后这里不用改。
import coordsRaw from '../../data/coords.json';
import layoutRaw from '../../world/layout.json';
import { R, anchorAt, llToDir, llToWorld, site, type SiteFrame, type V3 } from '../shared/geo.ts';
import { byId, PLACES, primary } from './data.ts';

// ── 全球布局（已定稿）：坐标系的新位置由 geo.ts 从 world/sites.json 读取，这里取行省多边形和距离核对表 ──
interface Layout { status: string; provinces: Record<string, [number, number][]>; /** 婆罗行省十三州，大荒漠沿海的三段殖民地 */ states: Record<string, [number, number][]>; places: { id: string; lon: number; lat: number }[]; checks: { a: string | number[]; b: string | number[]; book_km: [number, number]; chapters: string; ok: boolean }[] }
export const LAYOUT = layoutRaw as unknown as Layout;
const PROV: Record<string, string> = { 河谷行省: 'hegu', 落霞行省: 'luoxia', 云间行省: 'yunjian_province', 锦川行省: 'jinchuan', 海涯行省: 'haiya', 百越行省: 'baiyue', 婆罗行省: 'poluo', 大荒漠: 'dahuangmo', 巴托亚行省: 'batuoya', 威兰特行省: 'weilante', 东帝国: 'dongfang', 彷徨沼泽: 'huangzhao', 北帝国: 'beifang', 跃马行省: 'yuema', 新大陆: 'xinda' };
const ZHOU: Record<string, string> = { 狮州: 'shi_zhou', 牛州: 'niu_zhou', 狼州: 'lang_zhou', 蛇州: 'she_zhou', 豹州: 'bao_zhou', 罗威尔州: 'rowell_zhou', 象州: 'xiang_zhou', 虎州: 'hu_zhou', 马州: 'ma_zhou', 猛犸州: 'mengma_zhou', 鸟州: 'niao_zhou', 羊州: 'yang_zhou', 狗州: 'gou_zhou', 殖民地北段: 'ind_west', 殖民地中段: 'lawenka', 殖民地南段: 'ind_south' };
export const states = () => Object.entries(LAYOUT.states).map(([name, p]) => ({ name, id: ZHOU[name], p, /** 在哪个行省里 */ in: name.endsWith('州') ? 'poluo' : 'dahuangmo' }));
export const polygons = () => Object.entries(LAYOUT.provinces).map(([name, p]) => ({ name, id: PROV[name], p }));
const centre = (id: string): [number, number] | undefined => { const n = Object.keys(PROV).find(k => PROV[k] === id), p = n && LAYOUT.provinces[n]; if (!p) return; let A = 0, x = 0, y = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length], f = a[0] * b[1] - b[0] * a[1]; A += f; x += (a[0] + b[0]) * f; y += (a[1] + b[1]) * f; }); return [x / 3 / A, y / 3 / A]; };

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
  const mid = centre(id); if (mid) return { site: site(`ll:${mid[0]},${mid[1]}`), x: 0, z: 0, how: 'table' };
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
/** 原文写过距离的地点对：原文数字和地图上的实际数字（公里） */
export function distances(id: string, ch: number) {
  return LAYOUT.checks.flatMap(c => {
    // 另一端可能是坐标（例如漩涡海最窄处）：章号后面写着地名，用地名找到对应的地点，距离按坐标算
    const at = (v: string | number[]) => { if (typeof v !== 'string') return llToDir(v[0], v[1]); const s = spot(v, ch); return s && s.site.dir(s.x, s.z); }, [, chapters, note] = /^([\d、–\-]+)\s*(.*)$/.exec(c.chapters) ?? [, c.chapters, ''];
    const ref = (v: string | number[]) => typeof v === 'string' ? v : PLACES.find(p => note && note.startsWith(p.name))?.id, a = ref(c.a), b = ref(c.b), to = a === id ? b : b === id ? a : undefined, p = to && at(c.a), q = to && at(c.b); if (!to || !p || !q) return [];
    return [{ to, km: Math.acos(Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])) * R / 1e3, book: c.book_km, chapters: chapters!, /** 是否符合以定稿的布局表为准，不在这里另定容差 */ ok: c.ok }];
  });
}
/** 取景距离（米）：有尺寸按尺寸，没有就按类别 */
/** 按类别取的距离太远、到了看不见东西的地方：岛上的城、小山头、小片的水面和耕地 */ const NEAR: Record<string, number> = { lawenka: 5200, ind_west: 24000, ind_north: 21000, ind_south: 21000, east_ind: 21000, shazhou: 2500, anle: 2600, huanxing: 5200, black_soil: 9000, lake: 32000, lake_swamp: 14000, new_river: 9000, slh_south_hill: 2600, slh_north_hill: 2600, luoye_ridge: 2600, ruigu_blast: 3200, ruigu_balloon: 1800, xingfu_home: 420, haotianqi: 1300, ruigu_valley: 7000 };
export function viewDistance(id: string): number {
  if (NEAR[id]) return NEAR[id]; const p = byId.get(id); if (p?.size) return Math.max(120, Math.min(4e6, p.size * 1.6));
  return ({ city: 26000, district: 5000, water: 60000, facility: 1200, region: 900000, station: 500, rail: 9000, town: 2600, building: 420, vault: 700, road: 3000, mountain: 90000, ship: 900, other: 1500 } as Record<string, number>)[p?.kind ?? ''] ?? 2000;
}
export { llToWorld };
