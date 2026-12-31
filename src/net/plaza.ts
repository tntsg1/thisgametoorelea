// 广场的真人发言：和网站接口说话、记住现在登录的是谁、打开网站现成的登录框。离线版没有接口，这些都不出现。
import { open } from './edits.ts';

/** 说话的人：显示名、头像、底色、是不是站长 */ export interface Who { n: string; f: string; t: number; a?: 1 }
/** 自己。nick 是另起的名字，account 是账号名 */ export interface Self { name: string; nick: string; account: string; face: string; tint: number; muted: boolean; admin: boolean }
type State = 'pending' | 'hidden' | 'gone';
export interface Topic { i: number; title: string; ch: number; by: Who; at: number; last: number; n: number; up: number; s?: State }
/** 一层楼。删掉和隐藏的只剩楼层号和 s */ export interface Say { i: number; f: number; s?: State; by?: Who; text?: string; ch?: number; at?: number; up?: number; own?: 1; liked?: 1; told?: 1; op?: 1; re?: { i?: number; f: number; own?: 1; n?: string; ch?: number; text?: string } }
export interface Listing { review: boolean; page: number; pages: number; total: number; threads: Topic[] }
export interface Thread { review: boolean; page: number; pages: number; total: number; title: string; top: Say; floors: Say[] }
export interface Own { i: number; t: number; f: number; title: string; text: string; s: State | 'open'; at: number }
export type Got<T> = ({ ok: true } & T) | { ok: false; message: string; status: number };

const API = '/stellar/api/forum'; /** 网站版才有真人广场 */ export const real = open;
let self: Self | null | undefined; const heard = new Set<() => void>();
/** undefined 是还没问到，null 是没登录 */ export const who = () => self;
export const onSelf = (f: () => void) => { heard.add(f); return () => { heard.delete(f); }; };
const learn = (v: Self | null) => { const was = JSON.stringify(self); self = v; if (JSON.stringify(v) !== was) heard.forEach(f => f()); };
const ask = async <T>(q: string, body?: object): Promise<Got<T>> => {
  try { const r = await fetch(API + q, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}), d = await r.json() as Got<T> & { me?: Self | null }; if (d.ok && d.me !== undefined) learn(d.me); if (r.status === 401) learn(null); return d.ok ? d : { ok: false, message: d.message || '没有成功，请再试一次', status: r.status }; }
  catch { return { ok: false, message: body ? '网络断了，没有发出去。文字还在，请再试一次' : '网络断了，读不出来，请再试一次', status: 0 }; }
};
export const list = (page: number) => ask<Listing>(`?page=${page}`), read = (t: number, page: number) => ask<Thread>(`?t=${t}&page=${page}`), owned = (page: number) => ask<{ page: number; pages: number; total: number; posts: Own[] }>(`?mine=1&page=${page}`);
export const send = (b: { do: 'post'; title: string; body: string; ch: number } | { do: 'reply'; t: number; to?: number; body: string; ch: number }) => ask<{ id: number; t: number; page: number; s: string }>('', b);
export const like = (i: number, on: boolean) => ask<{ up: number; liked: boolean }>('', { do: 'like', i, on: on ? 1 : 0 }), remove = (i: number) => ask<object>('', { do: 'remove', i }), report = (i: number, reason: string) => ask<object>('', { do: 'report', i, reason });
export const profile = (nick: string, face: string, tint: number) => ask<object>('', { do: 'profile', nick, face, tint });
let asked = false; /** 第一次打开端点云时问一次登录的是谁 */ export const greet = () => { if (!real() || asked) return; asked = true; void ask<object>('?me=1'); };

// ── 登录：用网站每一页都在用的登录框（assets/site.js），这里不碰账号和密码。框浮在页面上面，登录完还在原来的帖子
type Site = { openAccount(mode?: string): void }; let site: Promise<Site> | undefined;
const box = () => site ??= new Promise<Site>((ok, bad) => {
  const G = window as unknown as { Stellar?: Site }; document.addEventListener('stellar:session', () => void ask<object>('?me=1')); if (G.Stellar) return ok(G.Stellar); document.documentElement.dataset.langLock = 'zh';
  const s = document.createElement('script'); s.src = '/stellar/assets/site.js?v=8'; s.onload = () => G.Stellar ? ok(G.Stellar) : bad(Error('site.js')); s.onerror = () => { site = undefined; s.remove(); bad(Error('site.js')); }; document.body.append(s);
});
/** 打开登录框；已经登录的打开账号框（可以退出）。打不开时返回原因 */
export const login = async (): Promise<string> => { try { (await box()).openAccount(self ? 'me' : 'login'); return ''; } catch { return '登录框没有打开，请检查网络以后再试'; } };

/** 真实的时间，说成“几分钟前” */
export const since = (t: number, now = Date.now()): string => { const m = (now / 1000 - t) / 60; if (m < 1) return '刚才'; if (m < 60) return `${Math.floor(m)} 分钟前`; if (m < 1440) return `${Math.floor(m / 60)} 小时前`; if (m < 43200) return `${Math.floor(m / 1440)} 天前`; const d = new Date(t * 1000); return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`; };
/** 这一章的读者要不要先盖住 */ export const veiled = (s: { ch?: number; own?: 1 }, ch: number, opened = false): boolean => !opened && !s.own && (s.ch ?? 0) > ch;
/** 翻页时列出哪几页：头、尾、当前页两边，0 是省略号 */
export const pagesOf = (n: number, at: number): number[] => { const L = [...new Set([1, at - 1, at, at + 1, n])].filter(x => x >= 1 && x <= n).sort((a, b) => a - b); return L.flatMap((x, i) => i && x - L[i - 1] > 1 ? [0, x] : [x]); };
