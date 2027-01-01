// 场地接口：一座城市要交给城市引擎的全部东西。写法和最小例子见 docs/cloud/场地写法.md。
// 这里的函数在主线程和 Worker 里都会执行，必须是坐标的纯函数：不碰 DOM、不碰 Three.js、不用 Math.random。
import type { Ground, TerrainPatch } from '../../../contracts/world.ts';
import { noise2 } from '../../shared/noise.ts';
import type { Bld, Block, Ctx } from './city.ts';
import type { Mesh } from './mesh.ts';
import type { Fire, Ticker } from './fx.ts';
import type { Pic, View } from './paper.ts';
import type { Place } from './kit.ts';
import { bbox, curve, distLine, inside, split, splitLoop, type Box, type P, type Poly } from './poly.ts';

/** 道路等级。Exp 高架快速路，Art 主干道，St 街道，Lane 小路，Hwy 郊外公路，Dirt 土路，New 新修水泥路，Rail 铁路 */
export const enum RoadCls { Exp = 0, Art, St, Lane, Hwy, Dirt, New, Rail }
/** 用地。Crater、Place 不盖通用的楼；Blast 是被核爆推平的外圈；Core、Mega、Mega4 是巨楼区；Urban 普通城区；Industry 厂区；Estate 高层小区；OldRes 老居民区；Unfinished 烂尾楼；Village 村镇；Field 田；Wild 荒地 */
export const enum Z { Water = 0, Crater, Blast, Core, Mega, Mega4, Urban, Industry, Estate, OldRes, Unfinished, Village, Field, Wild, Place }
/** 建成密度低于这个值的街坊算城缘：没有台地和路缘石，地面按荒村画 */
export const THIN = .56;
export const isBuilt = (z: Z) => z >= Z.Blast && z <= Z.Unfinished;
/** 手工画的干道、铁路。hw 是半宽（米），ruin 是损毁程度 0–1（低于 .15 算有人维护：有路灯、电线杆，没有弃车），from、to 是出现和消失的章号。高架的 id 以 ring 开头时桥面离地 11.5 米，其余 18.5 米 */
export interface Line { id: string; pts: P[]; hw: number; cls: RoadCls; closed?: boolean; from?: number; to?: number; ghost?: boolean; ruin?: number; /** 有没有亮着的路灯，见 Street.lamps */ lamps?: boolean; /** 一头断在街坊里、没把街坊切开的路：压在路上的楼不盖 */ clear?: boolean; /** 穿过手工场地时不断开（新修的路默认就不断） */ through?: boolean; /** 切分时两头不延长 */ raw?: boolean; /** 高架的端头不落地，停在半空等手工做的桥来接（云上市的跨江大桥）；'snap' 是断在半空：露出断面和钢筋，靠端头的几跨还立着（理想城外的断高架） */ hang?: boolean | 'snap'; /** 画到这里为止，再往外由城际线路接着画（src/scenes/land/）。分区和街坊仍按全长算，所以改它不会改动城里的布局 */ end?: P }
/** 实际画出来的那一段 */
export const drawn = (l: Line): P[] => { if (!l.end) return l.pts; let k = 0, m = 1e18; l.pts.forEach((p, i) => { const d = (p[0] - l.end![0]) ** 2 + (p[1] - l.end![1]) ** 2; if (d < m) { m = d; k = i; } }); return l.pts.slice(0, Math.max(2, k + 1)); };
/** 过几个控制点的平滑路线 */
export const road = (id: string, pts: P[], hw: number, cls: RoadCls, o: Partial<Line> = {}): Line => ({ id, pts: curve(pts, o.closed ? 140 : 120, o.closed), hw, cls, ...o });

export interface Site { /** 十米宽以上、还有人修的路里嵌着充电导轨和计费线（布格拉） */ wired?: boolean;
  /** 市中心。默认的楼高、核爆倒伏方向按它算 */ center: P;

