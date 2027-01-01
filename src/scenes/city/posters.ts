// 招牌和广告的图集：在 Worker 里用系统字体排版，画成一张 2048 见方的图，城市材质的 post 样式按格子取用。
// 文案和店名都是虚构的（布格拉：按分钟计费、分期买义肢、看广告才能开门，768 章，转述）。以后别的城要用，往格子里加就行。
import type { Tasks } from '../../../contracts/world.ts';

export const SHEET = 2048, U = 128;
/** 一格的左上角和宽高，单位 128 像素 */
export type Cell = [number, number, number, number];
/** 大广告 3:4，共九张，着色器每隔几秒换一张（编号按行排，每行五张） */ export const ADS = 9, AD_W = 3, AD_H = 4, AD_ROW = 5;
/** 霓虹大字：火石、不问来路、收货 */ export const HUOSHI: Cell = [12, 4, 2, 4], BUWEN: Cell = [14, 4, 1, 4], SHOUHUO: Cell = [15, 0, 1, 2];
/** 竖招牌 1:4 */ export const BLADES: Cell[] = [...Array.from({ length: 16 }, (_, i): Cell => [i, 8, 1, 4]), [15, 4, 1, 4]];
/** 横招牌 4:1，第 0 条是“收费” */ export const ROWS: Cell[] = Array.from({ length: 12 }, (_, i) => [(i & 3) * 4, 12 + (i >> 2), 4, 1]);
/** 小方图标 */ export const ICONS: Cell[] = Array.from({ length: 16 }, (_, i) => [i, 15, 1, 1]);
/** 格子的贴图坐标，四角按 左下、右下、右上、左上；缩进一个像素半，免得取到隔壁 */
export const corners = ([x, y, w, h]: Cell): number[][] => { const e = 1.5 / SHEET, k = U / SHEET, a = x * k + e, b = (x + w) * k - e, c = y * k + e, d = (y + h) * k - e; return [[a, d], [b, d], [b, c], [a, c]]; };
/** 大广告用的坐标：横坐标加 2，着色器据此认出来 */
export const AD_UV: number[][] = [[2.004, .996], [2.996, .996], [2.996, .004], [2.004, .004]];

/** 霓虹灯和广告屏的颜色，和 bugela/signs.ts 的 GLOW 是同一组色相。画布只认字符串 */
const css = (r: number, g: number, b: number): string => `rgb(${r}, ${g}, ${b})`;
const K = css(5, 6, 7), W = css(234, 244, 255), C = css(72, 200, 255), V = css(122, 107, 255), M = css(255, 61, 154), A = css(255, 171, 46), R = css(255, 59, 34), F = '"Noto Sans SC","Source Han Sans SC","Microsoft YaHei UI","Microsoft YaHei","PingFang SC",sans-serif', N = 'Bahnschrift,"DIN Condensed","Arial Narrow",Arial,sans-serif';
type G = OffscreenCanvasRenderingContext2D;
/** 写一行字，超宽就压窄 */
const say = (g: G, t: string, x: number, y: number, size: number, c: string, o: { w?: number; max?: number; font?: string; al?: CanvasTextAlign } = {}) => { g.font = `${o.w ?? 900} ${size}px ${o.font ?? F}`; g.fillStyle = c; g.textAlign = o.al ?? 'left'; g.textBaseline = 'alphabetic'; if (o.max) g.fillText(t, x, y, o.max); else g.fillText(t, x, y); };
const rect = (g: G, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const line = (g: G, c: string, w: number, p: number[], close = false) => { g.strokeStyle = c; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); if (close) g.closePath(); g.stroke(); };
const disc = (g: G, c: string, x: number, y: number, r: number, w = 0) => { g.beginPath(); g.arc(x, y, r, 0, 7); if (w) { g.strokeStyle = c; g.lineWidth = w; g.stroke(); } else { g.fillStyle = c; g.fill(); } };
const bars = (g: G, c: string, x: number, y: number, w: number, h: number, s: number) => { let q = s, a = x; while (a < x + w) { q = q * 16807 % 2147483647; const k = 2 + q % 5; rect(g, c, a, y, Math.min(k, x + w - a), h); a += k + 2 + (q >> 5) % 4; } };
/** 火石集团的标：两块相对的燧石 */
const flint = (g: G, c: string, x: number, y: number, r: number) => { g.fillStyle = c; for (const e of [-1, 1]) { g.beginPath(); g.moveTo(x + e * r * .12, y - r); g.lineTo(x + e * r, y + r * .1); g.lineTo(x + e * r * .5, y + r); g.lineTo(x + e * r * .12, y + r * .4); g.fill(); } };
/** 一只机械手：五根分节的手指 */
const hand = (g: G, c: string, x: number, y: number, k: number, w: number) => { line(g, c, w, [x - 20 * k, y + 58 * k, x - 24 * k, y + 8 * k, x + 24 * k, y + 8 * k, x + 20 * k, y + 58 * k]); line(g, c, w, [x - 14 * k, y + 34 * k, x + 14 * k, y + 34 * k]); for (let i = 0; i < 4; i++) { const u = x + (-20 + i * 13.4) * k, h = [44, 56, 52, 38][i] * k; line(g, c, w, [u, y - 2 * k, u, y - h * .5]); line(g, c, w, [u, y - h * .62, u, y - h]); disc(g, c, u, y - h * .56, w * .7); } line(g, c, w, [x + 28 * k, y + 22 * k, x + 42 * k, y + 2 * k]); line(g, c, w, [x + 45 * k, y - 4 * k, x + 52 * k, y - 20 * k]); };

