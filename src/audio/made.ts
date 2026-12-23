// 用程序合成的虫鸣。音效库里没有蟋蟀的录音，也省掉一份素材。纯函数，便于测试。
import { rng } from '../shared/noise.ts';
/** 一只虫：音高、每秒叫几次、每次几个脉冲、脉冲间隔（秒）、左右位置 -1..1、响度 */
interface Bug { hz: number; rate: number; pulses: number; gap: number; pan: number; vol: number }
type Stereo = [Float32Array, Float32Array];
/** 分段生成左右声道，每段约 1–2 毫秒，让调用方把活分摊到多帧里。每只虫在整段里叫整数次，所以首尾相接听不出断点。 */
export function* chirps(sr = 24000, sec = 12, seed = 'insects'): Generator<undefined, Stereo> {
  const n = sr * sec, L = new Float32Array(n), Rr = new Float32Array(n), r = rng(seed), bugs: Bug[] = [];
  // 六只蟋蟀，远近不同，叫声一阵一阵；两只树蟋，低而连续
  for (let i = 0; i < 6; i++) bugs.push({ hz: 4050 + r() * 950, rate: 1.7 + r() * 1.3, pulses: 3 + (r() * 2 | 0), gap: .031 + r() * .007, pan: r() * 1.7 - .85, vol: .1 + .5 * r() ** 2.2 });
  for (let i = 0; i < 2; i++) bugs.push({ hz: 2850 + r() * 500, rate: 41 + r() * 9, pulses: 1, gap: 0, pan: i ? .7 : -.6, vol: .055 });
  for (const b of bugs) {
    const count = Math.round(b.rate * sec), len = Math.round(sr * (b.pulses > 1 ? .017 : .013)), l = Math.cos((b.pan + 1) * Math.PI / 4) * b.vol, q = Math.sin((b.pan + 1) * Math.PI / 4) * b.vol, off = r() * sec, slow = 1 + (r() * 2 | 0), part = b.pulses > 1 ? 6 : 28;
    for (let c = 0; c < count; c++) {
      if (c % part === 0) yield;
      const at = off + (c + (b.pulses > 1 ? (r() - .5) * .16 : 0)) / count * sec, swell = .62 + .38 * Math.sin(2 * Math.PI * slow * c / count + b.pan * 3); if (b.pulses > 1 && r() < .09) continue;
      for (let p = 0; p < b.pulses; p++) { const s = Math.round((at + p * b.gap) * sr), v = swell * (.7 + .3 * p / b.pulses), w = 2 * Math.PI * b.hz * (1 - .012 * p) / sr; for (let k = 0; k < len; k++) { const e = Math.sin(Math.PI * k / len), y = Math.sin(w * k) * e * e * v, i = ((s + k) % n + n) % n; L[i] += y * l; Rr[i] += y * q; } }
    }
  }
  return [L, Rr];
}
/** 一次生成完 */
export function insects(sr?: number, sec?: number, seed?: string): Stereo { const g = chirps(sr, sec, seed); for (;;) { const q = g.next(); if (q.done) return q.value; } }
