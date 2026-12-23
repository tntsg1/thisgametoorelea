// 徽记：24×24 画布上的 SVG 路径。界面、地图标注、旗帜和喷漆共用一套图形。齿轮门有原文依据（避难所齿轮状合金巨门，第 183、369 章），其余为推测。
import type { Shape } from './style.ts';
const f = (v: number) => +v.toFixed(2);
/** 齿轮外轮廓。teeth 齿数，d 齿深，w 齿顶占一个齿距的比例 */
export const gearPath = (cx: number, cy: number, r: number, teeth: number, d: number, w = .42): string => {
  const P: string[] = [], s = Math.PI * 2 / teeth; for (let i = 0; i < teeth; i++) for (const [a, q] of [[-.5 + .06, r - d], [-w / 2 - .06, r - d], [-w / 2, r], [w / 2, r], [w / 2 + .06, r - d], [.5 - .06, r - d]]) { const t = (i + a) * s - Math.PI / 2; P.push(f(cx + Math.cos(t) * q) + ' ' + f(cy + Math.sin(t) * q)); }
  return 'M' + P.join('L') + 'Z';
};
export const ringPath = (cx: number, cy: number, r: number) => `M${f(cx - r)} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
/** 每个徽记分成填充和描线两部分 */
export const EMBLEM: Record<Shape, { fill?: string; line?: string }> = {
  gear: { fill: gearPath(12, 12, 10.6, 10, 2.3) + ringPath(12, 12, 5.4), line: 'M12 9.2v5.6M9.6 12h4.8' },
  spear: { fill: 'M12 1.5 15 10l-1.6 1.3V22h-2.8V11.3L9 10ZM3.5 7.5 8 12.5v3.2L3.5 13ZM20.5 7.5 16 12.5v3.2l4.5-2.7Z' },
  hex: { fill: 'M12 1.8 20.8 7v10L12 22.2 3.2 17V7ZM12 6.6 7.4 9.3v5.4L12 17.4l4.6-2.7V9.3Z' },
  orbit: { fill: ringPath(12, 12, 2.9), line: 'M2.4 12a9.6 3.9 0 1 0 19.2 0a9.6 3.9 0 1 0-19.2 0M7.2 3.7a9.6 3.9 60 1 0 9.6 16.6a9.6 3.9 60 1 0-9.6-16.6' },
  canyon: { fill: 'M2.5 3h7.2L8.2 9.4l2 3.4L8 21H2.5ZM21.5 3h-7.2l-1.1 5.8 2.2 4L13.6 21h7.9Z' },
  wall: { fill: ringPath(12, 12, 10.4) + ringPath(12, 12, 7.6) + ringPath(12, 12, 4.6) + ringPath(12, 12, 2) },
  flame: { fill: 'M12.4 1.5c.8 4 5.8 6.2 5.8 11.8a6.2 6.2 0 0 1-12.4 0c0-3 1.9-4.4 2.9-6.6.7 1.5 1 2.5 1.9 3.2.3-3 .6-5.6 1.8-8.4ZM8 21h8v1.8H8Z' },
  sun: { fill: 'M4.5 16a7.5 7.5 0 0 1 15 0ZM2 18h20v2H2Z', line: 'M12 2.5v3.5M4.2 5.7l2.3 2.6M19.8 5.7l-2.3 2.6' },
  tusk: { fill: 'M4 4c-.5 8.5 2 14 7 17-2-4.5-2.5-9-2-14ZM20 4c.5 8.5-2 14-7 17 2-4.5 2.5-9 2-14Z' },
  drop: { fill: 'M12 2c4 5 6.5 8.5 6.5 12.5a6.5 6.5 0 0 1-13 0C5.5 10.5 8 7 12 2ZM12 7.5c-2 2.8-3 4.8-3 7a3 3 0 0 0 6 0c0-2.2-1-4.2-3-7Z' },
  wing: { fill: 'M2 5c6 .5 9 3 10 7 1-4 4-6.5 10-7-1 6.5-4 10-8 11l-2 6-2-6C6 15 3 11.5 2 5Z' },
  wave: { line: 'M2 8c3.3-3.5 6.7-3.5 10 0s6.7 3.5 10 0M2 13c3.3-3.5 6.7-3.5 10 0s6.7 3.5 10 0M2 18c3.3-3.5 6.7-3.5 10 0s6.7 3.5 10 0' },
  dome: { fill: 'M3 15a9 9 0 0 1 18 0ZM2 17h20v2.2H2Z', line: 'M12 3v3M8 21.5h8' },
  open: { line: 'M9 3H3v18h6M15 3h6v18h-6M12 8v8' },
};
/** 界面里直接插入的 SVG 文本 */
export const emblemSVG = (s: Shape, size = 20, color = 'currentColor'): string => { const e = EMBLEM[s]; return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${e.fill ? `<path d="${e.fill}" fill="${color}" fill-rule="evenodd"/>` : ''}${e.line ? `<path d="${e.line}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round"/>` : ''}</svg>`; };
