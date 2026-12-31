// 手机网页的入口：只有端点云，没有三维地图。这里给端点云一个够用的“世界”：读文件、记章节、收发事件，其余的都不做。
import type { World } from '../../../contracts/world.ts';
import { CSS as UI_CSS } from '../../ui/style.ts';
import { h, store } from '../../ui/dom.ts';
import { LAST } from '../db.ts';
import net, { shellOf } from '../index.ts';
import { PHONE_CSS } from './style.ts';
import { packAt, unpack } from './pack.ts';
import { playing, stop } from '../games/index.ts';

const root = document.getElementById('ui')!, L = new Map<string, Set<(v: unknown) => void>>();
/** 放在网站上时，打开页给出文件在哪个目录；文件名压平，文字资料压成 gz（tools/net_phone.mjs --web） */ const SITE_AT = (window as unknown as { __CLOUD?: { base: string } }).__CLOUD?.base;
const read = async (n: string) => { const k = n.replace(/^assets\/net\//, 'net/'), z = !!SITE_AT && k.endsWith('.json'), r = await fetch(SITE_AT ? SITE_AT + k.replace(/\//g, '_') + (z ? '.gz' : '') : k); if (!r.ok) throw Error(`${n} ${r.status}`); return z ? new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))) : r; };
/** 二进制资料写成一段文字存着：打开链接的地方只收网页认得的文件 */
const raw = (t: string) => { const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); return u; }, bin = async (n: string) => raw(await (await read(n)).json() as string);
/** 模型的小图：几张合成一个文件 */
const packs = new Map<number, Promise<Record<string, string>>>(), small = async (id: string) => { const k = packAt(id); let p = packs.get(k); if (!p) { packs.set(k, p = read(`net/m/${k}.json`).then(r => r.json())); p.catch(() => packs.delete(k)); } const t = (await p)[id]; if (!t) throw Error('没有这张图：' + id); return raw(t); };
const parts = new Map<string, Promise<Float32Array[]>>(), lines = (n: string) => { let p = parts.get(n); if (!p) parts.set(n, p = bin(`net/lines/${n}.json`).then(unpack)); p.catch(() => parts.delete(n)); return p; };
/** 电脑上在后台现算的东西，这里都是事先算好的 */
const JOBS: Record<string, (q: never) => Promise<unknown>> = {
  'scenes:lixianglines': async () => { const [t, g, s, hull] = await lines('city'); return { t, g, s, h: hull }; },
  'scenes:lixiangoutline': async (id: string) => { const [l, hull] = await lines('o_' + id); return { l, h: hull }; },
  'gallery:cloud': async ({ id, at, n }: { id: string; at?: number[]; n: number }) => { const [d] = await lines(`c_${id}${at ? '_' + Math.round(at[0] * 100) : ''}`), o = new Float32Array(n * 6), m = d.length / 6; /* 存的点少，不够的在原处旁边补 */ for (let i = 0; i < n; i++) { const k = i % m * 6; for (let j = 0; j < 6; j++) o[i * 6 + j] = d[k + j] + (j < 3 && i >= m ? (Math.random() - .5) * .012 : 0); } return o; },
};
const now = store.get<{ ch: number; url: string }>('phone', { ch: SITE_AT ? 630 /* 和地图第一次打开时一样 */ : LAST, url: '首页' }), keep = (p: Partial<typeof now>) => { Object.assign(now, p); store.set('phone', now); }; let hour: number | undefined;
const world = {
  get chapter() { return now.ch; }, get time() { return performance.now() / 1000; }, get hour() { const d = new Date(); return hour ?? ((d.getUTCHours() + d.getUTCMinutes() / 60) + 109.6 / 15 + 24) % 24; },
  set(p: { hour?: number }) { if ('hour' in p) hour = p.hour; }, setChapter(c: number) { const q = Math.max(1, Math.min(LAST, Math.floor(c))); if (q === now.ch) return; keep({ ch: q }); world.emit('chapter', q); },
  on(k: string, f: (v: unknown) => void) { let s = L.get(k); if (!s) L.set(k, s = new Set()); s.add(f); return () => { s.delete(f); }; }, emit(k: string, v: unknown) { L.get(k)?.forEach(f => f(v)); },
  flyTo: async () => {}, setStage() {}, jobs: { run: (n: string, q: never) => JOBS[n]?.(q) ?? Promise.reject(Error('手机网页没有这项：' + n)), upload: (f: () => void) => f(), pending: 0 },
  assets: { bytes: async (n: string) => n.startsWith('assets/net/m/') ? (await small(n.slice(13, -5))).buffer : n.endsWith('.bin') ? (await bin(n.replace(/\.bin$/, '.json'))).buffer : (await read(n)).arrayBuffer(), json: async (n: string) => (await read(n)).json(), has: () => true },
};
document.head.append(h('style', null, UI_CSS)); root.classList.add('phone'); /* 嵌在 claude.ai 里时，右下角有它自己的评论按钮，底下一行让开 */ if (window.parent !== window) root.classList.add('framed'); root.append(h('div', { class: 'toast', role: 'status' }));
/* 资料里点“第几章”：电脑上打开原文，这里把时间换过去 */ world.on('open', e => { const { panel, arg } = e as { panel: string; arg?: string }; if (panel === 'reader') { const c = parseInt(arg ?? ''); if (c) world.setChapter(c); } });
void net.init(world as unknown as World); world.emit('open', { panel: 'net', arg: now.url === '首页' ? undefined : now.url }); document.head.append(h('style', null, PHONE_CSS)); document.getElementById('boot')?.remove();

// ── 手机自己的返回手势：每打开一页，地址后面的 # 换成这一页在历史里的序号；手势退回去时，端点云跟着退
const S = shellOf(); let at = 0; if (S) { S.then = (url, i) => { keep({ url }); if (i === at) return; at = i; const to = '#p' + i; if (location.hash !== to) location.hash = to; }; if (location.hash) try { history.replaceState(null, '', location.pathname + location.search); } catch { /* 有的外框不许改地址 */ }
  addEventListener('hashchange', () => { const i = +(/^#p(\d+)$/.exec(location.hash)?.[1] ?? 0); if (i === at) return; /* 玩着的时候退一步，是退出游戏，页面不动 */ if (playing()) { stop(world as unknown as World); location.hash = '#p' + at; } else S.jump(i); }); }
/** 截图和测试用：直接打开一个地址 */ (window as unknown as { cloud: unknown }).cloud = (u: string) => world.emit('open', { panel: 'net', arg: u });
