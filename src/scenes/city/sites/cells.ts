// 大片城区的近处小件按 512 米一格现算，只留最近几格；常驻的只有楼、街、地面和 250 米外也看得见的构件。上万户人家的门窗、摊子全留在内存里放不下。
import { place, type Built, type Era, type Item, type Place } from '../kit.ts';
import type { Box, P } from '../poly.ts';
import { Recs } from '../recs.ts';

const G = 512;
/** town(ch, e, sec)：给了 sec 就只算这一格里的小件。done：排完一遍以后清掉排布用的缓存。from 章以前什么都没有 */
export function celled(id: string, poly: P[], chs: number[], from: number, town: (ch: number, e: Era, sec?: Box) => void, done: () => void): Place {
  const cells = new Map<string, Item[]>(), whole = place(id, poly, chs, (ch, e) => { const o: Item[] = []; e.items = Object.assign(o, { push(...a: Item[]) { for (const i of a) if (i.min < 2) o[o.length] = i; return o.length; } }); town(ch, e); e.items = e.items.filter(i => i.min < 2); done(); });
  const cellAt = (ch: number, i: number, j: number): Item[] => {
    const k = ch + ',' + i + ',' + j, had = cells.get(k); if (had) { cells.delete(k); cells.set(k, had); return had; } const b: Box = { x0: i * G, z0: j * G, x1: (i + 1) * G, z1: (j + 1) * G }, packed = new Recs([], 64), e: Era = { blds: [], streets: [], areas: [], items: [], packed, pack() { for (const q of e.blds) packed.push(q); e.blds.length = 0; } };
    town(ch, e, b); packed.free(); const o = e.items.filter(q => q.min > 1 && q.x >= b.x0 && q.x < b.x1 && q.z >= b.z0 && q.z < b.z1); e.items = []; e.streets = []; e.areas = []; cells.set(k, o); if (cells.size > 4) cells.delete(cells.keys().next().value!); return o;
  };
  return { ...whole, era(n) {
    const e = whole.era(n) as Built & { far?: Item[] }; if (e.far) return e; const far = e.far = e.items, ch = chs.filter(c => c <= n).pop() ?? 0, all = (b: Box) => { const o: Item[] = []; for (let i = Math.floor(b.x0 / G); i * G < b.x1; i++) for (let j = Math.floor(b.z0 / G); j * G < b.z1; j++) o.push(...cellAt(ch, i, j)); return o; };
    e.within = (b, lod) => lod < 2 || ch < from ? far : [...far, ...all(b)]; Object.defineProperty(e, 'items', { get: () => ch < from ? far : [...far, ...all(whole.b)] }); return e;
  }, free() { cells.clear(); done(); whole.free?.(); } };
}
