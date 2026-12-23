// 资源读取：开发时走 HTTP；离线包里从 <script data-asset> 内联块解码。
import type { Assets } from '../../contracts/world.ts';
const inline = (n: string) => document.querySelector<HTMLScriptElement>(`script[data-asset="${CSS.escape(n)}"]`) ?? undefined;
const offline = location.protocol === 'file:' || !!document.querySelector('script[data-asset]');
export const assets: Assets = {
  async bytes(name) {
    const s = inline(name); if (s) { const b = await (await fetch('data:application/octet-stream;base64,' + s.textContent!.trim())).arrayBuffer(); return b; }
    if (offline) throw new Error('离线包里没有 ' + name); const r = await fetch('/' + name); if (!r.ok) throw new Error(`${name} ${r.status}`); return r.arrayBuffer();
  },
  async json(name) { try { return JSON.parse(new TextDecoder().decode(await assets.bytes(name))); } catch { return undefined; } },
  async image(name) { return createImageBitmap(new Blob([await assets.bytes(name)]), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); },
  has(name) { return inline(name) ? true : offline ? false : fetch('/' + name, { method: 'HEAD' }).then(r => r.ok, () => false); },
};