  // ── 地面 ──
  /** 这里的地面由谁说了算：1 完全按 ground()，楼和街道只放在等于 1 的地方；0 完全是真实地形。过渡带要宽一两公里以上，并用噪声让边界进退，否则看得出一圈边 */
  weight(x: number, z: number): number;
  /** weight 大于 0 的地方的地面。五个字段都要写：海拔 h、水面 water（没有水写 -Infinity）、草木密度 veg、材质 surf 和它的权重 surfW */
  ground(x: number, z: number, g: Ground): void;
  /** 天然的河和小溪留着：岸边一百来米以内改用底图的地面 */ wetland?: (x: number, z: number) => boolean;
  /** 不含河湖坑洼的地面海拔。桥面和高架按它走 */
  plain(x: number, z: number): number;
  /** 高架只架在这里等于 1 的地方，默认同 weight。路廊伸到城外时用它把高架留在城里 */ core?(x: number, z: number): number;
  /** 城外的桥：干道在这里不跟着地面走，返回桥面和桥下地面的海拔；没有桥返回 undefined */ deck?(x: number, z: number): { y: number; g: number } | undefined;
  /** 离岸多少米，水里是负数，不写就是没有。湖：路和楼都绕开；河：干道架桥过去，楼绕开；溪：小路让开，桥贴着地面 */
  lake?(x: number, z: number): number; river?(x: number, z: number): number; creek?(x: number, z: number): number;

  // ── 路网 ──
  /** 切分从这个多边形开始，要把 weight 等于 1 的地方全包进去 */ region: P[];
  /** 手工干道，城市的骨架。先后就是切分的先后 */ lines: Line[];
  rail?: Line[];
  /** 自己决定第一级怎么切；不写就按 lines 逐条切 */ split?(): Poly[];
  /** 干道在这里断开（湖里、手工场地里本来就会断） */ cutLine?(l: Line, x: number, z: number): boolean;
  /** 路面和街坊台地被沙土埋住的地方：不出路面、路缘石，只剩地面贴图 */ buried?(x: number, z: number): boolean;
  /** 出城的路从头上算起，这里为真的一段已经被草盖住，只剩一条窄窄的旧路痕迹；不写就一直铺到头。id 是手工干道的名字 */ trail?(x: number, z: number, id?: string): boolean;
  /** 不许有通用的路和楼的地方。m 是外扩的米数 */ keepOut?(x: number, z: number, m: number): boolean;

