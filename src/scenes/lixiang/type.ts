// 屏上的字：在 Worker 里用系统字体画好，转成距离场。放大后边缘仍然清楚，缩小时交给多级贴图。词都是自己编的，不用真实品牌。
/** 字库：每行 16 格，10 行，每格 128 像素 */
export const COLS = 16, ROWS = 10, CELL = 128;
/** 第 0 行：数字和符号 */
export const SIGNS = '0123456789.:%+-￥';
/** 每个词四个字，前两个字、后两个字也能单独用 */
export const WORDS = ['今夜上新', '全城直送', '静音飞行', '深海鲜味', '合成牛排', '月光公寓', '云上租房', '一键入梦', '磁悬周卡', '义体保养', '晨光能量', '轻装出行', '免费试驾', '高层有窗', '新品首发', '限时特惠', '会员之夜', '零点开售', '恒温外套', '海景顶层', '全息相册', '夜航专线', '冷萃咖啡', '纯净淡水', '城际快线', '周末剧场', '定制假期', '星空餐厅'];
/** 理事会大厦银幕按章节用的字，排在上面那些词后面，平时的广告不会抽到 */
export const TITLES = ['前线大捷', '今日开业', '公开听证', '首批启运', '肯打鸡', '新纪元'];
/** 某个标题从字库的第几格开始 */
export const titleAt = (t: string) => COLS + WORDS.length * 4 + TITLES.slice(0, TITLES.indexOf(t)).join('').length;
/** 距离场的半宽（像素）：贴图值 0.5 是笔画边缘 */
export const SPREAD = 11;

/** 一维距离变换（Felzenszwalb） */
function edt1(f: Float64Array, g: Float64Array, v: Int16Array, z: Float64Array, o: number, step: number, n: number) {
  for (let q = 0; q < n; q++) f[q] = g[o + q * step]; let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20; for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; }
  for (let q = 0, k = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; g[o + q * step] = f[r] + (q - r) * (q - r); }
}
/** 覆盖率（0–255）→ 距离场（0–255），一格一格算，格子之间不互相影响 */
export function sdf(a: Uint8Array, n: number): Uint8Array {
  const N = n * n, I = new Float64Array(N), E = new Float64Array(N), f = new Float64Array(n), v = new Int16Array(n), z = new Float64Array(n + 1), out = new Uint8Array(N); for (let i = 0; i < N; i++) { const c = a[i] / 255, d = .5 - c; E[i] = c >= 1 ? 0 : c <= 0 ? 1e12 : Math.max(0, d) ** 2; I[i] = c >= 1 ? 1e12 : c <= 0 ? 0 : Math.max(0, -d) ** 2; }
  for (const g of [E, I]) { for (let x = 0; x < n; x++) edt1(f, g, v, z, x, n, n); for (let y = 0; y < n; y++) edt1(f, g, v, z, y * n, 1, n); }
  for (let i = 0; i < N; i++) out[i] = Math.max(0, Math.min(255, Math.round(127.5 + (Math.sqrt(I[i]) - Math.sqrt(E[i])) / SPREAD * 127.5))); return out;
}
/** 画出整张字库，一个像素一个字节，第 0 行在最上面 */
export function sheet(): Uint8Array {
  const W = COLS * CELL, H = ROWS * CELL, out = new Uint8Array(W * H), cv = new OffscreenCanvas(CELL, CELL), g = cv.getContext('2d', { willReadFrequently: true })!, all = [...SIGNS, ...WORDS.join(''), ...TITLES.join('')], px = new Uint8Array(CELL * CELL);
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; all.forEach((c, k) => {
    if (k >= COLS * ROWS) return; g.fillStyle = 'black'; g.fillRect(0, 0, CELL, CELL); g.fillStyle = 'white'; g.font = `900 ${k < COLS ? 116 : 104}px ${k < COLS ? 'Bahnschrift,"DIN Alternate",' : ''}"Noto Sans SC","Microsoft YaHei","PingFang SC",sans-serif`;
    // 按字的实际外框放到格子正中，各种字体都不会偏
    const m = g.measureText(c), low = '.'.includes(c), y = low ? CELL * .82 : CELL / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2; g.fillText(c, CELL / 2, y); const d = g.getImageData(0, 0, CELL, CELL).data; for (let i = 0; i < px.length; i++) px[i] = d[i * 4];
    const s = sdf(px, CELL), ox = k % COLS * CELL, oy = Math.floor(k / COLS) * CELL; for (let r = 0; r < CELL; r++) out.set(s.subarray(r * CELL, (r + 1) * CELL), (oy + r) * W + ox);
  }); return out;
}
