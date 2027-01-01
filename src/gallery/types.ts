// 图鉴展台的接口。模型写在 models/ 下，一件一个函数；灯光、镜头、剖切、引线和版面由展台负责。
import type * as THREE from 'three';
import type { Jobs } from '../../contracts/world.ts';
export type Finish = 'steel' | 'alloy' | 'paint' | 'ceramic' | 'gold' | 'silver' | 'copper' | 'rubber' | 'plastic' | 'glass' | 'cloth' | 'leather' | 'skin' | 'bone' | 'chitin' | 'wood' | 'paper' | 'lamp';
export interface MatOpt { /** sRGB 颜色，优先取 shared/style.ts 的 MAT、LOOK */ color?: string; rough?: number; metal?: number; /** 0–1，边角掉漆、刮痕和积灰的程度 */ wear?: number; /** 表面细纹的尺寸（米），默认按材质取 */ grain?: number; /** 细纹起伏强度 */ bump?: number; /** 使用顶点颜色 */ vertex?: boolean; double?: boolean; /** lamp 的亮度 */ glow?: number }
export interface Kit { mat(f: Finish, o?: MatOpt): THREE.MeshPhysicalMaterial; /** 当前章号，同一件东西在不同时期外形不同时用 */ chapter: number; /** 后台任务，几何体放到 Worker 里算 */ jobs: Jobs; /** 换了别的展品时取消还没开始的后台任务 */ signal?: AbortSignal; /** 展品换上了更细的几何 */ touch?(): void; /** 生成到哪一步了，写在画面里；空字符串表示全部完成 */ tell?(s: string): void }
/** 数据行：名称、数值、章号、是否推测 */
export type Row = [label: string, value: string, ch?: number, guess?: boolean];
export interface Part { name: string; /** 引线落点（米，模型坐标），要在部件表面 */ at: [number, number, number]; ch?: number; guess?: boolean; /** 部件朝向；给了以后，背对镜头时引线隐藏 */ dir?: [number, number, number]; /** 只在剖开后显示 */ inner?: boolean; /** 点标签走近看时，画面里取多大范围（半高，米） */ r?: number }
/** 舱内灯。对应一盏真实灯具，只在剖开后亮 */
export interface Lamp { /** 哪盏灯具 */ name: string; at: [number, number, number]; color: string; /** 照到多远（米） */ r: number; /** 亮度，缺省 1 */ k?: number; /** 被舱壁围住的范围，光不会穿到隔壁 */ lo?: [number, number, number]; hi?: [number, number, number] }
/** 外包盒：小的一角、大的一角 */ export type Box = [[number, number, number], [number, number, number]];
export interface Exhibit {
  /** 单位米；落地物体以 y=0 为地面，正面朝 +z */ build(k: Kit): THREE.Object3D | Promise<THREE.Object3D>;
  rows?: Row[]; parts?: Part[];
  /** 剖切平面 [nx, ny, nz, d]：n·p + d < 0 的一侧被切掉 */ cut?: [number, number, number, number];
  /** 先动后切：剖开的前一段（占全程的比例）只让部件归位，切面等着。shut、open 是合上和剖开时的外包盒 */ slide?: { ahead: number; shut: Box; open: Box; /** 归位以后各部件的位置，这些部件也按剖面分段 */ to: Record<string, [number, number, number]>; /** 剖开以后不画的部件（名字用竖线隔开，空串是不动的那块） */ gone?: string[] };
  /** 缓慢动作，t 为秒 */ tick?(t: number, cut?: number): void;
  /** 悬空展示，不画地面 */ float?: boolean; /** 从下面补的光 */ under?: number;
  /** 舱内主灯，最多 8 盏 */ lights?: Lamp[];
  /** 每帧调用：按镜头看到的范围决定画哪几段、要不要载入舱室细节。px 是目标处每米几个像素，look 是镜头对准的点 */ near?(f: THREE.Frustum, cut: number, px: number, look: THREE.Vector3): void;
  /** 初始视角：水平角、俯角（度），镜头距离相对默认值的倍数 */ view?: [yaw: number, pitch: number, zoom?: number];
  /** 取景只算到这个高度（米）：再高的是天线，不值得为它把整件缩小 */ top?: number;
}
