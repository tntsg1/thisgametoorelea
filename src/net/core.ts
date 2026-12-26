// 端点云：理想城的内部网络。每个站是一个 Site，按地址给出页面；窗口、标签页、前进后退由 shell.ts 负责。
// 所有文字都是自己写的，时间跟着时间轴走：晚于当前章号的内容不出现。
import type { World } from '../../contracts/world.ts';
import ANCHOR from '../../data/net/feed/anchor.json';
import { h, store } from '../ui/dom.ts';

export interface Page { title: string; el: HTMLElement; /** 这一页要放那座用线画的城：放在哪个框里、镜头对着哪里 */ scene?: [HTMLElement, import('./fx/city.ts').Look]; /** 那座城钉在页面顶上，不随滚动走 */ stick?: boolean; /** 每帧一次 */ frame?(dt: number): void; /** 每秒大约十次 */ tick?(t: number): void; /** 离开这一页时调用 */ leave?(): void; /** 读到第几节了 */ sect?(i: number): void; /** 时间变了：自己改内容就写这个；不写就整页重画 */ time?(ch: number): void; /** 每次换页都从头看；不写就是 true */ top?: boolean }
export interface Ctx {
  world: World; ch: number; /** 地址 */ url: string;
  /** 打开一个地址：站名/路径 */ go(url: string, tab?: boolean): void;
  /** 只改地址栏，不换页 */ at?(url: string): void;
  /** 原地重画这一页，保留滚动位置 */ redraw(): void; /** 还停在这个地址上才重画：正文读好以后用 */ fresh?(url: string): void;
  /** 端点云和地图一起换到这一章 */ when(ch: number): void;
  /** 在地图上看一个地方 */ place(id: string): void;
  /** 地图镜头飞到一个机位 */ cam(v: Shot): void;
  toast(s: string): void;
  /** 收起浏览器窗口 */ hide(): void; /** 那座用线画的城 */ city(): import('./fx/city.ts').City | undefined;
  /** 打开一款游戏 */ play(id: string): void;
}
export interface Site { id: string; name: string; alias?: string[]; desc: string; /** 从第几章起才有 */ from?: number; group: '资讯' | '社区' | '生活' | '娱乐' | '公共' | '企业'; page(path: string[], c: Ctx): Page }
/** 一个机位：经纬度，或某个城市坐标系里的米 */
export interface Shot { ll?: [number, number]; site?: string; xz?: [number, number]; y?: number; dist: number; tilt: number; heading: number; seconds?: number; hour?: number }

// ── 个人资料：存在这台电脑上
export interface Mail { id: string; from: string; title: string; body: string[]; ch: number; read?: boolean; go?: [string, string] }
export interface Me { name: string; id: string; from: string; cr: number; mails: Mail[]; hold: Record<string, number>; cost: Record<string, number>; votes: Record<string, number>; gave: Record<string, number>; posts: { id: string; board: string; title: string; body: string; ch: number; at: number }[]; says: Record<string, { by: string; text: string; ch: number; at: number }[]>; likes: Record<string, 1>; orders: { id: string; what: string; at: number; eta: number; cr: number; /** 外卖：哪家店、送到哪里、买了什么（名字、份数、单价、图）、打了几星 */ shop?: string; home?: number; note?: string; items?: [string, number, number, string][]; star?: number }[]; /** 红包：减多少、满多少可用 */ bag?: { v: number; min: number }[]; /** 哪天领过红包 */ bagDay?: string; /** 饭卡 */ vip?: 1; card?: 1; best: Record<string, number>; seen?: 1; /** 看过的条目、收藏的页面、去过的地方 */ read?: Record<string, number>; fav?: Record<string, string>; went?: Record<string, number> }
const blank = (): Me => { const n = String(1000 + Math.floor(Math.random() * 9000)); return { name: '访客' + n, id: 'V-' + n + '-' + Math.random().toString(36).slice(2, 6).toUpperCase(), from: '城外', cr: 50000, mails: [], hold: {}, cost: {}, votes: {}, gave: {}, posts: [], says: {}, likes: {}, orders: [], best: {} }; };
export const me: Me = { ...blank(), ...store.get<Partial<Me>>('net', {}) };
const watch = new Set<() => void>(); export const onMe = (f: () => void) => { watch.add(f); return () => watch.delete(f); };
export const save = () => { store.set('net', me); watch.forEach(f => f()); };
export const pay = (cr: number) => { if (me.cr < cr) return false; me.cr -= cr; save(); return true; };
export const mail = (m: Omit<Mail, 'id'>) => { me.mails.unshift({ ...m, id: 'm' + Date.now().toString(36) + me.mails.length }); if (me.mails.length > 60) me.mails.length = 60; save(); };

