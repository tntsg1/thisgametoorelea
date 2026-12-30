// 势力的徽章：图和依据都在 data/emblems.json，按势力编号取，文件里有谁就显示谁。换图、加图改 tools/emblem/ 再跑 draw.py，不手改那个文件。
import EM from '../../data/emblems.json';
import { h } from '../ui/dom.ts';
import { nameAt, type Entry } from './db.ts';

/** 一枚徽章：d 是 24×24 的路径，s 是 32 像素以下用的，why 是出处或者“推测”的说明 */
export interface Emblem { name: string; why: string; d: string; s?: string }
export const EMBLEMS = EM as Record<string, Emblem>;
/** 依据里写到的章号：“第 211、413 章”“第 601–603 章”“第 5 章” */
export const cited = (why: string) => [...why.matchAll(/第\s*(\d+(?:\s*[、，,–~-]\s*\d+)*)\s*章/g)].flatMap(m => m[1].match(/\d+/g)!.map(Number));
/** 下面这几枚的依据分好几章，逐章写。别的用 data/emblems.json 里的 why：从它提到的最早一章起显示图，等最晚一章到了才显示说明；没有章号的，从势力出现起就显示。
 * 从原文第一次提到这枚徽章（或者旗帜）的那一章起显示。后面每一行：章号、是不是推测、画的是什么、到哪一章换成新的说法 */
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
/** 依据里没写章号，但说到了后来的事：到这一章才显示说明 */
export const LATE: Record<string, number> = { kinfolk: 912, mercs: 556 };
/** 从哪一章起显示；没有徽章是 undefined */
export const crestFrom = (e: Entry) => { const m = e.k === 'faction' ? EMBLEMS[e.i] : undefined; if (!m) return undefined; const c = cited(m.why); return Math.max(e.b, CREST[e.i]?.[0] ?? (c.length ? Math.min(...c) : 0)); };
export const crested = (e: Entry | undefined, ch: number) => { const n = e && crestFrom(e); return n !== undefined && ch >= n; };
const NS = 'http://www.w3.org/2000/svg';
/** 一枚徽章，颜色跟着文字走。32 像素以下、另有小图的用小图。没有徽章，或者还没写到，就什么也不放 */
export const crest = (e: Entry | undefined, ch: number, px = 24): SVGElement | '' => { if (!crested(e, ch)) return ''; const m = EMBLEMS[e!.i], s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: px, height: px, class: 'crest', 'aria-hidden': 'true' })) s.setAttribute(k, String(v)); p.setAttribute('d', px < 32 && m.s || m.d); p.setAttribute('fill', 'currentColor'); p.setAttribute('fill-rule', 'evenodd'); s.append(p); return s; };
/** 名字，前面带小徽章 */
export const named = (e: Entry, ch: number, px = 24) => [crest(e, ch, px), nameAt(e, ch)];
/** 正文样式的链接前面带小徽章：徽章和名字不拆到两行。没有徽章就只有链接 */
export const beside = (e: Entry, ch: number, a: HTMLElement) => { const c = crest(e, ch); return c ? h('span', { class: 'cw' }, c, a) : a; };
/** 参数表里“徽章”那一行 */
export const crestSay = (e: Entry | undefined, ch: number): (HTMLElement | string)[] => {
  if (!e || !crested(e, ch)) return []; const own = CREST[e.i]; if (own) return (own.slice(1) as Say[]).filter(r => r[0] <= ch && !(r[3] && ch >= r[3])).flatMap(([n, b, t], i) => [i ? '；' : '', t, b ? h('em', null, '推测') : `（第 ${n} 章）`]);
  const [guess, text] = split(EMBLEMS[e.i].why); if (!sayable(e, ch)) return guess ? [h('em', null, '推测')] : []; return [text, guess ? h('em', null, '推测') : ''];
};
/** 说明能不能显示了 */
export const sayable = (e: Entry, ch: number) => crested(e, ch) && ch >= Math.max(LATE[e.i] ?? 0, ...cited(EMBLEMS[e.i].why));
/** “推测：……”拆成标记和说明。编号避难所“做法照”79 号的勋章，书里没写它们自己有，也算推测 */
export const split = (why: string): [boolean, string] => { const m = /^[（(]?推测[）)]?[：:，,。；;\s]*/.exec(why); return [!!m || why.startsWith('做法照'), (m ? why.slice(m[0].length) : why).replace(/。$/, '')]; };
/** 百科正文“徽章”一节：章号放进出处，不留在句子里。逐章写的那几枚在 data/net/long/zz-crest.md，不走这里 */
export const crestText = (e: Entry, ch: number): { t: string; ch: number[]; guess: boolean } | undefined => { if (CREST[e.i] || !sayable(e, ch)) return undefined; const w = EMBLEMS[e.i].why, [guess, t] = split(w); return { t: t.replace('做法照第 409 章：', '做法照 79 号避难所的勋章：').replace(/（第[^（）]*章）/g, '').replace(/第 [\d、]+ 章(：|的)/g, '') + '。', ch: [...new Set(cited(w))].sort((a, b) => a - b), guess }; };
