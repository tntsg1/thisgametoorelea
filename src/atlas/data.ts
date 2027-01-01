// 资料库：公开版随程序打包；有私有资料时补上引文、章节标题和审核记录。
import raw from '../../data/atlas.json';
import metaRaw from '../../data/meta.json';
import galleryRaw from '../../data/gallery.json';

/** [类型, 转述, 章号, 依据 0 原文 1 传闻 2 推演, 备注?] */
export type Fact = [type: string, text: string, ch: number, basis: number, note?: string];
export type State = [label: string, from: number, to: number | null, desc: string];
export interface Place {
  id: string; name: string; kind: string; parent?: string; /** 首次、最后一次提到的章号 */ ch: [number, number]; /** 提到它的章数 */ n: number; r?: number;
  alias?: string[]; /** 与另一条资料是同一处 */ same?: string; facts: Fact[]; states?: State[]; size?: number;
}
export interface Resolved { i: number; /** c 说法矛盾，g 原文没写 */ k: string; at: string[]; pick: string; other: string; why: string }
export interface GalleryItem { id: string; name: string; cat: string; sub?: string; alias?: string[]; ch: number[]; py: string }
export type Relation = [a: string, rel: string, b: string, value: string, ch: number, basis: number];
interface Db { regions: [string, string][]; places: Place[]; relations: Relation[]; resolved: Resolved[]; terms: [string, number, string][]; coverage: number[][] }
interface Meta {
  eras: { ch: number; name: string; year: string; desc: string }[]; factions: Record<string, { /** 书里第一次提到是第几章 */ seen: number; name: string; color: string; desc: string; /** 改名的那一章，以及改名以前的名称和介绍 */ was?: [number, string, string] }>; own: Record<string, [number, string][]>;
  provinces: string[]; inProvince: Record<string, string>; areas: Record<string, [span: number, angle: number, kind: string, lon?: number, lat?: number]>; born: Record<string, number>; /** 到第几章为止不再单独标出，以及后来并进了哪里 */ gone: Record<string, [number, string]>; offEarth: string[]; same: Record<string, string>;
}
export const DB = raw as unknown as Db, META = metaRaw as unknown as Meta, GALLERY = galleryRaw as unknown as GalleryItem[];
export const PLACES = DB.places, byId = new Map(PLACES.map(p => [p.id, p]));
export const primary = (id: string) => byId.get(id)?.same ?? id;
/** 同一处地点的全部资料条目，主条目在前 */
export const entries = (id: string): Place[] => { const k = primary(id), m = byId.get(k); return m ? [m, ...PLACES.filter(p => p.same === k)] : []; };
export const BASIS = ['原文', '传闻', '推测'];
export const KIND: Record<string, string> = { city: '城市', district: '城区', water: '水域', facility: '设施', region: '地区', station: '车站', rail: '铁路', town: '聚居地', building: '建筑', vault: '避难所', virtual: '虚拟空间', other: '其他', road: '道路', mountain: '山地', ship: '舰船', planet: '天体' };

