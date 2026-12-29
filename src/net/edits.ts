// 读者编辑：网站版里，读者能改百科的任意一节并提交申请；站长同意以后，改动接在原来的记录上显示。离线版没有接口，这些入口都不出现。
import type { Art, Sec, Sen } from './article.ts';
import type { Block } from './long.ts';

/** 一处改动：接在哪一句后面（空的就是最前面）、去掉哪几句、写上什么。换行就是另起一段 */
export interface Hunk { a: string; x: string[]; t: string; /** 同样的句子有好几句时，a 是第几句（从 0 数） */ n?: number }
/** 通过了的一次编辑：哪一篇、哪一节（空的是开头段）、提交时在第几章、写明的出处（0 是没写） */
export interface Edit { i: number; art: string; title: string; sec: string; c: number; src: number; h: Hunk[]; name: string; note: string; at: number }
/** 自己提交过的 */
export interface Mine { i: number; title: string; sec: string; status: 'pending' | 'approved' | 'rejected' | 'withdrawn'; reply: string; at: number }

const G = globalThis as { __WEB?: unknown }, API = '/stellar/api/wiki'; let passed: Edit[] = [], wait: Promise<Edit[]> | undefined;
/** 网站版才能编辑 */ export const open = (): boolean => !!G.__WEB;
/** 已经通过的编辑，按通过的先后排；读不到就当没有 */
export const load = (): Promise<Edit[]> => wait ??= open() ? fetch(API).then(r => r.json()).then((d: { ok: boolean; edits: Edit[] }) => passed = d.ok ? d.edits : []).catch(() => passed) : Promise.resolve(passed);
export const all = () => passed, of = (art: string) => passed.filter(e => e.art === art); /** 只给测试用 */ export const setEdits = (L: Edit[]) => { passed = L; };
/** 这个浏览器的随机编号，和浏览人数用的是同一个 */
const visitor = (): string => { const k = 'stellar-visitor-id', ok = /^[\w-]{16,96}$/; try { const v = localStorage.getItem(k) ?? ''; if (ok.test(v)) return v; const n = crypto.randomUUID(); localStorage.setItem(k, n); return n; } catch { return crypto.randomUUID(); } };
export const mine = async (): Promise<{ user: string; edits: Mine[] }> => { try { const d = await (await fetch(API + '?mine=' + visitor())).json(); return { user: d.user ?? '', edits: d.edits ?? [] }; } catch { return { user: '', edits: [] }; } };
/** 提交申请。成了返回空的，不成返回原因 */
export const submit = async (q: { art: string; title: string; sec: string; c: number; src: number; h: Hunk[]; name: string; contact: string; note: string }): Promise<string> => { try { const r = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...q, visitorId: visitor() }) }), d = await r.json(); return d.ok ? '' : d.message || '没有提交成功，请再试一次'; } catch { return '网络断了，没有提交成功。文字还在，请再试一次'; } };

// ── 比对
/** 去掉每行首尾的空白，几个换行并成一个 */ export const tidy = (t: string) => t.replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean).join('\n');
/** 编辑框里的样子：段和段之间空一行 */ export const plain = (P: Sen[][]) => P.map(p => p.map(s => s.t).join('')).join('\n\n');
/** 一段话切成一句一句，接起来和原来一样 */ export const cut = (t: string): string[] => t.match(/[^。！？…\n]*[。！？…]+[”’」』）)]*|[^。！？…\n]+/g) ?? [];
/** 原来的句子和改过的全文比：找出按顺序留下来的那些句子，中间剩下的就是删掉的和加上的 */
export const diff = (P: Sen[][], text: string): Hunk[] => {
  const T = tidy(text), S0 = P.flat().map(s => s.t), S = S0.map(t => t.trim()) /* 编辑框里行首的空格会去掉，比的时候也不算 */, N: { i: number; p: number; w: number; from: number }[] = []; let best = -1;
  const edge = (p: number) => p === 0 || /[\s。！？…”’」』）)]/.test(T[p - 1]);
  S.forEach((s, i) => { if (!s) return; for (let p = T.indexOf(s), n = 0; p >= 0 && n < 6; p = T.indexOf(s, p + 1), n++) { let w = 0, from = -1; const free = edge(p); N.forEach((q, k) => { const end = q.p + S[q.i].length; if (q.i < i && (end === p || end < p && free) && q.w > w) { w = q.w; from = k; } }); if (!free && from < 0) continue; N.push({ i, p, w: w + s.length, from }); if (best < 0 || N.at(-1)!.w > N[best].w) best = N.length - 1; } });
  const K: { i: number; p: number }[] = []; for (let k = best; k >= 0; k = N[k].from) K.unshift(N[k]);
  const out: Hunk[] = []; let i0 = -1, end = 0; for (const { i, p } of [...K, { i: S.length, p: T.length }]) { const x = S0.slice(i0 + 1, i), raw = T.slice(end, p), t = raw.trim() ? raw.replace(end ? /$^/ : /^\n/, '').replace(p === T.length ? /\n$/ : /$^/, '') : ''; const n = S0.slice(0, Math.max(0, i0)).filter(q => q === S0[i0]).length; if (x.length || t) out.push({ a: S0[i0] ?? '', x, t, ...(n && { n }) }); i0 = i; end = p + (S[i]?.length ?? 0); }
  return out;
};

