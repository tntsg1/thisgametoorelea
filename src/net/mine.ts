// 个人主页记的东西：看过哪些条目、收藏了哪些页面、在地图上点开过哪些地方。只存在这台电脑上。
import { me, save } from './core.ts';
import { ALL, SITE, airy, known, nameAt, seek, type Entry } from './db.ts';
import { PLACES, primary } from '../atlas/data.ts';

const sites = new Set(Object.values(SITE)), names = new Map(PLACES.map(p => [p.id, airy(p.name)]));
/** 地址对应的条目 */ export const entryOf = (url: string, ch: number): Entry | undefined => { const [s, ...r] = url.split('/').filter(Boolean); return sites.has(s) && r.length ? seek(s, r.join('/'), ch) : undefined; };
/** 打开了一页 */ export const note = (url: string, ch: number) => { const e = entryOf(url, ch), p = url.split('/'), id = e?.i ?? (p[0] === '百科' && names.has(p[1]) ? '@' + primary(p[1]) : ''); if (!id) return; (me.read ??= {})[id] = Date.now(); save(); };
export const went = (id?: string) => { if (!id) return; const k = primary(id); if (!names.has(k)) return; (me.went ??= {})[k] = Date.now(); save(); };
export const placeName = (id: string) => names.get(id) ?? id;
export const kept = (url: string) => !!me.fav?.[url];
export const toggle = (url: string, title: string) => { const f = me.fav ??= {}; if (f[url]) delete f[url]; else f[url] = title; save(); return !!f[url]; };
export const isRead = (e: Entry) => !!me.read?.[e.i];
/** 最近看过的条目，新的在前 */ export const recent = (ch: number, n = 12): { url: string; name: string; sub: string; e?: Entry }[] => Object.entries(me.read ?? {}).sort((a, b) => b[1] - a[1]).flatMap(([i]) => { if (i[0] === '@') return [{ url: '百科/' + i.slice(1), name: placeName(i.slice(1)), sub: '地点' }]; const e = ALL.find(x => x.i === i); return e && known(e, ch) ? [{ url: SITE[e.k] + '/' + e.i, name: nameAt(e, ch), sub: SITE[e.k] + '　' + e.c, e }] : []; }).slice(0, n);