/** 从地点往上找，直到 pick 给出结果 */
export function up<T>(id: string | undefined, pick: (id: string) => T | undefined): T | undefined {
  for (let c = id, n = 0; c && n < 12; n++) { const v = pick(c); if (v !== undefined) return v; c = byId.get(c)?.parent; } return undefined;
}
export const provinceOf = (id: string): string | undefined => up(id, c => META.provinces.includes(c) ? c : META.inProvince[c]) || undefined;
/** 开着的时候，书里还没提到的势力当作不知道：地图、资料卡和端点云都不显示它的地盘 */ export const veil = { on: true };
/** 这一章该不该显示这个势力 */ export const told = (f: string, ch: number) => !veil.on || ch >= (META.factions[f]?.seen ?? 0);
export const ownerOf = (id: string, ch: number): string | undefined => { const o = holder(id, ch); return o && told(o, ch) ? o : undefined; };
/** 军团在第 929 章解体：在那以前算一个整体，以后才分成几家 */ export const SPLIT = 929; const WINGS = new Set(['southleg', 'eastemp', 'northemp', 'newfed', 'wunion']);
/** 当时实际归谁，不管书里提没提到 */ export const holder = (id: string, ch: number): string | undefined => { const o = keeper(id, ch); return o && ch < SPLIT && WINGS.has(o) ? 'legion' : o; };
/** 名字里带着军团的大片地方：解体以前、以后各叫什么 */ const REALM: Record<string, [string, string]> = { dongfang: ['东方军团领地', '东帝国'], beifang: ['北方军团领地', '北帝国'], xinda: ['新大陆', '新大陆（新联合邦）'], south_legion_colonies: ['军团大荒漠殖民地', '南方军团大荒漠殖民地'] };
export const nameIn = (p: Place, ch: number) => REALM[p.id]?.[ch < SPLIT ? 0 : 1] ?? p.name;
/** 名字里带着哪个军团 */ const CALLED: [RegExp, string][] = [[/南方军团/, 'southleg'], [/东方军团|东帝国/, 'eastemp'], [/北方军团|北帝国/, 'northemp'], [/西方军团|联合邦/, 'newfed'], [/军团/, 'legion']];
/** 地图上先不写这个名字：战前还没有军团；解体以前不分东方、北方；开着“只显示提到过的”时，书里还没提到 */
export const unsaid = (p: Place, ch: number) => { if ((p.id === 'dongfang' || p.id === 'beifang') && ch < SPLIT) return true; const n = nameIn(p, ch), f = CALLED.find(c => c[0].test(n)); return !!f && (ch < 1 || !told(f[1], ch)); };
/** 归属表里写的是谁：军团解体以前，也分得出是哪个军团在管 */ export const keeper = (id: string, ch: number): string | undefined => {
  const at = (c: string) => META.own[c]?.filter(r => r[0] <= ch).at(-1)?.[1]; const own = up(id, at); if (own !== undefined) return own || undefined;
  const p = provinceOf(id); return (p && at(p)) || undefined;
};
/** 势力在这一章的名称和介绍：军团解体以后，三个军团都改了名 */
export const factionAt = (id: string, ch: number): { name: string; color: string; desc: string } => { const f = META.factions[id], w = f.was; return w && ch < w[0] ? { name: w[1], color: f.color, desc: w[2] } : f; };
/** 这一章地图上有没有这个地方。战前只留城市、避难所和自然地理。 */
export const existsAt = (p: Place, ch: number) => ch >= 1 ? ch >= (META.born[p.id] ?? -9) && ch < (META.gone[p.id]?.[0] ?? 1e9) && !p.states?.some(s => /消失|拆除/.test(s[0]) && s[1] <= ch && (s[2] ?? 1e9) >= ch) : (META.born[p.id] ?? 1) < 1 ? ch >= META.born[p.id] : META.born[p.id] === undefined && ['city', 'vault', 'region', 'water', 'mountain', 'district', 'facility'].includes(p.kind);
export const eraAt = (ch: number) => META.eras.filter(e => e.ch <= ch).at(-1) ?? META.eras[0];
export const stateAt = (p: Place, ch: number) => p.states?.filter(s => s[1] <= ch && (s[2] ?? 1e9) >= ch).at(-1);

// ── 私有资料 ──
interface Priv { places: { id: string; facts: { ch: number; text: string; quote?: string }[] }[]; titles: string[]; relations: unknown[] }
export let priv: { quotes: Map<string, (string | undefined)[]>; titles: string[] } | undefined;
export function attach(d: Priv | undefined) {
  if (!d?.places) return false;
  const quotes = new Map<string, (string | undefined)[]>();
  for (const p of d.places) { const m = byId.get(p.id); if (m && m.facts.length === p.facts.length) quotes.set(p.id, p.facts.map((f, i) => m.facts[i][2] === f.ch ? f.quote || undefined : undefined)); }
  const titles: string[] = []; for (const t of d.titles) { const m = /^第(\d+)章\s*(.*)$/.exec(t); if (m) titles[+m[1]] = m[2]; }
  priv = { quotes, titles }; return true;
}
/** 大场面演的时候停在 401.5（见 scenes/battle），章名按整数取 */
export const chapterName = (c: number, ch = Math.floor(c)) => ch === -2 ? '战前' : ch === -1 ? '战时' : `第 ${ch} 章` + (priv?.titles[ch] ? ' ' + priv.titles[ch] : '');
