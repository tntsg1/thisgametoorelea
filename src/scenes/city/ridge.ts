// 山脊遮挡：从城外看城市，中间隔着山时整座城都看不见，却照样要画上百万个三角形。
// 沿着通往场地的方向（站在场地边上就朝一圈，只采两公里多），一帧采几十个地面高度，记下每个方位被山挡到多高的仰角。只会漏挡，不会误挡：
// 采样点之间的山头不算，高度往低里取；镜头离开采样位置以后，按“走了多远 ÷ 山脊多远”把仰角放低，走远了自然失效，后台再采一遍。
const N = 64, /** 站在场地里时朝一圈采 */ RING = 256, NEAR_R = 2600, M = 36, STEP = 48, NEAR = 3000, FROM = 80, RE2 = 2 * 6371000;
type Scan = { /** 仰角的正切 */ t: Float32Array; /** 那道山脊有多远 */ r: Float32Array; c: number[]; a0: number; da: number; /** 采到多远 */ d: number; /** 多少个方位 */ n: number };
const mk = (): Scan => ({ t: new Float32Array(RING), r: new Float32Array(RING), c: [NaN, 0, 0], a0: 0, da: 1, d: 0, n: N }), turn = (a: number) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
export class Ridge {
  private use = mk(); private next = mk(); private live = false; private k = RING * M; private drift = 0;
  /** p：镜头在场地坐标里的位置；b：场地范围；d：镜头到场地的水平距离。ground 返回海拔 */
  step(p: readonly number[], b: readonly number[], d: number, ground: (x: number, z: number) => number): void {
    const ring = d <= NEAR; if (!(d < 160e3 && p[1] < (ring ? 2500 : 9000))) { this.live = false; this.k = RING * M; return; }
    const far = (s: Scan) => Math.hypot(p[0] - s.c[0], p[1] - s.c[1], p[2] - s.c[2]); this.drift = far(this.use); if (this.live && this.use.n === N && d < this.use.d) this.live = false;
    if (this.k >= this.next.n * M) { if (this.live && this.drift < 3) return;
      const q = this.next, mid = Math.atan2((b[1] + b[3]) / 2 - p[2], (b[0] + b[2]) / 2 - p[0]); let e = 0; for (let i = 0; i < 4; i++) e = Math.max(e, Math.abs(turn(Math.atan2(b[1 + (i >> 1) * 2] - p[2], b[(i & 1) * 2] - p[0]) - mid)));
      q.c = [p[0], p[1], p[2]]; q.n = ring ? RING : N; q.d = ring ? NEAR_R : d * .9; q.t.fill(-9); q.r.fill(FROM); q.a0 = ring ? 0 : mid - e - .02; q.da = ring ? Math.PI * 2 / RING : (e * 2 + .04) / (N - 1); this.k = 0; }
    const q = this.next, n = q.n, [cx, cy, cz] = q.c; for (let i = 0; i < STEP && this.k < n * M; i++, this.k++) { const s = this.k % n, r = FROM * (q.d / FROM) ** (((this.k / n | 0) + .5) / M), a = q.a0 + s * q.da, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, t = (ground(x, z) - 12 - (x * x + z * z) / RE2 - cy) / r; if (t > q.t[s]) { q.t[s] = t; q.r[s] = r; } }
    if (this.k >= n * M) { this.next = this.use; this.use = q; this.live = true; this.drift = far(q); }
  }
  /** 正方形区块（角 x0、z0，边长 S）里低于多少海拔的东西一定被山挡住；说不准时返回 -Infinity */
  below(x0: number, z0: number, S: number): number {
    if (!this.live) return -Infinity; const q = this.use, x = x0 - q.c[0], z = z0 - q.c[2], near = Math.hypot(Math.max(x, -x - S, 0), Math.max(z, -z - S, 0)), g = this.drift; if (near < q.d + g) return -Infinity;
    // 方位范围按四个角算，不用外接圆：城边的大块离镜头只有几公里，用外接圆会把它们全算成说不准
    const c = Math.atan2(z + S / 2, x + S / 2); let lo = 0, hi = 0, far = 0; for (let i = 0; i < 4; i++) { const X = x + (i & 1) * S, Z = z + (i >> 1) * S, e = turn(Math.atan2(Z, X) - c); lo = Math.min(lo, e); hi = Math.max(hi, e); far = Math.max(far, Math.hypot(X, Z)); }
    const a = turn(c - q.a0 - q.da * q.n / 2) + q.da * q.n / 2, h = Math.asin(Math.min(1, g / near)), n = q.n, i0 = Math.floor((a + lo - h) / q.da) - 1, i1 = Math.ceil((a + hi + h) / q.da) + 1; if (n === N && (i0 < 0 || i1 >= N) || i1 - i0 >= n) return -Infinity;
    let t = 9; for (let i = i0; i <= i1; i++) { const k = (i + n) % n; t = Math.min(t, q.t[k] - g * 1.3 / q.r[k]); } return q.c[1] + t * (t > 0 ? near : far);
  }
}
