// 遮挡剔除：站在街上时，远处的楼多半被近楼挡住。把近处实心楼投到一圈方位扇区里，记下每个扇区被挡到多高，
// 比这条“天际线”更低的远区块就不画。只收完全盖住整个扇区的楼，半径和高度都取保守值，所以不会误删看得见的楼。
const N = 512, STEP = Math.PI * 2 / N, RANGE = [450, 1200, 2800];
export class Horizon {
  private h = RANGE.map(() => new Float32Array(N)); private x = 0; private y = 0; private z = 0;
  begin(x: number, y: number, z: number) { this.x = x; this.y = y; this.z = z; for (const h of this.h) h.fill(-1e9); }
  /** o：x、z、半径、楼顶海拔，四个一组 */
  add(o: Float32Array) {
    for (let i = 0; i < o.length; i += 4) { const dx = o[i] - this.x, dz = o[i + 1] - this.z, r = o[i + 2], d = Math.hypot(dx, dz), far = d + r; if (o[i + 3] <= this.y || d < r * 1.05 || far > RANGE[RANGE.length - 1]) continue;
      const a = Math.atan2(dz, dx) + Math.PI * 2, w = Math.asin(r / d), s0 = Math.ceil((a - w) / STEP), s1 = Math.floor((a + w) / STEP) - 1, t = (o[i + 3] - this.y) / far; if (s1 < s0) continue;
      for (let k = 0; k < RANGE.length; k++) if (far < RANGE[k]) { const h = this.h[k]; for (let s = s0; s <= s1; s++) if (h[s % N] < t) h[s % N] = t; } }
  }
  /** 正方形区块（左下角 x0、z0，边长 S）里低于多少海拔的东西一定被挡住；挡不住返回 -Infinity */
  below(x0: number, z0: number, S: number): number {
    const d = Math.hypot(Math.max(x0 - this.x, this.x - x0 - S, 0), Math.max(z0 - this.z, this.z - z0 - S, 0));
    let k = RANGE.length - 1; while (k >= 0 && RANGE[k] > d) k--; if (k < 0) return -Infinity; const h = this.h[k], c = Math.atan2(z0 + S / 2 - this.z, x0 + S / 2 - this.x); let lo = 0, hi = 0;
    for (let i = 0; i < 4; i++) { let e = Math.atan2(z0 + (i >> 1) * S - this.z, x0 + (i & 1) * S - this.x) - c; if (e > Math.PI) e -= Math.PI * 2; else if (e < -Math.PI) e += Math.PI * 2; if (e < lo) lo = e; if (e > hi) hi = e; }
    let t = 1e9; for (let s = Math.floor((c + lo) / STEP) + N * 2, e = Math.floor((c + hi) / STEP) + N * 2; s <= e; s++) { const v = h[s % N]; if (v < t) { t = v; if (t <= 0) return -Infinity; } } return this.y + t * d;
  }
}
