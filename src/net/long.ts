// 长条目：重要的势力和人物，在短记录之外另有一篇完整的文章，带配图、历任职务和领袖评分。源文件在 data/net/long/*.md，由 tools/net_long.mjs 编出来，打开百科或领袖榜时才读。
import { ALL, get, known, type Entry } from './db.ts';
import rated from '../../data/net-leaders.json';
import type { Ctx } from './core.ts';

export type LongSen = [ch: number[], basis: number, text: string];
export type Figure = ['f', ch: number, kind: '照片' | '模型' | '疆域' | '地点', what: string, cap: string]; export type Tab = ['t', title: string, cols: string[], rows: [ch: number, ...cells: string[]][]];
export type Block = ['p', LongSen[]] | Figure | Tab | ['m', string[]];
/** 职务：从哪一章、到哪一章（0 是没有写到头）、名称、前任、后任、备注；势力的历任领导人也是这样写，名称那一格放人 */ export type Office = [a: number, b: number, title: string, prev: string, next: string, note: string];
/** 领袖评分：维度、从哪一章起、等级、依据的可靠程度、依据 */ export type Mark = [dim: number, ch: number, grade: number, basis: number, text: string];
export interface Long { i: Block[]; s: [title: string, level: 2 | 3, body: Block[]][]; o?: Office[]; h?: Office[]; g?: Mark[] }

export const MARKS = ['拓土', '征战', '强军', '谋略', '吏治', '用人', '掌权', '稳定', '经济', '产业', '科技', '建设', '民生', '教化', '少杀', '变革', '外交', '威望', '影响', '传承'], GROUPS = ['武功', '治国', '兴业', '养民', '声望'], GRADES = ['S+', 'S', 'A+', 'A', 'B+', 'B', 'C', 'D', 'E'];
export const MEAN: string[] = ['地盘扩大了多少', '打仗的胜负', '有没有把军队变强', '看得远不远，算得准不准', '官员守不守规矩', '会不会挑人、信人', '说的话能不能落实', '内部安不安定', '钱和贸易管得怎样', '工厂和农田多了多少', '技术进步了多少', '造了多少城和路', '百姓过得好不好', '办学、藏书和信仰', '少让人送命，越高越好', '敢不敢改老规矩', '和别的势力处得怎样', '部下和百姓服不服', '改变了多大的世界', '自己走了以后，事业能不能接着办'];
const PT = [100, 92, 85, 78, 70, 62, 48, 34, 20], CUT = [95, 88, 81, 74, 66, 56, 42, 28, -1]; /** 平均分落在哪一等 */ export const gradeOf = (n: number) => CUT.findIndex(c => n >= c); export const points = (g: number) => PT[g] ?? 0;

type Book = Record<string, Long>; /** 分两份存：地点一份，其余的一份 */ export type Shelf = 'long' | 'long-place'; const shelf: Partial<Record<Shelf, Book>> = {}, wait: Partial<Record<Shelf, Promise<void>>> = {}, fetchBook = (c: Ctx, f: Shelf) => wait[f] ??= c.world.assets.json<Book>(`assets/net/db/${f}.json`).then(j => { shelf[f] = j ?? {}; });
/** 读好了就给出来；没读好就去读，读完重画这一页 */
export const needLong = (c: Ctx, f: Shelf = 'long'): Book | undefined => { if (shelf[f]) return shelf[f]; const u = c.url; void fetchBook(c, f).then(() => c.fresh?.(u)); return undefined; };
/** 不重画这一页，读好了只叫一声 */ export const thenLong = (c: Ctx, fn: (b: Book) => void) => { if (shelf.long) { fn(shelf.long); return; } void fetchBook(c, 'long').then(() => fn(shelf.long!)); };
/** 到这一章有没有领袖评分，不用读长条目就知道 */ export const isLeader = (e: Entry, ch: number) => ((rated as Record<string, number>)[e.i] ?? 1e4) <= ch && known(e, ch);
/** 只给测试用 */ export const setLong = (b: Book, f: Shelf = 'long') => { shelf[f] = b; };

export interface Card { e: Entry; /** 每个维度现在的一条；没有评的是 undefined */ m: (Mark | undefined)[]; /** 有依据的维度数，推测的不算 */ n: number; /** 平均分和等级 */ v: number; g: number }
/** 书里没写、按处境推测的 */ export const guessed = (m?: Mark) => m?.[3] === 2;
/** 一项算多少分。推测的往中间（C）靠一半，免得猜出来的比写明的还管用；没有评的按 C 算 */ export const worth = (m?: Mark) => m ? guessed(m) ? (points(m[2]) + points(6)) / 2 : points(m[2]) : points(6);
/** 一个人到这一章为止的评分。有六项写得出依据才上榜，上榜时其余的用推测补满 */
export const cardOf = (e: Entry, x: Long | undefined, ch: number): Card | undefined => { if (!x?.g || !known(e, ch)) return undefined; const m = MARKS.map((_, d) => x.g!.filter(g => g[0] === d && g[1] <= ch).at(-1)), n = m.filter(q => q && !guessed(q)).length; if (n < 6) return undefined; const v = m.reduce((a, q) => a + worth(q), 0) / MARKS.length; return { e, m, n, v, g: gradeOf(v) }; };
/** 领袖榜：按总评，或者按某一个维度 */
export const leaders = (B: Record<string, Long>, ch: number, dim = -1): Card[] => ALL.filter(e => e.k === 'person').flatMap(e => cardOf(e, B[e.i], ch) ?? []).filter(c => dim < 0 || c.m[dim]).sort((a, b) => (dim < 0 ? 0 : a.m[dim]![2] - b.m[dim]![2] || +guessed(a.m[dim]) - +guessed(b.m[dim])) || b.v - a.v || (a.e.i < b.e.i ? -1 : 1));
/** 前任、后任写的可以是编号，也可以直接是字 */ export const nameOr = (s: string, ch: number): Entry | string => { const e = get(s); return e ? known(e, ch) ? e : '' : s; };
/** 名次：并列的人名次相同 */ export const places = (L: Card[], dim: number): number[] => { const v = (q: Card) => dim < 0 ? q.v : q.m[dim]![2]; let k = 0; return L.map((q, i) => { if (!i || v(q) !== v(L[i - 1])) k = i + 1; return k; }); };