  // ── 分区 ──
  zone(x: number, z: number): Z;
  /** 建成密度 0–1，默认 1。城缘按它变矮变稀，再剩零星房子 */ dense?(x: number, z: number): number;
  /** 草木吞没城区的程度 0–1，默认 .3 */ wild?(x: number, z: number): number;
  /** 环带：0 最靠市中心，6 城外。巨楼区按它分高低；小于 6 的荒地长成树林。默认 6 */ belt?(x: number, z: number): number;
  /** 楼高（米）。Urban 和三种巨楼区用，其余用地自己有合适的层数。默认 15–60 米 */ height?(x: number, z: number, belt: number, r: () => number): number;
  /** 损毁程度 0–1，约 .3 是两百年没人管的样子。有人住、常年维修的区域写 0 */ ruin?(x: number, z: number, wild: number): number;
  /** 工业区里的住宅街坊：地面用浅色铺地，不用堆场的中灰 */ homes?(x: number, z: number): boolean;
  /** 院子、空地长草的程度 0–1，只改地面颜色，不多种树；不写按 wild。荒了很久、又不想把树加得太密时用 */ turf?(x: number, z: number): number;
  /** 路面标线还剩多少 0–1，不写是 1，也就是只按路面磨损淡化。两百年没人管的城写 .2–.4。有人维护的路（损毁低于 .15，或联盟新修的）不受影响 */ marks?(x: number, z: number): number;
  /** 自动切出来的街道的损毁程度 0–1，默认 .5。低于 .15 的街有人维护：有路灯、没有弃车 */ worn?(x: number, z: number): number;
  /** 路上弃车的多少，默认 1。锦河市满街废车（599、602） */ cars?: number;
  /** 某一章起有一片街区的旧楼变样（清泉市东区第 646 章）：在 b 范围里、到了 from 章，逐栋楼改一遍 */ turn?: { b: Box; from: number; run(q: Bld): void };
  /** 菌毯覆盖程度 0–1 */ hive?(x: number, z: number): number;
  /** 菌毯 [枯死, 清干净] 的章号，默认是清泉市的 [640, 660] */ hiveEnd?: [number, number];
  /** 草木全部枯死的章段（“天国”盖住的地方）：树只剩枝干，灌木和草不画。可以写几段：[起, 止, 起, 止]，岩山市挨过核弹以后又是一段 */ gloom?: number[]; /** 从这一章起草木是烧死的：铺地发炭黑，不是“天国”那层黑绿 */ ash?: number;
  /** 城里烧过的一片：from 章到 to 章之间，at 大于 .4 的地方树只剩枯枝，不长灌木和草 */ scorch?: { from: number; to: number; at(x: number, z: number): number };
  /** 每种用地的目标面积（平方米）：[大街区, 街坊] */ sizes?: Partial<Record<Z, [number, number]>>; /** 这一处街坊的目标面积，比 sizes 优先；返回 undefined 就按 sizes。街全由手工画好的地方给大一点，就不会再自动切出巷子 */ parcel?(x: number, z: number): number | undefined;
  /** 这里从哪一章起才有路缘石和铺装，之前是裸地和土巷（窝棚区后来翻建成廉租楼）。用到的章号要列进 changesAt。手工的 St、Lane 级小街跟着变，干道不变 */ pave?(x: number, z: number): number;
  /** 自动切出来的巷子的半宽（米）；返回 undefined 就按用地的默认值。挤成一片的窝棚区用它收窄 */ alley?(x: number, z: number, area: number): number | undefined;
  /** 自动切街坊时切歪的程度，默认 1（几乎垂直）；写 6 左右街坊就成了歪斜的四边形 */ wry?: number;
  /** 850 米以内，沿街坊边再摆些零碎（摊子、板车、行人）：直接画进网格，不占楼的记录。lod：2 是 250 米外，2.5 是 150 米外，3 是跟前；here 判断是不是归这一块画 */ fringe?(m: Mesh, bl: Block, y: (x: number, z: number) => number, lod: number, here: (q: { x: number; z: number }) => boolean, /** 附近的街坊 */ all: Block[], /** 这一点周围 r 米内有没有楼 */ hit: (x: number, z: number, r: number) => boolean): void;
  /** 有人打扫、讲究的城（凯旋城）：院子里不摆杂物，没有架空电线，草只长在公园里；路灯由 post 画，画笔已经放在灯脚，x 正向朝着路 */ neat?: { post(m: Mesh, lod: number): void };
  /** 整座城是新的（战前的清泉市）：没有瓦砾街坊，楼不缺顶、不长草，夜里大半亮着 */ fresh?: boolean;
  /** 写 false：瓦砾街坊不铺通用的大瓦砾堆，也交给 build */ debris?: boolean;
  /** 写 false：院子里不摆通用的停车位、自行车棚、垃圾房和配电箱（没有汽车的城） */ yards?: boolean;
  /** 自己盖某些街坊：往 c.out 里加楼（add、fit、lots 等见 city.ts），盖了返回 true；返回 false 就交给通用生成器 */ build?(c: Ctx): boolean;
  /** 这一块大街区整块交给 quarter 盖：街坊全是公园，不切小街 */ mono?(x: number, z: number): boolean; /** 见 mono。poly 是街区边界，e 是每条边上道路的半宽 */ quarter?(poly: P[], e: number[], c: P, seed: number, /** 地面海拔 */ y: (x: number, z: number) => number, /** 要不要走近才看得到的小件 */ fine: boolean): Bld[];
  /** 这里不留空地、公园和瓦砾场，别的照旧：大街两边全是铺面（天都） */ full?(x: number, z: number): boolean;
  /** 这里的街坊全部盖满、有人打扫：没有公园和瓦砾场，也不摆杂草、杂物（理想城） */ solid?(x: number, z: number): boolean;
  /** 巨楼之间架通道的概率 0–1，写了就都是完好的，一栋最多接四条（理想城，420）。不写按废城算 */ webs?: number;
  /** 田在这一章是没有、荒着还是有人种，默认荒着 */ farm?(x: number, z: number, ch: number): 'none' | 'idle' | 'crop';

