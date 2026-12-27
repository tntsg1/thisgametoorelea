// 百科的文章：把散在各处的记录（条目正文、方面、大事、地点事实）合成一篇。每一句都带着出处，也就是写到它的那几章。
import { byId, entries, KIND, ownerOf, PLACES, primary, type Place } from '../atlas/data.ts';
import type { Block, Long } from './long.ts';
import { briefAt, ALL, ASPECTS, aliasAt, deeds, get, known, nameAt, seek, since, type Entry, type Full, type Kind, told, wrote, placeAl, placeNm, LAST, airy } from './db.ts';

/** 一句话：文字、出自哪几章、0 原文 1 传闻 2 推测 */
export interface Sen { t: string; ch: number[]; b: number; /** 句子前面的条目名，点了过去 */ go?: Entry | Place }
export interface Sec { t: string; p: Sen[][]; sub: Sec[]; /** 逐条列，不连成段 */ list?: boolean; /** 插在第几段前面的图、表格和“主条目” */ ex?: [number, Exclude<Block, ['p', unknown]>][] }
export interface Art { id: string; name: string; also: string[]; kind: string; cls: string; lead: Sen[]; /** 开头段后面还有几段 */ more?: Sen[][]; /** 开头段是手写的：要加粗的那几个字，后面直接接正文；空的就不加粗 */ own?: string; secs: Sec[]; e?: Entry; q?: Place }

