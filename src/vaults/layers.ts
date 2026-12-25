// 避难所材质的纹理数组（在 Worker 里合成）。实拍贴图直接缩放使用；素材库里没有金属墙板和地砖，
// 这几层只取实拍混凝土的细微起伏，板缝由着色器按尺寸画，远近都清楚。
import { GLYPHS, M, SIGN_C } from './kit.ts';
export const LAYER_SIZE = 512, LAYERS = 19, SIGN = 2048, /** 字库贴图：20 列 40 行（SIGN_C） */ SIGN_H = 4096;
/** 每层贴图的来源和一个周期的米数；fine 的层只保留细微起伏 */
export const SRC: { m: M; tex?: string; metres: number; fine?: number; rough?: number }[] = [
  { m: M.Panel, tex: 'plaster', metres: 2.2, fine: .22, rough: 118 }, { m: M.Concrete, tex: 'concrete_panel', metres: 3 }, { m: M.Worn, tex: 'concrete_worn', metres: 3 }, { m: M.Tile, tex: 'concrete', metres: 1.8, fine: .3, rough: 62 }, { m: M.Plaster, tex: 'plaster', metres: 2 }, { m: M.Metal, tex: 'concrete_worn', metres: 1.6, fine: .3, rough: 88 }, { m: M.Rust, tex: 'rust', metres: 1.6 },
  { m: M.Rock, tex: 'cliff', metres: 23 }, { m: M.Dirt, tex: 'dirt', metres: 5 }, { m: M.Asphalt, tex: 'asphalt', metres: 2.6 }, { m: M.Wood, tex: 'bark', metres: 1.4, fine: .5, rough: 120 }, { m: M.Plain, tex: 'plaster', metres: 1.1, fine: .12, rough: 104 }, { m: M.Leaf, tex: 'forest', metres: .9, fine: .28, rough: 150 }, { m: M.Gravel, tex: 'gravel', metres: 2.4 },
  { m: M.Sign, metres: 1 }, { m: M.Floor, tex: 'concrete', metres: 4, fine: .55, rough: 74 }, { m: M.Fabric, tex: 'mud', metres: .5, fine: .3, rough: 225 }, { m: M.Flesh, tex: 'mud', metres: 1.7, rough: 84 }, { m: M.Brick, tex: 'brick', metres: 1.2 },
];
export const FILES = [...new Set(SRC.flatMap(s => s.tex ? ['c', 'n', 'o'].map(k => `${s.tex}_${k}`) : []))];
/** colour：sRGB 颜色，均值归一到浅灰，色相由顶点色决定。detail：法线 xy、粗糙度、遮蔽。sign：印刷字的覆盖率 */
export async function layers(files: Record<string, ArrayBuffer>) {
  const S = LAYER_SIZE, N = S * S, colour = new Uint8Array(N * 4 * LAYERS), detail = new Uint8Array(N * 4 * LAYERS), cache = new Map<string, Uint8ClampedArray>(), sat = (v: number) => Math.max(0, Math.min(255, v));
  const read = async (n: string) => { let d = cache.get(n); if (d) return d; const b = await createImageBitmap(new Blob([files[n]]), { resizeWidth: S, resizeHeight: S, resizeQuality: 'high' }), c = new OffscreenCanvas(S, S), g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(b, 0, 0); b.close(); cache.set(n, d = g.getImageData(0, 0, S, S).data); return d; };
  for (const { m, tex, fine, rough } of SRC) {
    const o = m * N * 4; if (!tex) { for (let i = 0; i < N; i++) { colour.fill(255, o + i * 4, o + i * 4 + 4); detail[o + i * 4] = detail[o + i * 4 + 1] = 128; detail[o + i * 4 + 2] = 150; detail[o + i * 4 + 3] = 255; } continue; }
    const [c, n, r] = await Promise.all(['c', 'n', 'o'].map(k => read(`${tex}_${k}`))); let a = 0, b = 0, d = 0; for (let i = 0; i < N * 4; i += 64) { a += c[i]; b += c[i + 1]; d += c[i + 2]; } const q = N / 16, avg = [a / q, b / q, d / q], mean = (avg[0] + avg[1] + avg[2]) / 3, natural = m === M.Rock || m === M.Dirt || m === M.Rust || m === M.Gravel || m === M.Asphalt, gain = Math.min(1.7, 150 / Math.max(30, mean));
    for (let i = 0; i < N; i++) {
      // 木纹：把树皮的起伏沿 x 拉长八倍，得到顺直的纹理；拉长后要插值，不然是一格一格的小砖
      const x = i % S, y = i / S | 0, wood = m === M.Wood, p = (wood ? y * S + (x >> 3) : i) * 4, lerp = (q: ArrayLike<number>, e: number) => wood ? q[p + e] + (q[p + e + 4] - q[p + e]) * (x & 7) / 8 : q[p + e], k = fine ?? 1, g = (lerp(c, 0) + lerp(c, 1) + lerp(c, 2)) / 3 - mean, fade = m === M.Wood ? 1 - (x / S) ** 6 : 1; // 平移接缝处淡出
      for (let e = 0; e < 3; e++) colour[o + i * 4 + e] = sat(natural ? c[p + e] * gain : fine ? 208 + g * k * fade : 205 + (c[p + e] - avg[e])); colour[o + i * 4 + 3] = 255;
      detail[o + i * 4] = sat(128 + (lerp(n, 0) - 128) * k * fade); detail[o + i * 4 + 1] = sat(128 + (lerp(n, 1) - 128) * k * fade); detail[o + i * 4 + 2] = sat(rough !== undefined ? rough + (lerp(r, 1) - 128) * .35 : r[p + 1]); detail[o + i * 4 + 3] = fine ? 255 : r[p];
    }
  }
  const cv = new OffscreenCanvas(SIGN, SIGN_H), g = cv.getContext('2d', { willReadFrequently: true })!, W = SIGN / SIGN_C; g.fillStyle = '#000'; g.fillRect(0, 0, SIGN, SIGN_H); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  [...GLYPHS].forEach((ch, i) => { g.font = ch.charCodeAt(0) > 255 ? `700 ${W * .74}px "Microsoft YaHei UI","Microsoft YaHei","Noto Sans SC",sans-serif` : `700 ${W * .98}px Bahnschrift,"DIN Alternate","Arial Narrow",sans-serif`; const q = g.measureText(ch); g.fillText(ch, (i % SIGN_C + .5) * W, (Math.floor(i / SIGN_C) + .5) * W + (q.actualBoundingBoxAscent - q.actualBoundingBoxDescent) / 2); });
  const px = g.getImageData(0, 0, SIGN, SIGN_H).data, sign = new Uint8Array(SIGN * SIGN_H); for (let i = 0; i < sign.length; i++) sign[i] = px[i * 4];
  return { colour, detail, sign };
}
