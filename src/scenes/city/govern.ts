// 三角形上限：按上一帧真正画出的数量调近景距离的倍率。超过 235 万就缩；低于 210 万并保持约四秒才慢慢放回，避免来回跳；离上限很远时一秒放回一步。镜头瞬移会有几帧多画，连续超过才算数。
export const CAP = 2.5e6; const HIGH = 2.35e6, LOW = 2.1e6, MIN = .6;
export class Governor {
  /** 近景距离的倍率，.6–1 */
  q = 1; private calm = 0; private over = 0; private last = -99; private n = 0;
  /** share：这一刻留给城市的份额。剖面打开时避难所自己要画一百多万，城市让出一部分 */
  step(drawn: number, share = 1) {
    this.n++; if (!drawn) return; drawn /= share;
    if (drawn > HIGH) { this.calm = 0; if (++this.over > 12 && this.n - this.last > (drawn > CAP ? 24 : 45)) { this.q = Math.max(MIN, this.q - (drawn > CAP ? /* 按超出的比例一次降到位 */ Math.max(.05, this.q * (1 - Math.sqrt(CAP * .94 / drawn))) : .02)); this.last = this.n; } }
    else if (this.over = 0, drawn < LOW && this.q < 1) { const far = drawn < CAP * .6; if (++this.calm > (far ? 60 : 240) && this.n - this.last > 60) { this.q = Math.min(1, this.q + (far ? .05 : .02)); this.last = this.n; } }
    else this.calm = 0;
  }
}