/** 九张大广告，画布 384×512 */
const ad: ((g: G) => void)[] = [
  g => { rect(g, C, 0, 0, 384, 512); hand(g, K, 196, 190, 2.35, 15); rect(g, K, 0, 352, 384, 160); say(g, '旧手换新手', 20, 424, 66, W, { max: 344 }); say(g, '首付零元　分二百四十期', 22, 462, 26, C, { w: 700, max: 340 }); bars(g, W, 22, 478, 340, 16, 91); },
  g => { rect(g, K, 0, 0, 384, 512); flint(g, R, 192, 128, 92); say(g, '火石集团', 192, 306, 82, W, { al: 'center', max: 350 }); rect(g, R, 24, 334, 336, 5); say(g, '安全，按月续费', 192, 396, 44, W, { al: 'center', w: 700, max: 340 }); say(g, '逾期一日，门锁自动停用', 192, 448, 26, R, { al: 'center', w: 700, max: 340 }); say(g, 'HUOSHI SECURITY 07-3', 192, 486, 20, W, { al: 'center', font: N, w: 600 }); },
  g => { rect(g, A, 0, 0, 384, 512); say(g, '缺钱', 16, 172, 176, K, { max: 352 }); say(g, '签字就有', 18, 270, 86, K, { max: 348 }); rect(g, K, 0, 300, 384, 132); say(g, '78%', 18, 408, 118, A, { font: N, w: 700 }); say(g, '年息', 268, 350, 40, W, { w: 700 }); say(g, '利滚利', 268, 404, 32, W, { w: 700 }); say(g, '还不上可用手脚抵', 18, 482, 40, K, { w: 700, max: 348 }); },
  g => { rect(g, K, 0, 0, 384, 512); g.save(); g.translate(192, 158); g.rotate(-.5); g.lineWidth = 12; for (const [c, x] of [[M, -78], [W, 0]] as [string, number][]) { g.fillStyle = c; g.beginPath(); g.roundRect(x, -39, 78, 78, x < 0 ? [39, 0, 0, 39] : [0, 39, 39, 0]); g.fill(); } g.restore(); say(g, '别睡', 192, 372, 142, M, { al: 'center' }); say(g, '一粒顶十六小时工', 192, 426, 38, W, { al: 'center', w: 700, max: 344 }); rect(g, M, 24, 448, 336, 42); say(g, '提神片　三元一粒', 192, 480, 28, K, { al: 'center', max: 320 }); },
  g => { rect(g, V, 0, 0, 384, 512); for (let i = 0; i < 9; i++) disc(g, i & 1 ? V : K, 192, 176, 150 - i * 16); disc(g, W, 192, 176, 9); say(g, '下班以后', 20, 398, 74, W, { max: 344 }); say(g, '去梦里接着上班', 20, 446, 44, K, { max: 344 }); say(g, '梦境工时一点五倍计薪，扣除头罩租金', 20, 484, 20, W, { w: 700, max: 344 }); },
  g => { rect(g, W, 0, 0, 384, 512); line(g, K, 12, [52, 60, 332, 60, 332, 206, 52, 206], true); line(g, K, 12, [52, 160, 332, 160]); disc(g, K, 96, 124, 20); line(g, K, 22, [134, 138, 296, 138]); say(g, '1.8㎡', 16, 350, 138, K, { font: N, w: 700, max: 352 }); say(g, '也是家', 20, 424, 72, R, { max: 344 }); say(g, '住舱每晚九元，不含空气费', 20, 468, 27, K, { w: 700, max: 344 }); bars(g, K, 20, 482, 344, 14, 17); },
  g => { rect(g, C, 0, 0, 384, 512); rect(g, K, 18, 18, 348, 300); for (let i = 0; i < 6; i++) { const p: number[] = []; for (let x = 36; x <= 348; x += 8) p.push(x, 62 + i * 42 + Math.sin(x * .034 + i * .9) * 14); line(g, i < 2 ? W : C, 9, p); } say(g, '呼吸套餐', 18, 400, 84, K, { max: 348 }); say(g, '标准版降速　尊享版不限量', 20, 442, 27, K, { w: 700, max: 344 }); rect(g, K, 18, 458, 348, 38); say(g, '欠费三分钟后停止供气', 192, 487, 26, W, { al: 'center', w: 700, max: 330 }); },
  g => { rect(g, R, 0, 0, 384, 512); say(g, '招人', 192, 178, 178, W, { al: 'center', max: 356 }); rect(g, K, 0, 212, 384, 176); for (const [i, t] of ['日结　不包吃住', '不看履历　不看手脚', '伤了自理'].entries()) say(g, t, 22, 262 + i * 52, 40, i < 2 ? W : A, { w: 700, max: 340 }); say(g, '仿生人工厂', 22, 446, 50, W, { max: 340 }); say(g, '东门　天亮前排队', 22, 486, 28, K, { w: 700, max: 340 }); },
  g => { rect(g, K, 0, 0, 384, 512); for (const [i, c] of [M, A, M].entries()) { rect(g, W, 24 + i * 116, 60, 104, 150); say(g, '7', 76 + i * 116, 190, 150, c, { font: N, w: 700, al: 'center' }); } line(g, A, 10, [12, 42, 372, 42, 372, 228, 12, 228], true); say(g, '再来一局', 192, 342, 90, A, { al: 'center', max: 356 }); say(g, '输光了可以赊', 192, 400, 48, W, { al: 'center', w: 700, max: 344 }); say(g, '赊完了可以当', 192, 460, 48, M, { al: 'center', w: 700, max: 344 }); },
];
/** 竖招牌：字、底色、字色、小字 */
const TALL: [string, string, string, string][] = [['夜宵', K, A, 'OPEN'], ['义肢', C, K, 'ARM·LEG'], ['当铺', K, R, 'PAWN'], ['药', M, K, '24H'], ['修手修脚', K, C, 'REPAIR'], ['酒', K, M, 'BAR'], ['借贷', A, K, 'LOAN'], ['住舱', K, W, 'BED 9'], ['梦境馆', V, W, 'DREAM'], ['合成肉', K, R, 'MEAT'], ['旧货', W, K, 'USED'], ['按分钟', K, V, 'PAY'], ['赌', R, W, '777'], ['换电池', K, A, 'CELL'], ['热汤', K, W, 'SOUP'], ['芯片', C, K, 'CHIP'], ['止痛', K, M, 'PILL']];
const WIDE: [string, string, string, string][] = [['收费', K, R, '自动扣款'], ['二十四小时', K, C, 'OPEN'], ['义肢维修', C, K, ''], ['热汤合成肉', K, A, ''], ['概不赊账', R, W, ''], ['按分钟计费', K, M, ''], ['旧货配件', W, K, ''], ['住舱出租', K, W, '9元'], ['先付后用', A, K, ''], ['员工通道', K, C, '禁止入内'], ['止痛提神', M, K, ''], ['典当借贷', K, A, '']];
const tall = (g: G, [t, bg, c, sub]: [string, string, string, string]) => { rect(g, bg, 0, 0, 128, 512); if (bg === K) line(g, c, 5, [8, 8, 120, 8, 120, 504, 8, 504], true); const n = t.length, s = n > 2 ? 104 : 112, H = 430 / Math.max(n, 2.4); for (let i = 0; i < n; i++) { const y = n === 1 ? 260 : 24 + (430 - H * n) / 2 + H * i + H / 2 + s * .36; say(g, t[i], 64, y, n === 1 ? 118 : Math.min(s, H * .98), c, { al: 'center' }); } if (n === 1) { rect(g, c, 24, 40, 80, 8); rect(g, c, 24, 320, 80, 8); line(g, c, 8, [40, 370, 64, 394, 88, 370]); } say(g, sub, 64, 488, 26, c, { al: 'center', font: N, w: 700, max: 104 }); };
const wide = (g: G, [t, bg, c, sub]: [string, string, string, string]) => { rect(g, bg, 0, 0, 512, 128); if (bg === K) line(g, c, 5, [7, 7, 505, 7, 505, 121, 7, 121], true); const w = sub ? 352 : 476; g.font = `900 92px ${F}`; const L = Math.min(w, g.measureText(t).width); say(g, t, 20 + (w - L) / 2, 98, 92, c, { max: w }); if (sub) { rect(g, c, 392, 24, 100, 80); say(g, sub, 442, 74, 25, bg, { al: 'center', w: 800, max: 90 }); } };
const small: ((g: G) => void)[] = [g => hand(g, C, 58, 66, .92, 7), g => { g.save(); g.translate(64, 64); g.rotate(-.6); g.fillStyle = M; g.beginPath(); g.roundRect(-46, -20, 46, 40, [20, 0, 0, 20]); g.fill(); g.fillStyle = W; g.beginPath(); g.roundRect(0, -20, 46, 40, [0, 20, 20, 0]); g.fill(); g.restore(); }, g => { disc(g, V, 64, 60, 40, 8); rect(g, V, 20, 56, 88, 26); disc(g, W, 46, 69, 7); disc(g, W, 82, 69, 7); }];
const ONE: [string, string, string][] = [['食', R, W], ['酒', K, M], ['当', A, K], ['药', K, C], ['修', C, K], ['住', K, W], ['工', K, A], ['赌', M, K], ['换', V, W], ['电', K, C], ['水', W, K], ['借', K, R], ['肉', K, M]];
export function sheet(): ImageBitmap {
  const cv = new OffscreenCanvas(SHEET, SHEET), g = cv.getContext('2d', { alpha: false })!; rect(g, K, 0, 0, SHEET, SHEET);
  const at = ([x, y, w, h]: Cell, f: (g: G) => void) => { g.save(); g.beginPath(); g.rect(x * U, y * U, w * U, h * U); g.clip(); g.translate(x * U, y * U); f(g); g.restore(); };
  ad.forEach((f, i) => at([i % AD_ROW * AD_W, Math.floor(i / AD_ROW) * AD_H, AD_W, AD_H], f));
  // 霓虹大字：字距放宽，亮度调低，远处才认得出
  const neon = (t: string, c: string, w: number, H: number) => (g: G) => { const s = Math.min(w * .84, H / t.length * .8); line(g, c, 4, [7, 7, w - 7, 7, w - 7, H - 7, 7, H - 7], true); for (let i = 0; i < t.length; i++) { const y = H / t.length * (i + .5) + s * .36; g.font = `900 ${s}px ${F}`; g.textAlign = 'center'; g.fillStyle = c; g.fillText(t[i], w / 2, y); } };
  at(HUOSHI, neon('火石', R, 256, 512)); at(BUWEN, neon('不问来路', R, 128, 512)); at(SHOUHUO, neon('收货', C, 128, 256));
  TALL.forEach((q, i) => at(BLADES[i], g => tall(g, q))); WIDE.forEach((q, i) => at(ROWS[i], g => wide(g, q)));
  ICONS.forEach((c, i) => at(c, g => { if (i < small.length) { rect(g, K, 0, 0, U, U); small[i](g); return; } const [t, bg, k] = ONE[i - small.length]; rect(g, bg, 0, 0, U, U); if (bg === K) line(g, k, 5, [7, 7, 121, 7, 121, 121, 7, 121], true); say(g, t, 64, 101, 102, k, { al: 'center' }); }));
  return cv.transferToImageBitmap();
}
export const posterTasks: Tasks = { 'scenes:posters': () => { const b = sheet(); return [b, [b]]; } };
