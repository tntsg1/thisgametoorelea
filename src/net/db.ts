// 端点云的资料：条目的索引随程序打包，正文按大类放在 assets/net/db/ 下，用到时才读。源文件在 data/net/*.md，由 tools/net_data.mjs 编出来。
import raw from '../../data/net-index.json';
import aliasCh from '../../data/net-alias.json';
import { META, PLACES, existsAt, ownerOf, primary, type Place } from '../atlas/data.ts';
import { h } from '../ui/dom.ts';
import { link, type Ctx, type Kid } from './core.ts';

export type Kind = 'faction' | 'item' | 'being' | 'person' | 'event' | /** 概念：时代、族群、制度 */ 'topic';
export interface Entry { i: string; k: Kind; /** 名称 */ n: string; /** 分类、小类 */ c: string; s?: string; /** 别名；带章号的从那一章起才认 */ a?: (string | [string, number])[]; /** 改过的名字 */ nm?: [number, string][]; /** 从哪一章起能看到，到哪一章为止 */ b: number; e?: number; /** 一句话 */ d: string; /** 这一章以前显示的另一句，可以有几段，章号从小到大：免得提前说出后来的事 */ y?: [number, string][]; /** 拼音首字母 */ p: string; /** 图鉴里的模型 */ g?: string; /** 地图上的地点 */ l?: string; /** 附加说明：人物所属的势力，等等 */ x?: string; /** 出场的章，压缩过 */ m?: string; /** 评分：维度、章、分数、是不是推测 */ r?: number[][]; /** 上级：编号、起、止 */ u?: [string, number, number?][]; /** 前身：编号、章 */ o?: [string, number][] }
/** 正文一行：章号、依据（0 原文 1 传闻 2 推测）、文字 */
export type Line = [ch: number[], basis: number, text: string];
export interface Full { /** 开头段里一句话介绍后面的几句：章号、文字 */ i?: [number[], string][]; h?: [string, Line[]][]; v?: [string, number, number, string][]; l?: [string, number, number, string, string][]; r?: [number, number, number, number, string][]; /** 双方人数：哪一方、名称、人数、是不是约数、损失 */ f?: Force[]; /** 各方面的记录：方面、章、依据、档、文字、量 */ a?: Aspect[] }
export type Aspect = [asp: number, ch: number[], basis: number, grade: number, text: string, metric?: [string, number, string]];
export const ASPECTS = ['扩张', '军事', '创新', '生产', '贸易', '能源', '交通', '民生', '人口', '教育', '医疗', '治理', '外交', '情报', '文化', '团结'];
export type Force = [side: number, name: string, n: number, about: number, loss: [string, number][]];
export const ALL = raw as unknown as Entry[], LAST = 1074, DIMS = ['军事', '科技', '经济', '人口', '疆域', '影响力'], SITE: Record<Kind, string> = { faction: '势力', item: '图鉴', being: '图鉴', person: '人物', event: '编年', topic: '百科' };
const ID = new Map(ALL.map(e => [e.i, e])); export const get = (id: string) => ID.get(id);
/** 登场以后才看得到；大事要等结束了才记进来，免得名字先说出结果 */ export const since = (e: Entry) => e.k === 'event' ? e.e ?? e.b : e.b; export const known = (e: Entry, ch: number) => since(e) <= ch; export const gone = (e: Entry, ch: number) => e.e !== undefined && e.e < ch;
/** 人物的一类叫“联盟”。联盟第 287 章才成立，那以前显示成别的名字；地址里仍然用原名 */
export const catAt = (cat: string, ch: number) => cat === '联盟' && ch < (get('union')?.b ?? 0) ? '404 号避难所一方' : cat;
export const briefAt = (e: Entry, ch: number) => e.y?.find(x => ch < x[0])?.[1] ?? e.d;
export const nameAt = (e: Entry, ch: number) => e.nm?.filter(x => x[0] <= ch).at(-1)?.[1] ?? e.n;
export const aliasAt = (e: Entry, ch: number) => { const now = nameAt(e, ch); return [...new Set([...(e.a ?? []).flatMap(a => typeof a === 'string' ? [a] : a[1] <= ch ? [a[0]] : []), ...(now !== e.n ? [e.n] : [])])].filter(a => a !== now); };
export const kindOf = (k: Kind | Kind[], ch = 1e4) => ALL.filter(e => (Array.isArray(k) ? k.includes(e.k) : e.k === k) && known(e, ch));
export const urlOf = (e: Entry) => SITE[e.k] + '/' + (ALL.some(o => o !== e && SITE[o.k] === SITE[e.k] && o.n === e.n) || /[/%]/.test(e.n) ? e.i : e.n);
/** 比名字时不管空格、引号和大小写：“20号避难所”也能找到“20 号避难所” */ export const flat = (s: string) => s.replace(/[\s“”"'‘’]/g, '').toLowerCase();
/** 地址里写编号、名称、别名都行 */
export const seek = (site: string, s: string, ch: number) => { const L = ALL.filter(e => SITE[e.k] === site && known(e, ch)); return L.find(e => e.i === s) ?? L.find(e => e.n === s || nameAt(e, ch) === s) ?? L.find(e => aliasAt(e, ch).includes(s)) ?? (flat(s) ? L.find(e => flat(e.n) === flat(s) || flat(nameAt(e, ch)) === flat(s) || aliasAt(e, ch).some(a => flat(a) === flat(s))) : undefined); };
/** 地址里的站名对应哪类条目；“百科”里什么都有 */ export const KINDS: Record<Kind, string> = { faction: '势力', item: '物品', being: '生物', person: '人物', event: '大事', topic: '概念' };
const seenM = new Map<string, number[]>();
/** 在哪些章里出现 */
export const marks = (e: Entry) => { let l = seenM.get(e.i); if (!l) { l = []; let c = 0; const s = e.m ?? ''; for (let i = 0; i < s.length;) { if (s[i] === 'z') { c += parseInt(s.slice(i + 1, i + 3), 36); i += 3; } else c += parseInt(s[i++], 36); l.push(c); } seenM.set(e.i, l); } return l; };
export const count = (e: Entry, ch: number) => { const l = marks(e); let n = 0; while (n < l.length && l[n] <= ch) n++; return n; };

/** 两个条目都出现的章 */
export const both = (a: Entry, b: Entry, ch: number) => { const s = new Set(marks(b)); return marks(a).filter(c => c <= ch && s.has(c)); };
const side = (e: Entry) => (e.x ?? '').split(',').flatMap(q => { const m = /^(\w+)(?::(\d+)(?:-(\d+))?)?$/.exec(q), f = m && get(m[1]); return f ? [{ f, a: +(m[2] ?? 0), b: +(m[3] ?? 1e4) }] : []; });
/** 人物这时候属于哪些势力 */
export const sides = (e: Entry, ch: number) => side(e).filter(x => x.a <= ch && x.b >= ch && known(x.f, ch)).map(x => x.f);
/** 一个势力里的人：现在的在前，离开的在后 */
export const crew = (f: Entry, ch: number) => kindOf('person', ch).flatMap(e => { const q = side(e).filter(x => x.f === f && x.a <= ch); return q.length ? [{ e, now: q.some(x => x.b >= ch) }] : []; }).sort((a, b) => +b.now - +a.now || count(b.e, ch) - count(a.e, ch));

/** 和一个人、一个势力或一件东西有关的大事，按先后排 */
export const deeds = (id: string, ch: number) => kindOf('event', ch).filter(e => (e.x ?? '').split(',').includes(id)).sort((a, b) => a.b - b.b);

/** 大事的双方：叫法、势力、人数。只有一边的叫“参与方” */
export const fronts = (f: Full | undefined, ch: number): [string, Entry[], Force[]][] => { const Q = [1, 2].map(s => [(f?.l ?? []).filter(r => r[0] === (s === 1 ? '一方' : '另一方') && r[1] <= ch).map(r => get(r[3])!).filter((o, i, A) => o && known(o, ch) && A.indexOf(o) === i), (f?.f ?? []).filter(r => r[0] === s)] as [Entry[], Force[]]), full = Q.map(q => q[0].length + q[1].length > 0); return Q.flatMap((q, i) => full[i] ? [[full[1 - i] ? i ? '另一方' : '一方' : i ? '对方' : '参与方', ...q] as [string, Entry[], Force[]]] : []); };

// ── 评分
export const rated = (e: Entry) => !!e.r?.length; const RATED = ALL.filter(e => e.k === 'faction' && rated(e));
export const score = (e: Entry, ch: number): number[] => DIMS.map((_, d) => { let v = 0, first = true; for (const r of e.r ?? []) if (r[0] === d && (first || r[1] <= ch)) { v = r[2]; first = false; } return v; });
export const total = (s: number[]) => s.reduce((a, b) => a + b, 0) / s.length;
/** 这一章里归谁管；上级要是没有评分、已经不在了，就不算 */
export const boss = (e: Entry, ch: number) => { for (const [id, a, b] of e.u ?? []) if (a <= ch && (!b || b >= ch)) { const f = get(id); if (f && rated(f) && known(f, ch) && !gone(f, ch)) return f; } return undefined; };
/** 这一章里还在的势力，按总分（或某一项）排。归别人管的只算在上级里，除非上级不在要排的范围内 */
export const ranking = (ch: number, dim = -1, pick: (e: Entry) => boolean = () => true) => RATED.filter(e => { if (!known(e, ch) || gone(e, ch) || !pick(e)) return false; for (let b = boss(e, ch), n = 0; b && n < 4; b = boss(b, ch), n++) if (pick(b)) return false; return true; }).map(e => { const s = score(e, ch); return { e, s, v: dim < 0 ? total(s) : s[dim] }; }).sort((a, b) => b.v - a.v || total(b.s) - total(a.s));

// ── 正文
const books = new Map<string, Record<string, Full>>(), wait = new Map<string, Promise<void>>();
/** 正文读好了就给出来；没读好就去读，读完重画这一页 */
export const need = (k: Kind, c: Ctx): Record<string, Full> | undefined => { const b = books.get(k); if (b) return b; const u = c.url; let p = wait.get(k); if (!p) wait.set(k, p = c.world.assets.json<Record<string, Full>>(`assets/net/db/${k}.json`).then(j => { books.set(k, j ?? {}); })); void p.then(() => c.fresh?.(u)); return undefined; };
export const loaded = (k: Kind) => books.get(k);

// ── 文字里提到的名字自动变成链接。表按开头两个字分组，长的名字先认
interface Hit { s: string; url: string; id: string; b: number; e?: Entry }
const short = (s: string) => s.split(/[（(/]/)[0].trim(); /** 太泛的词，自动加链接会指错 */
/** 外号正好是平常的词：“沙尘暴边缘”不是在说边缘划水，所以只认全名 */ const PLAIN = new Set(['边缘', '泉水', '垃圾', '大眼', '工地', /* 掠夺者也分氏族，不只是婆罗行省 */ '氏族']); /** 平常的词，带引号才是装备的名字：“维持秩序”不是在说“秩序”动力装甲 */ const SAID = new Set(['秩序', '匕首', '蟒蛇']); let table: Map<string, Hit[]> | undefined; const DULL = new Set(['企业', '学院', '军团', '联盟', '火炬', '自由邦', '新大陆', '企业总部', '沼泽', '聚居地', '避难所', '前哨', '机场', '商城', ...'仓库 人才市场 停尸间 信号塔 光荣院 军工厂 化工厂 化肥厂 制氢厂 制糖厂 医院 回收站 圣堂 圣域 外城 内城 存档点 学校 山城 工业区 库区 拍卖行 杂货铺 正门 武器商店 武器店 水泥厂 河堤 澡堂 环礁 疗养院 百货商场 监狱 社区医院 纺织厂 西区 贸易站 造船区 重力井 钟楼 银行 锯木厂 面粉厂 海产市场 流民营地 行动营地 地球 天雷 废弃剧院 废弃商场 废弃小镇 废弃工地 前哨基地'.split(' ')]);
const build = () => { const T = new Map<string, Hit[]>(), put = (s: string, q: Omit<Hit, 's'>) => { if (s.length < 2) return; const k = s.slice(0, 2), l = T.get(k); if (l) { if (!l.some(x => x.s === s)) l.push({ s, ...q }); } else T.set(k, [{ s, ...q }]); }; const of = (e: Entry) => ({ url: '百科/' + urlOf(e).split('/').slice(1).join('/'), id: e.i, e }); /* 先放正名，再放别名：“小柒”要连到小柒，不是连到物品“小柒与铃铛” */ for (const e of ALL) { const q = of(e); put(e.n, { ...q, b: since(e) }); for (const [c, s] of e.nm ?? []) put(s, { ...q, b: c }); } for (const e of ALL) { const q = of(e); for (const a of e.a ?? []) PLAIN.has(typeof a === 'string' ? a : a[0]) || (typeof a === 'string' ? put(a, { ...q, b: e.b }) : put(a[0], { ...q, b: a[1] })); } for (const p of PLACES) if (primary(p.id) === p.id && p.n > 2 && !DULL.has(short(p.name))) put(short(p.name), { url: '百科/' + p.id, id: p.id, b: Math.max(1, p.ch[0]) }); for (const l of T.values()) l.sort((a, b) => b.s.length - a.s.length); return T; };
/** 前后连着这些字的，不是在说那个势力：军团长、军事学院、他的企业 */ const NOT: Record<string, [string, string]> = { 军团: ['', '长'], 学院: ['事医业商', ''], 企业: ['的个家些种', '家主'], /** 半夜十二点 */ 夜十: ['半深午当', ''], /** 摇尾巴、蜥蜴尾巴 */ 尾巴: ['的摇蜴', ''], 屠夫: ['个', ''] };
/** 这个名字连到哪个条目 */ export const linkOf = (s: string) => (table ??= build()).get(s.slice(0, 2))?.find(x => x.s === s)?.id;
export const off = (s: string, t: string, i: number) => { const n = NOT[s]; return SAID.has(s) && t[i - 1] !== '“' || !!n && (n[0].includes(t[i - 1] ?? '。') || n[1].includes(t[i + s.length] ?? '。')); };
/** 把一段文字变成带链接的节点；同一段里每个名字只链一次 */
export const rich = (c: Ctx, text: string, self: string | Set<string> = ''): Kid[] => { table ??= build(); const out: Kid[] = [], used = typeof self === 'string' ? new Set([self]) : self; let i = 0, from = 0; while (i < text.length - 1) { const q = table.get(text.slice(i, i + 2))?.find(x => x.b <= c.ch && text.startsWith(x.s, i) && !off(x.s, text, i)); if (!q) { i++; continue; } if (!used.has(q.id)) { used.add(q.id); if (i > from) out.push(text.slice(from, i)); out.push(link(c, q.url, h('span', { class: 'wd' }, q.s))); from = i + q.s.length; } i += q.s.length; } if (from < text.length) out.push(text.slice(from)); return out; };

/** 拼音首字母，办法和 tools/net_data.mjs 一样 */
const zh = new Intl.Collator('zh-CN-u-co-pinyin'), HEAD = [...'阿八嚓哒妸发旮哈讥咔垃妈拏噢妑七呥仨他屲夕丫帀'], LET = 'abcdefghjklmnopqrstwxyz', PY = (META as unknown as { pinyin: Record<string, string> }).pinyin;
export const initials = (s: string) => [...s.toLowerCase()].map(c => { if (/[a-z0-9]/.test(c)) return c; if (!/[\u4e00-\u9fff]/.test(c)) return ''; if (PY[c]) return PY[c]; let i = HEAD.length - 1; while (i > 0 && zh.compare(c, HEAD[i]) < 0) i--; return LET[i]; }).join('');

// ── 查找：名称、别名、拼音首字母、一句话介绍
export const match = (e: Entry, q: string, ch: number): number => { const s = flat(q), n = flat(nameAt(e, ch)), A = aliasAt(e, ch).map(flat); if (!s) return 0; const hot = Math.min(4, Math.log2(1 + (e.m?.length ?? 0)) * .5); return n === s ? 30 + hot : A.includes(s) ? 26 + hot : n.startsWith(s) ? 20 + hot : A.some(a => a.startsWith(s)) ? 17 + hot : n.includes(s) ? 14 + hot : A.some(a => a.includes(s)) ? 12 + hot : /^[a-z0-9]{2,}$/.test(s) && e.p.startsWith(s) ? 11 + hot : /^[a-z0-9]{2,}$/.test(s) && e.p.includes(s) ? 8 + hot : briefAt(e, ch).includes(q) ? 3 + hot : 0; };
export const lookup = (q: string, ch: number, n = 40) => ALL.filter(e => known(e, ch)).map(e => ({ e, k: match(e, q, ch) })).filter(x => x.k > 0).sort((a, b) => b.k - a.k).slice(0, n);
/** 势力在地图资料里用的编号；两边一样的直接用 */
export const factionOf = (own?: string) => own && META.factions[own] ? get(own) : undefined;
/** 书里已经写到、那一章也还在的地点。只用 existsAt 会提前说出后面才写到的地方 */ export const told = (p: Place, ch: number) => existsAt(p, ch) && Math.max(1, p.ch[0]) <= ch;
/** 写到过的地点，后来拆掉或者并进别处的也算：百科里一直查得到，地球上只标当时还在的 */ export const wrote = (p: Place, ch: number) => ch >= (META.born[p.id] ?? -9) && Math.max(1, p.ch[0]) <= ch;
/** 已经不在的地点：从第几章起不在，后来归进了哪里 */ export const lost = (p: Place, ch: number): [number, string?] | undefined => { const g = META.gone[p.id], s = p.states?.find(s => /消失|拆除/.test(s[0]) && s[1] <= ch && (s[2] ?? 1e9) >= ch); return g && ch >= g[0] ? g : s && [s[1]]; };
/** 名称里带着后来才有的国号的地点：从哪一章起，之前叫什么 */ const RENAMED: Record<string, [number, string]> = { dongfang: [929, '东方军团领地'], beifang: [929, '北方军团领地'] };
/** 汉字和数字、字母之间空一格，和别处的写法一样 */ export const airy = (s: string) => s.replace(/([\u4e00-\u9fff])([A-Za-z0-9])/g, '$1 $2').replace(/([A-Za-z0-9%])([\u4e00-\u9fff])/g, '$1 $2');
export const placeNm = (p: Place, ch: number) => ch < (RENAMED[p.id]?.[0] ?? 0) ? RENAMED[p.id][1] : airy(p.name);
/** 地点在那一章已经有的别名；data/net-alias.json 记着比地点自己晚出现的别名从哪一章起 */ export const placeAl = (p: Place, ch: number) => (p.alias ?? []).filter(a => ((aliasCh as Record<string, Record<string, number>>)[p.id]?.[a] ?? 0) <= ch);
export const placeOk = (id: string | undefined, ch: number) => { const p = id && PLACES.find(q => q.id === id); return p && told(p, ch) ? p : undefined; };
/** 这块地归 ids 里的第几个，附属势力的地也算；都不是就是 0 */ export const held = (g: string, ids: string[], ch: number) => { let o = ownerOf(g, ch); for (let n = 0; o && n < 4; n++) { if (ids.includes(o)) return ids.indexOf(o) + 1; const e = get(o); o = e && boss(e, ch)?.i || ''; } return 0; };
/** 这一章有没有画得出来的地盘。没有就不留位置，免得先空一块再收掉 */ export const landed = (id: string, ch: number) => Object.keys(META.own).some(g => held(g, [id], ch) > 0);
