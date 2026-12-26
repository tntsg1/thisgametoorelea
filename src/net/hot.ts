// 热榜的排法
import { rnd, yearOf } from './core.ts';
import { at, shown, type Feed } from './feed.ts';
import { THREADS } from './text/forum.ts';
import { NEWS } from './text/news.ts';
/** 热度：这一章之前的旧帖、新闻和头条话题一起排。越近越热，过了时候慢慢落下去 */
export const hots = (ch: number, F?: Feed) => { const now = yearOf(ch); return [...THREADS.filter(t => t.ch <= ch).map(t => ({ url: '广场/' + t.id, title: t.title, y: yearOf(t.ch), k: t.heat })), ...NEWS.filter(n => n.ch <= ch).map(n => ({ url: '致远报/' + n.id, title: n.title, y: yearOf(n.ch), k: 30000 + rnd(n.id) * 60000 })), ...(F ? shown(F, ch).map(t => ({ url: '头条/' + t.i, title: t.n, y: at(t), k: t.k })) : [])].filter(x => x.y <= now + 1e-6).map(x => ({ ...x, k: x.k / Math.pow(1 + (now - x.y) * 365 / 18, 1.25) })).sort((a, b) => b.k - a.k); };
