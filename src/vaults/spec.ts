// 各避难所共用的数据格式：楼层、烘焙范围、剖切方式、取景和说明。主线程和 Worker 都会用到，只放数据，不放几何。
import type { Region } from './bake.ts';
import type { Bench, Dig } from './rock.ts';
export interface Level { /** 楼层编号，从 1 起 */ k: number; /** 地面相对入口地面的高度 */ y: number; /** 图上把上面的岩层缩短了的，写真实深度 */ deep?: number; /** 净高 */ h: number; /** 有圆顶的大厅：正中通到多高。h 只写到四周拱顶那条线，上面那一层绕着圆顶；人飞进圆顶仍算在这一层 */ rise?: number; /** 单看这一层时切到多高，不写就切在净高处。又高又挤的大厅（教堂）写矮一点，墙才不会挡住里面 */ clip?: number; /** 大致半径，取景和标注用 */ r: number; name: string; /** 按钮上的字 */ tag: string; /** 从第几章起开放 */ open: number; /** 开放前和开放后的室内亮度倍数，默认 [0.3, 1] */ on?: [number, number]; /** 墙面下部的漆色和高度 */ dado?: [number, number, number, number]; /** 灯光随章节变化：[从第几章起, 按哪一章的样子烘焙]，从早到晚；不给就只有第 630 章一份 */ lit?: [number, number][]; /** 说明里代替“第几章起可以进入”的话 */ say?: string; /** 只在这些章号之间存在，界面里也只在这段时间列出 */ era?: [number, number]; /** 竖井：内容和灯光每隔多少米重复一次（一层的高度） */ rep?: number; /** 竖井顶上的大面积光源：y 高度，r 半径，ri 环廊边缘的半径（往里走逐渐变暗）；c 是颜色和亮度，不给就是露天，跟随外面的天光和太阳 */ sky?: { y: number; r: number; ri: number; /** 顶上的投光灯，昼夜都亮 */ lamp?: [number, number, number]; c?: [number, number, number] }; /** 地下城市：楼按方格排开，天光按街道的宽深比往下减弱，楼里和窗户的灯按房间各自亮灭（比例用 lamps）。roof 高楼楼顶，drop 矮楼矮多少，pitch 楼距，half 半宽，rc、top 中央圆楼的半径和楼顶，fh 层高 */ city?: { roof: number; drop: number; pitch: number; half: number; rc: number; top: number; fh: number; /** 这一层嵌在楼里：楼内的灯按烘焙来，只有外立面吃天光 */ inner?: boolean; /** 峡谷一样的城，两面是楼：at 是人造太阳的位置，sun、strip 是太阳灯和灯带的亮度。half 不用，pitch 写顶上的半宽 */ canyon?: { at: [number, number, number]; sun: number; strip: number } }; /** 天幕的亮度随章节变：[从第几章起, 倍数] */ dusk?: [number, number][]; /** 竖井里还亮着的灯的比例：[从第几章起, 比例] */ lamps?: [number, number][]; /** 单独看这一层时也从侧面竖着剖，不揭顶 */ side?: boolean; /** 地面上的楼用，和 side 一起写：剖切面固定平行于 x 轴，离轴线这么多米，两边一样，不跟着镜头转。又长又窄的（船、管道）用它 */ slice?: number }
/** 这一层在第 ch 章是否存在 */
export const alive = (l: Level, ch: number) => !l.era || ch >= l.era[0] && ch <= l.era[1];
/** 这一层要烘焙几份灯光 */
export const lits = (l: Level): [number, number][] => l.lit ?? [[-1e9, 630]];
/** 房间标注：[名称, x, z, 起始章, 终止章] */
export type Room = [string, number, number, number?, number?, number?];
export interface Frame { x: number; y: number; z: number; d: number; tilt: number; heading: number; fov?: number }
/** 投影用的简单外壳：圆柱 [x, z, 半径] 或长方体 [x0, z0, x1, z1]，lv 是它属于哪一层（0 表示只在全貌里出现） */
export interface Solid { lv: number; y0: number; y1: number; c?: [number, number, number]; b?: [number, number, number, number] }
export interface Spec {
  id: string; /** 坐标表里的编号 */ anchor: string; /** 坐标表里的锚点会随章节挪动时，固定按这一章取：避难所本身不动 */ when?: number; title: string; /** 副标题，如“地下七层” */ sub: string; /** 面板上怎么称呼一层，默认“楼层” */ noun?: string;
  /** 不在锚点正下方时写明入口的城市坐标；ground 是量入口地面高度的点（入口本身是个坑、高度随章节变时用） */ at?: { x: number; z: number; ground: [number, number]; /** 坐标用哪块场地的；不写就用锚点所在的场地（锚点挂在别的城名下时要写） */ key?: string }; /** 菌体的状态随章节变：[枯死的程度, 变成淡红色的比例]。给了它，断面就画成岩层和菌肉。第三个数是山里的红雾有多浓：给了它，整座山都按岩石画，红雾从最深处往上漫 */ bio?(ch: number): [number, number, number?];
  /** 局部坐标系相对城市转过多少弧度：x 轴沿隧道走 */ turn?: number; /** 从第几章起才有 */ since?: number; /** 荒废程度 0–1：地面积灰和泥、墙上往下淌的水渍、顶上的霉斑，由着色器按位置画，默认 0 */ ruin?: number | ((ch: number) => number); /** 头顶有大东西遮着天：断面和湿面的反光按这个比例减弱，默认 1 */ dim?: number; /** 剖切面和 x 轴平行，只分前后两面，不跟着镜头转：给长条形的隧道用 */ axis?: boolean;
  /** 入口相对避难所中心的位置，避难所中心 = 入口 − entry */ entry: [number, number];
  levels: Level[]; regions: Region[]; /** 全貌里各层保留到朝镜头方向多少米；不给就不剖 */ step: number[]; /** 楼板以上（吊顶和层间管廊）按多少米剖，默认跟上一层一样 */ up?: Record<number, number>;
  /** 不参与阶梯剖切、但在全貌里揭掉顶板的分区 */ open: string[]; /** 只在走进去时才画的分区 */ hidden: string[]; /** 只在全貌或室内才画、单层时不画的分区 */ tall: string[]; /** 只在单层显示的分区 */ apron: string[]; /** 从不剖切的分区 */ core: string[];
  /** 镜头在不在第 k 层的室内 */ within(k: number, x: number, y: number, z: number): boolean;
  view(k: number): Frame; /** 要挖开的范围 [x0, z0, x1, z1, 坑底]；k 为 0 是全貌 */ hole(k: number): [number, number, number, number, number]; /** 坑口上方清空到多高。上面是城市时写高一些，不然高楼的上半截会悬在坑上，默认 40 米 */ over?: number; /** 城里的楼被切开时断面填什么颜色，见 contracts 的 Cut */ tone?: 'white' | 'solid';
  /** 全貌坑底留着没挖的岩台：[x0, z0, x1, z1, 高出坑底多少米]，伸出去的翼和隧道坐在上面 */ bench?: Bench[]; /** 坑底中央这个半径内不起岩台 */ clear?: number;
  /** 开挖面的尺寸，默认够深一百三十米 */ dig?: Dig; /** 镜头和剖面之间的建筑整个让开 */ front?: boolean; /** 平面很长：全貌的剖切面垂直于视线方向，不跟着镜头的左右位置转 */ long?: boolean; /** 比 404 号大几倍：加载、测光和关闭剖面的距离按它放宽 */ big?: number; /** 走进某一层时还要画出哪几层 */ see?: Record<number, number[]>; /** 单独看某一层时，下面哪几层也一起画（通高的大厅、楼板开口） */ under?: Record<number, number[]>;
  /** 地面上真的能看下去的楼梯口：没打开剖面时，透过这个洞画出 level 层在洞口附近的部分。rect 是洞口 [x0, z0, x1, z1]，y 是洞口高出入口地面多少，near 离多近才画（米） */
  door?: { level: number; rect: [number, number, number, number]; y: number; near: number };
  /** 镜头对准入口多少米以内、离地多近时自动打开剖面，默认 60 和 350。地面上有要看的建筑时收小，免得剖面把它切掉 */ auto?: [number, number];
  /** 地面上的楼（见 tower.ts）：不挖土坑，城市里的外壳让开，换成剖面模型。a、b 是外墙连同凸出物沿 x、z 的半长，top 是最高处（含天线）高出入口地面多少；模型在离中心 cut 米处剖开，从 foot 高度起换；side、front 是切口向两侧、向镜头方向多让开多少米，挡视线的邻楼一起切掉 */
  /** 剖面后面的地面上有个洞口通到地下：[x, z, 半径, 顶]，剖面坐标，见 Cut.bore */ bore?: [number, number, number, number];
  /** 剖开的大管道（见 tube.ts）：[是不是废土时期, 水流速度, 雾有多远, 雾有多亮] */ tube?(ch: number): [number, number, number, number]; /** 沿 z 方向伸得很远：从哪里到哪里。走在里面时按离这条线多远算，不会因为离入口远就收起来 */ span?: [number, number]; /** 剖面只从 +z 一侧看，不跟着镜头转 */ lock?: boolean; /** 正上方有能走人的堤或桥：高度从地形本身算起，不然堤坝先载入时整个剖面会跟着抬高 */ soil?: boolean; /** 家具和小件画到多远，放大几倍 */ fine?: number;
  /** 差别特别大的几个时期：面板上直接放按钮，[名字, 从哪一章起算, 点了跳到哪一章] */ times?: [string, number, number][];
  tower?: { /** 室内以白色为主的程度 0–1，默认 1；墙面是深色的写 0，夜里曝光会高一些 */ pale?: number; a: number; b: number; top: number; cut: number; foot: number; side: number; front: number; /** 全貌里只切掉朝镜头的一半，另一半留着城市里的外壳（船壳很厚，里面看不到外面）；默认整座让开 */ half?: boolean; /** 远处隐藏家具的距离放大几倍，给几百米高的舱室用 */ far?: number; /** 一块地上分开的几座楼：走进一层时只让开这一层所在的那座，别的楼留着城市里的外观；单看一层时整块地都从地面让开，下面几层由 under 画。'row' 是肩并肩连成一排的楼：单看一层时和普通高楼一样切到这一层 */ apart?: boolean | 'row'; /** 从 +z 一侧看时切口的底：楼前的地面比背后低（楼建在陡坎边上）时写 */ low?: number; /** 底比周围地面低（船坞、水闸、坐底的船）：[低多少米, 水面在底以上多少米]。切口照真实的地面立起坑壁、铺上坑底；单看低于地面的楼层时也从最底下开挖 */ pit?: [number, number?] };
  /** 坑壁朝镜头放宽的上限，默认 165 米 */ reach?: number; solids: Solid[]; /** 全貌里楼层标签放在哪里 [x, z, 离地多高]，不给就放在剖切边上；不在中心的楼层要给 */ label?: Record<number, [number, number, number?]>; rooms: Record<number, Room[]>; about: Record<number, string>; note: string;
}

