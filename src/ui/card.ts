// 地点卡：介绍、人口、势力、大事、不同说法、相关地点、相关图鉴、出处章号
import type { World } from '../../contracts/world.ts';
import { BASIS, DB, GALLERY, KIND, META, PLACES, byId, chapterName, entries, existsAt, ownerOf, primary, priv, stateAt, type Fact, type Place } from '../atlas/data.ts';
import { ROUTES } from '../atlas/lines.ts';
import { HOW, distances, spot, spotLL, viewDistance } from '../atlas/places.ts';
import { building, outside } from '../vaults/index.ts';
import { TOWERS } from '../vaults/stowers.ts';
import { h, icon } from './dom.ts';

export interface CardCtx { world: World; open(id: string, fly?: boolean): void; read(ch: number, quote?: string): void; gallery(id: string): void; close(): void }
type Row = { f: Fact; quote?: string };
export const REL: Record<string, [string, string]> = { west_of: ['在它西边', '在它东边'], east_of: ['在它东边', '在它西边'], north_of: ['在它北边', '在它南边'], south_of: ['在它南边', '在它北边'], adjacent: ['相邻', '相邻'], inside: ['所在地', '内部'], connected_by: ['相通', '相通'], under: ['上方', '下方'], above: ['下方', '上方'], distance: ['距离已知', '距离已知'] };
const TYPE: Record<string, string> = { location: '位置', appearance: '外观', scale: '规模', interior: '内部', function: '用途', connection: '交通', distance: '距离', building: '建筑', other: '其他' };
let idx: Map<string, number[]> | undefined;
/** 地点 → 提到它的章号 */
export const chaptersOf = (id: string): number[] => { if (!idx) { idx = new Map(); DB.coverage.forEach((l, c) => l.forEach(i => { const k = primary(PLACES[i].id); (idx!.get(k) ?? idx!.set(k, []).get(k)!).push(c); })); for (const [k, v] of idx) idx.set(k, [...new Set(v)]); } return idx.get(primary(id)) ?? []; };
const bare = (s: string) => s.replace(/[（(].*$/, '');
export function related(id: string): string[] {
  const names = entries(id).flatMap(p => [bare(p.name), ...p.alias ?? []]).filter(n => n.length >= 2), chs = new Set(chaptersOf(id));
  return GALLERY.map(g => { const t = g.name + (g.sub ?? '') + (g.alias ?? []).join(''); let s = names.some(n => t.includes(n)) ? 10 : 0; const k = g.ch.filter(c => chs.has(c)).length; if (k && chs.size) s += 3 * k / g.ch.length * Math.min(1, 40 / chs.size) * Math.min(2, k); return { id: g.id, s }; }).filter(x => x.s > 1.6).sort((a, b) => b.s - a.s).slice(0, 8).map(x => x.id);
}
export function card(id: string, c: CardCtx): HTMLElement {
  const es = entries(id), p = es[0], ch = c.world.chapter, at = spot(p.id, ch), rows: Row[] = es.flatMap(e => e.facts.map((f, i) => ({ f, quote: priv?.quotes.get(e.id)?.[i] }))), used = new Set<Row>();
  const chip = (n: number, q?: string) => h('button', { class: 'ch', title: priv ? '打开小说：' + chapterName(n) : '把时间轴移到这一章', onclick: () => c.read(n, q) }, n > 0 ? String(n) : chapterName(n));
  const fact = (r: Row) => { used.add(r); const e = h('div', { class: 'fact' + (r.f[2] > ch ? ' later' : '') }, h('div', null, r.f[1], r.f[3] ? ' ' : '', r.f[3] ? h('span', { class: 'tag' }, BASIS[r.f[3]]) : ''), chip(r.f[2], r.quote)); if (r.f[4]) e.append(h('div', { class: 'note' }, r.f[4])); return e; };
  const sec = (t: string, ...k: (Node | string | false | undefined)[]) => { const n = k.filter(Boolean) as Node[]; return n.length ? [h('h3', null, t), ...n] : []; };
  const of = (...t: string[]) => rows.filter(r => t.includes(r.f[0])).sort((a, b) => a.f[2] - b.f[2]);
  const pops = rows.filter(r => r.f[0] === 'population').sort((a, b) => a.f[2] - b.f[2]);
  const intro = [...of('appearance').slice(0, 2), ...of('function').slice(0, 1), ...of('location').slice(0, 2), ...of('scale').slice(0, 1)].slice(0, 5); if (!intro.length) intro.push(...rows.filter(r => !['population', 'history'].includes(r.f[0])).slice(0, 3));
  const own = ownerOf(p.id, ch), st = es.map(e => stateAt(e, ch)).find(Boolean), crumbs: Place[] = []; for (let q = p.parent && byId.get(primary(p.parent)), n = 0; q && n < 5; q = q.parent ? byId.get(primary(q.parent)) : undefined, n++) crumbs.unshift(q);
  const events = [...of('history').map(r => ({ ch: r.f[2], el: () => fact(r) })), ...es.flatMap(e => e.states ?? []).filter(s => s[1] > 0).map(s => ({ ch: s[1], el: () => h('div', { class: 'fact' + (s[1] > ch ? ' later' : '') }, h('div', null, h('b', null, s[0]), s[3] ? '：' + s[3] : ''), chip(s[1])) }))].sort((a, b) => a.ch - b.ch);
  const cut = (els: (() => Node)[], n: number) => { const box = h('div'); els.slice(0, n).forEach(f => box.append(f())); if (els.length > n) { const m = h('button', { class: 'more', onclick: () => { m.remove(); els.slice(n).forEach(f => box.append(f())); } }, `再显示 ${els.length - n} 条`); box.append(m); } return els.length ? box : undefined; };
  const link = (i: string, note?: string) => { const q = byId.get(primary(i)); return q && h('button', { title: note ?? '', onclick: () => c.open(q.id, true) }, bare(q.name)); };
  const rel = new Map<string, string>(); for (const e of es) for (const r of DB.relations) { if (r[0] === e.id) rel.set(primary(r[2]), (REL[r[1]]?.[1] ?? '') + (r[3] ? ' · ' + r[3] : '')); else if (r[2] === e.id) rel.set(primary(r[0]), (REL[r[1]]?.[0] ?? '') + (r[3] ? ' · ' + r[3] : '')); } rel.delete(p.id);
  const kids = PLACES.filter(q => !q.same && q.parent && primary(q.parent) === p.id).sort((a, b) => b.n - a.n); for (const k of kids) rel.delete(k.id); for (const k of crumbs) rel.delete(k.id);
  const says = DB.resolved.filter(r => r.at.some(i => primary(i) === p.id)), gal = related(p.id), chs = chaptersOf(p.id), ll = at && spotLL(at);
  const el = h('section', { class: 'pane card', 'aria-label': p.name },
    h('div', { class: 'top' }, h('button', { class: 'x', 'aria-label': '关闭', onclick: c.close }, icon('close')),
      h('div', { class: 'sub' }, KIND[p.kind] ?? '', ...crumbs.flatMap(q => ['　', h('button', { onclick: () => c.open(q.id, true) }, bare(q.name))])), h('h2', { class: bare(p.name).length > 7 ? 'long' : '' }, p.name),
      ll ? h('div', { class: 'at' }, `${Math.abs(ll.lat).toFixed(2)} ${ll.lat < 0 ? 'S' : 'N'}`, h('span', null, `${Math.abs(ll.lon).toFixed(2)} ${ll.lon < 0 ? 'W' : 'E'}`)) : '', p.alias?.length ? h('div', { class: 'sub', style: 'margin-top:4px' }, '又名 ' + p.alias.slice(0, 4).join('、')) : '',
      chs.length ? h('dl', { class: 'nums' }, h('div', null, h('dt', null, '首次出现'), h('dd', null, String(chs[0]))), h('div', null, h('dt', null, '提到的章数'), h('dd', null, String(chs.length))), own ? h('div', { style: 'min-width:0' }, h('dt', null, '归属'), h('dd', { class: 't' }, META.factions[own].name)) : '') : '',
      h('div', { class: 'acts' }, p.id === 'duandianyun' ? h('button', { class: 'btn pri', onclick: () => c.world.emit('open', { panel: 'net', arg: '首页' }) }, '连接端点云') : p.id === 'lx_duandian' ? h('button', { class: 'btn', onclick: () => c.world.emit('open', { panel: 'net', arg: '首页' }) }, '连接端点云') : '', p.id === 'duandianyun' ? '' : under(p.id) && h('button', { class: 'btn pri', title: above(p.id) ? '在图鉴里看它的内部' : '剖开地面往下看', onclick: () => c.world.emit('open', { panel: 'vault', arg: under(p.id) }) }, above(p.id) ? '看内部' : '查看地下'), under(p.id) && !above(p.id) && h('button', { class: 'btn', title: '在图鉴里单独看它的内部', onclick: () => { const a = under(p.id)!; c.world.emit('open', { panel: 'gallery', arg: 'in:' + (a.includes(':') ? a : '404:' + a) }); } }, '在图鉴里看'), (!under(p.id) || above(p.id)) && h('button', { class: 'btn' + (under(p.id) ? '' : ' pri'), disabled: !at, onclick: () => c.open(p.id, true) }, '前往'), plan(p.id) && h('button', { class: 'btn', onclick: () => c.world.emit('open', { panel: 'plans', arg: p.id }) }, '设计图纸'), ROUTES[p.id] && h('button', { class: 'btn', onclick: () => flyRoute(c.world, p.id) }, '查看全程'), chs.length && priv ? h('button', { class: 'btn', onclick: () => c.read(p.facts[0]?.[2] ?? chs[0], rows[0]?.quote) }, '阅读原文') : '')));
  const bd = h('div', { class: 'bd' });
  const gone = META.gone[p.id]; if (gone && ch >= gone[0]) bd.append(h('p', { class: 'note' }, `第 ${gone[0]} 章起不再单独存在，原址后来是`, h('button', { class: 'more', onclick: () => c.open(gone[1], true) }, bare(byId.get(gone[1])!.name)), '。')); else if (!existsAt(p, ch)) bd.append(h('p', { class: 'note' }, `这个地方在第 ${META.born[p.id] ?? p.ch[0]} 章以后才有。`)); if (!at) bd.append(h('p', { class: 'note' }, META.offEarth.some(i => i === p.id || crumbs.some(q => q.id === i)) ? '不在地球表面，太空部分接入后可以前往。' : '原文没有写位置，地图上没有标出。'));
  bd.append(...sec('介绍', ...intro.map(fact)), ...sec('现状', st && h('p', null, h('b', null, st[0]), st[3] ? '：' + st[3] : '')), ...sec('人口', cut(pops.reverse().map(r => () => fact(r)), 3)),
    ...sec('势力', own && h('p', { class: 'own' }, h('i', { class: 'sw', style: 'background:' + META.factions[own].color }), h('b', null, META.factions[own].name)), own && h('p', { class: 'note' }, META.factions[own].desc)),
    ...sec('大事', cut(events.map(e => e.el), 6)));
  const rt = ROUTES[p.id]; if (rt) bd.append(...sec('走向', h('p', { class: 'note' }, '地面上的虚线就是它的走向，点站名可以过去看。'), h('div', { class: 'links' }, rt.stops.filter(([i]) => !rt.later || i < rt.later[0] || ch >= rt.later[1]).map(([i, n]) => h('button', { onclick: () => c.world.flyTo({ siteKey: rt.site, x: rt.p[i][0], z: rt.p[i][1], distance: 260, tilt: 55, heading: 0 }) }, n)))));
  const rest = rows.filter(r => !used.has(r) && !['population', 'history'].includes(r.f[0])), groups = new Map<string, Row[]>(); for (const r of rest) (groups.get(r.f[0]) ?? groups.set(r.f[0], []).get(r.f[0])!).push(r);
  for (const [t, l] of groups) bd.append(...sec(TYPE[t] ?? '其他', cut(l.sort((a, b) => a.f[2] - b.f[2]).map(r => () => fact(r)), 3)));
  bd.append(...sec('地图采用的说法', ...says.map(r => h('div', { class: 'fact' }, h('div', null, r.pick, r.k === 'g' ? h('span', { class: 'tag' }, '推测') : ''), h('div', { class: 'note' }, r.k === 'c' ? `另一种说法：${r.other}。取舍理由：${r.why}。` : `${r.why}。`)))),
    ...sec('距离核对', ...distances(p.id, ch).map(d => h('div', { class: 'fact' }, `到${bare(byId.get(d.to)!.name)}：原文 ${d.book[0]}–${d.book[1]} 公里（第 ${d.chapters} 章），地图上 ${Math.round(d.km)} 公里`, d.ok ? '' : h('span', { class: 'tag' }, '真实地球放不下')))),
    ...sec('相关地点', kids.length + rel.size > 0 && (() => { const b = h('div', { class: 'links' }), all = [...kids.map(k => link(k.id, '内部')), ...[...rel].map(([i, n]) => link(i, n))].filter(Boolean) as Node[]; b.append(...all.slice(0, 16)); if (all.length > 16) { const m = h('button', { onclick: () => { m.remove(); b.append(...all.slice(16)); } }, `其余 ${all.length - 16} 处`); b.append(m); } return b; })()),
    ...sec('相关图鉴', gal.length > 0 && h('div', { class: 'links' }, gal.map(g => h('button', { onclick: () => c.gallery(g) }, GALLERY.find(x => x.id === g)!.name)))),
    ...sec('出处', chs.length > 0 && h('p', { class: 'note' }, `共 ${chs.length} 章提到。`), chs.length > 0 && cut([() => h('div', { class: 'chs' }, chs.slice(0, 24).map(n => chip(n))), ...(chs.length > 24 ? [() => h('div', { class: 'chs', style: 'margin-top:4px' }, chs.slice(24).map(n => chip(n)))] : [])], 1), at && h('p', { class: 'note' }, '坐标：' + HOW[at.how] + '。')));
  el.append(bd); return el;
}
/** 避难所由避难所模块取景并打开剖面："编号:楼层"，404 号可以只写楼层 */
const VAULTS: Record<string, string> = { yj_ind1: 'shuniu:all', yj_i1_hub: 'shuniu:all', yj_i1_space: 'hangtian:all', yj_i1_robot: 'jiqi:all', lx_kangmao: 'kangmao:all', zhiyuanhao: 'zhiyuan:all', greenhouse: 'wenshi:all', qingquan_metro_north: 'm1:all', tunnel_cannibals: 'm2:all', linghu_park: 'm3:all', vault101: '101:all', camp101_ug: '101:1', v101_virtual: '101:1', vault101_virtual: '101:1', vault100: '100:all', vault100_station: '100:1', vault100_floors: '100:4', v117: '117:all', v79: '79:all', xiangling_library: '79:1', v401: '401:all', qq_hive: 'hive:all', dept_store: 'baihuo:all', tv_station: 'dianshi:all', tv_ammo: 'dianyao:all', jinya_villa: 'jinya:all', qs_mall: 'qingbai:all', xz_ammo: 'nanshang:all', xiwangzhen: 'xiwang:all', lx_hospital: 'hospital:all', lx_fusion: 'fusion:all', lx_intake: 'intake:all', vault6: '6:all', council_tower: 'council:all', yunjian_university: 'uni:all', lx_ruyue: 'ruyue:all', lx_skull: 'skull:all', lx_stock: 'stock:all', lx_banquet: 'banquet:all', yezhicheng_bar: 'nightcity:all', lx_duandian: 'duandian:all', lx_yinyi: 'yinyi:all', lx_ideal: 'ideal:all', lx_changge: 'changge:all', lx_airport: 'airport:all', lx_mansions: 'mansions:all', lx_cells: 'cells:all', lx_chicken: 'chicken:all', yxs_hive: 'yxhive:all', lx_cafe: 'cafe:all', lx_industry: 'industry:all', yongdong_hive: 'ydhive:all', yxs_camp: 'yxcamp:all', yongdong_towns: 'ydtown:all', ysh_station: 'ysstation:all', ysh_metro: 'ysmetro:all', ysh_mall: 'ysmall:all', ysh_tower: 'ystower:all', yxs_opera: 'yxopera:all', yxs_station: 'yxstation:all', yxs_fort: 'yxfort:all', yxs_uni: 'yxuni:all' };
/** 地面上的楼（和船）：内部在图鉴里看 */ const above = (id: string) => { const v = VAULTS[id]?.split(':')[0]; return !!v && building(v); };
/** 有整套设计图纸的楼 */ const plan = (id: string) => TOWERS.some(t => t.id === VAULTS[id]?.split(':')[0]);
/** 端点云的“进楼看内部”用：地点 → 剖面 */ export const inside = (id: string) => under(id);
const under = (id: string) => { const m = /^v404(?:_b(\d)(tunnel)?)?$/.exec(id); return m ? m[1] ?? 'all' : VAULTS[id]; };
/** 让整条线路都在画面里 */
function flyRoute(w: World, id: string) { const r = ROUTES[id], x = r.p.map(q => q[0]), z = r.p.map(q => q[1]), a = Math.min(...x), b = Math.max(...x), c = Math.min(...z), d = Math.max(...z), D = Math.max(b - a, (d - c) * 1.5) * 1.3; /* 右边让出卡片，下边让出坐标和时间轴 */ w.flyTo({ siteKey: r.site, x: (a + b) / 2 + D * .15, z: (c + d) / 2 + (d - c) * .1, distance: D, tilt: 18, heading: 0 }); }
/** 飞到地点。大范围俯视，小地方斜着看。 */
export function flyToPlace(w: World, id: string) {
  /* 楼飞到外面看外观，内部在图鉴里看；地下设施直接打开剖面 */ const lv = under(id); if (lv) { if (!above(id)) { w.emit('open', { panel: 'vault', arg: lv }); return true; } if (outside(w, lv.split(':')[0])) return true; } if (id === 'dlg_energy_store' || id === 'dlg_shengdun') { w.emit('open', { panel: 'rift', arg: id === 'dlg_shengdun' ? 'shield' : 'store' }); return true; }
  const s = spot(id, w.chapter); if (!s) return false; const d = viewDistance(primary(id)); w.flyTo({ siteKey: s.site.key, x: s.x, z: s.z, distance: d, tilt: d > 3e5 ? 8 : d > 4e4 ? 35 : 55, heading: 0 }); return true;
}
