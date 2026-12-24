// 原生 DOM 小工具和图标
type Child = Node | string | undefined | false | null;
type Props = Record<string, unknown>;
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Props | null, ...kids: (Child | Child[])[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) { if (v === undefined || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v as EventListener); else if (k === 'class') e.className = String(v); else if (k in e && k !== 'list' && k !== 'style') (e as any)[k] = v; else e.setAttribute(k, String(v)); }
  for (const c of kids.flat()) if (c || c === '') e.append(c as Node | string); return e;
}
const I: Record<string, string> = {
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20', close: 'M6 6l12 12M18 6 6 18', layers: 'M12 4 3 9l9 5 9-5-9-5zM4 13.5l8 4.5 8-4.5', sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3 7 7M17 17l1.7 1.7M18.7 5.3 17 7M7 17l-1.7 1.7',
  camera: 'M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 10a3.3 3.3 0 1 0 0 6.6 3.3 3.3 0 0 0 0-6.6z', book: 'M5 4.5h11a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3zM5 16.5a3 3 0 0 1 3-3h11', box: 'M12 3 4 7v10l8 4 8-4V7zM4 7l8 4 8-4M12 11v10', sound: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11', mute: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5',
  gauge: 'M4 17a8 8 0 1 1 16 0M12 17l4-6', full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', help: 'M9.2 9a2.9 2.9 0 1 1 4.3 2.5c-1 .6-1.5 1.1-1.5 2.3M12 17.2v.3', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', left: 'M14.5 5.5 8 12l6.5 6.5', right: 'M9.5 5.5 16 12l-6.5 6.5', fly: 'M12 21c4-5 6.5-8.2 6.5-11.2a6.5 6.5 0 0 0-13 0C5.5 12.800 8 16 12 21zM12 7.500a2.400 2.400 0 1 0 0 4.800 2.400 2.400 0 0 0 0-4.800z', vault: 'M12 3.500v17M4 8h16M4 12.500h16M4 17h16', north: 'M12 3.500 16 13h-8z',
  /** 端点云：三条线，末端各一个点 */ net: 'M4 6h11M4 12h7M4 18h13M17 6m-1.800 0a1.800 1.800 0 1 0 3.600 0a1.800 1.800 0 1 0-3.600 0M13 12m-1.800 0a1.800 1.800 0 1 0 3.600 0a1.800 1.800 0 1 0-3.600 0M19 18m-1.800 0a1.800 1.800 0 1 0 3.600 0a1.800 1.800 0 1 0-3.600 0',
  far: 'M9.500 9.500h5v5h-5zM4 4l3.500 3.500M20 4l-3.500 3.500M4 20l3.500-3.500M20 20l-3.500-3.500', again: 'M19.500 12a7.500 7.500 0 1 1-2.200-5.300M19.500 4v4.500H15', side: 'M4 5h16v14H4zM13.500 5v14',
};
export function icon(n: string): SVGSVGElement { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ic'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', I[n] ?? ''); s.append(p); return s; }
export const store = {
  get<T>(k: string, d: T): T { try { const v = localStorage.getItem('atlas13.' + k); return v === null ? d : JSON.parse(v) as T; } catch { return d; } },
  set(k: string, v: unknown) { try { localStorage.setItem('atlas13.' + k, JSON.stringify(v)); } catch { /* 无痕模式下不保存 */ } },
};
export const metres = (v: number) => v < 1000 ? Math.round(v) + ' 米' : v < 1e5 ? (v / 1000).toFixed(v < 1e4 ? 1 : 0) + ' 公里' : v < 1e8 ? Math.round(v / 1e4) / 10 >= 1000 ? (v / 1e7).toFixed(1) + ' 万公里' : Math.round(v / 1000) + ' 公里' : (v / 1e7).toFixed(0) + ' 万公里';
