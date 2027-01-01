/**
 * 引擎 ↔ 场景 ↔ 资料 的共享接口。改动由集成方合入 main；需要改时在提交说明里写清理由和影响。
 *
 * 核心原则：全程只有一个镜头、一个世界。没有“进入场景”这回事，任何模块都不得自建相机、渲染器或整屏遮罩。
 * 远看是什么、近看就是什么：地表贴图、远景体块、近景模型必须由同一份布局数据生成，位置、朝向、轮廓不跳动。
 */
import type * as THREE from 'three';
import type { SiteFrame, V3 } from '../src/shared/geo.ts';

// ───────── 地表（在 Worker 和主线程里都会执行，必须是纯函数：不碰 DOM、不碰 Three.js、不用 Math.random）─────────

/** 地表材质。地形着色、植被撒布、近景杂物都按它走。 */
export const enum Surf { Auto = 0, Grass, DryGrass, Forest, Farmland, Dirt, Mud, Sand, Gravel, Rock, Snow, Ice, Asphalt, Concrete, Paving, Rubble, Seabed, /** 大裂谷的岩层：wet 存层位 */ Strata, /** 深水里的海床：surfW 存礁石的程度，0 沙 – 1 礁石，不是权重 */ Reef }

/** 某一点的地面状态。patch 直接改写这些字段。 */
export interface Ground {
  /** 海拔（米） */ h: number;
  /** 水面海拔（米），没有水面时为 -Infinity。海平面以下的海洋由引擎处理，这里只管湖、河、港池、淹没区。 */ water: number;
  /** 0–1 植被密度倍率 */ veg: number;
  /** 主材质；surfW 为它压过自然地表的权重 0–1 */ surf: Surf; surfW: number;
}
export interface TerrainPatch {
  id: string; siteKey: string;
  /** 局部坐标范围 [minX, minZ, maxX, maxZ]（米）。范围外不会调用 apply。边缘过渡由 apply 自己做平滑。 */
  bounds: [number, number, number, number];
  /** 数字小的先执行。区域地貌 0，河湖 10，城市地基 20，单体地基 30。 */ order: number;
  /** 会随时代变化的 patch 列出变化的章号，引擎只重建受影响的地块。 */ changesAt?: number[];
  apply(x: number, z: number, chapter: number, g: Ground): void;
  /** 地面由网格铺出来、地形沉在网格下面的地方，返回网格地面的海拔；镜头按它算离地高度，不会钻到楼板下面。别处返回 undefined。 */
  deck?(x: number, z: number): number | undefined;
}

/** 把道路、屋顶、农田、铁路画进地块贴图，让城市从太空到近处一直都在。ctx 已变换到局部坐标（1 单位 = 1 米，x 向东，y 轴即局部 z 向南）。 */
export interface GroundOverlay {
  id: string; siteKey: string; bounds: [number, number, number, number]; order: number; changesAt?: number[];
  /** pxPerM：当前地块每米多少像素。远处（<0.02）只画街区色块和主路，近处再画细节，单块耗时控制在 8 毫秒内。 */
  draw(ctx: OffscreenCanvasRenderingContext2D, view: { minX: number; minZ: number; maxX: number; maxZ: number; pxPerM: number; chapter: number }): void;
}

// ───────── 主线程世界 ─────────