/** 两段话逐字比，给红绿对比用：-1 去掉的，0 没动的，1 加上的。只对上一个字的不算没动，免得一句话碎成很多块 */
export const words = (a: string, b: string): [k: -1 | 0 | 1, t: string][] => {
  const A = [...a], B = [...b]; let s = 0, e = 0; while (s < A.length && s < B.length && A[s] === B[s]) s++; while (e < A.length - s && e < B.length - s && A[A.length - 1 - e] === B[B.length - 1 - e]) e++;
  const x = A.slice(s, A.length - e), y = B.slice(s, B.length - e), raw: [-1 | 0 | 1, string][] = [[0, A.slice(0, s).join('')]];
  if (x.length * y.length > 4e6) raw.push([-1, x.join('')], [1, y.join('')]);
  else { const w = y.length + 1, L = new Uint16Array((x.length + 1) * w); for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) L[i * w + j] = x[i] === y[j] ? L[(i + 1) * w + j + 1] + 1 : Math.max(L[(i + 1) * w + j], L[i * w + j + 1]); for (let i = 0, j = 0; i < x.length || j < y.length;) { if (i < x.length && j < y.length && x[i] === y[j]) { raw.push([0, x[i++]]); j++; } else if (j >= y.length || i < x.length && L[(i + 1) * w + j] >= L[i * w + j + 1]) raw.push([-1, x[i++]]); else raw.push([1, y[j++]]); } }
  raw.push([0, e ? A.slice(-e).join('') : '']); const run: [-1 | 0 | 1, string][] = []; for (const [k, t] of raw) if (t) { const q = run.at(-1); if (q && q[0] === k) q[1] += t; else run.push([k, t]); }
  const out: [-1 | 0 | 1, string][] = []; let del = '', ins = ''; const flush = () => { if (del) out.push([-1, del]); if (ins) out.push([1, ins]); del = ins = ''; }; run.forEach(([k, t], i) => { if (k < 0) del += t; else if (k > 0) ins += t; else if ([...t].length < 2 && i && i < run.length - 1) { del += t; ins += t; } else { flush(); out.push([0, t]); } }); flush(); return out;
};
/** 一共加了多少字、减了多少字 */ export const tally = (H: Hunk[]): [add: number, cut: number] => H.reduce((n, q) => { for (const [k, t] of words(q.x.join(''), tidy(q.t))) { const l = [...t.replace(/\n/g, '')].length; if (k > 0) n[0] += l; else if (k < 0) n[1] += l; } return n; }, [0, 0] as [number, number]);

