// 动态分辨率：镜头移动时，显卡忙不过来就换到较低的渲染档，停下后恢复。这里只做判断，不碰显卡。
/** 各档边长相对正常档的比例 */
export const LEVELS = [1, .85, .7, .6] as const;
/** 主画面耗时里不随像素数变化的部分。GTX 1080 实测：街道 0.6，高空 0.35 */
export const GEO = .5;
/** 显卡一帧的目标上限；升回较高档要更宽裕，避免来回跳 */
const DOWN = 14.5, UP = 12.5;

export class Scaler {
  /** 当前应该用的档 */ level = 0; /** 按负载算出的档，静止时只记不用 */ want = 0; on = true;
  private fixed = 0; private main = 0; private n = 0; private slow = 0; private stopT = 0; private probe = 0; private raise = 0; private blind = 0; private now = 0; /** 现在按多少毫秒算超时。显卡没跑满时会自己降频，测出来的耗时偏大，所以这个数要边用边学：跑到多少毫秒还没掉帧，就放宽到多少 */ private lim = DOWN; /** 最近一次换档、试着升档的时刻 */ private since = 0; private trial = 0; /** 上次升档失败时估计的耗时和时刻 */ private fail = Infinity; private failAt = 0;
  /** 预计在某一档的显卡耗时（毫秒） */
  cost(l: number) { return this.fixed + this.main * (GEO + (1 - GEO) * LEVELS[l] ** 2); }
  /** 记入一帧的实测：main 随分辨率变化，rest 不随分辨率变化。level 是画那一帧时的档 */
  sample(main: number, rest: number, level = this.level) {
    const m = main / (GEO + (1 - GEO) * LEVELS[level] ** 2), k = this.n++ ? .3 : 1; this.main += (m - this.main) * k; this.fixed += (rest - this.fixed) * k; if (this.n < 3) return;
    let l = this.want; if (!this.trial) while (l < LEVELS.length - 1 && this.cost(l) > this.lim) l++; if (l > this.want) { this.want = l; this.raise = 0; this.since = this.now; } else if (l > 0 && this.cost(l - 1) < UP) { if (++this.raise >= 4) { this.want--; this.raise = 0; this.since = this.now; } } else this.raise = 0;
  }
  /** 换了地方，旧的测量作废 */
  reset() { this.n = 0; this.slow = 0; this.raise = 0; this.want = 0; this.blind = 0; this.fail = Infinity; this.trial = 0; this.lim = DOWN; }
  /**
   * 每帧调用。dt 为帧间隔，cpu 为上一帧主线程耗时（毫秒），timed 表示显卡计时可用。
   * 返回 true 表示这一帧要开显卡计时：帧间隔连续偏长且不是主线程造成的，或者已经降了档、需要定期复查。
   */
  step(now: number, dt: number, cpu: number, moving: boolean, timed: boolean): boolean {
    this.now = now; if (!this.on) { this.level = 0; return false; }
    // 60 帧的间隔是 16.7 毫秒；主线程自己就用掉大半帧时，变慢的原因不在显卡
    if (dt > 19 && dt < 250) { if (cpu < 10) this.slow = Math.min(12, this.slow + 1); } else this.slow = Math.max(0, this.slow - .5);
    if (moving) this.stopT = now; const live = now - this.stopT < 300;
    // 没有显卡计时：只能按帧间隔逐档试，停下后清零
    if (!timed) { if (!live) this.blind = 0; else if (this.slow >= 8) { this.blind = Math.min(LEVELS.length - 1, this.blind + 1); this.slow = 0; } this.want = this.blind; }
    // 降档以后四秒没掉帧就试着升一档。一秒半没掉帧就记住这个耗时是可以的；掉帧就退回来，等画面明显变轻或者过一分钟再试。试探本身会掉几帧，所以不能勤
    if (timed && live) {
      if (this.slow >= 3) this.lim = Math.max(DOWN, Math.min(this.lim, this.cost(this.level) * .95));
      if (this.trial && this.slow >= 3) { this.fail = this.cost(this.want); this.failAt = now; this.want = Math.min(LEVELS.length - 1, this.want + 1); this.trial = 0; this.since = now; this.slow = 0; }
      else if (this.trial) { if (now - this.trial > 1500) { this.trial = 0; this.lim = Math.max(this.lim, this.cost(this.want) * 1.03); } }
      else if (this.want > 0 && !this.slow && now - this.since > 4000 && (this.cost(this.want - 1) < this.fail * .8 || now - this.failAt > 60000)) { this.want--; this.since = this.trial = now; }
    }
    this.level = live ? this.want : 0; if (!timed) return false;
    if (now > this.probe && (this.slow >= 5 || this.want > 0 || live)) this.probe = now + (this.n < 3 || this.slow >= 5 ? 250 : 700); return this.probe - now > 0 && (this.n < 3 || this.slow >= 5 || this.probe - now > 550);
  }
}
