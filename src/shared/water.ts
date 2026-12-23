// 内陆水位和河道。海平面以下不一定是海：盆地是陆地，里海、死海和大湖各有自己的水面。河道取自 world/rivers.json。
// 主线程算好每个河段的水位，再整份发给 Worker；两边用同一份数据，所以地块、地面查询和镜头碰撞一致。
import { D2R, R } from './geo.ts';

/**
 * 水面不在 0 米的地方：[西, 东, 南, 北, 水面海拔]，靠前的优先。DRY 表示低于海平面但没有水。底图在大湖处存的是湖底高程，所以大湖也要登记水面。
 * 来源是 world/draw.py 的 LOW；那里的死亡谷和死海方框碰到了真正的海，这里拆细，并补上底图里另外几处。
 */
export const DRY = -1e5;
export const LOWLAND: readonly (readonly [number, number, number, number, number, string])[] = [
  [87, 92, 41.6, 43.8, DRY, '吐鲁番'], [24.8, 30, 28, 30.8, DRY, '盖塔拉'], [30, 31.1, 29, 29.7, DRY, '法尤姆'], [20.2, 22.5, 29.2, 30.6, DRY, '锡尔特'], [4, 9.3, 32.8, 35, DRY, '杰里德'],
  [35.2, 35.9, 30.2, 32.95, -390, '死海'], [35, 35.2, 30.2, 31.4, DRY, '死海南'], [40, 40.8, 12.8, 14.75, DRY, '阿法尔'], [40.8, 41.2, 12.8, 14.2, DRY, '阿法尔东'],
  [136, 141, -32, -26.5, DRY, '艾尔湖'], [-117.4, -116.2, 35.4, 36.8, DRY, '死亡谷'], [-116.5, -115, 32.3, 34, DRY, '索尔顿'], [-66.2, -64.6, -40.6, -39.8, DRY, '瓜利乔'],
  [53.4, 55.5, 42.4, 43.8, DRY, '卡拉吉耶'], [45, 56, 36, 50, -28, '里海'], [43.5, 45, 44, 50, DRY, '里海西'],
  [103.4, 110.2, 51.3, 56, 456, '贝加尔'], [-80, -76, 43.1, 44.4, 75, '安大略'], [-83.6, -78.7, 41.3, 42.95, 174, '伊利'], [-92.4, -84.4, 46.4, 49.1, 183, '苏必利尔'], [-88.2, -80, 41.5, 46.4, 176, '密歇根和休伦'],
];
/** 一地的基准水面：开阔海洋为 0，低地为各自的湖面，干盆地为 DRY */
export function seaLevel(lon: number, lat: number): number { for (const b of LOWLAND) if (lon > b[0] && lon < b[1] && lat > b[2] && lat < b[3]) return b[4]; return 0; }

export interface RiverSrc { id: string; width: number; pts: [number, number][]; /** 逐点指定水位（米），null 处照地形算。底图分辨率不够、峡谷被填平的河段用 */ lv?: (number | null)[]; /** 从头到尾一样宽：从别的河分出来的汊流 */ even?: boolean }
/** 平滑后的河道：每点 x、y、z（米，地球半径上）、水位、半宽；off 是每条河的起点序号 */
export interface RiverData { p: Float64Array; off: Int32Array }
const HALF = [0, 90, 170, 320, 560], CELL = 10, PAD = .034; // 半宽（米）按 1–4 级；格子 0.1°；登记时外扩约 3.8 公里
const dirOf = (lon: number, lat: number, o: Float64Array, i: number) => { const a = lon * D2R, b = lat * D2R, c = Math.cos(b); o[i] = Math.sin(a) * c * R; o[i + 1] = Math.sin(b) * R; o[i + 2] = Math.cos(a) * c * R; };