export interface CameraState {
  /** 世界坐标（米，双精度） */ pos: V3; forward: V3; up: V3;
  fovY: number; viewW: number; viewH: number;
  /** 海拔与离地高度（米） */ alt: number; agl: number;
  /** 镜头是否在动，用来推迟非紧急上传 */ moving: boolean;
}
export interface Mount { readonly object: THREE.Object3D; visible: boolean; /** 局部位置变化时调用 */ move(x: number, y: number, z: number): void; /** 直接给世界坐标和朝向（东、上、南三个单位向量，共九个数）：天上飞的东西用 */ put(w: V3, basis: number[]): void; dispose(): void }
/** 天上的大物体。镜头飞到它跟前以后，拖动是绕着它转，滚轮是靠近或离开它；它移动，镜头也跟着移动 */
export interface Body { /** 地点编号，资料卡的“前往”按它找 */ id: string; /** 半径（米） */ radius: number; /** 此刻的世界坐标。同一帧里必须前后一致，按 world.time 算 */ at(): V3; /** 这一章有没有它，默认有 */ on?(): boolean; /** 飞过去之前调用一次：选定跟哪一艘 */ pick?(): void; /** 飞到以后离多远、从哪边看 */ view?: { distance: number; heading: number; tilt: number }; /** 跟着走的时候镜头慢慢转到的俯仰（度，0 是正下方）和距离。用户一动镜头就不再管 */ lead?(): { distance: number; tilt: number } }
export interface MountOptions { /** 包围球半径（米），用于裁剪 */ radius: number; /** 默认投影；透明材质不投影 */ castShadow?: boolean; /** 是否被剖面挖开，默认会。地下设施要保持完整就传 false，并用自己单独的材质，不要和地上物体共用 */ cut?: boolean; /** 小于这个屏幕高度（像素）就不画 */ minPx?: number; /** 画在云的后面一遍：烟、火、曳光弹这些半透明的东西，写不了深度，先画会被云盖住。只能在云底以下用 */ late?: boolean }

/** 一组灯，位置相对这一组的中心（东、上、南，米） */
export interface LampSet { /** 昼夜都亮：隧道、谷底、厂房里的灯。不写就只在夜里亮 */ always?: boolean; /** 每盏四个数：x、y、z、光强 */ p: Float32Array; /** 每盏四个字节：颜色 */ c: Uint8Array; /** 每盏八个整数：32 个方向（从东往南转）上到最近墙面的距离，每个方向一字节，单位 0.25 米 */ o: Uint32Array }
export interface LightGroup { /** 是否照亮周围，默认不亮 */ on: boolean; /** 挪到新位置（车灯用）。yaw：绕竖直轴转多少弧度，和 three 的 rotation.y 同向；灯的位置和 32 个方向跟着转 */ move(x: number, y: number, z: number, yaw?: number): void; dispose(): void }

/** 水下的一盏灯，或者连成一片的灯（一座亮着的穹顶写成一盏）。坐标和 lights() 一样：东、上、南 */
export interface SeaLamp {
  x: number; y: number; z: number; /** 发光体的半径（米）：穹顶写穹顶的半径，灯头写 0.2 */ r: number;
  /** 光强，单位和 LampSet 一样（路灯约 30）。一座亮着的大穹顶几万，潜艇的探照灯几千 */ I: number; /** 线性颜色，最大的分量约为 1 */ c: [number, number, number];
  /** 探照灯才写：照向哪里（东、上、南）和光束的半角（度） */ dir?: [number, number, number]; half?: number;
}
export interface SeaGroup { /** 默认亮着。开关有半秒的过渡 */ on: boolean; /** 整组的明暗，0–1，随时可以改 */ gain: number; /** 挪到新位置，yaw 同 LightGroup.move */ move(x: number, y: number, z: number, yaw?: number): void; dispose(): void }

export interface Jobs {
  /** 在共享 Worker 池里跑任务。任务名在各模块的 tasks.ts 里登记。signal 取消后不再回调。 */
  run<T = unknown>(task: string, payload: unknown, o?: { /** 越大越先做。给函数时，每次挑任务都重新问一遍：用户点开了才急的任务用它。低于 0 是预备用的，等别的都做完再做 */ priority?: number | (() => number); signal?: AbortSignal; transfer?: Transferable[]; /** 只交给第几个 Worker */ /** 只交给前几个线程；不写时按任务种类定 */ few?: boolean; only?: number }): Promise<T>;
  /** 把建几何体、传显存这类工作排进分帧队列，每帧有毫秒预算，避免卡顿。 */
  upload(fn: () => void, priority?: number): void;
  readonly pending: number; /** Worker 个数 */ readonly size?: number;
}
export interface Assets {
  /** 取 assets/ 下的文件；开发时走 HTTP，离线包里从内联块解码。 */
  bytes(name: string): Promise<ArrayBuffer>;
  json<T>(name: string): Promise<T | undefined>;
  image(name: string): Promise<ImageBitmap>;
  has(name: string): boolean | Promise<boolean>;
}
export interface TexSet { map: THREE.Texture; normalMap: THREE.Texture; /** R=AO G=粗糙度 B=金属度 */ ormMap: THREE.Texture; /** 贴图一个周期对应的米数 */ metres: number }

