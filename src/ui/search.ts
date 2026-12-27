// 搜索：名称、别名、拼音首字母、图鉴、势力、章号
import { DB, GALLERY, META, PLACES, KIND, primary, byId } from '../atlas/data.ts';
export interface Hit { type: 'place' | 'gallery' | 'faction' | 'chapter'; id: string; name: string; via?: string; note: string; score: number }
interface Entry { type: Hit['type']; id: string; t: string; py: string; name: string; note: string; w: number }
const low = (s: string) => s.toLowerCase().replace(/[\s·“”"'’‘《》（）()\-—]/g, '');
let list: Entry[] | undefined;
const build = (): Entry[] => {
  const L: Entry[] = [];
  for (const [t, i, py] of DB.terms) { const p = byId.get(primary(PLACES[i].id))!; L.push({ type: 'place', id: p.id, t: low(t), py, name: p.name, note: KIND[p.kind] ?? '', w: Math.log2(1 + p.n) * 9 }); }
  for (const g of GALLERY) { L.push({ type: 'gallery', id: g.id, t: low(g.name), py: g.py, name: g.name, note: '图鉴 · ' + g.cat, w: 20 }); for (const a of g.alias ?? []) L.push({ type: 'gallery', id: g.id, t: low(a), py: '', name: g.name, note: '图鉴 · ' + g.cat, w: 5 }); }
  for (const [id, f] of Object.entries(META.factions)) L.push({ type: 'faction', id, t: low(f.name), py: '', name: f.name, note: '势力', w: 30 }, ...f.was ? [{ type: 'faction' as const, id, t: low(f.was[1]), py: '', name: f.was[1] + '（后来的' + f.name + '）', note: '势力', w: 30 }] : []);
  return L;
};
const rank = (e: Entry, q: string): number => {
  const i = e.t.indexOf(q); if (e.t === q) return 1000; if (i === 0) return 720 - e.t.length * 2; if (i > 0) return 520 - i * 4 - e.t.length;
  if (e.py && /^[a-z0-9]+$/.test(q)) { if (e.py === q) return 480; if (e.py.startsWith(q)) return 420 - e.py.length * 3; if (q.length > 1 && e.py.includes(q)) return 260 - e.py.length; }
  if (q.length > 1 && !/^[a-z0-9]+$/.test(q)) { let k = 0; for (const c of e.t) if (c === q[k]) k++; if (k === q.length) return 150 - e.t.length; } return 0;
};
export function search(text: string, limit = 24): Hit[] {
  const q = low(text); if (!q) return []; list ??= build(); const best = new Map<string, Hit>();
  const ch = /^第?(\d{1,4})章?$/.exec(q); if (ch && +ch[1] >= 1 && +ch[1] <= 1074) best.set('ch', { type: 'chapter', id: ch[1], name: `第 ${+ch[1]} 章`, note: '跳到这一章', score: 900 });
  for (const e of list) { const s = rank(e, q); if (!s) continue; const k = e.type + e.id, score = s + e.w, o = best.get(k); if (!o || o.score < score) best.set(k, { type: e.type, id: e.id, name: e.name, note: e.note, via: low(e.name).includes(e.t) || e.t.length > 14 ? undefined : e.t, score }); }
  return [...best.values()].sort((a, b) => b.score - a.score).slice(0, limit);
}