const RAD = Math.PI / 180;
/** 镜头的位置，和它看这一层时坑口的范围 */
function pitOf(s: Spec, k: number, v: ReturnType<Spec['view']>): { x: number; y: number; z: number; B: number[] } {
  const H = s.hole(k), E = Math.min(s.reach ?? 165, -H[4] * 1.25), h = v.d * Math.sin(v.tilt * RAD), x = v.x - Math.sin(v.heading * RAD) * h, z = v.z + Math.cos(v.heading * RAD) * h, y = v.y + v.d * Math.cos(v.tilt * RAD), o = k ? s.view(k) : { x: 0, z: 0 }, q = Math.hypot(x - o.x, z - o.z), dx = (x - o.x) / q, dz = (z - o.z) / q;
  return { x, y, z, B: [H[0] - (-dx > .36 ? E : 0), H[1] - (-dz > .36 ? E : 0), H[2] + (dx > .36 ? E : 0), H[3] + (dz > .36 ? E : 0)] };
}
/** 从镜头到目标有没有山坡挡着。坑口范围以内的土都挖掉了，只查范围以外比入口高的；平地由 clear 管。ground：相对入口地面的高度 */
export function sees(s: Spec, k: number, v: ReturnType<Spec['view']>, ground: (x: number, z: number) => number): boolean {
  const { x, y, z, B } = pitOf(s, k, v), a = v.heading * RAD, w = v.d * .28; for (const e of [0, -w, w]) for (let i = 1; i <= 20; i++) { const t = i / 20, X = v.x + Math.cos(a) * e * (1 - t) + (x - v.x) * t, Z = v.z + Math.sin(a) * e * (1 - t) + (z - v.z) * t, Y = v.y + (y - v.y) * t; if (X > B[0] && Z > B[1] && X < B[2] && Z < B[3]) continue; const g = ground(X, Z); if (g > 3 && Y < g + (i === 20 ? 14 : 4)) return false; } return true;
}
/** 在山坡上时换一个看得见的角度：先试更陡的俯角，再试左右转动，改得最少的优先 */
export function around(s: Spec, k: number, side: number, fovY: number, ground: (x: number, z: number) => number): ReturnType<Spec['view']> {
  if (s.lock) return aimed(s, k, side, fovY); /* 只能从一侧看的剖面不换角度 */
  const v0 = s.view(k), try1 = (dt: number, dh: number) => { const q: Spec = { ...s, view: j => j === k ? { ...v0, tilt: v0.tilt - dt, heading: v0.heading + dh } : s.view(j) }, v = aimed(q, k, side, fovY); return clear(q, k, v) && sees(q, k, v, ground) ? v : undefined; };
  const list: [number, number, number][] = []; for (let dt = 0; dt < v0.tilt - 12; dt += 6) for (const dh of [0, 30, -30, 60, -60, 90, -90, 135, -135, 180]) list.push([dt + Math.abs(dh) * .32, dt, dh]); list.sort((a, b) => a[0] - b[0]); for (const [, dt, dh] of list) { const v = try1(dt, dh); if (v) return v; } return aimed(s, k, side, fovY);
}
/** 从这个机位看过去，视线会不会被土挡住：镜头在挖开的范围里，或者在地面以上、视线从坑口穿过去。挖开的范围和 view.ts 的 cut() 一致；at 是要看的点，不给就是画面中心 */
export function clear(s: Spec, k: number, v: ReturnType<Spec['view']>, at: { x: number; z: number } = v): boolean {
  const { x, y, z, B } = pitOf(s, k, v), inside = (a: number, b: number, m: number) => a > B[0] + m && b > B[1] + m && a < B[2] - m && b < B[3] - m; if (y < 4) return inside(x, z, 6); if (v.y >= 0) return true; /* 镜头和要看的点都在地面以上，土挡不到 */ const t = -v.y / (y - v.y); return inside(at.x + (x - at.x) * t, at.z + (z - at.z) * t, 4);
}
/** 某一层的取景。side：左侧面板盖住的宽度占画面高度的几分之几；取景往左让开一半，避难所落在没被盖住的那一块正中。让多了会看到坑外的土，就少让一点 */
export function aimed(s: Spec, k: number, side: number, fovY: number): ReturnType<Spec['view']> {
  const v = s.view(k), a = v.heading * RAD; for (const f of [1, .8, .6, .4, .2]) { const q = f * side * Math.tan(fovY / 2) * v.d, w = { ...v, x: v.x - Math.cos(a) * q, z: v.z - Math.sin(a) * q }; if (clear(s, k, w) && clear(s, k, w, v)) return w; } return v;
}
