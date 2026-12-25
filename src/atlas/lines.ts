// 线状地点的走向：点开卡片时，在地面上用细虚线画出来（地下的部分也画在正上方的地面上）。和地名标注画在同一层。
import type { World } from '../../contracts/world.ts';
import { NLINE } from '../scenes/city/home/cut_n.ts';
import { R, site, type SiteFrame, type V3 } from '../shared/geo.ts';
import { UI } from '../shared/style.ts';

export interface Route { site: string; p: [number, number][]; /** 点的序号、名称 */ stops: [number, string][]; /** 从第几个点开始，到第几章才有 */ later?: [number, number]; /** 同一张网里的其它线路，画得细一些 */ also?: { p: [number, number][]; stops: [number, string][]; main?: boolean }[] }
/** 清泉市地铁网。写到的：12 号线南北贯穿全城，花园街是其中一站（192）；7 号线在北郊有新世界百货站（37）；线路盘根错节（184）；404 号 B3 的隧道往南接上地铁网（204、215）；前线后方十几公里都连得通（606）。
 *  各条线怎么走、其余线路有几条是推测：顺着现有的干道和三环，互相换乘。 */
const NET12: [number, number][] = [[2000, 3150], [1720, 4600], [1590, 6000], [1500, 8500], [1220, 11000], [760, 13200], [320, 15600], [60, 18000], [230, 20200], [600, 23200], [300, 27700], [1200, 30700], [800, 34700]], R3: [number, number][] = [[0, 9700], [3800, 9500], [7600, 10700], [9700, 13700], [10000, 18700], [9300, 23900], [6100, 27000], [300, 27700], [-6000, 26600], [-9200, 22800], [-9300, 17800], [-8200, 13300], [-7680, 11200], [-7690, 10000], [-7150, 8180], [-5600, 8500], [-3000, 9300]];
/** 海上的长线：经纬度换成以 site 为原点的米 */
const by = (key: string, p: [number, number][]): [number, number][] => { const s = site(key); return p.map(([lon, lat]) => s.fromLL(lon, lat).map(Math.round) as [number, number]); };
/** 淡水管道（689 开工，718 通水）：薯条港东边入海，经环形岛西北的海底火山带（719），从西侧上环形岛。两头和火山带那一段以外的走向是推测 */
const PIPELINE: [number, number][] = [[103.918, 1.3084], [103.9256, 1.3062], [103.94, 1.302], [104.12, 1.284], [104.42, 1.3], [104.66, 1.46], [104.92, 1.92], [105.16, 2.44], [105.4, 2.86], [105.5493, 3.0668], [105.5995, 3.1156], [105.6399, 3.15], [105.6696, 3.1817], [105.6903, 3.2052], [105.7083, 3.2197], [105.7272, 3.2237], [105.7488, 3.2179], [105.7803, 3.2025], [105.8208, 3.1844], [105.8604, 3.1627], [105.909, 3.139], [106.2, 2.99], [106.56, 2.8], [106.86, 2.668]];
export const ROUTES: Record<string, Route> = {
  guandao: { site: 'll:103.895,1.2935', p: by('ll:103.895,1.2935', PIPELINE), stops: [[1, '薯条港，管道入海处'], [15, '海底火山带（管道近三百米深）'], [23, '环形岛西侧']] },
  /** 写到的航线：银月湾—环形岛（661），银月湾沿百越西海岸到海峡里的联盟港口（669），安乐岛—珊瑚城（723），薯条港—金加仑港的海底电缆（901）。中间怎么绕是推测 */
  hangxian: { site: 'shutiao:', p: by('shutiao:', [[92.3, 21.1], [92.6, 19.2], [94.4, 15.4], [95.6, 12.6], [97.2, 9], [98, 6.8], [99.4, 4.7], [100.9, 3.1], [101.9, 2.1], [103.1, 1.27], [103.6, 1.15], [103.86, 1.2], [104.3, 1.29], [104.8, 1.5], [106, 2.3], [106.86, 2.62]]), stops: [[0, '银月湾'], [5, '沿百越西海岸南下'], [11, '薯条港'], [15, '环形岛']], also: [
    { main: true, p: by('shutiao:', [[113.75, 5.98], [113, 6.3], [112.06, 6.58]]), stops: [[0, '安乐岛'], [2, '珊瑚城']] },
    { p: by('shutiao:', [[103.88, 1.27], [103.5, 1.12], [102.4, 1.75], [100.6, 3.3], [98.4, 5.4], [95.9, 6.3], [92, 8.6], [86.5, 13.4], [82.5, 16.7]]), stops: [[4, '海底电缆，901 章'], [8, '金加仑港']] }] },
  qingquan_metro_north: { site: 'qingquan:', p: NLINE, stops: [[0, '巨石城外站'], [9, '花园街站'], [15, '菱湖湿地公园'], [NLINE.length - 2, '曙光城坡道']], later: [16, 550] },
  qq_metro: { site: 'qingquan:', p: NET12, stops: [[0, '花园街站'], [2, '12 号线（走向推测）'], [7, '市中心，母巢下面'], [12, '12 号线南段（推测）']], also: [
    { main: true, p: [[14200, 4700], [9400, 5400], [6200, 3300], [4500, 2250], [2910, 2030], [1300, 2350], [300, 3900], [-1500, 5900], [-2950, 8200], [-3000, 11400], [-4600, 15300], [-9200, 17400], [-15800, 18000]], stops: [[4, '新世界百货站'], [8, '7 号线（走向推测）']] },
    { p: [[60, 60], ...NLINE.slice(10, 16).reverse().filter(q => q[1] > 200), [2000, 3150]], stops: [[0, '404 号 B3 的隧道']] }, { p: NLINE.slice(0, 10), stops: [[0, '巨石城外站']] }, { p: [...R3, R3[0]], stops: [[0, '环线（推测）']] },
    { p: [[-22000, 17900], [-13600, 17700], [-6000, 17500], [60, 18000], [6700, 18200], [14100, 17700], [22000, 17100]], stops: [] }, { p: [[13000, 5000], [9200, 9700], [4900, 13100], [60, 18000], [-5000, 22300], [-11800, 30000]], stops: [] },
    { p: [[-9058, 8139], [-6600, 11000], [-600, 11500], [4900, 11200], [12000, 10700], [12000, 19500], [12050, 27400]], stops: [] }, { p: [[-11500, 27000], [-3400, 27100], [300, 27700], [3400, 27200], [12050, 27400]], stops: [] }] },
  /** 西洲市地铁：写到的只有几座站（四新区 621、希望镇所在的地下商场 320、101 号营地的隧道 336、东区关俘虏的废站 330），没有线路编号；把它们连起来的走向全是推测 */
  xizhou_subway: { site: 'xizhou:', p: [[-5300, 850], [-4700, -60], [-3820, -360], [-2500, 60], [-1200, 620], [0, 860], [1900, 1080], [4000, 1000], [4620, 560], [5000, 120], [5500, -900]], stops: [[2, '四新区站，通 100 号避难所'], [4, '东西线（走向推测）'], [7, '希望镇，暗门在隧道里'], [9, '101 号营地的隧道']], also: [
    { p: [[-150, -4100], [-260, -1900], [0, 860], [0, 3000], [420, 4700], [300, 6100]], stops: [[3, '电视台一带（推测）']] }, { p: [[4000, 1000], [4900, 1180], [5617, 1405], [5200, 2700], [3300, 3900], [420, 4700]], stops: [[2, '东区废弃地铁站']] },
    { p: [[-3820, -360], [-3980, 1550], [-2600, 2900], [0, 3000], [2700, 2700], [5200, 2700]], stops: [[1, '南环（推测）']] }] },
};
interface Node { x: number; z: number; w: V3; h: number; name?: string; /** 一条线的头一个点 */ cut?: boolean; /** 次要的线 */ thin?: boolean }
const STEP = 90;