// ── 接上去
type Row = { b: Exclude<Block, ['p', unknown]>[]; p: Sen[] };
/** 把一处改动接到几段文字上；要去掉的句子这一章还没出现，或者原文后来变了，就不动 */
const put = (R: Row[], q: Hunk, e: Edit, ch: number): Row[] => {
  const F = R.flatMap((r, i) => r.p.map((s, k) => ({ i, k, s }))), same = F.flatMap((f, j) => f.s.t === q.a ? [j] : []), mark = q.a ? same[q.n ?? 0] ?? same.at(-1) : undefined; let j0 = mark ?? -1; const gone = q.x.map(t => { let j = F.findIndex((f, k) => k > j0 && f.s.t === t); if (j < 0) j = F.findIndex(f => f.s.t === t); if (j >= 0) j0 = j; return F[j]; }); if (gone.some(g => !g)) return R; const seen = q.x.length ? e.src : e.src || e.c; if (seen > ch) return R;
  const from = e.src ? [e.src] : [...new Set(gone.flatMap(g => g!.s.ch))].sort((a, b) => a - b), del = new Set(gone.map(g => g!.s)), at = gone[0] ? { i: gone[0].i, k: gone[0].k } : (() => { if (!q.a) return { i: 0, k: 0 }; const f = mark === undefined ? undefined : F[mark]; return f ? { i: f.i, k: f.k + 1 } : undefined; })();
  if (!R.length) R = [{ b: [], p: [] }]; const { i, k } = at ?? { i: R.length - 1, k: R.at(-1)!.p.length }, seg = (at ? q.t : '\n' + q.t).split('\n').map(l => cut(l).map((t): Sen => ({ t, ch: from, b: 0 }))), left = R[i].p.slice(0, k).filter(s => !del.has(s)), right = R[i].p.slice(k).filter(s => !del.has(s)), out = R.map(r => ({ b: r.b, p: r.p.filter(s => !del.has(s)) }));
  if (!q.t) return out; const mid = seg.map((p, n) => [...(n ? [] : left), ...p, ...(n === seg.length - 1 ? right : [])]); if (seg.length > 1 && !right.length && seg.at(-1)!.length && !gone.length && out[i + 1]) out[i + 1] = { b: out[i + 1].b, p: [...mid.pop()!, ...out[i + 1].p] };
  out.splice(i, 1, ...mid.map((p, n) => ({ b: n ? [] : R[i].b, p }))); return out;
};
const run = (P: Sen[][], ex: Sec['ex'], L: Edit[], ch: number): { p: Sen[][]; ex: NonNullable<Sec['ex']> } => {
  let R: Row[] = P.map((p, i) => ({ p, b: (ex ?? []).filter(q => q[0] === i).map(q => q[1]) })); const tail = (ex ?? []).filter(q => q[0] >= P.length).map(q => q[1]); for (const e of L) for (const q of e.h) R = put(R, q, e, ch);
  const p: Sen[][] = [], out: NonNullable<Sec['ex']> = []; for (const r of R) { for (const b of r.b) out.push([p.length, b]); if (r.p.length) p.push(r.p); } for (const b of tail) out.push([p.length, b]); return { p, ex: out };
};
/** 能改的各节：路径、段落。自动列出来的名单不算 */
export const parts = (A: Art): [path: string, title: string, P: Sen[][]][] => [['', '开头', [A.lead, ...(A.more ?? [])]], ...A.secs.filter(s => !s.list).flatMap(s => [...(s.p.length || !s.sub.length ? [[s.t, s.t, s.p] as [string, string, Sen[][]]] : []), ...s.sub.filter(y => !y.list).map((y): [string, string, Sen[][]] => [s.t + '/' + y.t, `${s.t}：${y.t}`, y.p])])];
/** 把通过了的编辑接到文章上 */
export const amend = (A: Art, art: string, ch: number): Art => {
  const L = of(art); if (!L.length) return A; const on = (p: string) => L.filter(e => e.sec === p), one = (s: Sec, path: string): Sec => { const M = on(path); return M.length && !s.list ? { ...s, ...run(s.p, s.ex, M, ch) } : s; }, have = new Set<string>(['']);
  const [lead, ...more] = run([A.lead, ...(A.more ?? [])], undefined, on(''), ch).p, secs = A.secs.map(s => { have.add(s.t); const sub = s.sub.map(y => { have.add(s.t + '/' + y.t); return one(y, s.t + '/' + y.t); }); return { ...one(s, s.t), sub }; });
  for (const path of new Set(L.map(e => e.sec))) if (!have.has(path)) { const p = run([], undefined, on(path), ch).p; if (p.length) { const k = secs.findIndex(s => s.list); secs.splice(k < 0 ? secs.length : k, 0, { t: path.split('/').at(-1)!, p, sub: [] }); } }
  return { ...A, ...(lead ? { lead, more: more.length ? more : undefined } : {}), secs: secs.filter(s => s.p.length || s.sub.length || s.ex?.length) };
};
/** 这一篇的编辑者，先后排好，不重名 */ export const authors = (art: string) => [...new Set(of(art).map(e => e.name))];