  // ── 手工场地 ──
  places: Place[];
  /** 街坊伸进场地里的那一块台地沿这些边切掉（楼不动），免得盖住场地自己的铺地和路 */ carve?: { p: P[]; b: Box }[];
  /** 落在哪个手工场地里（m 为外扩米数）。通用生成器全部让开 */ place?(x: number, z: number, m: number): string | undefined;
  /** 街坊台地上要留的洞，例如下地库的坡道口：台地是平的，不留洞会把挖下去的地形盖住 */ pits?: P[][];

  /** 清泉市以外的场地：这个手工场地在这一章夜里有没有灯。不写就看楼房和道路自己有没有亮灯 */ lit?(id: string, ch: number): boolean;

  // ── 贴图 ──
  /** 自己往地面贴图上画。under 在最底下，water 在街坊和道路之间，over 在道路之上、屋顶之下 */
  under?(g: Pic, v: View): void; water?(g: Pic, v: View): void; over?(g: Pic, v: View): void; /** 从太空看（一格贴图一百三十米以上）时画在街道之上的 */ far?(g: Pic, v: View): void;
}
/** 登记用的牌子，写在 sites/index.ts 里。所有页面都会加载它，所以要轻：规划本身放进 open()，镜头到了附近才算，离开一会儿就整个丢掉 */
export interface SiteDef {
  /** 目录名 */ id: string;
  /** 坐标系，见 src/shared/geo.ts，例如 qingquan: 或 ll:111.2,33.1 */ siteKey: string;
  /** 局部范围 [x0, z0, x1, z1]（米）。各场地不要重叠 */ bounds: [number, number, number, number];
  /** 最高的楼（米）：通用街坊里更高的楼会压到这个数以内；也决定多远还看得见天际线 */ top: number;
  /** 地面贴图会变样的章号：干道、铁路、手工场地用到的都要列 */ changesAt: number[];
  /** 整片场地都在海面以下：镜头在水上时不画，水里一公里多以外也不画，不投影 */ sunk?: boolean;
  /** region 以外的地形改动：城外河谷、随章节出现的坑 */ patches?: TerrainPatch[];
  /** 场景自己画远处的光点（布格拉有霓虹），引擎不再画一遍；街道被路灯照亮的部分仍由引擎画 */ ownLights?: boolean;
  /** 着火、冒烟的地方。只有写到的那几章才画 */ smoke?: Fire[]; /** 外墙上滚动的字幕屏 */ tickers?: Ticker[];
  open(): Site;
  /** 同一座城更早的样子：until 章以前整座城按另一份规划生成（清泉市的繁荣纪元）。两份规划的范围和干道要一致，接口才对得上 */ past?: { until: number; open(): Site };
}