export class Lines {
  /** 地面换了高程，各点重新取高，旧高度先用着 */ again() { this.cur = 0; }
  private id?: string; private site?: SiteFrame; private n: Node[] = []; private cur = 0; private ch = NaN;
  /** 站名占的屏幕范围，地名标注避开 */ rects: number[] = [];
  get on() { return this.n.length > 0; }
  /** 每帧补几个点的地面高度；返回真时需要重画 */
  update(w: World, id?: string): boolean {
    const key = id && ROUTES[id] ? id : undefined, ch = key ? w.chapter : NaN; let dirty = false;
    if (key !== this.id || key && ch !== this.ch) {
      this.id = key; this.ch = ch; this.n = []; this.cur = 0; this.rects.length = 0; dirty = true; if (!key) return true;
      const r = ROUTES[key], end = r.later && ch < r.later[1] ? r.later[0] : r.p.length, s = this.site = site(r.site), far = r.p.reduce((a, q, i) => i ? a + Math.hypot(q[0] - r.p[i - 1][0], q[1] - r.p[i - 1][1]) : 0, 0), step = Math.max(r.also ? STEP * 4 : STEP, /* 几百公里的海上线路，点放稀一些 */ far / 600);
      for (const l of [{ p: r.p.slice(0, end), stops: r.stops, main: true }, ...r.also ?? []]) { const add = (x: number, z: number, cut: boolean, name?: string) => { const d = s.dir(x, z); this.n.push({ x, z, h: NaN, w: [d[0] * R, d[1] * R, d[2] * R], name, cut, thin: !l.main }); }; for (let i = 0; i < l.p.length; i++) { const [x, z] = l.p[i], q = l.p[i + 1]; add(x, z, !i, l.stops.find(v => v[0] === i)?.[1]); if (!q) break; const L = Math.hypot(q[0] - x, q[1] - z), k = Math.floor(L / step); for (let j = 1; j < k; j++) add(x + (q[0] - x) * j / k, z + (q[1] - z) * j / k, false); } }
    }
    for (let k = 0; k < 12 && this.cur < this.n.length; k++) { const a = this.n[this.cur++]; a.h = Math.max(0, w.groundAt(this.site!.key, a.x, a.z)) + 1.5; this.site!.toWorld(a.x, a.h, a.z, a.w); dirty = true; }
    return dirty;
  }
  draw(g: CanvasRenderingContext2D, D: number, c: { p: V3; f: V3; u: V3; W: number; H: number; k: number }) {
    this.rects.length = 0; if (!this.n.length) return; const { p, f, u } = c, X = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]], P = new Path2D(), Q = new Path2D(), at: ([number, number] | undefined)[] = []; let pen = false;
    // 相邻两个点之间用折线；在镜头背后或地球背面的点断开
    for (const a of this.n) { const x = a.w[0] - p[0], y = a.w[1] - p[1], z = a.w[2] - p[2], zz = x * f[0] + y * f[1] + z * f[2], l = Math.hypot(x, y, z); if (Number.isNaN(a.h) || zz < 2 || (x * a.w[0] + y * a.w[1] + z * a.w[2]) / l > R * .004) { pen = false; at.push(undefined); continue; }
      const s = c.k / zz, sx = c.W / 2 + (x * X[0] + y * X[1] + z * X[2]) * s, sy = c.H / 2 - (x * u[0] + y * u[1] + z * u[2]) * s; at.push([sx, sy]); const T = a.thin ? Q : P; if (pen && !a.cut) T.lineTo(sx, sy); else T.moveTo(sx, sy); pen = true; }
    g.save(); g.scale(D, D); g.lineJoin = g.lineCap = 'round'; g.globalAlpha = .5; g.strokeStyle = 'rgba(8,9,10,1)'; g.lineWidth = 3.4; g.stroke(Q); g.globalAlpha = .8; g.strokeStyle = UI.text; g.lineWidth = 1.2; g.stroke(Q); g.globalAlpha = .62; g.strokeStyle = 'rgba(8,9,10,1)'; g.lineWidth = 5; g.stroke(P); g.globalAlpha = 1; g.strokeStyle = UI.amber; g.lineWidth = 2.4; g.setLineDash([11, 6]); g.stroke(P); g.setLineDash([]);
    g.font = '500 13px "Noto Sans SC","Microsoft YaHei UI","PingFang SC",sans-serif'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    this.n.forEach((a, i) => { const q = at[i]; if (!a.name || !q || q[0] < -40 || q[1] < -20 || q[0] > c.W + 40 || q[1] > c.H + 20) return; g.beginPath(); g.arc(q[0], q[1], 4.4, 0, 6.2832); g.fillStyle = UI.text; g.fill(); g.lineWidth = 2.2; g.strokeStyle = UI.amber; g.stroke(); const w = g.measureText(a.name).width, x = q[0] + 10, y = q[1] + 15; g.shadowColor = 'rgba(8,9,10,.85)'; g.shadowBlur = 5; g.lineWidth = 2.2; g.strokeStyle = 'rgba(8,9,10,.42)'; g.strokeText(a.name, x, y); g.shadowBlur = 0; g.fillStyle = UI.text; g.fillText(a.name, x, y); this.rects.push(x - 3, y - 10, x + w + 3, y + 10); });
    g.restore();
  }
}
