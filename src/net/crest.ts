// 势力的徽章：图在 data/crests.json（换图时重跑 tools/crests.mjs），这里写从哪一章起显示、画的是什么、哪些是推测。
import CR from '../../data/crests.json';
import { h } from '../ui/dom.ts';
import { nameAt, type Entry } from './db.ts';

/** 从原文第一次提到这枚徽章（或者旗帜）的那一章起显示。后面每一行：章号、是不是推测、画的是什么、到哪一章换成新的说法 */
type Say = [number, 0 | 2, string, number?];
export const CREST: Record<string, [number, ...Say[]]> = {
  union: [333, [333, 2, '齿轮。这时只写到有旗帜', 413], [413, 0, '齿轮，样子是避难所的大门，也是联盟旗的一部分'], [413, 2, '十二颗齿、六根门栓']],
  v404: [183, [183, 0, '齿轮形的大门'], [183, 2, '把编号写在门里']],
  l_storm: [452, [452, 2, '盾牌和旋风。书里只说有徽章']],
  l_burn: [601, [601, 2, '火焰形的旗和动力装甲。这时只写到有徽章', 795], [795, 0, '火焰形的旗帜，和站在火里的动力装甲。意思是随时愿意为联盟燃烧自己']],
  l_skull: [434, [434, 2, '骷髅。这时只写到有标志', 601], [601, 0, '骷髅'], [638, 0, '漆黑色']],
  l_death: [601, [601, 2, '防毒面具。书里只说有徽章']],
  l_guard: [601, [601, 2, '两支长矛护着一面盾。书里只说有徽章']],
  l_first: [487, [487, 2, '数字“1”和月桂枝。书里只说有徽章']],
  l_bear: [659, [659, 0, '白熊']],
};
export const crested = (e: Entry | undefined, ch: number) => !!e && e.k === 'faction' && !!CREST[e.i] && ch >= Math.max(CREST[e.i][0], e.b);
const NS = 'http://www.w3.org/2000/svg';
/** 一枚徽章，颜色跟着文字走。32 像素以下、另有小图的用小图。没有徽章，或者还没写到，就什么也不放 */
export const crest = (e: Entry | undefined, ch: number, px = 20): SVGElement | '' => { if (!crested(e, ch)) return ''; const [big, small] = (CR as Record<string, string[]>)[e!.i], s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: px, height: px, class: 'crest', 'aria-hidden': 'true' })) s.setAttribute(k, String(v)); p.setAttribute('d', px < 32 && small || big); p.setAttribute('fill', 'currentColor'); p.setAttribute('fill-rule', 'evenodd'); s.append(p); return s; };
/** 名字，前面带小徽章 */
export const named = (e: Entry, ch: number, px = 20) => [crest(e, ch, px), nameAt(e, ch)];
/** 正文样式的链接前面带小徽章：徽章和名字不拆到两行。没有徽章就只有链接 */
export const beside = (e: Entry, ch: number, a: HTMLElement) => { const c = crest(e, ch); return c ? h('span', { class: 'cw' }, c, a) : a; };
/** 参数表里“徽章”那一行 */
export const crestSay = (e: Entry | undefined, ch: number) => crested(e, ch) ? (CREST[e!.i].slice(1) as Say[]).filter(r => r[0] <= ch && !(r[3] && ch >= r[3])).flatMap(([n, b, t], i) => [i ? '；' : '', t, b ? h('em', null, '推测') : `（第 ${n} 章）`]) : [];
