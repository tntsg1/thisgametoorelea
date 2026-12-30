// 势力徽章：按势力编号取图。图由 tools/emblem/draw.py 生成
import raw from '../../data/emblems.json';
const DB = raw as Record<string, { name: string; why: string; d: string; s?: string }>;
/** 单色徽章。没有这个编号就返回空；鼠标停在上面能看到出处或推测的说明 */
export function badge(id: string | undefined, size: number, color = 'currentColor'): SVGSVGElement | '' {
  const e = id ? DB[id.replace(/^vault(?=\d)/, 'v')] : undefined; if (!e) return ''; const N = 'http://www.w3.org/2000/svg', s = document.createElementNS(N, 'svg'), p = document.createElementNS(N, 'path'), t = document.createElementNS(N, 'title');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', String(size)); s.setAttribute('height', String(size)); s.setAttribute('class', 'badge'); s.style.color = color; t.textContent = e.name + '的徽章。' + e.why; p.setAttribute('d', size <= 32 && e.s ? e.s : e.d); p.setAttribute('fill', 'currentColor'); p.setAttribute('fill-rule', 'evenodd'); s.append(t, p); return s;
}
