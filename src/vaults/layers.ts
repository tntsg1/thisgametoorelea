// 避难所材质的纹理数组（在 Worker 里合成）。实拍贴图直接缩放使用；
// 素材库里没有金属墙板和地砖，这两层用实拍混凝土的细节，再叠加按尺寸画出的板缝和铆钉。
import { M } from './kit.ts';
export const LAYER_SIZE = 512, LAYERS = 14;
/** 每层贴图的来源和一个周期的米数 */
export const SRC: { m: M; tex?: string; metres: number }[] = [
  { m: M.Panel, tex: 'concrete', metres: 2.4 }, { m: M.Concrete, tex: 'concrete_panel', metres: 3 }, { m: M.Worn, tex: 'concrete_worn', metres: 3 }, { m: M.Tile, tex: 'concrete', metres: 1.2 }, { m: M.Plaster, tex: 'plaster', metres: 2 }, { m: M.Metal, tex: 'concrete_worn', metres: 1.6 }, { m: M.Rust, tex: 'rust', metres: 1.6 },
  { m: M.Rock, tex: 'cliff', metres: 23 }, { m: M.Dirt, tex: 'dirt', metres: 5 }, { m: M.Asphalt, tex: 'asphalt', metres: 2.6 }, { m: M.Wood, tex: 'bark', metres: 1.4 }, { m: M.Plain, metres: 1 }, { m: M.Leaf, tex: 'forest', metres: .9 }, { m: M.Gravel, tex: 'gravel', metres: 2.4 },
];
export const FILES = [...new Set(SRC.flatMap(s => s.tex ? ['c', 'n', 'o'].map(k => `${s.tex}_${k}`) : []))];
/** colour：sRGB 颜色，均值归一到浅灰，色相由顶点色决定。detail：法线 xy、粗糙度、遮蔽 */
export async function layers(files: Record<string, ArrayBuffer>) {
  const S = LAYER_SIZE, N = S * S, colour = new Uint8Array(N * 4 * LAYERS), detail = new Uint8Array(N * 4 * LAYERS), cache = new Map<string, Uint8ClampedArray>();
  const read = async (n: string) => { let d = cache.get(n); if (d) return d; const b = await createImageBitmap(new Blob([files[n]]), { resizeWidth: S, resizeHeight: S, resizeQuality: 'high' }), c = new OffscreenCanvas(S, S), g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(b, 0, 0); b.close(); cache.set(n, d = g.getImageData(0, 0, S, S).data); return d; };
  for (const { m, tex } of SRC) {
    const o = m * N * 4; if (!tex) { for (let i = 0; i < N; i++) { colour.fill(255, o + i * 4, o + i * 4 + 4); detail[o + i * 4] = detail[o + i * 4 + 1] = 128; detail[o + i * 4 + 2] = 130; detail[o + i * 4 + 3] = 255; } continue; }
    const [c, n, r] = await Promise.all(['c', 'n', 'o'].map(k => read(`${tex}_${k}`))); let a = 0, b = 0, d = 0; for (let i = 0; i < N * 4; i += 64) { a += c[i]; b += c[i + 1]; d += c[i + 2]; } const q = N / 16, avg = [a / q, b / q, d / q], synth = m === M.Panel || m === M.Tile || m === M.Metal, natural = m === M.Rock || m === M.Dirt || m === M.Rust || m === M.Gravel || m === M.Asphalt || m === M.Leaf;
    const amp = m === M.Metal ? .35 : synth ? .3 : 1, na = synth ? .16 : 1;
    for (let i = 0; i < N; i++) {
      const p = i * 4, x = i % S, y = i / S | 0; let nx = (n[p] - 128) * na, ny = (n[p + 1] - 128) * na, ro = synth ? 70 + (r[p + 1] - 128) * .5 : r[p + 1], ao = 1;
      if (m === M.Panel) { // 1.2 × 2.4 米墙板，四角铆钉
        const u = (x % 256) / 256 * 1.2, v = y / 512 * 2.4, eu = Math.min(u, 1.2 - u), ev = Math.min(v, 2.4 - v), e = Math.min(eu, ev); if (e < .009) { ao = .35; ro = 190; } else if (e < .024) { if (eu < ev) nx += u < .6 ? -70 : 70; else ny += v < 1.2 ? 70 : -70; ao = .86; } for (const cu of [.08, 1.12]) for (const cv of [.08, 2.32]) { const dx = u - cu, dy = v - cv, l = Math.hypot(dx, dy); if (l < .016) { nx += dx / .016 * 90; ny -= dy / .016 * 90; ao = .8; } } }
      else if (m === M.Tile) { const u = (x % 256) / 256 * .6, v = (y % 256) / 256 * .6, eu = Math.min(u, .6 - u), ev = Math.min(v, .6 - v), e = Math.min(eu, ev); if (e < .004) { ao = .5; ro = 200; } else if (e < .009) { if (eu < ev) nx += u < .3 ? -60 : 60; else ny += v < .3 ? 60 : -60; ao = .9; } }
      for (let k = 0; k < 3; k++) { const v = natural ? c[p + k] * Math.min(1.7, 150 / Math.max(30, (avg[0] + avg[1] + avg[2]) / 3)) : 205 + (c[p + k] - avg[k]) * amp; colour[o + p + k] = Math.max(0, Math.min(255, v * (.55 + .45 * ao))); } colour[o + p + 3] = 255;
      detail[o + p] = Math.max(0, Math.min(255, 128 + nx)); detail[o + p + 1] = Math.max(0, Math.min(255, 128 + ny)); detail[o + p + 2] = Math.max(8, Math.min(255, ro)); detail[o + p + 3] = Math.round((synth ? ao : r[p] / 255 * ao) * 255);
    }
  }
  return { colour, detail };
}