/** 剖面：引擎在地面和建筑上挖开一个局部坐标的盒子，露出地下结构。 */
export interface Cut {
  siteKey: string; /** [x0, y0, z0, x1, y1, z1]，局部米；y 是海拔，和 SiteFrame.toWorld 一致 */ box: [number, number, number, number, number, number];
  /** 默认由引擎画坑壁和坑底（土层、岩层）；自己画坑壁时传 false */ walls?: boolean; /** 引擎代画时不画这一侧（0 西 1 北 2 东 3 南）：剖面自己有土层 */ bare?: number; /** 盒子以外再把地面挖穿一个竖直的圆洞：[x, z, 半径, 到哪个海拔为止]。沙坑底下通到地下的洞口用 */ bore?: [number, number, number, number]; /** 水面的海拔：坑边在水里的那几段，坑壁立到水面，画成水的切面 */ wet?: number;
  /** 被切开的墙体填什么颜色：默认砖红，white 是深蓝，给理想城的白色楼房用；solid 是实心的灰色合金，给堤坝用，不画楼层 */ tone?: 'white' | 'solid';
  /** 高楼的剖面用：城市沿一个竖直的面切开，镜头这一侧的建筑只留地面，后面的楼才不会被挡住。每帧读一次，直接改这个对象就生效 */
  see?: { /** 切面上的一点（局部米，y 是海拔）：比它低的不切 */ at: [number, number, number]; /** 切面朝镜头的方向（局部的 x、z） */ n: [number, number]; /** 离切面上那一点多少米以内有效 */ r: number; /** 镜头在楼里：窗外照常有低云；在外面看剖面时低云让开 */ inside?: boolean };
}
/** 界面和声音读的当前天气。阴、暴雨、沙尘分别归入 cloudy、rain、fog */
export type WeatherNow = 'clear' | 'cloudy' | 'rain' | 'snow' | 'fog';
export interface Settings {
  /** 清泉市地方时 0–24；undefined 表示跟随电脑时间 */ hour?: number;
  /** 不是 auto 就锁定这种天气 */ weather: 'auto' | 'clear' | 'cloudy' | 'overcast' | 'rain' | 'storm' | 'fog' | 'snow' | 'dust';
  /** 自然档 / 统一电影调色（默认，见 docs/style.md） */ look: 'natural' | 'cinematic';
  /** 照片档：画质全开，适合停下来看 */ photo: boolean; quality: Quality;
}

export interface Stage { render(r: THREE.WebGLRenderer, dt: number, w: number, h: number): void }

export interface Picked { id?: string; siteKey?: string; local?: V3; world: V3; object?: THREE.Object3D }

export type Events = {
  chapter: number; select: string | undefined; hover: string | undefined; ready: void;
  /** 打开图鉴、阅读器等界面 */ open: { panel: string; arg?: string };
  quality: Quality; cut: Cut | undefined; settings: Readonly<Settings>;
  /** 一个省的精细地形读好了（或放掉了），这个经纬范围里的地面高度会变，记着旧高度的地方要重取 */ terrain: { lon0: number; lon1: number; lat0: number; lat1: number };
};
export type Quality = 'low' | 'medium' | 'high' | 'ultra';

