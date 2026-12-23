// 山脊遮挡：从城外看城市，中间隔着山时整座城都看不见，却照样要画上百万个三角形。
// 沿着通往场地的方向，一帧采几十个地面高度，记下每个方位被山挡到多高的仰角。只会漏挡，不会误挡：
// 采样点之间的山头不算，高度往低里取；镜头离开采样位置以后，按“走了多远 ÷ 山脊多远”把仰角放低，走远了自然失效，后台再采一遍。
const N = 64, M = 36, STEP = 48, NEAR = 3000, FROM = 250, RE2 = 2 * 6371000;
type Scan = { /** 仰角的正切 */ t: Float32Array; /** 那道山脊有多远 */ r: Float32Array; c: number[]; a0: number; da: number; /** 采到多远 */ d: number };
const mk = (): Scan => ({ t: new Float32Array(N), r: new Float32Array(N), c: [NaN, 0, 0], a0: 0, da: 1, d: 0 }), turn = (a: number) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
export class Ridge {
  private use = mk(); private next = mk(); private live = false; private k = N * M; private drift = 0;
  /** p：镜头在场地坐标里的位置；b：场地范围；d：镜头到场地的水平距离。ground 返回海拔 */
  step(p: readonly number[], b: readonly number[], d: number, ground: (x: number, z: number) => number): void {
    if (!(d > NEAR && d < 160e3 && p[1] < 9000)) { this.live = false; this.k = N * M; return; }
    const far = (s: Scan) => Math.hypot(p[0] - s.c[0], p[1] - s.c[1], p[2] - s.c[2]); this.drift = far(this.use); if (this.live && d < this.use.d) this.live = false;
    if (this.k >= N * M) { if (this.live && this.drift < 3) return;
      const q = this.next, mid = Math.atan2((b[1] + b[3]) / 2 - p[2], (b[0] + b[2]) / 2 - p[0]); let e = 0; for (let i = 0; i < 4; i++) e = Math.max(e, Math.abs(turn(Math.atan2(b[1 + (i >> 1) * 2] - p[2], b[(i & 1) * 2] - p[0]) - mid)));
      q.c = [p[0], p[1], p[2]]; q.d = d * .9; q.t.fill(-9); q.r.fill(FROM); q.a0 = mid - e - .02; q.da = (e * 2 + .04) / (N - 1); this.k = 0; }
    const q = this.next, [cx, cy, cz] = q.c; for (let i = 0; i < STEP && this.k < N * M; i++, this.k++) { const s = this.k % N, r = FROM * (q.d / FROM) ** (((this.k / N | 0) + .5) / M), a = q.a0 + s * q.da, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, t = (ground(x, z) - 12 - (x * x + z * z) / RE2 - cy) / r; if (t > q.t[s]) { q.t[s] = t; q.r[s] = r; } }
    if (this.k >= N * M) { this.next = this.use; this.use = q; this.live = true; this.drift = far(q); }
  }
  /** 正方形区块（角 x0、z0，边长 S）里低于多少海拔的东西一定被山挡住；说不准时返回 -Infinity */
  below(x0: number, z0: number, S: number): number {
    if (!this.live) return -Infinity; const q = this.use, mx = x0 + S / 2 - q.c[0], mz = z0 + S / 2 - q.c[2], D = Math.hypot(mx, mz), R = S * .7072; if (D < q.d + R + this.drift) return -Infinity;
    const a = turn(Math.atan2(mz, mx) - q.a0 - q.da * N / 2) + q.da * N / 2, h = Math.asin(Math.min(1, (R + this.drift) / D)), i0 = Math.floor((a - h) / q.da) - 1, i1 = Math.ceil((a + h) / q.da) + 1; if (i0 < 0 || i1 >= N) return -Infinity;
    let t = 9; for (let i = i0; i <= i1; i++) t = Math.min(t, q.t[i] - this.drift * 1.3 / q.r[i]); return q.c[1] + t * (t > 0 ? D - R : D + R);
  }
}
