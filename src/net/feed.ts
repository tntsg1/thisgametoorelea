// 头条的数据：两百年里网上的话题和评论。源文件在 data/net/feed/*.md，由 tools/net_feed.mjs 编成 assets/net/db/feed.json，第一次用到时才读。
import { past, rnd, yearOf, type Ctx } from './core.ts';

/** 评论：谁、内容、赞（-1 按热度估）、是不是回复上一条、后来才写的时间（年份或“c章号”） */
export type Say = [by: string, text: string, up: number, sub: 0 | 1, at: number | string];
export interface Topic { i: string; /** 年份 */ y?: number; /** 章号 */ c?: number; /** 圈子 */ q: string; n: string; u: string; k: number; x: string[]; f: Say[]; /** 图和说明 */ p?: [string, string]; /** 投票：题目和各选项 */ v?: [string, ...[string, number][]]; /** 依据哪几章 */ b?: number[]; /** 从哪一章起能看到 */ a?: number; /** 接着哪一条说 */ r?: string; /** 有关的条目 */ e?: string[] }
export type User = [name: string, span: number[], sign: string, tag: string, kin: string];
export interface Feed { t: Topic[]; u: Map<string, User>; q: Map<string, [string, string, string]>; id: Map<string, Topic>; /** 新闻（n-）和旧帖（s-）下面的评论 */ s: Record<string, Say[]> }

let D: Feed | undefined, wait: Promise<Feed | undefined> | undefined;
export const load = (c: Ctx) => wait ??= c.world.assets.json<{ t: Topic[]; u: User[]; q: [string, string, string][]; s: Record<string, Say[]> }>('assets/net/db/feed.json').then(j => D = j && { t: j.t, s: j.s, u: new Map(j.u.map(x => [x[0], x])), q: new Map(j.q.map(x => [x[0], x])), id: new Map(j.t.map(x => [x.i, x])) });
/** 还没读好时返回空，读好以后重画这一页 */
export const feed = (c: Ctx): Feed | undefined => { if (D) return D; const u = c.url; void load(c).then(F => F && c.fresh?.(u)); return undefined; };
export const at = (t: Topic) => t.c ? yearOf(t.c) : t.y!;
/** 一条评论写于哪一年 */ export const sayAt = (t: Topic, s: Say) => !s[4] ? at(t) : typeof s[4] === 'string' ? yearOf(+s[4].slice(1)) : s[4];
/** 从哪一章起能看到：写明的，或者依据的最后一章 */ export const from = (t: Topic) => Math.max(t.c ?? 0, t.a ?? (t.b ? Math.max(...t.b) : 0));
export const shown = (F: Feed, ch: number) => F.t.filter(t => from(t) <= ch);
/** 这一章能看到的评论，带着它在原文里的序号 */
export const says = (t: Topic, ch: number) => t.f.map((s, n) => ({ s, n })).filter(({ s }) => typeof s[4] !== 'string' || +s[4].slice(1) <= ch);
export const ups = (t: Topic, n: number) => { const s = t.f[n]; return s[2] >= 0 ? s[2] : Math.round(t.k * (.015 + rnd(t.i + n) * .22) / (s[3] ? 1.8 : 1) / (1 + n * .06)); };
/** 年份写成日期 */
export const dated = (y: number) => { const Y = Math.floor(y + 1e-6), m = Math.min(12, Math.floor((y - Y) * 12 + 1e-6) + 1); return Y >= 216 ? `新纪元${Y === 216 ? '元' : ` ${Y - 215} `}年 ${m} 月` : `废土纪元 ${Y} 年 ${m} 月`; };
export const since2 = (y: number, ch: number, key = '') => past((yearOf(ch) - y) * 365, key);
/** 后来几代人：谁是谁的后人 */
export const kin = (F: Feed, n: string) => { const up = F.u.get(n)?.[4], down = [...F.u.values()].filter(u => u[4] === n).map(u => u[0]); return { up: up || undefined, down }; };
/** 和一个条目有关的话题 */
export const about = (F: Feed, id: string, ch: number) => shown(F, ch).filter(t => t.e?.includes(id));