// ───────── 写规划用的小工具 ─────────
/** 旋转加扭曲的值噪声：没有沿坐标轴的方块感。s 是大小（米），k 随便给个整数当种子 */
export const wn = (x: number, z: number, s: number, k: number) => { const a = (x * .829 + z * .559) / s, b = (-x * .559 + z * .829) / s; return noise2(a + .55 * noise2(b * 1.6, a * 1.6, k + 40), b + .55 * noise2(a * 1.6 + 9, b * 1.6, k + 41), k); };
/** 读 tools/dem.mjs 存下的真实地形：返回平滑的海拔函数，出了范围按边缘算。规划在它上面整平、加路堤，城市才会顺着山势走 */
export function relief(o: { x0: number; z0: number; step: number; nx: number; data: string }) {
  const s = atob(o.data), n = s.length >> 1, H = new Float32Array(n), nx = o.nx, nz = n / nx; for (let i = 0; i < n; i++) H[i] = (s.charCodeAt(i * 2) | s.charCodeAt(i * 2 + 1) << 8) << 16 >> 18; // 单位四分之一米，高 14 位是整米
  for (let i = 0; i < n; i++) H[i] += (s.charCodeAt(i * 2) & 3) / 4;
  const c = (a: number, b: number, d: number, e: number, t: number) => b + .5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a)));
  // 每个点都要算，不在里面建函数和数组：原来一座城一次加载要多分配一吉多的临时内存
  return (x: number, z: number): number => { const u = Math.max(0, Math.min(nx - 1, (x - o.x0) / o.step)), v = Math.max(0, Math.min(nz - 1, (z - o.z0) / o.step)), i = Math.floor(u), j = Math.floor(v), t = u - i, i0 = i > 0 ? i - 1 : 0, i2 = i < nx - 1 ? i + 1 : nx - 1, i3 = i < nx - 2 ? i + 2 : nx - 1, a = (j > 0 ? j - 1 : 0) * nx, b = j * nx, d = (j < nz - 1 ? j + 1 : nz - 1) * nx, e = (j < nz - 2 ? j + 2 : nz - 1) * nx;
    return c(c(H[a + i0], H[a + i], H[a + i2], H[a + i3], t), c(H[b + i0], H[b + i], H[b + i2], H[b + i3], t), c(H[d + i0], H[d + i], H[d + i2], H[d + i3], t), c(H[e + i0], H[e + i], H[e + i2], H[e + i3], t), v - j); };
}
/** 由一组多边形做出 Site.place */
export function within(list: [string, P[]][]) {
  const Q: { id: string; p: P[]; b: Box }[] = list.map(([id, p]) => ({ id, p, b: bbox(p) }));
  return (x: number, z: number, m = 0): string | undefined => { for (const q of Q) { const b = q.b; if (x < b.x0 - m || x > b.x1 + m || z < b.z0 - m || z > b.z1 + m) continue; if (inside(q.p, x, z) || m > 0 && distLine(q.p, x, z, true) < m) return q.id; } return undefined; };
}
/** 两头各延长 d 米 */
const ext = (p: P[], d = 220): P[] => { const a = p[0], b = p[1], y = p[p.length - 1], x = p[p.length - 2], u = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, v = Math.hypot(y[0] - x[0], y[1] - x[1]) || 1; return [[a[0] + (a[0] - b[0]) / u * d, a[1] + (a[1] - b[1]) / u * d], ...p, [y[0] + (y[0] - x[0]) / v * d, y[1] + (y[1] - x[1]) / v * d]]; };
/** 用一条干道把每一片切开：环线切成内外，其余两头略微延长再切 */
export const cutBy = (ps: Poly[], l: Line): Poly[] => { if (l.closed) return ps.flatMap(q => splitLoop(q, l.pts, l.hw)); const e = l.raw ? l.pts : ext(l.pts, l.cls === RoadCls.New || l.cls === RoadCls.Lane ? 20 : 220); return ps.flatMap(q => split(q, e, l.hw)); };
/** 构件在生成网格时要查附近的楼，从这里拿场地。town.ts 载入时填好；场地文件直接引用 town.ts 会成环 */
export const reach: { town?: (id: string) => import('./town.ts').Town } = {};
