// 小预览：鼠标在一个名字上停住半秒，旁边出来一张小卡片，写着它是什么。不用点进去就能接着读。
import { h } from '../../ui/dom.ts';
import { KIND } from '../../atlas/data.ts';
import { catAt, briefAt, KINDS, nameAt, seek, type Entry, placeNm } from '../db.ts';
import { isPlace, seekArt } from '../article.ts';
import { calm, OUT } from './motion.ts';

const gist = (u: string, ch: number): [string, string, string] | undefined => {
  const [site, ...r] = u.split('/'), id = r.join('/'); if (!id) return undefined; const x = site === '百科' ? seekArt(id, ch) : seek(site, id, ch), e: Entry | undefined = x && !isPlace(x) ? x : undefined; if (e) return [nameAt(e, ch), `${KINDS[e.k]}　${catAt(e.c, ch)}`, briefAt(e, ch)];
  const p = x && isPlace(x) ? x : undefined; if (p) { const f = p.facts.filter(f => f[2] <= ch); return [placeNm(p, ch).replace(/[（(].*$/, ''), KIND[p.kind] ?? '地点', (f.find(x => x[0] === 'function') ?? f.find(x => x[1].length > 12) ?? f[0])?.[1] ?? '']; } return undefined;
};
export class Peek {
  private el = h('div', { class: 'peek', role: 'tooltip', hidden: true }); private t = 0; private a?: HTMLElement;
  constructor(private root: HTMLElement, private ch: () => number) {
    root.append(this.el); root.addEventListener('pointerover', e => { const a = (e.target as HTMLElement).closest?.<HTMLElement>('a.lk,[data-tip]'); if (a === this.a) return; this.off(); if (a?.dataset.tip) { this.a = a; this.t = window.setTimeout(() => this.show(a, e.clientX), 120); return; } if (!a?.dataset.u || e.pointerType === 'touch' || !(a.matches('.tx') || a.querySelector(':scope>.wd')) || a.closest('.peek,.drop,.nope')) return; this.a = a; this.t = window.setTimeout(() => this.show(a, e.clientX), 460); });
    root.addEventListener('pointerleave', () => this.off()); root.addEventListener('pointerdown', () => this.off(), { capture: true }); root.addEventListener('wheel', () => this.off(), { passive: true });
  }
  private show(a: HTMLElement, x: number) {
    if (!a.isConnected || a !== this.a) return; const tip = a.dataset.tip, g = tip ? ['', '', tip] : gist(a.dataset.u!, this.ch()); if (!g || !g[2]) return; const b = this.root.getBoundingClientRect(), L = [...a.getClientRects()], r = L.find(q => x >= q.left - 2 && x <= q.right + 2) ?? L[0]; if (!r) return;
    this.el.classList.toggle('tip', !!tip); this.el.replaceChildren(...(tip ? [] : [h('b', null, g[0]), h('small', null, g[1])]), h('p', null, g[2])); this.el.hidden = false; const w = this.el.offsetWidth, H = this.el.offsetHeight, up = r.bottom + H + 18 > b.bottom, X = Math.max(12, Math.min(b.width - w - 12, r.left - b.left - 14)), Y = up ? r.top - b.top - H - 8 : r.bottom - b.top + 8; this.el.style.left = X + 'px'; this.el.style.top = Y + 'px';
    if (!calm()) this.el.animate([{ opacity: 0, transform: `translateY(${up ? 6 : -6}px)` }, { opacity: 1, transform: 'none' }], { duration: 170, easing: OUT });
  }
  off() { clearTimeout(this.t); this.a = undefined; this.el.hidden = true; }
}