// ── 数字和时间
export const rnd = (s: string | number) => { let a = 2166136261; for (const c of String(s)) a = Math.imul(a ^ c.charCodeAt(0), 16777619); a ^= a >>> 15; a = Math.imul(a, 2246822519); a ^= a >>> 13; return ((a >>> 0) % 1e6) / 1e6; };
export const num = (n: number, d = 0) => n.toLocaleString('zh-CN', { minimumFractionDigits: d, maximumFractionDigits: d });
export const big = (n: number) => n >= 1e8 ? (n / 1e8).toFixed(n >= 1e10 ? 0 : 1) + ' 亿' : n >= 1e4 ? (n / 1e4).toFixed(n >= 1e6 ? 0 : 1) + ' 万' : num(Math.round(n));
/** 章号折成天数。全书约一千章走了三年多，这里按一章一天多一点估算 */
export const dayOf = (ch: number) => ch * 1.25;
/** 章号折成废土纪元的年份：第 224 章是 212 年元旦，第 557 章是 213 年，第 824 章是 214 年，第 953 章是 215 年，第 1061 章是 216 年（新纪元元年），第 1070 章是元年十二月，第 1074 章是新纪元 3 年五月，中间按比例 */
export const yearOf = (ch: number) => { let i = 1; while (i < ANCHOR.length - 1 && ANCHOR[i][0] < ch) i++; const [a, x] = ANCHOR[i - 1], [b, y] = ANCHOR[i]; return x + (y - x) * (ch - a) / (b - a); };
/** 相差多少天，说成“几天前” */
export const past = (d: number, key = '') => d < 1 ? `${1 + Math.floor(rnd(key) * 21)} 小时前` : d < 2 ? '昨天' : d < 31 ? `${Math.floor(d)} 天前` : d < 365 ? `${Math.floor(d / 30.5)} 个月前` : `${Math.floor(d / 365)} 年前`;
export const ago = (ch: number, now: number, key = '') => past((yearOf(now) - yearOf(ch)) * 365, key + ch);
export const seen = <T extends { ch: number }>(l: T[], ch: number) => l.filter(x => x.ch <= ch).sort((a, b) => b.ch - a.ch);

// ── 页面零件
export type Kid = Node | string | undefined | false | null;
/** 站内链接 */
export const link = (c: Ctx, url: string, ...kids: (Kid | Kid[])[]) => h('a', { class: kids.flat().every(k => !k || typeof k === 'string') ? 'lk tx' : 'lk', 'data-u': url, href: 'javascript:void 0', onclick: (e: MouseEvent) => { e.preventDefault(); c.go(url, e.ctrlKey || e.metaKey); }, onauxclick: (e: MouseEvent) => { if (e.button === 1) { e.preventDefault(); c.go(url, true); } } }, ...kids);
/** 鼠标进来、出去时各做一件事 */
export const over = <T extends HTMLElement>(e: T, f: () => void, out?: () => void) => { e.addEventListener('pointerenter', f); /* 换页时旧页上的元素也会收到“鼠标离开”，那时不算 */ if (out) e.addEventListener('pointerleave', () => { if (e.isConnected && !e.closest('.view.old')) out(); }); return e; };
export const btn = (t: string, fn: (e: MouseEvent) => void, cls = '') => h('button', { type: 'button', class: 'bt ' + cls, onclick: fn }, t);
/** 栏目标题：一条线，末端一个点 */
export const ep = (t: string, ...more: Kid[]) => h('div', { class: 'ep' }, h('i'), h('h2', null, t), ...more);
export const page = (title: string, cls: string, ...kids: (Kid | Kid[])[]): Page => ({ title, el: h('div', { class: 'pg ' + cls }, ...kids) });
const urls = new Map<string, Promise<string>>(); let W: World; export const setWorld = (w: World) => { W = w; };
export const picture = (n: string) => { let u = urls.get(n); if (!u) urls.set(n, u = W.assets.bytes(`assets/net/${n}.webp`).then(b => URL.createObjectURL(new Blob([b], { type: 'image/webp' })))); return u; };
/** 实景照片，全部从这张地图里拍的 */
export const pic = (n: string, cap = '', ratio = '16/9', cls = '') => { const i = h('img', { alt: cap, draggable: false }), f = h('figure', { class: 'pic ' + cls, style: `--r:${ratio}` }, h('div', null, i), cap ? h('figcaption', null, cap) : ''); picture(n).then(u => { i.src = u; i.decode().then(() => f.classList.add('on'), () => f.classList.add('on')); }, () => f.classList.add('none')); return f; };
export const kv = (...r: [string, Kid][]) => h('dl', { class: 'kv2' }, ...r.flatMap(([a, b]) => [h('dt', null, a), h('dd', null, b)]));
