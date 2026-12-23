// 算好的模型存进浏览器本地（IndexedDB），第二次打开不用再算。只在 Worker 里用。
// 键里带模型源码的版本：build/build.mjs 把 tasks.ts 连同它用到的文件打包后取摘要，改了任何一件模型，旧数据就作废并删掉。
// 存不了的时候（隐私窗口、空间不够、浏览器不给用）当作没有这份数据，照常现算。
declare const __MODELS__: string;
const VER = typeof __MODELS__ === 'string' ? __MODELS__ : '', /** 总共最多占多少字节，超过就删最久没看的 */ MAX = 4e8;
let db: Promise<IDBDatabase | undefined> | undefined;
const open = () => db ??= new Promise(ok => {
  if (!VER || typeof indexedDB === 'undefined') return ok(undefined); setTimeout(() => ok(undefined), 1500);
  try { const q = indexedDB.open('gallery', 1); q.onupgradeneeded = () => { q.result.createObjectStore('model'); /* 键 → [最后一次看的时间, 字节数] */ q.result.createObjectStore('use'); }; q.onsuccess = () => { q.result.onversionchange = () => { q.result.close(); db = Promise.resolve(undefined); }; ok(q.result); }; q.onerror = q.onblocked = () => ok(undefined); } catch { ok(undefined); }
});
const both = (d: IDBDatabase) => { const t = d.transaction(['model', 'use'], 'readwrite', { durability: 'relaxed' }); return [t, t.objectStore('model'), t.objectStore('use')] as const; };
export const recall = async <T>(key: string): Promise<T | undefined> => {
  const d = await open(); if (!d) return; key = VER + '|' + key;
  return new Promise(ok => { try { const [t, m, u] = both(d), q = m.get(key); q.onsuccess = () => { ok(q.result as T | undefined); if (q.result) { const g = u.get(key); g.onsuccess = () => { u.put([Date.now(), g.result?.[1] ?? 0], key); }; } }; q.onerror = t.onabort = () => ok(undefined); } catch { ok(undefined); } });
};
/** 存一份。put 时浏览器当场复制，返回以后就可以把数组移交给主线程 */
export const keep = async (key: string, value: unknown, bytes: number): Promise<void> => {
  const d = await open(); if (!d) return; key = VER + '|' + key;
  try {
    const [t, m, u] = both(d); m.put(value, key); u.put([Date.now(), bytes], key);
    const K = u.getAllKeys(), V = u.getAll(); V.onsuccess = () => { const L = (K.result as string[]).map((k, i) => ({ k, t: V.result[i][0] as number, n: V.result[i][1] as number })).sort((a, b) => b.t - a.t); let s = 0; for (const e of L) if (!e.k.startsWith(VER + '|') || (s += e.n) > MAX) { m.delete(e.k); u.delete(e.k); } };
    t.onabort = () => { /* 空间不够：全部清掉，下次再存 */ try { const [, m2, u2] = both(d); m2.clear(); u2.clear(); } catch { /* 存不了就算了 */ } };
  } catch { /* 存不了就算了 */ }
};