export interface World {
  readonly camera: CameraState;
  readonly chapter: number;
  readonly time: number;
  readonly quality: Quality;
  /** 太阳方向（世界坐标，指向太阳）*/ readonly sun: V3;
  /** 镜头所在处的夜晚程度 0–1，黄昏起升高。灯光、窗户按它点亮；材质设 userData.night = true 时，自发光会逐像素按当地昼夜自动开关 */ readonly night: number;
  /** 清泉市地方时 0–24 */ readonly hour: number;
  /** 此刻的天气。设置为“自动”时由引擎按日期和时段推算 */ readonly weatherNow: WeatherNow;
  readonly settings: Readonly<Settings>;
  /** 改设置，生效后发 settings 事件 */ set(p: Partial<Settings>): void;
  /** 性能数字：fps p50 p95 p99 calls tris gpuMs cpuMs scale 等 */ stats(): Record<string, number>;
  readonly scene: THREE.Scene;
  /** 地图线条和大字：画在后期处理之后，直接写 sRGB 颜色，材质关闭 depthTest，遮挡用 src/shared/overlay.ts */ readonly overlay: THREE.Scene;
  readonly renderer: THREE.WebGLRenderer;
  site(key: string): SiteFrame;
  /** 地面海拔（含全部 patch），同步，可在主线程随时调用。能走人的顶面（堤顶、桥面）载入后也算地面；soil 传 true 只要地形本身 */
  groundAt(siteKey: string, x: number, z: number, soil?: boolean): number;
  /** 这个地方的精细地形读好时完成；已经读好、或本来就没有时立刻完成。要长期记住地面高度的先等它，见 terrain 事件 */
  groundReady(siteKey: string, x: number, z: number): Promise<void>;
  /** 批量取一片网格的地面海拔，在 Worker 里算，结果按行排列（先 x 后 z），与 groundAt 一致（只差 deck：这里给的是地形本身）。上千个点以上用这个。 */
  groundGrid(siteKey: string, x0: number, z0: number, dx: number, dz: number, nx: number, nz: number): Promise<Float32Array>;
  /**
   * 把物体挂到世界里。物体以 (x, y, z) 为原点，朝向为该处的东/上/南；引擎每帧按相机位置更新矩阵，不会抖动。
   * 一个 Mount 建议是 128–512 米见方的合并区块，不要一栋楼一个。总数控制在 3000 以内。
   */
  mount(o: THREE.Object3D, siteKey: string, x: number, y: number, z: number, opt: MountOptions): Mount;
  /** 登记一组会照亮周围的灯。只在夜里、离镜头约一公里以内起作用；灯头本身仍由场景自己画 */ lights(q: LampSet, siteKey: string, x: number, y: number, z: number): LightGroup;
  /** 登记水下的灯：照出水里的光晕和光束，照亮附近的海床和房子，亮的在夜里能从海面上看见。引擎每帧只挑最要紧的十二盏，所以一片灯合成一盏来写；灯头、窗户本身仍由场景自己画。只在能下潜的海里起作用 */ seaLights(q: SeaLamp[], siteKey: string, x: number, y: number, z: number): SeaGroup;
  readonly jobs: Jobs; readonly assets: Assets;
  /** 登记天上的大物体；返回的函数用来注销 */ body(b: Body): () => void; /** 这一章有的天上物体；没有就是 undefined */ skyBody(id: string): Body | undefined; /** 飞到它跟前。没有这个物体时返回 undefined */ visit(id: string, seconds?: number): Promise<void> | undefined;
  /** 共享实拍材质，见 docs/assets.md。用 MeshStandardMaterial 即可自动得到引擎的阳光、阴影、天光、空气透视和剖面挖空，不要再加自己的灯。 */
  tex(name: string): TexSet;
  /** 预先压缩好的贴图数组（tools/bake.py 生成，在 assets/bake/）。files 每项一层，空字符串表示留空；color 含透明度，data 只有红绿两个通道。没有烘焙文件或显卡不支持时返回 undefined，调用方改用自己的读取方式。 */
  /** 立刻把几何数据交给显卡。生成好就调用（放在 jobs.upload 里），不要等第一次画到：那样会卡一下，没画到的还会一直占着内存 */
  prime(...g: (THREE.BufferGeometry | undefined)[]): void;
  /** 提前在后台编译一组物体的着色器，编译好才完成。要和别的东西同时切换时，等它完成再切换，免得中间空一下 */
  warm(o: THREE.Object3D): Promise<void>;
  /** 这个材质的着色器已经编译好、现在就能画出来。没画过的一律算没好 */ drawable?(m: THREE.Material): boolean;
  /** 同上，但分几帧传，移动镜头时不掉帧；超过 1 MB 的都该用它。全部传完得到 true，这时再 mount；signal 取消时得到 false，已传的由引擎收回 */
  send(list: (THREE.BufferGeometry | THREE.Texture | undefined)[], signal?: AbortSignal): Promise<boolean>;
  baked(files: string[], o: { size: number; kind: 'color' | 'data'; aniso?: number }): Promise<{ tex: THREE.Texture; bytes: number } | undefined>;
  setCut(c: Cut | undefined): void;
  /** 室内测光：lit 是画面里亮着灯的室内所占的程度 0–1，夜里不设会过曝；enclosed 表示镜头就在室内，这时不再参考室外地面的亮度。用完要设回 0 */
  setInterior(lit: number, enclosed?: boolean, /** 房间以白色为主的程度 0–1，曝光会高一些 */ pale?: number): void;
  /** 图鉴展台：设置后停止画地图，每帧改为调用 render，直接画到画布；传 undefined 回到地图 */ setStage(s: Stage | undefined): void;
  setChapter(ch: number): void;
  /** 飞过去；distance 不给时按目标大小自动取。飞行可被用户随时打断。 */
  flyTo(t: { siteKey: string; x: number; z: number; y?: number; distance?: number; heading?: number; tilt?: number; /** 飞行秒数，不给时按路程自动取 */ seconds?: number } | { lon: number; lat: number; distance: number; heading?: number; tilt?: number; /** 飞行秒数，不给时按路程自动取 */ seconds?: number }): Promise<void>;
  /** 自动镜头：每帧问一次镜头在哪、看哪里（局部米，y 是海拔）、竖直视角多少度。用户拖动、滚轮或按键时停下来并调用 lost，之后镜头归用户；传 undefined 是主动停 */
  film(f: ((dt: number) => { siteKey: string; eye: V3; at: V3; fov: number }) | undefined, lost?: () => void): void;
  /** 世界坐标 → 屏幕像素；被地球挡住或在背后时 visible 为 false。 */
  project(w: V3): { x: number; y: number; depth: number; visible: boolean };
  pick(px: number, py: number): Picked | undefined;
  on<K extends keyof Events>(k: K, fn: (v: Events[K]) => void): () => void;
  emit<K extends keyof Events>(k: K, v: Events[K]): void;
}

/** 各子对话交付的模块。main.ts 只认这个接口。 */
export interface WorldModule {
  id: string;
  init(w: World): void | Promise<void>;
  /** 每帧调用。自身耗时应在 1 毫秒内，重活放 jobs。 */
  update?(w: World, dt: number): void;
  setChapter?(ch: number): void;
  /** 地图暂时不画、把显存让给别处（打开图鉴）：1 刚打开，缩到平时上限的三分之一；2 停留超过 20 秒，只留顶替用的粗层级；0 回到地图，按平时的办法逐步补回来。1、2 期间 update 不会被调用 */
  trim?(level: 0 | 1 | 2): void;
  stats?(): Record<string, number | string>;
  dispose?(): void;
}

/** Worker 任务表：src/<模块>/tasks.ts 导出 tasks。返回 [结果, 可转移对象]。 */
export type TaskFn = (payload: any) => [unknown, Transferable[]?] | Promise<[unknown, Transferable[]?]>;
export type Tasks = Record<string, TaskFn>;
