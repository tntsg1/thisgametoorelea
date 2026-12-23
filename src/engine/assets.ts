// 资源读取：开发时走 HTTP；离线文件夹里双击 HTML 打开，浏览器不允许 fetch 本地文件，改为按需插入 <script>，由 data/*.js 把内容交回来。
import type { Assets } from '../../contracts/world.ts';
const W = window as unknown as { __PACK?: Record<string, string>; __A?: (name: string, b64: string) => void; }, pack = W.__PACK, offline = !!pack || location.protocol === 'file:', wait = new Map<string, (b: string) => void>();
W.__A = (n, b) => { wait.get(n)?.(b); wait.delete(n); };
const decode = async (b: string) => { const f = (Uint8Array as unknown as { fromBase64?: (s: string) => Uint8Array<ArrayBuffer> }).fromBase64; return f ? f(b).buffer : (await fetch('data:application/octet-stream;base64,' + b)).arrayBuffer(); };
const script = (n: string, src: string) => new Promise<string>((ok, no) => { const s = document.createElement('script'); wait.set(n, b => { ok(b); s.remove(); }); s.src = src; s.onerror = () => { wait.delete(n); s.remove(); no(new Error('读不到 ' + src)); }; document.head.append(s); });
export const assets: Assets = {
  async bytes(name) {
    if (offline) { const f = pack?.[name]; if (!f) throw new Error('离线包里没有 ' + name); return decode(await script(name, f)); }
    const r = await fetch('/' + name); if (!r.ok) throw new Error(`${name} ${r.status}`); return r.arrayBuffer();
  },
  async json(name) { try { return JSON.parse(new TextDecoder().decode(await assets.bytes(name))); } catch { return undefined; } },
  async image(name) { return createImageBitmap(new Blob([await assets.bytes(name)]), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); },
  has(name) { return offline ? !!pack?.[name] : fetch('/' + name, { method: 'HEAD' }).then(r => r.ok, () => false); },
};