/** 平滑折线、算水位。水位顺流不升；河道穿过山脊时最多下切 260 米，不会挖出两公里深的裂缝 */
export function buildRivers(src: RiverSrc[], height: (lon: number, lat: number) => number): RiverData {
  const out: number[] = [], off = [0], v = new Float64Array(3);
  for (const r of src) {
    let q = r.pts.map(p => [p[0], p[1]]); for (let k = 0; k < 3; k++) q = q.map((p, i) => i && i < q.length - 1 ? [p[0] * .5 + (q[i - 1][0] + q[i + 1][0]) * .25, p[1] * .5 + (q[i - 1][1] + q[i + 1][1]) * .25] : p);
    const lv: number[] = []; let run = 1e9;
    for (const [i, p] of q.entries()) { const k = 1 / Math.max(.2, Math.cos(p[1] * D2R)), v = r.lv?.[i]; if (v != null) { lv.push(v); run = Math.min(run, v); continue; } let m = height(p[0], p[1]); for (let a = 0; a < 6; a++) m = Math.min(m, height(p[0] + Math.sin(a) * .013 * k, p[1] + Math.cos(a) * .013)); run = Math.min(run, m); lv.push(Math.max(run, m - 260)); }
    for (let k = 0; k < 4; k++) for (let i = 1, a = lv[0]; i < lv.length - 1; i++) { const b = lv[i]; lv[i] = b * .5 + (a + lv[i + 1]) * .25; a = b; }
    const n = q.length, W = HALF[Math.max(1, Math.min(4, r.width))];
    for (let i = 0; i < n; i++) { const p = q[i], sea = seaLevel(p[0], p[1]), t = i / (n - 1); dirOf(p[0], p[1], v, 0); out.push(v[0], v[1], v[2], Math.max(sea <= DRY ? -1e4 : sea + .05, lv[i] - 1.5), W * (r.even ? 1 : .28 + .72 * Math.min(1, t * 2.2))); }
    off.push(out.length / 5);
  }
  return { p: new Float64Array(out), off: new Int32Array(off) };
}

/** 查询结果：d 为到河岸的距离（负数在水里），lv 水位，hw 半宽 */
export const RV = { d: 1e9, lv: 0, hw: 0 };
export class Rivers {
  private cells = new Map<number, number[]>(); readonly count: number;
  constructor(private q: RiverData) {
    const { p, off } = q; let n = 0;
    for (let r = 0; r + 1 < off.length; r++) for (let i = off[r]; i + 1 < off[r + 1]; i++, n++) {
      const a = Rivers.ll(p, i), b = Rivers.ll(p, i + 1); let dx = b[0] - a[0]; if (dx > 180) dx -= 360; else if (dx < -180) dx += 360; const k = PAD / Math.max(.1, Math.cos(Math.max(Math.abs(a[1]), Math.abs(b[1])) * D2R)), x0 = Math.min(a[0], a[0] + dx) - k, x1 = Math.max(a[0], a[0] + dx) + k, y0 = Math.min(a[1], b[1]) - PAD, y1 = Math.max(a[1], b[1]) + PAD;
      for (let y = Math.floor((y0 + 90) * CELL); y <= (y1 + 90) * CELL; y++) for (let x = Math.floor((x0 + 180) * CELL); x <= (x1 + 180) * CELL; x++) { const key = y * 3600 + ((x % 3600) + 3600) % 3600, c = this.cells.get(key); if (c) c.push(i); else this.cells.set(key, [i]); }
    }
    this.count = n;
  }
  private static ll(p: Float64Array, i: number): [number, number] { const x = p[i * 5], y = p[i * 5 + 1], z = p[i * 5 + 2]; return [Math.atan2(x, z) / D2R, Math.asin(Math.max(-1, Math.min(1, y / R))) / D2R]; }
  /** 离 (x,y,z) 最近的河段。lon/lat 用来找格子。附近没有河时返回 false */
  near(lon: number, lat: number, x: number, y: number, z: number): boolean {
    const c = this.cells.get(Math.floor((lat + 90) * CELL) * 3600 + (Math.floor((lon + 180) * CELL) % 3600 + 3600) % 3600); if (!c) return false; const p = this.q.p; let m = 1e18, lv = 0, hw = 0;
    for (const i of c) { const o = i * 5, ax = p[o], ay = p[o + 1], az = p[o + 2], ex = p[o + 5] - ax, ey = p[o + 6] - ay, ez = p[o + 7] - az, dx = x - ax, dy = y - ay, dz = z - az, l = ex * ex + ey * ey + ez * ez, t = l > 0 ? Math.max(0, Math.min(1, (dx * ex + dy * ey + dz * ez) / l)) : 0, fx = dx - ex * t, fy = dy - ey * t, fz = dz - ez * t, d = fx * fx + fy * fy + fz * fz; if (d < m) { m = d; lv = p[o + 3] + (p[o + 8] - p[o + 3]) * t; hw = p[o + 4] + (p[o + 9] - p[o + 4]) * t; } }
    RV.d = Math.sqrt(m) - hw; RV.lv = lv; RV.hw = hw; return RV.d < 2600;
  }
}