const flat = (s: string) => s.replace(/[\s“”"'‘’·]/g, '').toLowerCase(), /** 只差空格、引号的名字算同一个，留写得有空格的 */ once = (L: string[]) => [...new Map(L.map(a => [flat(a), L.filter(b => flat(b) === flat(a)).sort((x, y) => y.length - x.length)[0]])).values()], bare = (s: string) => s.replace(/[（(].*$/, '').split(/\s*\/\s*|／/)[0].trim(), stop = (s: string) => /[。！？…”）]$/.test(s) ? s : s.replace(/[，；、]$/, '') + '。', last = (c: number[]) => c.length ? Math.max(...c) : 0;
export const kindName = (k: string) => KIND[k] ?? ({ landmark: '地标', ruin: '遗迹', site: '遗址' } as Record<string, string>)[k] ?? '其他地点';

// ── 地点的名称：去掉括号里的说明；去掉以后重名的，还用原来的
const LEAD = PLACES.filter(p => primary(p.id) === p.id), times = new Map<string, number>(); for (const p of LEAD) times.set(bare(p.name), (times.get(bare(p.name)) ?? 0) + 1);
export const placeName = (p: Place, ch = LAST) => placeNm(p, ch) !== airy(p.name) ? placeNm(p, ch) : airy(times.get(bare(p.name)) === 1 ? bare(p.name) : p.name);
const TWIN = new Map<string, Entry>(), HOME = new Map<string, Place>(), named = new Map(LEAD.map(p => [flat(bare(p.name)), p]));
for (const e of ALL) if (e.k === 'faction' || e.k === 'item') { const p = [e.n, ...(e.a ?? []).map(a => typeof a === 'string' ? a : a[0])].map(n => named.get(flat(n))).find(Boolean); if (p && !TWIN.has(p.id)) { TWIN.set(p.id, e); HOME.set(e.i, p); } }
for (const [p, i] of [['orion', 'orion'], ['gemini_wreck', 'gemini'], ['gangtiezhixin', 'heart']]) { const e = get(i); if (e) TWIN.set(p, e); } // 名字对不上、其实是同一艘船的
/** 和这个地点是同一样东西的条目：巨石城既是势力也是地点，只写一篇 */ export const twin = (p: Place) => TWIN.get(p.id);
/** 只有一两句话的小地方不单独成篇，写在它所在的那个地方的文章里 */
export const minor = (p: Place) => !!p.parent && p.n < 8 && entries(p.id).reduce((n, x) => n + x.facts.length, 0) <= 2 && !twin(p);
const placeOf = (s: string, ch: number) => { const p = byId.get(primary(s)) ?? LEAD.find(p => placeName(p) === s || placeName(p, ch) === s || p.name === s) ?? named.get(flat(s)) ?? LEAD.find(p => placeAl(p, ch).includes(s)); return p && wrote(p, ch) ? p : undefined; };
/** 百科地址里的名字指哪一篇：先找名称一样的，再找别名 */
export const seekArt = (s: string, ch: number): Entry | Place | undefined => { const q = flat(s), x = ALL.find(e => known(e, ch) && (e.i === s || flat(e.n) === q || flat(nameAt(e, ch)) === q)); if (x) return x; for (const k of ['势力', '人物', '图鉴', '编年', '百科']) { const e = seek(k, s, ch); if (e) return e; } const p = placeOf(s, ch), t = p && twin(p); return t && known(t, ch) ? t : p; };
export const isPlace = (x: Entry | Place): x is Place => 'facts' in x;
export const artUrl = (x: Entry | Place) => '百科/' + (isPlace(x) ? times.get(bare(x.name)) === 1 && !/[/%]/.test(bare(x.name)) ? bare(x.name) : x.id : ALL.some(o => o !== x && o.n === x.n) || /[/%]/.test(x.n) ? x.i : x.n);

/** 几句连成一段：够长了，或者中间隔了很久，就另起一段 */
export const paras = (L: Sen[], most = 150): Sen[][] => { const out: Sen[][] = []; let n = 0, prev = 0; for (const s of L) { const c = last(s.ch); if (!out.length || n > most || n > 60 && c && prev && c - prev > 90) { out.push([]); n = 0; } out[out.length - 1].push(s); n += s.t.length; if (c) prev = c; } return out; };
const sec = (t: string, L: Sen[], sub: Sec[] = [], list = false): Sec | undefined => L.length || sub.length ? { t, p: list ? L.map(s => [s]) : paras(L), sub, ...(list && { list }) } : undefined, some = <T>(L: (T | undefined)[]) => L.filter((x): x is T => !!x);

const NEAR: Record<string, string> = { city: '座|城市', town: '处|聚居地', vault: '座|避难所', facility: '处|设施', building: '座|建筑', district: '片|城区', region: '片|地区', water: '片|水域', station: '座|车站', mountain: '片|山地', road: '条|道路', rail: '条|铁路', ship: '艘|船', planet: '个|天体', landmark: '处|地标', ruin: '处|遗迹', site: '处|遗址' };
const factSen = (q: Place, ch: number, types: string[]) => entries(q.id).flatMap(x => x.facts).filter(f => types.includes(f[0]) && f[2] <= ch).sort((a, b) => a[2] - b[2]).map((f): Sen => ({ t: airy(stop(f[1].replace(/（第 ?\d+ ?章[^）]*）/g, ''))), ch: [f[2]], b: f[3] === 1 ? 1 : f[3] ? 2 : 0 }));
/** 地点自己的几节 */
const placeSecs = (q: Place, ch: number, skip = new Set<string>()): Sec[] => { const F = (...t: string[]) => factSen(q, ch, t).filter(s => !skip.has(s.t)), kids = LEAD.filter(x => x.parent && primary(x.parent) === q.id && told(x, ch)).sort((a, b) => b.n - a.n);
  return some([sec('历史', F('history')), sec('地理', F('location'), some([sec('交通', F('connection'))])), sec('面貌', F('appearance', 'scale'), some([sec('内部', F('interior'))])), sec('用途', F('function')), sec('人口', F('population')), sec('其他记载', F('other')),
    sec('境内', kids.slice(0, 40).map(k => ({ t: k.facts.filter(f => f[2] <= ch).slice(0, minor(k) ? 2 : 1).map(f => stop(f[1])).join(''), ch: k.facts.filter(f => f[2] <= ch).slice(0, 1).map(f => f[2]), b: 0, go: twin(k) && known(twin(k)!, ch) ? twin(k)! : k })), [], true)]); };

/** 人物的记录原来省掉了主语。一段话的头一句要写明是谁，读起来才像文章；句子自己有主语的不加 */
const OWN = /^(在|和|带|被|把|给|向|跟|对|用|说(?!话)|看|认为|以为|觉得|听|站|坐|躲|走进|登上|出狱|从|为|替(?!身)|与|也(?!许)|解锁|第一次见)/, NOUN = /^([“《\d他她它]|一[件份]|有人|人们|别人|战时状态|公测版|后来的|听说|替身|被俘的|第 ?\d|城里)/;
export const subject = (name: string, t: string) => { if (t.startsWith(name) || NOUN.test(t) || ALL.some(e => e.n.length > 1 && t.startsWith(e.n))) return t; return OWN.test(t) ? /，[他她它](?!的)/.test(t) ? t : name + t : /[他她它]/.test(t) ? t : name + t; };
const GROUP: [string, string[]][] = [['政治', ['治理', '团结', '外交', '情报']], ['军事', ['军事', '扩张']], ['经济', ['生产', '贸易', '能源', '交通']], ['社会', ['人口', '民生', '教育', '医疗', '文化']], ['科技', ['创新']]];
/** 两句话说的是不是同一件事：短的那句，一半以上的两字词在另一句里也有 */
const grams = (s: string) => new Set([...s.replace(/[，。：、；“”\s]/g, '')].map((x, i, l) => x + (l[i + 1] ?? '')).slice(0, -1)), alike = (p: Set<string>, q: Set<string>) => { let n = 0; for (const x of p) if (q.has(x)) n++; return n / Math.max(1, Math.min(p.size, q.size)) > .5; };
const echo = (a: string, b: string) => alike(grams(a), grams(b));
/** 一个条目的文章。f 是正文，没读好时传 undefined，只出开头一段 */
/** 长条目里的一节：段落照原来分好的，图和表格记着插在哪一段前面 */
const longSec = (t: string, B: Block[], ch: number, done: Set<string>): Sec => { const s: Sec = { t, p: [], sub: [], ex: [] }; for (const b of B) { if (b[0] === 'p') { const L = b[1].filter(l => last(l[0]) <= ch).map((l): Sen => { done.add(l[2]); return { t: l[2], ch: l[0], b: l[1] }; }); if (L.length) s.p.push(L); } else if (b[0] === 't') { const R = b[3].filter(r => r[0] <= ch); if (R.length) s.ex!.push([s.p.length, ['t', b[1], b[2], R]]); } else if (b[0] === 'm') { const M = b[1].filter(m => { const e = get(m), p = e ? undefined : byId.get(m); return e ? known(e, ch) : p && wrote(p, ch); }); if (M.length) s.ex!.push([s.p.length, ['m', M]]); } else if (b[1] <= ch) s.ex!.push([s.p.length, b]); } return s; };
const longSecs = (X: Long, ch: number, done: Set<string>): Sec[] => { const out: Sec[] = []; for (const [t, lv, B] of X.s) { const s = longSec(t, B, ch, done); if (lv === 2) out.push(s); else out.at(-1)!.sub.push(s); } const full = (s: Sec) => s.p.length > 0 || !!s.ex?.some(q => q[1][0] === 't'); for (const s of out) s.sub = s.sub.filter(full); return out.filter(s => full(s) || s.sub.length); };
/** 长条目里已经有同名的一节时，自动生成的那几句接在它后面 */ const join = (secs: Sec[], s: Sec) => { const old = secs.find(y => y.t === s.t); if (!old) { secs.push(s); return; } if (s.sub.length) old.sub.push(...s.sub.filter(y => !old.sub.some(o => o.t === y.t))); else if (s.p.length) old.sub.push({ ...s, t: '其他记载', sub: [] }); };
export function compose(x: Entry | Place, f: Full | undefined, ch: number, X?: Long): Art {
  if (isPlace(x)) {
    const up = x.parent && byId.get(primary(x.parent)), own = ownerOf(x.id, ch), o = own ? get(own) : undefined, name = placeName(x, ch), [one, what] = (NEAR[x.kind] ?? '处|地方').split('|'), done = new Set<string>(), use = factSen(x, ch, ['function']).slice(0, 2), first = use.length ? use : factSen(x, ch, ['location', 'appearance', 'scale', 'history']).slice(0, 1);
    const lead: Sen[] = [{ t: `是${up ? placeName(up, ch) + '的' : ''}一${one}${what}${o && known(o, ch) && nameAt(o, ch) !== name ? `，由${nameAt(o, ch)}控制` : ''}。`, ch: [Math.max(1, x.ch[0])], b: 0 }, ...first], par = /[（(](.+)[）)]/.exec(x.name)?.[1];
    /* 有长条目的地点：开头段和正文都用手写的，地图上的零散记录已经写进去了，只留下“境内”的名单 */
    const intro = X ? longSec('', X.i, ch, done).p : [], own1 = intro[0] && bolded(name, intro[0][0].t, true), base = { id: x.id, name, also: once([...(airy(x.name) !== name && par && par.length < 14 ? [par] : []), ...placeAl(x, ch)].map(airy)).filter(a => !flat(name).includes(flat(a))), kind: '地点', cls: kindName(x.kind), q: x };
    if (X && intro[0]) return { ...base, lead: [{ ...intro[0][0], t: intro[0][0].t.slice(own1!.length) }, ...intro[0].slice(1)], ...(intro.length > 1 && { more: intro.slice(1) }), own: own1, secs: [...longSecs(X, ch, done), ...placeSecs(x, ch).filter(s => s.list)] };
    return { ...base, lead, secs: placeSecs(x, ch, new Set(first.map(s => s.t))) };
  }
  const e = x, q = HOME.get(e.i), done = new Set<string>(), L = (r: [number[], number, string][]): Sen[] => r.filter(l => last(l[0]) <= ch).map(l => { done.add(l[2]); return { t: stop(l[2]), ch: l[0], b: l[1] }; }), own = (f?.h ?? []).map(([t, r]) => [t, L(r)] as const).filter(s => s[1].length), secs: Sec[] = [];
  const events = deeds(e.i, ch).map((d): Sen => ({ t: d.d, ch: d.e && d.e !== d.b ? [d.b, d.e] : [d.b], b: 0, go: d }));
  if (X) { secs.push(...longSecs(X, ch, done)); own.length = 0; } /* 长文里已经说过的事，方面记录不再说一遍 */ const told1 = X && e.k === 'faction' ? [...done].filter(t => t.length > 9).map(grams) : [], again = (t: string) => { const g = grams(t); return told1.some(q => alike(g, q)); };
  if (e.k === 'faction') {
    const S = own.map(([t, s]) => sec(t, s)); if (!X) secs.push(...some([own.length > 1 ? sec('历史', [], some(S)) : own[0] && sec('历史', own[0][1])]));
    for (const [t, A] of GROUP) { const sub = A.map(a => sec(a, (f?.a ?? []).filter(r => r[0] === ASPECTS.indexOf(a) && last(r[1]) <= ch && !done.has(r[4]) && !again(r[4])).map(r => { done.add(r[4]); return { t: stop(r[4]), ch: r[1], b: r[2] }; }))), s = some(sub); if (!s.length) continue; const few = s.reduce((n, y) => n + y.p.flat().length, 0) < 5 || s.length < 2; join(secs, (few ? sec(t, s.flatMap(y => y.p.flat())) : sec(t, [], s))!); }
    if (q) for (const s of placeSecs(q, ch)) { const old = secs.find(y => y.t === s.t); if (old) old.sub.push({ ...s, t: '城区的变化', sub: [] }); else secs.push(s); }
  } else { for (const [t, s] of own) { const S = sec(t === '介绍' ? '概况' : t, s)!; if (e.k === 'person') for (const p of S.p) p[0] = { ...p[0], t: subject(nameAt(e, ch), p[0].t) }; secs.push(S); } if (q) secs.push(...placeSecs(q, ch)); }
  if (events.length && e.k !== 'event') secs.push(sec('参与的大事', events, [], true)!);
  const more = X ? longSec('', X.i, ch, done).p : [], nm = nameAt(e, ch), own1 = more[0] && bolded(nm, more[0][0].t, e.k !== 'person' && e.k !== 'faction'), first = own1 !== undefined ? more.shift()! : undefined; /* 手写的开头段从条目名说起时，就不用自动生成的那句；生物、物品、大事、概念一律用手写的 */
  return { ...(more.length && { more }), ...(first && { own: own1 }), id: e.i, name: nameAt(e, ch), also: once(aliasAt(e, ch)).filter(a => e.k === 'faction' || e.k === 'person' ? flat(a) !== flat(nm) : !flat(nm).includes(flat(a)) /* 条目名里已经有的，不再说“又称” */), kind: ({ faction: '势力', item: '物品', being: '生物', person: '人物', event: '大事', topic: '概念' } as Record<Kind, string>)[e.k], cls: e.c, lead: first ? [{ ...first[0], t: first[0].t.slice(own1!.length) }, ...first.slice(1)] : [{ t: stop(briefAt(e, ch)), ch: [], b: 0 }, ...(more.length ? [] : f?.i ?? []).filter(l => last(l[0]) <= ch).map((l): Sen => ({ t: stop(l[1]), ch: l[0], b: 0 }))], secs, e, q };
}
/** 开头一句里要加粗的字：整个条目名；条目名太长时，是开头连着出现的几部分（“变异棕熊、灰熊、雪狼和驯鹿”）。always：对不上也用手写的开头，只是不加粗 */
export const bolded = (name: string, t: string, always: boolean): string | undefined => { if (t.startsWith(name)) return name; if (!always) return; const P = name.replace(/[（(].*/, '').split(/[、与：·]\s*|\s·\s/).flatMap(p => [p.trim(), ...p.match(/“[^”]+”/g) ?? []]).filter(p => p.length > 1).sort((a, b) => b.length - a.length); let n = 0; for (;;) { const s = t.slice(n), j = n ? /^[、和与]/.exec(s)?.[0] ?? '' : '', p = (n && !j) ? undefined : P.find(p => s.startsWith(p, j.length)); if (!p) return t.slice(0, n); n += j.length + p.length; } };
/** 首页上的摘要：开头段，不够长再接正文；正文里和前面说重了的跳过 */
export const digest = (A: Art, most = 210): Sen[] => { const out: Sen[] = []; let n = 0; for (const s of [...A.lead, ...A.secs.filter(s => !s.list).flatMap(s => [...s.p.flat(), ...s.sub.flatMap(y => y.p.flat())])]) { if (n > most) break; if (out.some(o => echo(o.t, s.t))) continue; out.push(s); n += s.t.length; } return out; };
/** 这一章能看到的全部文章；很小的地点不算 */
export const allArts = (ch: number): (Entry | Place)[] => [...ALL.filter(e => known(e, ch)), ...LEAD.filter(p => wrote(p, ch) && !minor(p) && !(twin(p) && known(twin(p)!, ch)))];
/** 后来才出现的东西：名字和开始的章 */
export const seekLater = (site: string, s: string): [string, number] | undefined => { const e = site === '百科' ? seekArt(s, 1e4) : seek(site, s, 1e4); return !e ? undefined : isPlace(e) ? [placeName(e, e.ch[0]), Math.max(1, e.ch[0])] : [e.n, since(e)]; };

/** 坐标写成“南纬 33.89，西经 6.80”，不出现负数。 */
export const latLon = (lat: number, lon: number): string => { const o = ((lon + 540) % 360) - 180; return `${lat < 0 ? '南' : '北'}纬 ${Math.abs(lat).toFixed(2)}，${o < 0 ? '西' : '东'}经 ${Math.abs(o).toFixed(2)}`; };
