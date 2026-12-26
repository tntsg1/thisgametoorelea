// 资源读取：开发时走 HTTP；网站版按打开页给的 __WEB 清单取压平以后的文件名；离线文件夹里双击 HTML 打开，浏览器不允许 fetch 本地文件，改为按需插入 <script>，由 data/*.js 把内容交回来。
import type { Assets } from '../../contracts/world.ts';
const W = window as unknown as { __PACK?: Record<string, string>; __WEB?: { base: string; pack: Record<string, string> }; __A?: (name: string, b64: string) => void; }, pack = W.__PACK, web = W.__WEB, offline = !!pack || location.protocol === 'file:', wait = new Map<string, (b: string) => void>();
W.__A = (n, b) => wait.get(n)?.(b);
const decode = async (b: string) => { const f = (Uint8Array as unknown as { fromBase64?: (s: string) => Uint8Array<ArrayBuffer> }).fromBase64; return f ? f(b).buffer : (await fetch('data:application/octet-stream;base64,' + b)).arrayBuffer(); };
/** 同一个文件同时被几处请求时共用一次读取。各处拿到的是各自解码的副本，可以放心转交给后台线程。 */
const busy = new Map<string, Promise<string>>();
const script = (n: string, src: string) => { let p = busy.get(n); if (!p) busy.set(n, p = new Promise<string>((ok, no) => { const s = document.createElement('script'), end = () => { wait.delete(n); busy.delete(n); s.remove(); }; wait.set(n, b => { end(); ok(b); }); s.src = src; s.onerror = () => { end(); no(new Error('读不到 ' + src)); }; document.head.append(s); })); return p; };
export const assets: Assets = {
  async bytes(name) {
    if (offline) { const f = pack?.[name]; if (!f) throw new Error('离线包里没有 ' + name); return decode(await script(name, f)); }
    if (web && !web.pack[name]) throw new Error('网站版里没有 ' + name);
    const r = await fetch(web ? web.base + web.pack[name] : '/' + name); if (!r.ok) throw new Error(`${name} ${r.status}`); return r.arrayBuffer();
  },
  async json(name) { try { return JSON.parse(new TextDecoder().decode(await assets.bytes(name))); } catch { return undefined; } },
  async image(name) { return createImageBitmap(new Blob([await assets.bytes(name)]), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); },
  has(name) { return web ? !!web.pack[name] : offline ? !!pack?.[name] : fetch('/' + name, { method: 'HEAD' }).then(r => r.ok, () => false); },
};
